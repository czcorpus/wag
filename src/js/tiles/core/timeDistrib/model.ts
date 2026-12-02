/*
 * Copyright 2019 Tomas Machalek <tomas.machalek@gmail.com>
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
import { SEDispatcher, IActionDispatcher } from 'kombo';
import { Observable } from 'rxjs';
import { map, mergeMap, reduce, tap } from 'rxjs/operators';
import { Dict, Maths, pipe, List, tuple } from 'cnc-tskit';

import { IAppServices } from '../../../appServices.js';
import { Actions as GlobalActions } from '../../../models/actions.js';
import {
    DataItemWithWCI,
    SubchartID,
    DataLoadedPayload,
    CorpusResourceWithDesc,
} from './common.js';
import { Actions } from './common.js';
import {
    LemmatizationLevel,
    QueryMatch,
    testIsDictMatch,
    testIsMultiWordMatch,
} from '../../../query/index.js';
import { Backlink } from '../../../page/tile.js';
import { MainPosAttrValues } from '../../../conf/index.js';
import {
    isTimeDistribArgs,
    MergedTimeDistribArgs,
    MQueryTimeDistribStreamApi,
    TimeDistribArgs,
    TimeDistribResponse,
} from '../../../api/vendor/mquery/timeDistrib.js';
import { callWithExtraVal } from '../../../api/util.js';
import { queryMatchToCQL } from '../../../api/vendor/mquery/common.js';
import { SystemMessageType } from '../../../types.js';
import { IDataStreaming } from '../../../page/streaming.js';
import { CorpusInfoAPI } from '../../../api/vendor/mquery/corpusInfo.js';
import { PosQueryGeneratorType } from '../../../conf/common.js';
import { TileStatelessModel } from '../../../models/tiles/base.js';

export enum FreqFilterQuantity {
    ABS = 'abs',
    ABS_PERCENTILE = 'pabs',
    IPM = 'ipm',
    IPM_PERCENTILE = 'pipm',
}

export enum AlignType {
    RIGHT = 'right',
    LEFT = 'left',
}

export enum LoadingStatus {
    IDLE = 0,
    BUSY_LOADING_MAIN = 1,
    BUSY_LOADING_CMP = 2,
}

export interface TimeDistribModelState {
    corpora: Array<CorpusResourceWithDesc>;
    currQueryMatches: Array<QueryMatch>;
    error: string;
    alphaLevel: Maths.AlphaLevel;
    posQueryGenerator: PosQueryGeneratorType;
    supportsSublemma: boolean;
    lemmatizationLevel: LemmatizationLevel;
    mainPosAttr: MainPosAttrValues;
    isTweakMode: boolean;
    data: Array<Array<DataItemWithWCI>>;
    dataCmp: Array<DataItemWithWCI>;
    useAbsFreq: boolean;
    displayObserved: boolean;
    wordCmp: string;
    wordCmpInput: string;
    wordMainLabels: Array<string>; // a copy from mainform state used to attach a legend
    mainBacklinks: Array<Backlink>;
    cmpBacklink: Backlink;
    maxItems: number;
    refArea: [number, number];
    averagingYears: number;
    units: string;
    zoom: [number, number];
    loadingStatus: LoadingStatus;
    autobin: boolean;
}

const roundFloat = (v: number): number => Math.round(v * 100) / 100;

const calcIPM = (v: DataItemWithWCI, domainSize: number) =>
    Math.round((v.freq / domainSize) * 1e6 * 100) / 100;

interface DataFetchArgsOwn {
    wordMainLabel: string;
    targetId: SubchartID;
    queryIdx: number;
}

export interface TimeDistribModelArgs {
    dispatcher: IActionDispatcher;
    initState: TimeDistribModelState;
    tileId: number;
    api: MQueryTimeDistribStreamApi;
    infoApi: CorpusInfoAPI;
    appServices: IAppServices;
    dependentTiles: Array<number>;
    lemLevelSupport: Array<LemmatizationLevel>;
    multiWordSupport: boolean;
}

function dateToSortNumber(s: string): number {
    const coeff = [9, 5, 0];
    if (/^\d{4}-\d{2}(-\d{2})?$/.exec(s)) {
        return List.reduce<string, number>(
            (acc, v, i) => acc + (parseInt(v) << coeff[i]),
            0,
            s.split('-')
        );
    }
    if (!/^\d+$/.exec(s)) {
        console.warn(`Invalid datetime value ${s}`);
    }
    return parseInt(s);
}

/**
 *
 */
