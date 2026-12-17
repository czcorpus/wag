/*
 * Copyright 2018 Tomas Machalek <tomas.machalek@gmail.com>
 * Copyright 2018 Institute of the Czech National Corpus,
 *                Faculty of Arts, Charles University
 *
 * .pipe()

 Licensed under the Apache License, Version 2.0 (the "License");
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
import { Observable } from 'rxjs';
import { mergeMap, tap, reduce, map } from 'rxjs/operators';
import { List, pipe, tuple } from 'cnc-tskit';

import { IAppServices } from '../../../appServices.js';
import {
    QueryType,
    QueryMatch,
    testIsDictMatch,
    LemmatizationLevel,
    testIsMultiWordMatch,
} from '../../../query/index.js';
import { Backlink } from '../../../page/tile.js';
import { Actions as GlobalActions } from '../../../models/actions.js';
import { Actions } from './actions.js';
import {
    AttrViewMode,
    ConcData,
    ConcResponse,
    createInitialLinesData,
    Line,
    MAX_CONTEXT_WIDTH,
    ViewMode,
} from '../../../api/vendor/mquery/concordance/common.js';
import {
    ConcApiArgs,
    MQueryConcApi,
} from '../../../api/vendor/mquery/concordance/index.js';
import { queryMatchToCQL } from '../../../api/vendor/mquery/common.js';
import { CollWithExamplesResponse } from '../colloc/common.js';
import { IDataStreaming } from '../../../page/streaming.js';
import { CorpusInfoAPI } from '../../../api/vendor/mquery/corpusInfo.js';
import { HTTPResponse as TranslatHTTPResponse } from '../translations/api.js';
import { PosQueryGeneratorType } from '../../../conf/common.js';
import { TileStatefulModel } from '../../../models/tiles/base.js';

export interface ConcordanceTileState {
    tileId: number;
    queries: Array<string>;
    currQueryMatches: Array<QueryMatch>;
    lemmatizationLevel: LemmatizationLevel;
    corpname: string;
    otherCorpname: string;
    subcname: string;
    subcDesc: string;
    pageSize: number;
    attr_vmode: AttrViewMode;
    viewMode: ViewMode;
    sentenceStruct: string;
    metadataAttrs: Array<{ value: string; label: string }>;
    attrs: Array<string>;
    posQueryGenerator: PosQueryGeneratorType;
    supportsSublemma: boolean;
    concordances: Array<ConcData>;
    visibleQueryIdx: number;
    isBusy: boolean;
    error: string | null;
    isTweakMode: boolean;
    isMobile: boolean;
    widthFract: number;
    kwicWindow: number;
    initialKwicWindow: number;
    backlinks: Array<Backlink>;
    disableViewModes: boolean;
    visibleMetadataLine: number;

    /**
     * If true, then the tile won't show
     * ipm and abs. freq. as we expect that
     * the tile just shows examples of a phenomenon
     * from a different tile
     * (e.g. coll => examples of coll words)
     */
    isExamplesMode: boolean;
}

export interface ConcordanceTileModelArgs {
    dispatcher: IFullActionControl;
    tileId: number;
    readDataFromTile: number | null;
    appServices: IAppServices;
    api: MQueryConcApi;
    infoApi?: CorpusInfoAPI;
    initState: ConcordanceTileState;
    queryType: QueryType;
    dependentTiles: Array<number>;
    lemLevelSupport: Array<LemmatizationLevel>;
    multiWordSupport: boolean;
}

export type SupportedForeignResponses =
    | CollWithExamplesResponse
    | ConcResponse
    | TranslatHTTPResponse;

function isCollWithExamplesResponse(
    v: SupportedForeignResponses
): v is CollWithExamplesResponse {
    return (
        !!v &&
        Array.isArray(v['colls']) &&
        v['resultType'] === 'collWithExamples'
    );
}

function isConcResponse(v: SupportedForeignResponses): v is ConcResponse {
    return !!v && v['resultType'] === 'conc';
}

function isTranslationResponse(
    v: SupportedForeignResponses
): v is TranslatHTTPResponse {
    return !!v && Array.isArray(v['lines']) && v['sum'] !== undefined;
}

function transformSupportedForeignResponse(
    resp: SupportedForeignResponses | null
): Array<Line> {
    if (!resp) {
        return [];
    } else if (isCollWithExamplesResponse(resp)) {
        return pipe(
            resp.colls,
            List.flatMap((x) => x.examples),
            List.map((ex) => ({
                ...ex,
                metadata: [],
            }))
        );
    } else if (isTranslationResponse(resp)) {
        return pipe(
            resp.lines,
            List.map((item) =>
                item.to.error
                    ? [
                          {
                              ref: '',
                              text: [
                                  {
                                      type: 'token' as 'token',
                                      word: `-- ${item.to.error} -- `,
                                      matchType: 'kwic' as 'kwic',
                                      strong: true,
                                      attrs: {},
                                  },
                              ],
                              interactionId: item.to.examples?.interactionId,
                              alignedText: [],
                              props: {},
                          } as Line,
                      ]
                    : List.map(
                          (text) => ({
                              ref: text.ref,
                              text: text?.text,
                              alignedText: text.alignedText,
                              props: text.props,
                              interactionId: item.to.examples?.interactionId,
                          }),
                          item.to.examples?.text || []
                      )
            ),
            List.flatMap((item) => item)
        );
    } else {
        throw new Error('unknown foreign response');
    }
}

