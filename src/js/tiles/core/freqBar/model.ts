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
import { IFullActionControl } from 'kombo';

import { IAppServices } from '../../../appServices.js';
import { Backlink } from '../../../page/tile.js';
import { Actions as GlobalActions } from '../../../models/actions.js';
import {
    LemmatizationLevel,
    QueryMatch,
    testIsDictMatch,
    testIsMultiWordMatch,
} from '../../../query/index.js';
import { queryMatchToCQL } from '../../../api/vendor/mquery/common.js';
import {
    DataRow,
    MQueryFreqArgs,
    MQueryFreqDistribAPI,
} from '../../../api/vendor/mquery/freqs.js';
import { SystemMessageType } from '../../../types.js';
import { mergeMap, Observable } from 'rxjs';
import { List, pipe, tuple } from 'cnc-tskit';
import { PosQueryGeneratorType } from '../../../conf/common.js';
import { TileStatefulModel } from '../../../models/tiles/base.js';

export interface FreqDataBlock {
    word: string;
    isReady: boolean;
    rows: Array<DataRow>;
}

export interface FreqBarModelState {
    currQueryMatches: Array<QueryMatch>;
    corpname: string;
    subcname: string | undefined;
    fcrit: string;
    tileBoxSize: [number, number];
    matchCase: boolean;
    label: string;
    freqType: 'tokens' | 'text-types';
    supportsSublemma: boolean;
    lemmatizationLevel: LemmatizationLevel;
    posQueryGenerator: PosQueryGeneratorType;
    flimit: number;
    fpage: number;
    fmaxitems?: number;
    concId?: string;
    freqData: Array<FreqDataBlock>;
    backlinks: Array<Backlink>;
    subqSyncPalette: boolean;
    isAltViewMode: boolean;
    isBusy: boolean;
    error: string;
    fixedChartHeight: number;
    pixelsPerCategory: number;
    hideCategories: Array<string>;
}

export interface FreqBarModelArgs {
    dispatcher: IFullActionControl;
    tileId: number;
    readDataFromTile: number | null;
    appServices: IAppServices;
    api: MQueryFreqDistribAPI;
    initState: FreqBarModelState;
    dependentTiles: Array<number>;
    lemLevelSupport: Array<LemmatizationLevel>;
    multiWordSupport: boolean;
}

export class FreqBarModel extends TileStatefulModel<FreqBarModelState> {
    readonly CHART_LABEL_MAX_LEN = 20;

    private readonly api: MQueryFreqDistribAPI;