export class TimeDistribModel extends TileStatelessModel<TimeDistribModelState> {
    private readonly api: MQueryTimeDistribStreamApi;

    private readonly infoApi: CorpusInfoAPI;

    constructor({
        dispatcher,
        initState,
        tileId,
        api,
        infoApi,
        appServices,
        dependentTiles,
        lemLevelSupport,
        multiWordSupport,
    }: TimeDistribModelArgs) {
        super({
            dispatcher,
            initState,
            tileId,
            appServices,
            dependentTiles,
            lemLevelSupport,
            multiWordSupport,
        });
        this.api = api;
        this.infoApi = infoApi;

        this.addSearchActionHandler(
            (state, action) => {
                if (!!action.payload?.newQueryMatches) {
                    state.currQueryMatches = action.payload.newQueryMatches;
                }
                state.data = List.map((_) => [], state.currQueryMatches);
                state.mainBacklinks = List.map(
                    (_) => null,
                    state.currQueryMatches
                );
                state.dataCmp = [];
                state.cmpBacklink = null;
                state.loadingStatus = LoadingStatus.BUSY_LOADING_MAIN;
                state.error = null;
            },
            (state, action, dispatch, ds) => {
                this.loadData(state, ds, SubchartID.MAIN, dispatch);
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.TileDataLoaded,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.loadingStatus = LoadingStatus.IDLE;
                if (action.error) {
                    state.data = List.map((_) => [], state.currQueryMatches);
                    state.mainBacklinks = List.map(
                        (_) => null,
                        state.currQueryMatches
                    );
                    state.dataCmp = [];
                    state.cmpBacklink = null;
                    state.error = this.appServices.normalizeHttpApiError(
                        action.error
                    );
                }
            }
        );

        this.addActionSubtypeHandler(
            Actions.PartialTileDataLoaded,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                if (action.payload.data) {
                    state.data[action.payload.queryId] = this.mergeChunks(
                        action.payload.overwritePrevious
                            ? []
                            : state.data[action.payload.queryId],
                        action.payload.data,
                        state.alphaLevel
                    );
                    state.mainBacklinks[action.payload.queryId] =
                        this.api.getBacklink(action.payload.queryId);
                } else if (action.payload.dataCmp) {
                    state.dataCmp = this.mergeChunks(
                        action.payload.overwritePrevious ? [] : state.dataCmp,
                        action.payload.dataCmp,
                        state.alphaLevel
                    );
                    this.alignCmpDataWithPrimary(state);
                    state.cmpBacklink = this.api.getBacklink(0, 1);
                }
                if (action.payload.wordMainLabel) {
                    state.wordMainLabels[action.payload.queryId] =
                        action.payload.wordMainLabel;
                }
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.EnableTileTweakMode,
            (action) => action.payload.ident === this.tileId,
            (state, action) => {
                state.isTweakMode = true;
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.DisableTileTweakMode,
            (action) => action.payload.ident === this.tileId,
            (state, action) => {
                state.isTweakMode = false;
            }
        );

        this.addActionSubtypeHandler(
            Actions.ChangeUseAbsFreq,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.useAbsFreq = action.payload.value;
            }
        );

        this.addActionSubtypeHandler(
            Actions.ChangeDisplayObserved,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.displayObserved = action.payload.value;
            }
        );

