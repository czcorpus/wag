/*
 * Copyright 2019 Martin Zimandl <martin.zimandl@gmail.com>
 * Copyright 2019 Institute of the Czech National Corpus,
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
import { Observable, zip } from 'rxjs';
import { reduce, share, mergeMap } from 'rxjs/operators';
import { Dict, List, pipe, tuple } from 'cnc-tskit';

import { IAppServices } from '../../../appServices.js';
import { GeneralSingleCritFreqBarModelState } from '../../../models/tiles/freq.js';
import { Actions as GlobalActions } from '../../../models/actions.js';
import { Actions } from './actions.js';
import { DataApi, SystemMessageType } from '../../../types.js';
import { TooltipValues } from '../../../views/common/index.js';
import {
    LemmatizationLevel,
    QueryMatch,
    QueryType,
    testIsDictMatch,
    testIsMultiWordMatch,
} from '../../../query/index.js';
import { Backlink } from '../../../page/tile.js';
import {
    APIResponse,
    DataRow,
    MQueryFreqArgs,
    MQueryFreqDistribAPI,
} from '../../../api/vendor/mquery/freqs.js';
import { queryMatchToCQL } from '../../../api/vendor/mquery/common.js';
import { PosQueryGeneratorType } from '../../../conf/common.js';
import { TileStatelessModel } from '../../../models/tiles/base.js';

/*
oral2013:
"pohraničí české": "naCPO",
"středočeská": "naSTR",
"jihozápadočeská": "naJZC",
"severovýchodočeská": "naSVC",
"česko-moravská": "naCMO",
"středomoravská": "naSTM",
"pohraničí moravské": "naMPO",
"slezská": "naSLE",
"východomoravská": "naVYM"

??:
"české pohraničí": "naCPO",
"středočeská": "naSTR",
"jihozápadočeská": "naJZC",
"severovýchodočeská": "naSVC",
"českomoravská": "naCMO",
"středomoravská": "naSTM",
"pohraničí moravské a slezské": "naMPO",
"slezská": "naSLE",
"východomoravská": "naVYM"

ORAL_V1:
"středočeská": "naSTR",
"severovýchodočeská": "naSVC",
"středomoravská": "naSTM",
"pohraničí české": "naCPO",
"východomoravská": "naVYM",
"západočeská": "naZAC",
"jihočeská": "naJIC",
"slezská": "naSLE",
"česko-moravská": "naCMO",
"pohraničí moravské": "naMPO",
"zahraničí": "naFRG",
"neznámé": "naUNK"
*/

export interface GeoAreasModelState
    extends GeneralSingleCritFreqBarModelState<Array<DataRow>> {
    currQueryMatches: Array<QueryMatch>;
    areaCodeMapping: { [key: string]: string };
    tooltipArea: {
        tooltipX: number;
        tooltipY: number;
        caption: string;
        data: TooltipValues;
        multiWordMode: boolean;
    } | null;
    mapSVG: string;
    isAltViewMode: boolean;
    posQueryGenerator: PosQueryGeneratorType;
    supportsSublemma: boolean;
    lemmatizationLevel: LemmatizationLevel;
    frequencyDisplayLimit: number;
    backlinks: Array<Backlink>;
}

interface GeoAreasModelArgs {
    dispatcher: IActionQueue;
    tileId: number;
    appServices: IAppServices;
    freqApi: MQueryFreqDistribAPI;
    mapLoader: DataApi<string, string>;
    initState: GeoAreasModelState;
    queryType: QueryType;
    lemLevelSupport: Array<LemmatizationLevel>;
    multiWordSupport: boolean;
}

export class GeoAreasModel extends TileStatelessModel<GeoAreasModelState> {
    private readonly freqApi: MQueryFreqDistribAPI;

    private readonly mapLoader: DataApi<string, string>;

    private readonly queryType: QueryType;

