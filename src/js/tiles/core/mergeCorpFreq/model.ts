/*
 * Copyright 2018 Tomas Machalek <tomas.machalek@gmail.com>
 * Copyright 2018 Institute of the Czech National Corpus,
 *                Faculty of Arts, Charles University
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { IActionQueue, SEDispatcher } from 'kombo';
import { Dict, List, pipe, tuple } from 'cnc-tskit';
import domtoimage from 'dom-to-image-more';
import { concatMap, map, mergeMap, tap } from 'rxjs/operators';
import { Observable, of as rxOf } from 'rxjs';

import { IAppServices } from '../../../appServices.js';
import { Actions as GlobalActions } from '../../../models/actions.js';
import {
    LemmatizationLevel,
    QueryMatch,
    testIsDictMatch,
    testIsMultiWordMatch,
} from '../../../query/index.js';
import { MergeCorpFreqModelState, ModelSourceArgs } from './common.js';
import { Actions } from './actions.js';
import { DataRow, MergeFreqsApi } from './api.js';
import { MQueryFreqArgs } from '../../../api/vendor/mquery/freqs.js';
import { queryMatchToCQL } from '../../../api/vendor/mquery/common.js';
import { SystemMessageType } from '../../../types.js';
import { IDataStreaming } from '../../../page/streaming.js';
import urlJoin from 'url-join';
import { callWithExtraVal } from '../../../api/util.js';
import { TileStatelessModel } from '../../../models/tiles/base.js';

export interface MergeCorpFreqModelArgs {
    dispatcher: IActionQueue;
    tileId: number;
    appServices: IAppServices;
    freqApi: MergeFreqsApi;
    initState: MergeCorpFreqModelState;
    downloadLabel: string;
    downloadBgColor: string;
    dependentTiles: Array<number>;
    lemLevelSupport: Array<LemmatizationLevel>;
    multiWordSupport: boolean;
}

export class MergeCorpFreqModel extends TileStatelessModel<MergeCorpFreqModelState> {
    private readonly freqApi: MergeFreqsApi;

    private readonly downloadLabel: string;

    private readonly downloadBgColor: string;

    constructor({
        dispatcher,
        tileId,
        appServices,
        freqApi,
        initState,
        downloadLabel,
        downloadBgColor,
        dependentTiles,
        lemLevelSupport,
        multiWordSupport,
    }: MergeCorpFreqModelArgs) {
        super({
            dispatcher,
            initState,
            tileId,
            appServices,
            dependentTiles,
            lemLevelSupport,
            multiWordSupport,
        });
        this.freqApi = freqApi;
        this.downloadLabel = downloadLabel ? downloadLabel : 'freq';
        this.downloadBgColor = downloadBgColor;

        this.addActionHandler<typeof GlobalActions.EnableAltViewMode>(
            GlobalActions.EnableAltViewMode.name,
            (state, action) => {
                if (action.payload.ident === this.tileId) {
                    state.isAltViewMode = true;
                }
            }
        );

        this.addActionHandler<typeof GlobalActions.DisableAltViewMode>(
            GlobalActions.DisableAltViewMode.name,
            (state, action) => {
                if (action.payload.ident === this.tileId) {
                    state.isAltViewMode = false;
                }
            }
        );

        this.addSearchActionHandler(
            (state, action) => {
                if (!!action.payload?.newQueryMatches) {
                    state.currQueryMatches = action.payload.newQueryMatches;
                }
                state.data = [];
                state.isBusy = true;
                state.error = null;
            },
            (state, action, dispatch, ds) => {
                this.loadFreqs(state, ds, dispatch);
            }
        );

        this.addActionSubtypeHandler(
            Actions.PartialTileDataLoaded,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.backlinks[action.payload.queryId][
                    action.payload.sourceIdx
                ] = this.freqApi.getBacklink(
                    action.payload.queryId,
                    action.payload.sourceIdx
                );
                if (state.data[action.payload.queryId] === undefined) {
                    state.data[action.payload.queryId] = pipe(
                        state.sources,
                        List.map((conf, sourceIdx) =>
                            conf.hideIfZero
                                ? null
                                : {
                                      word: state.currQueryMatches[
                                          action.payload.queryId
                                      ].lemma,
                                      base: 0,
                                      ipm: 0,
                                      freq: 0,
                                      sourceIdx,
                                      name: conf.valuePlaceholder,
                                      viewInOtherWagUrl: null,
                                      uniqueColor: conf.uniqueColor,
                                  }
                        ),
                        List.filter((v) => v !== null)
                    );
                }
                state.data[action.payload.queryId] = pipe(
                    state.data[action.payload.queryId],
                    List.concat(action.payload.data),
                    // Group by source and text type (`name`), not by `word`.
                    // The API may return the lemma in a different shape
                    // (e.g. "vědět|být", "být|vědět"), which previously left
                    // the zero placeholder and the real data as separate rows.
                    List.groupBy((v) => `${v.sourceIdx}:${v.name}`),
                    List.map(([, items]) =>
                        List.foldl(
                            (acc, curr) => ({
                                ...acc,
                                freq: acc.freq + curr.freq,
                                ipm: acc.ipm + curr.ipm,
                                base: Math.max(acc.base, curr.base),
                                viewInOtherWagUrl:
                                    acc.viewInOtherWagUrl ||
                                    curr.viewInOtherWagUrl,
                            }),
                            {
                                ...items[0],
                                word: state.currQueryMatches[
                                    action.payload.queryId
                                ].lemma,
                                freq: 0,
                                ipm: 0,
                                base: 0,
                                viewInOtherWagUrl: null,
                            },
                            items
                        )
                    ),
                    List.sortedBy((v) => v.sourceIdx)
                );
            }
        );

        this.addActionSubtypeHandler(
            Actions.TileDataLoaded,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.isBusy = false;
                if (action.error) {
                    state.data = [];
                    state.error = this.appServices.normalizeHttpApiError(
                        action.error
                    );
                }
            }
        );

        this.addActionHandler<typeof GlobalActions.GetSourceInfo>(
            GlobalActions.GetSourceInfo.name,
            (state, action) => {},
            (state, action, dispatch) => {
                if (action.payload.tileId === this.tileId) {
                    this.freqApi
                        .getSourceDescription(
                            this.appServices
                                .dataStreaming()
                                .startNewSubgroup(this.tileId),
                            this.tileId,
                            this.appServices.getISO639UILang(),
                            action.payload.corpusId
                        )
                        .subscribe({
                            next: (data) => {
                                dispatch({
                                    name: GlobalActions.GetSourceInfoDone.name,
                                    payload: {
                                        tileId: this.tileId,
                                        data: data,
                                    },
                                });
                            },
                            error: (err) => {
                                console.error(err);
                                dispatch({
                                    name: GlobalActions.GetSourceInfoDone.name,
                                    error: err,
                                    payload: {
                                        tileId: this.tileId,
                                    },
                                });
                            },
                        });
                }
            }
        );

        this.addActionSubtypeHandler(
            Actions.ShowTooltip,
            (action) =>
                action.payload.tileId === this.tileId &&
                action.payload.dataName !== undefined,
            (state, action) => {
                state.tooltipData = {
                    tooltipX: action.payload.tooltipX,
                    tooltipY: action.payload.tooltipY,
                    caption:
                        state.data.length > 0 ? action.payload.dataName : '-',
                    showClickTip:
                        !!state.sources[action.payload.barIdx]
                            .viewInOtherWagUrl,
                    data:
                        state.currQueryMatches.length > 1
                            ? Dict.fromEntries(
                                  List.map((v, i) => {
                                      const index = List.findIndex(
                                          (v) =>
                                              v.name ===
                                              action.payload.dataName,
                                          state.data[i]
                                      );
                                      return [
                                          v.word,
                                          [
                                              {
                                                  value:
                                                      state.data[i] &&
                                                      index >= 0 &&
                                                      state.data[i][index]
                                                          ? state.data[i][index]
                                                                .ipm
                                                          : 0,
                                                  unit: `ipm, ${appServices.translate('global__frequency')}`,
                                              },
                                              {
                                                  value:
                                                      state.data[i] &&
                                                      index >= 0 &&
                                                      state.data[i][index]
                                                          ? state.data[i][index]
                                                                .freq
                                                          : 0,
                                              },
                                          ],
                                      ];
                                  }, state.currQueryMatches)
                              )
                            : {
                                  [appServices.translate(
                                      'mergeCorpFreq__rel_freq'
                                  )]: [
                                      {
                                          value: state.data[0][
                                              List.findIndex(
                                                  (v) =>
                                                      v.name ===
                                                      action.payload.dataName,
                                                  state.data[0]
                                              )
                                          ].ipm,
                                      },
                                  ],
                                  [appServices.translate(
                                      'mergeCorpFreq__abs_freq'
                                  )]: [
                                      {
                                          value: state.data[0][
                                              List.findIndex(
                                                  (v) =>
                                                      v.name ===
                                                      action.payload.dataName,
                                                  state.data[0]
                                              )
                                          ].freq,
                                      },
                                  ],
                              },
                };
            }
        );

        this.addActionHandler<typeof Actions.HideTooltip>(
            Actions.HideTooltip.name,
            (state, action) => {
                if (action.payload.tileId === this.tileId) {
                    state.tooltipData = null;
                }
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.SaveSVGFigure,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                let filename: string, ident: string;
                if (state.isAltViewMode) {
                    filename = `${this.downloadLabel}-table`;
                    ident = `${this.tileId}-download-table`;
                } else {
                    filename = `${this.downloadLabel}-figure`;
                    ident = `${this.tileId}-download-figure`;
                }
                domtoimage
                    .toSvg(document.getElementById(ident), {
                        bgcolor: this.downloadBgColor,
                    })
                    .then(function (dataUrl) {
                        var link = document.createElement('a');
                        link.download = filename;
                        link.href = dataUrl;
                        link.click();
                    });
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.FollowBacklink,
            (action) => action.payload.tileId === this.tileId,
            null,
            (state, action, dispatch) => {
                const args = this.stateToArgs(
                    state.sources[action.payload.backlink.subqueryId],
                    state.currQueryMatches[action.payload.backlink.queryId],
                    state.lemmatizationLevel
                );
                this.freqApi.requestBacklink(args).subscribe({
                    next: (url) => {
                        dispatch(GlobalActions.BacklinkPreparationDone);
                        window.open(url.toString(), '_blank');
                    },
                    error: (err) => {
                        dispatch(GlobalActions.BacklinkPreparationDone, err);
                        this.appServices.showMessage(
                            SystemMessageType.ERROR,
                            err
                        );
                    },
                });
            }
        );

        this.addActionSubtypeHandler(
            Actions.ViewInOtherWag,
            (action) => action.payload.tileId === this.tileId,
            null,
            (state, action, dispatch) => {
                const currMatch =
                    state.currQueryMatches[action.payload.queryIdx];
                const target =
                    urlJoin(
                        state.sources[action.payload.barIdx].viewInOtherWagUrl,
                        'search',
                        currMatch.word
                    ) +
                    `?pos=${List.map((v) => v.value, currMatch.pos).join(' ')}&lemma=${currMatch.lemma}`;
                window.location.href = target;
            }
        );
    }

    private isSupportedQueryMatch(cm: QueryMatch): boolean {
        if (testIsMultiWordMatch(cm) && !this.multiWordSupport) {
            return false;
        }
        return testIsDictMatch(cm);
    }

    private allSourcesToArgs(
        state: MergeCorpFreqModelState,
        queryMatch: QueryMatch
    ): Array<MQueryFreqArgs | null> {
        return List.map(
            (src) =>
                this.isSupportedQueryMatch(queryMatch)
                    ? this.stateToArgs(
                          src,
                          queryMatch,
                          state.lemmatizationLevel
                      )
                    : null,
            state.sources
        );
    }

    private stateToArgs(
        state: ModelSourceArgs,
        queryMatch: QueryMatch,
        lemmatizationLevel: LemmatizationLevel,
        subcname?: string
    ): MQueryFreqArgs {
        return {
            corpname: state.corpname,
            path: state.freqType === 'text-types' ? 'text-types' : 'freqs',
            queryArgs: {
                subcorpus: subcname ? subcname : state.subcname,
                q: queryMatchToCQL(
                    queryMatch,
                    state.posQueryGenerator,
                    lemmatizationLevel,
                    this.lemLevelSupport.bind(this),
                    state.corpname
                ),
                flimit: state.flimit,
                matchCase: '0',
                attr: state.fcrit,
            },
        };
    }

    private loadFreqs(
        state: MergeCorpFreqModelState,
        streaming: IDataStreaming,
        seDispatch: SEDispatcher
    ): void {
        const processedParts: { [queryIdx: number]: number } = {};
        let hasData = false;
        new Observable<[Array<MQueryFreqArgs>, { queryIdx: number }]>(
            (observer) => {
                try {
                    pipe(
                        state.currQueryMatches,
                        List.map((currMatch, queryIdx) =>
                            tuple(this.allSourcesToArgs(state, currMatch), {
                                queryIdx,
                            })
                        ),
                        List.forEach((args) => {
                            observer.next(args);
                        })
                    );
                    observer.complete();
                } catch (e) {
                    observer.error(e);
                }
            }
        )
            .pipe(
                mergeMap(([args, { queryIdx }]) =>
                    callWithExtraVal(
                        streaming,
                        this.freqApi,
                        this.tileId,
                        queryIdx,
                        args,
                        { queryIdx }
                    )
                ),
                concatMap(([resp, pass]) => {
                    const processed = processedParts[pass.queryIdx] || 0;
                    processedParts[pass.queryIdx] = List.size(resp);
                    return rxOf(
                        ...List.map(
                            (item, sourceIdx) => tuple(sourceIdx, item, pass),
                            resp
                        ).slice(processed)
                    );
                }),
                map(([sourceIdx, resp, pass]) =>
                    tuple(
                        sourceIdx,
                        {
                            ...resp,
                            freqs: pipe(
                                resp.freqs,
                                state.sources[sourceIdx].isSingleCategory
                                    ? List.foldl<DataRow, Array<DataRow>>(
                                          (acc, curr) => {
                                              const freq =
                                                  acc[0].freq + curr.freq;
                                              const base =
                                                  acc[0].base + curr.base;
                                              return [
                                                  {
                                                      word: curr.word, // here we assume, it will be replaced by a placeholder
                                                      freq,
                                                      base,
                                                      ipm:
                                                          (freq / base) *
                                                          1000000,
                                                  },
                                              ];
                                          },
                                          [
                                              {
                                                  word: '',
                                                  freq: 0,
                                                  base: 0,
                                                  ipm: 0,
                                              },
                                          ]
                                      )
                                    : (x) => x,
                                List.map((v, i) => ({
                                    ...v,
                                    sourceIdx,
                                    name: state.sources[sourceIdx]
                                        .valuePlaceholder
                                        ? this.appServices.importExternalMessage(
                                              state.sources[sourceIdx]
                                                  .valuePlaceholder
                                          )
                                        : `${v.word}`, // here we assume, that `.word` is unique
                                    backlink: null,
                                    uniqueColor: true, // TODO
                                }))
                            ),
                        },
                        pass
                    )
                ),
                tap(([sourceIdx, resp, pass]) => {
                    seDispatch<typeof Actions.PartialTileDataLoaded>({
                        name: Actions.PartialTileDataLoaded.name,
                        payload: {
                            tileId: this.tileId,
                            data: List.map(
                                (v) => ({
                                    ...v,
                                    viewInOtherWagUrl:
                                        state.sources[sourceIdx]
                                            .viewInOtherWagUrl,
                                }),
                                resp.freqs
                            ),
                            queryId: pass.queryIdx,
                            sourceIdx,
                        },
                    });
                })
            )
            .subscribe({
                next: ([, resp]) => {
                    hasData =
                        hasData || List.some((v) => v.freq > 0, resp.freqs);
                },
                complete: () => {
                    seDispatch<typeof Actions.TileDataLoaded>({
                        name: Actions.TileDataLoaded.name,
                        payload: {
                            tileId: this.tileId,
                            isEmpty: !hasData,
                        },
                    });
                },
                error: (error) => {
                    console.error(error);
                    seDispatch<typeof Actions.TileDataLoaded>({
                        name: Actions.TileDataLoaded.name,
                        payload: {
                            tileId: this.tileId,
                            isEmpty: true,
                        },
                        error,
                    });
                },
            });
    }
}