/**
 *
 */
export class ConcordanceTileModel extends TileStatefulModel<ConcordanceTileState> {
    private readonly concApi: MQueryConcApi;

    private readonly queryType: QueryType;

    private readonly infoApi: CorpusInfoAPI | undefined;

    public static readonly CTX_SIZES = [8, 10, 18, 28];

    constructor({
        dispatcher,
        tileId,
        appServices,
        api,
        infoApi,
        initState,
        queryType,
        readDataFromTile,
        lemLevelSupport,
        dependentTiles,
        multiWordSupport,
    }: ConcordanceTileModelArgs) {
        super({
            dispatcher,
            initState,
            tileId,
            appServices,
            dependentTiles,
            lemLevelSupport,
            readDataFromTile,
            multiWordSupport,
        });
        this.concApi = api;
        this.infoApi = infoApi;
        this.queryType = queryType;

        this.addActionHandler(GlobalActions.SetScreenMode, (action) => {
            if (action.payload.isMobile !== this.state.isMobile) {
                this.changeState((state) => {
                    state.isMobile = action.payload.isMobile;
                    if (action.payload.isMobile) {
                        state.kwicWindow = ConcordanceTileModel.CTX_SIZES[0];
                    } else {
                        state.kwicWindow = state.initialKwicWindow;
                    }
                });
            }

            if (this.state.concordances.some((conc) => conc.lines.length > 0)) {
                const subgroup = this.appServices
                    .dataStreaming()
                    .startNewSubgroup(this.tileId);
                this.reloadData(subgroup, this.state.currQueryMatches);
            }
        });

        this.addActionSubtypeHandler(
            GlobalActions.EnableTileTweakMode,
            (action) => action.payload.ident === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.isTweakMode = true;
                });
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.DisableTileTweakMode,
            (action) => action.payload.ident === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.isTweakMode = false;
                });
            }
        );

        this.addSearchActionHandler((action, ds) => {
            this.changeState((state) => {
                if (!!action.payload?.newQueryMatches) {
                    state.currQueryMatches = action.payload.newQueryMatches;
                    state.queries = List.map(
                        (match) => match.word,
                        action.payload.newQueryMatches
                    );
                }
                state.concordances = createInitialLinesData(
                    state.currQueryMatches.length
                );
                state.backlinks = List.map((_) => null, state.currQueryMatches);
                state.isBusy = true;
                state.error = null;
            });
            this.reloadData(ds, this.state.currQueryMatches);
        });

        this.addActionSubtypeHandler(
            Actions.PartialTileDataLoaded,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                // note: error is handled via TileDataLoaded
                if (!action.error) {
                    this.changeState((state) => {
                        const numPages = state.isExamplesMode
                            ? action.payload.resp.lines.length / state.pageSize
                            : action.payload.resp.concSize / state.pageSize;
                        state.concordances[action.payload.queryIdx] = {
                            concSize: action.payload.resp.concSize,
                            ipm: action.payload.resp.ipm,
                            currPage:
                                state.concordances[action.payload.queryIdx]
                                    .loadPage,
                            loadPage:
                                state.concordances[action.payload.queryIdx]
                                    .loadPage,
                            numPages: Math.ceil(numPages),
                            queryIdx: action.payload.queryIdx,
                            lines: action.payload.resp.lines,
                        };
                        if (action.payload.resp.corpname) {
                            // this applies for foreign data conc.
                            state.corpname = action.payload.resp.corpname;
                        }
                        if (action.payload.resp.alignedCorpname) {
                            state.otherCorpname =
                                action.payload.resp.alignedCorpname;
                            state.viewMode = ViewMode.ALIGN;
                        }
                        if (
                            action.payload.isPlainConc &&
                            state.backlinks[action.payload.queryIdx] === null
                        ) {
                            state.backlinks[action.payload.queryIdx] =
                                this.concApi.getBacklink(
                                    action.payload.queryIdx
                                );
                        }
                    });
                }
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.TileDataLoaded,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.isBusy = false;
                    if (action.error) {
                        state.concordances = createInitialLinesData(
                            state.currQueryMatches.length
                        );
                        state.error = this.appServices.normalizeHttpApiError(
                            action.error
                        );
                        state.backlinks = List.map(
                            (_) => null,
                            state.currQueryMatches
                        );
                    } else {
                        if (state.isExamplesMode) {
                            state.concordances = List.map((conc) => {
                                conc.currPage = conc.loadPage;
                                return conc;
                            }, state.concordances);
                        }
                    }
                });
            }
        );

        this.addActionSubtypeHandler(
            Actions.LoadNextPage,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.isBusy = true;
                    state.error = null;
                    state.concordances[state.visibleQueryIdx].loadPage =
                        state.concordances[state.visibleQueryIdx].currPage + 1;
                });
                this.reloadData(
                    this.appServices
                        .dataStreaming()
                        .startNewSubgroup(this.tileId),
                    this.state.currQueryMatches
                );
            }
        );

        this.addActionSubtypeHandler(
            Actions.LoadPrevPage,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.isBusy = true;
                    state.error = null;
                    state.concordances[state.visibleQueryIdx].loadPage =
                        state.concordances[state.visibleQueryIdx].currPage - 1;
                });
                this.reloadData(
                    this.appServices
                        .dataStreaming()
                        .startNewSubgroup(this.tileId),
                    this.state.currQueryMatches
                );
            }
        );

        this.addActionSubtypeHandler(
            Actions.SetViewMode,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.isBusy = true;
                    state.error = null;
                    state.viewMode = action.payload.mode;
                });
                this.reloadData(
                    this.appServices
                        .dataStreaming()
                        .startNewSubgroup(this.tileId),
                    this.state.currQueryMatches
                );
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.TileSubgroupReady,
            (action) =>
                typeof this.readDataFromTile === 'number' &&
                this.readDataFromTile === action.payload.mainTileId,
            (action) => {
                const subgroup = this.appServices
                    .dataStreaming()
                    .getSubgroup(action.payload.subgroupId);
                this.reloadData(subgroup, this.state.currQueryMatches);
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.GetSourceInfo,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.infoApi
                    .call(
                        this.appServices
                            .dataStreaming()
                            .startNewSubgroup(this.tileId),
                        this.tileId,
                        0,
                        {
                            corpname: this.state.corpname,
                            lang: this.appServices.getISO639UILang(),
                        }
                    )
                    .subscribe({
                        next: (data) => {
                            this.dispatchSideEffect({
                                name: GlobalActions.GetSourceInfoDone.name,
                                payload: {
                                    tileId: this.readDataFromTile,
                                    data: data,
                                },
                            });
                        },
                        error: (err) => {
                            console.error(err);
                            this.dispatchSideEffect({
                                name: GlobalActions.GetSourceInfoDone.name,
                                error: err,
                                payload: {
                                    tileId: this.readDataFromTile,
                                },
                            });
                        },
                    });
            }
        );

        this.addActionSubtypeHandler(
            Actions.SetVisibleQuery,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.visibleQueryIdx = action.payload.queryIdx;
                });
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.TileAreaClicked,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.visibleMetadataLine = -1;
                });
            }
        );

        this.addActionSubtypeHandler(
            Actions.ShowLineMetadata,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.visibleMetadataLine = action.payload.idx;
                });
            }
        );

        this.addActionSubtypeHandler(
            Actions.HideLineMetadata,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                this.changeState((state) => {
                    state.visibleMetadataLine = -1;
                });
            }
        );

        this.addActionSubtypeHandler(
            GlobalActions.FollowBacklink,
            (action) => action.payload.tileId === this.tileId,
            (action) => {
                if (this.concApi instanceof MQueryConcApi) {
                    const url = this.concApi.requestBacklink(
                        this.stateToArgs(
                            this.state.currQueryMatches[
                                action.payload.backlink.queryId
                            ],
                            action.payload.backlink.queryId
                        )
                    );
                    window.open(url.toString(), '_blank');
                } else {
                    alert('TODO - not implemented yet');
                    // TODO
                }
            }
        );

        this.addActionHandler(GlobalActions.SubqItemHighlighted, (action) => {
            this.changeState((state) => {
                state.concordances[state.visibleQueryIdx].lines = pipe(
                    state.concordances[state.visibleQueryIdx].lines,
                    List.map((v) => ({
                        ...v,
                        highlighted:
                            v.interactionId === action.payload.interactionId,
                    }))
                );
            });
        });

        this.addActionHandler(GlobalActions.SubqItemDehighlighted, (action) => {
            this.changeState((state) => {
                state.concordances[state.visibleQueryIdx].lines = pipe(
                    state.concordances[state.visibleQueryIdx].lines,
                    List.map((v) => ({
                        ...v,
                        highlighted: false,
                    }))
                );
            });
        });
    }

    private isSupportedQueryMatch(cm: QueryMatch): boolean {
        if (testIsMultiWordMatch(cm) && !this.multiWordSupport) {
            return false;
        }
        return testIsDictMatch(cm);
    }

    private stateToArgs(
        queryMatch: QueryMatch | null,
        queryIdx: number
    ): ConcApiArgs {
        return {
            corpusName: this.state.corpname,
            q: queryMatchToCQL(
                queryMatch,
                this.state.posQueryGenerator,
                this.state.lemmatizationLevel,
                this.lemLevelSupport.bind(this),
                this.state.corpname
            ),
            rowsOffset:
                (this.state.concordances[queryIdx].loadPage - 1) *
                this.state.pageSize,
            maxRows: this.state.pageSize,
            contextWidth:
                this.state.viewMode === ViewMode.SENT
                    ? MAX_CONTEXT_WIDTH
                    : this.state.kwicWindow,
            contextStruct:
                this.state.viewMode === ViewMode.SENT
                    ? this.state.sentenceStruct
                    : undefined,
            queryIdx,
        };
    }

    private loadViaDefaultApi(
        streaming: IDataStreaming,
        queryMatches: Array<QueryMatch>
    ): Observable<[ConcResponse, number, boolean]> {
        return new Observable<[ConcApiArgs | null, number]>((observer) => {
            try {
                pipe(
                    queryMatches,
                    List.map((currMatch, queryIdx) =>
                        tuple(
                            this.isSupportedQueryMatch(currMatch)
                                ? this.stateToArgs(currMatch, queryIdx)
                                : null,
                            queryIdx
                        )
                    ),
                    List.forEach((v) => {
                        observer.next(v);
                    })
                );
                observer.complete();
            } catch (e) {
                observer.error(e);
            }
        }).pipe(
            mergeMap(([args, queryIdx]) =>
                this.appServices
                    .callAPI(
                        this.concApi,
                        streaming,
                        this.tileId,
                        queryIdx,
                        args
                    )
                    .pipe(
                        map(
                            ([resp, queryIdx]) =>
                                tuple(resp, queryIdx, true) as [
                                    ConcResponse,
                                    number,
                                    boolean,
                                ]
                        )
                    )
            )
        );
    }

    private reloadData(
        streaming: IDataStreaming,
        queryMatches: Array<QueryMatch>
    ): void {
        this.getDataFromStream(
            typeof this.readDataFromTile === 'number'
                ? streaming
                      .registerTileRequest<SupportedForeignResponses>({
                          tileId: this.tileId,
                          queryIdx: 0, // TODO
                          otherTileId: this.readDataFromTile,
                          otherTileQueryIdx: 0, // TODO
                          contentType: 'application/json',
                      })
                      .pipe(
                          map(
                              (resp) =>
                                  tuple(
                                      isConcResponse(resp)
                                          ? resp
                                          : {
                                                concSize: 0,
                                                ipm: 0,
                                                lines: transformSupportedForeignResponse(
                                                    resp
                                                ),
                                                corpname: isTranslationResponse(
                                                    resp
                                                )
                                                    ? resp.fromCorp
                                                    : isCollWithExamplesResponse(
                                                            resp
                                                        )
                                                      ? resp.corpname
                                                      : undefined,
                                                alignedCorpname:
                                                    isTranslationResponse(resp)
                                                        ? resp.toCorp
                                                        : undefined,
                                                resultType: 'conc' as 'conc',
                                            },
                                      0,
                                      isConcResponse(resp)
                                  ) // TODO upgrade once we support cmp
                          )
                      )
                : this.loadViaDefaultApi(streaming, queryMatches)
        );
    }

    private getDataFromStream(
        data: Observable<[ConcResponse, number, boolean]>
    ) {
        data.pipe(
            tap(([resp, queryIdx, isPlainConc]) => {
                this.dispatchSideEffect<typeof Actions.PartialTileDataLoaded>({
                    name: Actions.PartialTileDataLoaded.name,
                    payload: {
                        tileId: this.tileId,
                        queryIdx,
                        resp,
                        isPlainConc,
                    },
                });
            }),
            reduce(
                (acc, [resp]) => {
                    return {
                        isEmpty: acc.isEmpty && resp.lines.length === 0,
                    };
                },
                { isEmpty: true }
            )
        ).subscribe({
            next: (acc) => {
                this.dispatchSideEffect<typeof Actions.TileDataLoaded>({
                    name: Actions.TileDataLoaded.name,
                    payload: {
                        tileId: this.tileId,
                        isEmpty: acc.isEmpty,
                        corpusName: this.state.corpname,
                    },
                });
            },
            error: (err) => {
                this.dispatchSideEffect<typeof Actions.TileDataLoaded>({
                    name: Actions.TileDataLoaded.name,
                    error: err,
                    payload: {
                        tileId: this.tileId,
                        isEmpty: true,
                        corpusName: this.state.corpname,
                    },
                });
            },
        });
    }
}