    constructor({
        dispatcher,
        tileId,
        appServices,
        freqApi,
        mapLoader,
        initState,
        queryType,
        lemLevelSupport,
        multiWordSupport,
    }: GeoAreasModelArgs) {
        super({
            dispatcher,
            initState,
            tileId,
            appServices,
            dependentTiles: [],
            lemLevelSupport,
            multiWordSupport,
        });
        this.freqApi = freqApi;
        this.mapLoader = mapLoader;
        this.queryType = queryType;

        this.addSearchActionHandler(
            (state, action) => {
                if (!!action.payload?.newQueryMatches) {
                    state.currQueryMatches = action.payload.newQueryMatches;
                }
                state.data = List.map((_) => [], state.currQueryMatches);
                state.isBusy = true;
                state.backlinks = List.map((_) => null, state.currQueryMatches);
                state.error = null;
            },
            (state, action, dispatch, ds) => {
                const dataStream = new Observable<
                    [MQueryFreqArgs | null, number]
                >((observer) => {
                    try {
                        pipe(
                            state.currQueryMatches,
                            List.map((match, queryIdx) => {
                                return tuple(
                                    this.isSupportedQueryMatch(match)
                                        ? this.stateToArgs(state, queryIdx)
                                        : null,
                                    queryIdx
                                );
                            }),
                            List.forEach((args) => observer.next(args))
                        );
                        observer.complete();
                    } catch (e) {
                        observer.error(e);
                    }
                }).pipe(
                    mergeMap(([args, queryIdx]) =>
                        zip(
                            this.mapLoader.call(
                                ds,
                                this.tileId,
                                queryIdx,
                                'mapCzech.inline.svg'
                            ),
                            this.freqApi.call(ds, this.tileId, queryIdx, args)
                        )
                    ),
                    share()
                );
                this.handleLoad(dataStream, state, dispatch);
            }
        );

        this.addActionSubtypeHandler(
            Actions.PartialTileDataLoaded,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                if (action.error) {
                    state.data = state.currQueryMatches.map((_) => []);
                    state.backlinks = List.map(
                        (_) => null,
                        state.currQueryMatches
                    );
                    state.error = this.appServices.normalizeHttpApiError(
                        action.error
                    );
                } else if (action.payload.data.length === 0) {
                    state.data[action.payload.queryId] = [];
                } else {
                    state.data[action.payload.queryId] = action.payload.data;
                    state.backlinks[action.payload.queryId] =
                        this.freqApi.getBacklink(action.payload.queryId);
                }
                state.mapSVG = action.payload.mapSVG;
            }
        );

        this.addActionSubtypeHandler(
            Actions.TileDataLoaded,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.isBusy = false;
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.EnableAltViewMode,
            (action) => action.payload.ident === this.tileId,
            (state, action) => {
                state.isAltViewMode = true;
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.DisableAltViewMode,
            (action) => action.payload.ident === this.tileId,
            (state, action) => {
                state.isAltViewMode = false;
            }
        );

        this.addActionSubtypeHandler(
            Actions.ShowAreaTooltip,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                let tooltipData, tooltipCaption;
                if (this.queryType === 'single') {
                    const data = action.payload.areaData[0];
                    tooltipCaption = action.payload.areaName;
                    tooltipData =
                        action.payload.areaData === null ||
                        data.freq < state.frequencyDisplayLimit
                            ? {
                                  [this.appServices.translate(
                                      'geolocations__single_tooltip_rel_freq'
                                  )]: [
                                      {
                                          value: this.appServices.translate(
                                              'geolocations__not_enough_data'
                                          ),
                                      },
                                  ],
                                  [this.appServices.translate(
                                      'geolocations__single_tooltip_abs_freq'
                                  )]: [
                                      {
                                          value: data
                                              ? data.freq
                                              : this.appServices.translate(
                                                    'geolocations__not_enough_data'
                                                ),
                                      },
                                  ],
                              }
                            : {
                                  [this.appServices.translate(
                                      'geolocations__single_tooltip_rel_freq'
                                  )]: [{ value: data.ipm }],
                                  [this.appServices.translate(
                                      'geolocations__single_tooltip_abs_freq'
                                  )]: [{ value: data.freq }],
                              };
                } else {
                    tooltipCaption =
                        action.payload.areaName +
                        (action.payload.areaData === null
                            ? ''
                            : ` (${this.appServices.formatNumber(action.payload.areaIpmNorm, 1)} ipm)`);
                    tooltipData =
                        action.payload.areaData === null
                            ? {
                                  [appServices.translate(
                                      'geolocations__not_enough_data'
                                  )]: [{ value: '' }],
                              }
                            : Dict.fromEntries(
                                  List.map((lemma, index) => {
                                      const areaData =
                                          action.payload.areaData.find(
                                              (item) => item.target === index
                                          );
                                      return [
                                          lemma.word,
                                          areaData
                                              ? [
                                                    {
                                                        value:
                                                            (100 *
                                                                areaData.ipm) /
                                                            action.payload
                                                                .areaIpmNorm,
                                                        unit: '%',
                                                    },
                                                    {
                                                        value: areaData.ipm,
                                                        unit: `ipm, ${appServices.translate('global__frequency')}`,
                                                    },
                                                    { value: areaData.freq },
                                                ]
                                              : [
                                                    { value: 0, unit: '%' },
                                                    {
                                                        value: 0,
                                                        unit: `ipm, ${appServices.translate('global__frequency')}`,
                                                    },
                                                    { value: 0 },
                                                ],
                                      ];
                                  }, state.currQueryMatches)
                              );
                }

                state.tooltipArea = {
                    tooltipX: action.payload.tooltipX,
                    tooltipY: action.payload.tooltipY,
                    caption: tooltipCaption,
                    data: tooltipData,
                    multiWordMode:
                        this.queryType === 'cmp' &&
                        action.payload.areaData !== null,
                };
            }
        );