    constructor({
        dispatcher,
        tileId,
        appServices,
        api,
        initState,
        dependentTiles,
        lemLevelSupport,
        multiWordSupport,
    }: FreqBarModelArgs) {
        super({
            dispatcher,
            initState,
            tileId,
            appServices,
            lemLevelSupport,
            dependentTiles,
            multiWordSupport,
        });
        this.api = api;

        this.addActionSubtypeHandler(
            GlobalActions.EnableAltViewMode,
            (action) => action.payload.ident === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.isAltViewMode = true;
                });
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.DisableAltViewMode,
            (action) => action.payload.ident === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.isAltViewMode = false;
                });
            }
        );

        this.addSearchActionHandler((action, ds) => {
            this.changeState((state) => {
                if (!!action.payload?.newQueryMatches) {
                    state.currQueryMatches = action.payload.newQueryMatches;
                    state.freqData = List.map(
                        (match) => ({
                            word: match.word,
                            isReady: false,
                            rows: [],
                        }),
                        action.payload.newQueryMatches
                    );
                }
                List.forEach((item) => {
                    item.isReady = false;
                }, state.freqData);
                state.isBusy = true;
                state.error = null;
            });

            new Observable<[MQueryFreqArgs, { queryIdx: number }]>(
                (observer) => {
                    try {
                        pipe(
                            this.state.currQueryMatches,
                            List.map((_, queryIdx) =>
                                tuple(this.stateToArgs(this.state, queryIdx), {
                                    queryIdx,
                                })
                            ),
                            List.forEach((args) => observer.next(args))
                        );
                        observer.complete();
                    } catch (e) {
                        observer.error(e);
                    }
                }
            )
                .pipe(
                    mergeMap(([args, pass]) =>
                        appServices.callAPIWithExtraVal(
                            this.api,
                            ds,
                            this.tileId,
                            pass.queryIdx,
                            args,
                            pass
                        )
                    )
                )
                .subscribe({
                    next: ([data, pass]) => {
                        this.changeState((state) => {
                            state.freqData[pass.queryIdx].rows = List.filter(
                                (row) =>
                                    List.findIndex(
                                        (c) => c === row.name,
                                        state.hideCategories
                                    ) === -1,
                                data.data
                            );
                            state.freqData[pass.queryIdx].isReady = true;
                            state.backlinks[pass.queryIdx] =
                                this.api.getBacklink(pass.queryIdx);
                        });
                    },
                    complete: () => {
                        this.changeState((state) => {
                            state.isBusy = false;
                        });
                    },
                    error: (error) => {
                        this.changeState((state) => {
                            state.freqData = List.map(
                                (match) => ({
                                    word: match.word,
                                    isReady: true,
                                    rows: [],
                                }),
                                state.currQueryMatches
                            );
                            state.backlinks = List.map(
                                (_) => null,
                                state.currQueryMatches
                            );
                            state.error =
                                this.appServices.normalizeHttpApiError(error);
                            state.isBusy = false;
                        });
                        this.appServices.showMessage(
                            SystemMessageType.ERROR,
                            error
                        );
                    },
                });
        });

        this.addActionSubtypeHandler(
            GlobalActions.GetSourceInfo,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.api
                    .getSourceDescription(
                        this.appServices
                            .dataStreaming()
                            .startNewSubgroup(this.tileId),
                        this.tileId,
                        this.appServices.getISO639UILang(),
                        this.state.corpname
                    )
                    .subscribe({
                        next: (data) => {
                            this.dispatchSideEffect({
                                name: GlobalActions.GetSourceInfoDone.name,
                                payload: {
                                    tileId: this.tileId,
                                    data: data,
                                },
                            });
                        },
                        error: (err) => {
                            console.error(err);
                            this.dispatchSideEffect({
                                name: GlobalActions.GetSourceInfoDone.name,
                                error: err,
                                paylod: {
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
            (action) => {
                const args = this.stateToArgs(
                    this.state,
                    action.payload.backlink.queryId
                );
                this.api.requestBacklink(args).subscribe({
                    next: (url) => {
                        dispatcher.dispatchSideEffect(
                            GlobalActions.BacklinkPreparationDone
                        );
                        window.open(url.toString(), '_blank');
                    },
                    error: (err) => {
                        dispatcher.dispatchSideEffect(
                            GlobalActions.BacklinkPreparationDone,
                            err
                        );
                        this.appServices.showMessage(
                            SystemMessageType.ERROR,
                            err
                        );
                    },
                });
            }
        );
    }

    private stateToArgs(
        state: FreqBarModelState,
        queryId: number
    ): MQueryFreqArgs | null {
        if (
            testIsMultiWordMatch(state.currQueryMatches[queryId]) &&
            !this.multiWordSupport
        ) {
            return null;
        }
        if (testIsDictMatch(state.currQueryMatches[queryId])) {
            return {
                corpname: this.state.corpname,
                path: this.state.freqType === 'tokens' ? 'freqs' : 'text-types',
                queryArgs: {
                    q: queryMatchToCQL(
                        state.currQueryMatches[queryId],
                        this.state.posQueryGenerator,
                        this.state.lemmatizationLevel,
                        this.lemLevelSupport.bind(this),
                        this.state.corpname
                    ),
                    subcorpus: '', // TODO
                    attr: this.state.fcrit,
                    matchCase: this.state.matchCase ? '1' : '0',
                    maxItems: this.state.fmaxitems,
                    flimit: this.state.flimit,
                },
            };
        }
        return null;
    }
}