        this.addActionSubtypeHandler(
            Actions.ChangeCmpWord,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.wordCmpInput = action.payload.value;
            }
        );

        this.addActionSubtypeHandler(
            Actions.SubmitCmpWord,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.loadingStatus = LoadingStatus.BUSY_LOADING_CMP;
                state.wordCmp = state.wordCmpInput.trim();
                state.dataCmp = [];
            },
            (state, action, dispatch) => {
                this.loadData(
                    state,
                    this.appServices
                        .dataStreaming()
                        .startNewSubgroup(this.tileId),
                    SubchartID.SECONDARY,
                    dispatch
                );
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.GetSourceInfo,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => state,
            (state, action, dispatch) => {
                this.infoApi
                    .call(
                        appServices
                            .dataStreaming()
                            .startNewSubgroup(this.tileId),
                        this.tileId,
                        0,
                        {
                            lang: appServices.getISO639UILang(),
                            corpname: action.payload.corpusId,
                        }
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
        );

        this.addActionSubtypeHandler(
            GlobalActions.FollowBacklink,
            (action) => action.payload.tileId === this.tileId,
            null,
            (state, action, dispatch) => {
                const blCorpIdx =
                    List.size(state.corpora) === 1
                        ? 0
                        : List.findIndex(
                              (v) => !!v.isBackLinked,
                              state.corpora
                          );
                if (blCorpIdx < 0) {
                    const err = new Error('no backlink defined');
                    dispatch(GlobalActions.BacklinkPreparationDone, err);
                    this.appServices.showMessage(SystemMessageType.ERROR, err);
                    return;
                }
                const args = this.stateToArgs(
                    { ...state, corpora: [state.corpora[blCorpIdx]] },
                    action.payload.backlink.subqueryId === 1
                );
                if (!isTimeDistribArgs(args)) {
                    const err = new Error(
                        'internal error - invalid backlink configuration'
                    );
                    dispatch(GlobalActions.BacklinkPreparationDone, err);
                    this.appServices.showMessage(SystemMessageType.ERROR, err);
                    return;
                }
                this.api.requestBacklink(args).subscribe({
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
            Actions.ZoomMouseLeave,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.refArea = [null, null];
            }
        );

        this.addActionSubtypeHandler(
            Actions.ZoomMouseDown,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.refArea = [action.payload.value, action.payload.value];
            }
        );

        this.addActionSubtypeHandler(
            Actions.ZoomMouseMove,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.refArea[1] = action.payload.value;
            }
        );

        this.addActionSubtypeHandler(
            Actions.ZoomMouseUp,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                if (state.refArea[1] !== state.refArea[0]) {
                    state.zoom =
                        state.refArea[1] > state.refArea[0]
                            ? [state.refArea[0], state.refArea[1]]
                            : [state.refArea[1], state.refArea[0]];
                }
                state.refArea = [null, null];
            }
        );

        this.addActionSubtypeHandler(
            Actions.ZoomReset,
            (action) => action.payload.tileId === this.tileId,
            (state, action) => {
                state.zoom = [null, null];
            }
        );

        this.addActionHandler<typeof Actions.ChangeTimeWindow>(
            Actions.ChangeTimeWindow.name,
            (state, action) => {
                if (action.payload.tileId === this.tileId) {
                    state.averagingYears = action.payload.value;
                }
            }
        );

        this.addActionHandler<typeof Actions.ChangeUnits>(
            Actions.ChangeUnits.name,
            (state, action) => {
                if (action.payload.tileId === this.tileId) {
                    state.units = action.payload.units;
                }
            }
        );
    }

    private mergeChunks(
        currData: Array<DataItemWithWCI>,
        newChunk: Array<DataItemWithWCI>,
        alphaLevel: Maths.AlphaLevel
    ): Array<DataItemWithWCI> {
        return pipe(
            newChunk,
            List.foldl<DataItemWithWCI, { [k: string]: DataItemWithWCI }>(
                (acc, curr) => {
                    if (acc[curr.datetime] !== undefined) {
                        const tmp = acc[curr.datetime];
                        tmp.freq += curr.freq;
                        tmp.datetime = curr.datetime;
                        tmp.norm += curr.norm;
                        tmp.ipm = calcIPM(tmp, tmp.norm);
                        const confInt = Maths.wilsonConfInterval(
                            tmp.freq,
                            tmp.norm,
                            alphaLevel
                        );
                        tmp.ipmInterval = [
                            roundFloat(confInt[0] * 1e6),
                            roundFloat(confInt[1] * 1e6),
                        ];
                        acc[tmp.datetime] = tmp;
                        return acc;
                    } else {
                        const confInt = Maths.wilsonConfInterval(
                            curr.freq,
                            curr.norm,
                            alphaLevel
                        );
                        acc[curr.datetime] = {
                            datetime: curr.datetime,
                            freq: curr.freq,
                            norm: curr.norm,
                            ipm: calcIPM(curr, curr.norm),
                            ipmInterval: [
                                roundFloat(confInt[0] * 1e6),
                                roundFloat(confInt[1] * 1e6),
                            ],
                        };
                        return acc;
                    }
                },
                Dict.fromEntries(
                    List.map(
                        (v) => [v.datetime, v] as [string, DataItemWithWCI],
                        currData
                    )
                )
            ),
            Dict.toEntries(),
            List.map(([, v]) => v),
            List.sortBy((x) => dateToSortNumber(x.datetime))
        );
    }

    private alignCmpDataWithPrimary(state: TimeDistribModelState) {
        const sortedPrimaryDatetimes = pipe(
            state.data[0], // works only for the single search
            List.groupBy((v) => v.datetime),
            List.map(([datetime]) => datetime),
            List.sortedBy((x) => dateToSortNumber(x))
        );

        // Assign each dataCmp item to the appropriate bucket
        const buckets: Array<Array<DataItemWithWCI>> =
            sortedPrimaryDatetimes.map(() => []);

        List.forEach((item) => {
            const itemDateNum = dateToSortNumber(item.datetime);
            let assignedBucket = -1;

            // Find the appropriate bucket for this item
            for (let i = 0; i < sortedPrimaryDatetimes.length; i++) {
                const bucketDateNum = dateToSortNumber(
                    sortedPrimaryDatetimes[i]
                );

                if (i === sortedPrimaryDatetimes.length - 1) {
                    // Last bucket: assign if >= this bucket's datetime
                    if (itemDateNum >= bucketDateNum) {
                        assignedBucket = i;
                    }
                } else {
                    const nextBucketDateNum = dateToSortNumber(
                        sortedPrimaryDatetimes[i + 1]
                    );
                    // Assign to bucket i if item falls between current and next bucket
                    if (
                        itemDateNum >= bucketDateNum &&
                        itemDateNum < nextBucketDateNum
                    ) {
                        assignedBucket = i;
                        break;
                    }
                }
            }

            if (assignedBucket >= 0) {
                buckets[assignedBucket].push(item);
            }
        }, state.dataCmp);

        // Merge items in each bucket and create the aligned dataCmp
        state.dataCmp = List.map((datetime, index) => {
            const bucketItems = buckets[index];

            if (bucketItems.length === 0) {
                // Empty bucket - create zero-frequency item
                return {
                    datetime,
                    freq: 0,
                    norm: 0,
                    ipm: 0,
                    ipmInterval: [0, 0] as [number, number],
                };
            }

            // Merge all items in this bucket
            const totalFreq = List.reduce(
                (sum, item) => sum + item.freq,
                0,
                bucketItems
            );
            const totalNorm = List.reduce(
                (sum, item) => sum + item.norm,
                0,
                bucketItems
            );

            const confInt = Maths.wilsonConfInterval(
                totalFreq,
                totalNorm,
                state.alphaLevel
            );
            const mergedItem: DataItemWithWCI = {
                datetime,
                freq: totalFreq,
                norm: totalNorm,
                ipm: 0,
                ipmInterval: [0, 0],
            };
            return {
                datetime,
                freq: totalFreq,
                norm: totalNorm,
                ipm: calcIPM(mergedItem, totalNorm),
                ipmInterval: [
                    roundFloat(confInt[0] * 1e6),
                    roundFloat(confInt[1] * 1e6),
                ] as [number, number],
            };
        }, sortedPrimaryDatetimes);
    }

    private getFreqs(
        state: TimeDistribModelState,
        response: Observable<[TimeDistribResponse, DataFetchArgsOwn]>,
        seDispatch: SEDispatcher
    ) {
        response
            .pipe(
                map(([resp, args]) => {
                    const dataFull = resp.data.map<DataItemWithWCI>((v) => ({
                        datetime: v.datetime,
                        freq: v.freq,
                        norm: v.norm,
                        ipm: -1,
                        ipmInterval: [-1, -1],
                    }));
                    let ans: DataLoadedPayload = {
                        tileId: this.tileId,
                        queryId: args.queryIdx,
                        overwritePrevious: resp.overwritePrevious,
                    };
                    if (args.targetId === SubchartID.MAIN) {
                        ans.data = dataFull;
                        ans.wordMainLabel = args.wordMainLabel;
                    } else if (args.targetId === SubchartID.SECONDARY) {
                        ans.dataCmp = dataFull;
                    }
                    return ans;
                }),
                tap((data) => {
                    seDispatch<typeof Actions.PartialTileDataLoaded>({
                        name: Actions.PartialTileDataLoaded.name,
                        payload: { ...data },
                    });
                }),
                reduce(
                    (acc, payload) =>
                        acc &&
                        (payload.dataCmp || payload.data || []).length === 0,
                    true
                )
            )
            .subscribe({
                next: (isEmpty) => {
                    seDispatch<typeof Actions.TileDataLoaded>({
                        name: Actions.TileDataLoaded.name,
                        payload: {
                            tileId: this.tileId,
                            isEmpty: isEmpty,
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

    private isSupportedQueryMatch(cm: QueryMatch): boolean {
        if (testIsMultiWordMatch(cm) && !this.multiWordSupport) {
            return false;
        }
        return testIsDictMatch(cm);
    }

    private loadData(
        state: TimeDistribModelState,
        streaming: IDataStreaming,
        targetId: SubchartID,
        dispatch: SEDispatcher
    ): void {
        const resp =
            targetId === SubchartID.MAIN
                ? new Observable<
                      [
                          TimeDistribArgs | MergedTimeDistribArgs,
                          {
                              wordMainLabel: string;
                              targetId: SubchartID;
                              queryIdx: number;
                          },
                      ]
                  >((observer) => {
                      try {
                          pipe(
                              state.currQueryMatches,
                              List.map((currMatch, queryIdx) =>
                                  tuple(
                                      this.isSupportedQueryMatch(currMatch)
                                          ? this.stateToArgs(state)
                                          : null,
                                      {
                                          wordMainLabel: currMatch.lemma,
                                          targetId,
                                          queryIdx,
                                      }
                                  )
                              ),
                              List.forEach((args) => observer.next(args))
                          );
                          observer.complete();
                      } catch (e) {
                          observer.error(e);
                      }
                  }).pipe(
                      mergeMap(([args, pass]) =>
                          callWithExtraVal(
                              streaming,
                              this.api,
                              this.tileId,
                              pass.queryIdx,
                              args,
                              pass
                          )
                      )
                  )
                : this.api
                      .loadSecondWord(
                          streaming,
                          this.tileId,
                          0,
                          this.stateToArgs(state, true)
                      )
                      .pipe(
                          map((resp) =>
                              tuple(resp, {
                                  wordMainLabel: state.wordCmp,
                                  targetId,
                                  queryIdx: 0,
                              })
                          )
                      );
        this.getFreqs(state, resp, dispatch);
    }

    private stateToArgs(
        state: TimeDistribModelState,
        cmp?: boolean
    ): TimeDistribArgs | MergedTimeDistribArgs {
        const queryMatch = List.head(state.currQueryMatches);

        if (List.size(state.corpora) === 1) {
            const conf = List.head(state.corpora);
            return {
                corpname: conf.corpname,
                q: cmp
                    ? `[word=="${state.wordCmp}"]` // TODO generate the query in a better way
                    : queryMatchToCQL(
                          queryMatch,
                          state.posQueryGenerator,
                          state.lemmatizationLevel,
                          this.lemLevelSupport.bind(this),
                          conf.corpname
                      ),
                subcorpName: conf.subcname,
                fromYear: conf.fromYear ? conf.fromYear + '' : undefined,
                toYear: conf.toYear ? conf.toYear + '' : undefined,
                fcrit: conf.fcrit,
                maxItems: state.maxItems,
                autobin: state.autobin ? '1' : '0',
            };
        } else {
            return {
                maxItems: state.maxItems,
                event: null, // TODO
                corpora: List.map(
                    (corp) => ({
                        corpname: corp.corpname,
                        q: cmp
                            ? `[word=="${state.wordCmp}"]` // TODO generate the query in a better way
                            : queryMatchToCQL(
                                  queryMatch,
                                  state.posQueryGenerator,
                                  state.lemmatizationLevel,
                                  this.lemLevelSupport.bind(this),
                                  corp.corpname
                              ),
                        attr: undefined, // TODO
                        fcrit: corp.fcrit,
                        flimit: corp.flimit,
                        fromYear: corp.fromYear,
                        toYear: corp.toYear,
                    }),
                    state.corpora
                ),
            };
        }
    }
}