        this.addActionSubtypeHandler(
            Actions.HideAreaTooltip,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.tooltipArea = null;
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.GetSourceInfo,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {},
            (state, action, dispatch) => {
                this.freqApi
                    .getSourceDescription(
                        this.appServices
                            .dataStreaming()
                            .startNewSubgroup(this.tileId),
                        this.tileId,
                        this.appServices.getISO639UILang(),
                        state.corpname
                    )
                    .subscribe({
                        next: (data) => {
                            dispatch<typeof GlobalActions.GetSourceInfoDone>({
                                name: GlobalActions.GetSourceInfoDone.name,
                                payload: {
                                    data,
                                },
                            });
                        },
                        error: (error) => {
                            console.error(error);
                            dispatch<typeof GlobalActions.GetSourceInfoDone>({
                                name: GlobalActions.GetSourceInfoDone.name,
                                error,
                            });
                        },
                    });
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.FollowBacklink,
            (action) => action.payload.tileId === this.tileId,
            null,
            (state, action, dispatch) => {
                const args = this.stateToArgs(
                    state,
                    action.payload.backlink.queryId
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
    }

    private isSupportedQueryMatch(cm: QueryMatch): boolean {
        if (testIsMultiWordMatch(cm) && !this.multiWordSupport) {
            return false;
        }
        return testIsDictMatch(cm);
    }

    private handleLoad(
        streaming: Observable<[string, APIResponse]>,
        state: GeoAreasModelState,
        dispatch: SEDispatcher
    ): void {
        streaming.subscribe({
            next: ([mapSVG, resp]) => {
                dispatch<typeof Actions.PartialTileDataLoaded>({
                    name: Actions.PartialTileDataLoaded.name,
                    payload: {
                        tileId: this.tileId,
                        mapSVG,
                        data: resp.data,
                        queryId: resp.queryIdx,
                    },
                });
            },
            error: (error) => {
                dispatch<typeof Actions.PartialTileDataLoaded>({
                    name: Actions.PartialTileDataLoaded.name,
                    payload: {
                        tileId: this.tileId,
                        mapSVG: null,
                        data: null,
                        queryId: null,
                    },
                    error: error,
                });
            },
        });

        streaming
            .pipe(
                reduce<[string, APIResponse], { hasData: boolean }>(
                    (acc, [_, resp]) => {
                        acc.hasData =
                            acc.hasData ||
                            (resp.data &&
                                resp.data.length > 0 &&
                                List.some((x) => x.freq !== 0, resp.data));
                        return acc;
                    },
                    { hasData: false }
                )
            )
            .subscribe({
                next: (acc) =>
                    dispatch<typeof Actions.TileDataLoaded>({
                        name: Actions.TileDataLoaded.name,
                        payload: {
                            tileId: this.tileId,
                            isEmpty: !acc.hasData,
                            corpusName: state.corpname,
                        },
                    }),
                error: (error) =>
                    // the error message itself is set by the subscription above
                    dispatch<typeof Actions.TileDataLoaded>({
                        name: Actions.TileDataLoaded.name,
                        payload: {
                            tileId: this.tileId,
                            isEmpty: true,
                            corpusName: state.corpname,
                        },
                        error,
                    }),
            });
    }

    private stateToArgs(
        state: GeoAreasModelState,
        queryId: number,
        subcname?: string
    ): MQueryFreqArgs {
        return {
            corpname: state.corpname,
            path: state.freqType === 'text-types' ? 'text-types' : 'freqs',
            queryArgs: {
                subcorpus: subcname ? subcname : state.subcname,
                q: queryMatchToCQL(
                    state.currQueryMatches[queryId],
                    state.posQueryGenerator,
                    state.lemmatizationLevel,
                    this.lemLevelSupport.bind(this),
                    state.corpname
                ),
                flimit: state.flimit,
                matchCase: '0',
                attr: state.fcrit,
            },
        };
    }
}
