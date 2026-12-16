/*
 * Copyright 2025 Tomas Machalek <tomas.machalek@gmail.com>
 * Copyright 2025 Institute of the Czech National Corpus,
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

import { HTTP, Ident, List, pipe, tuple } from 'cnc-tskit';
import {
    EMPTY,
    Observable,
    Subject,
    Subscription,
    throwError,
    TimeoutError,
} from 'rxjs';
import {
    catchError,
    concatMap,
    filter,
    first,
    map,
    scan,
    share,
    timeout,
} from 'rxjs/operators';
import { AjaxError, AjaxTimeoutError } from 'rxjs/ajax';
import { ajax$, encodeArgs } from './ajax.js';
import urlJoin from 'url-join';
import { APIReporting, UserConf } from '../conf/index.js';
import { DataStreamingCache } from './streamingCache.js';

/**
 * An event used by APIGuard to report an error of the whole stream.
 */
const STREAM_ERROR_EVENT = 'StreamError';

/**
 * How long we wait for APIGuard to create a data stream. Without a timeout,
 * a request stuck somewhere (e.g. in a proxy server) would leave all
 * the tiles loading forever.
 */
export const STREAM_CREATE_TIMEOUT_MS = 15000;

export class TileResponseError extends Error {
    status?: number;

    constructor(message: string, status?: number) {
        super(message);
        this.name = 'TileResponseError';
        this.status = status;
    }
}

/**
 * StreamCreateTimeoutError is thrown in case the data stream
 * cannot be created in time (see STREAM_CREATE_TIMEOUT_MS).
 */
export class StreamCreateTimeoutError extends TileResponseError {
    constructor() {
        super(
            `Failed to create data stream: timeout after ${STREAM_CREATE_TIMEOUT_MS} ms`,
            HTTP.Status.GatewayTimeout
        );
        this.name = 'StreamCreateTimeoutError';
    }
}

/**
 * Test whether an error was caused by API rate limiting (HTTP 429),
 * either reported via the data stream or by a direct API call.
 */
export function isTooManyRequestsError(err: unknown): boolean {
    return (
        (err instanceof TileResponseError || err instanceof AjaxError) &&
        err.status === HTTP.Status.TooManyRequests
    );
}

export interface TileRequest {
    tileId: number;

    /**
     * 0 or undefined for single mode and first query in the cmp mode, 1,2,... for other queries
     * in cmp mode.
     */
    queryIdx?: number;
    url: string;
    method: HTTP.Method;
    body: unknown;
    contentType: string;
    base64EncodeResult?: boolean;

    // Specifies whether the backend itself provides
    // EventSource stream. In such case, we must integrate
    // this stream into the main one.
    isEventSource?: boolean;

    // If true, the client-side cache is not used to resolve
    // the request (but a fresh response still replaces the cached one).
    // This is useful e.g. for APIs returning random data (a different
    // result is expected for the same request).
    skipCache?: boolean;
}

/**
 * OtherTileRequest is a pseudo-request which relies on other
 * tile's true request.
 */
interface OtherTileRequest {
    tileId: number;
    queryIdx?: number;
    otherTileId: number;
    otherTileQueryIdx?: number;
    contentType: string;
    base64EncodeResult?: boolean;
}

function isOtherTileRequest(
    t: TileRequest | OtherTileRequest
): t is OtherTileRequest {
    return typeof t['otherTileId'] === 'number';
}

function normalizeRequest<T extends TileRequest | OtherTileRequest>(req: T): T {
    if (isOtherTileRequest(req)) {
        return {
            ...req,
            queryIdx: typeof req.queryIdx === 'number' ? req.queryIdx : 0,
            otherQueryIdx:
                typeof req.otherTileQueryIdx === 'number'
                    ? req.otherTileQueryIdx
                    : 0,
        };
    }
    return {
        ...req,
        queryIdx: typeof req.queryIdx === 'number' ? req.queryIdx : 0,
    };
}

interface EventItem<T = unknown> {
    tileId: number;
    queryIdx: number;
    data: T;
    error?: string;
    status?: number;
}

export interface IDataStreaming {
    registerTileRequest<T>(
        entry: TileRequest | OtherTileRequest
    ): Observable<T>;

    cancel(): void;

    getId(): string;

    clone(): IDataStreaming;

    startNewSubgroup(
        mainTileId: number,
        ...dependentTiles: Array<number>
    ): IDataStreaming;

    getSubgroup(subgroupId: string): IDataStreaming;
}

export class EmptyDataStreaming implements IDataStreaming {
    registerTileRequest<T>(
        entry: TileRequest | OtherTileRequest
    ): Observable<T> {
        return EMPTY;
    }

    cancel(): void {
        // No active streaming to tear down in the empty implementation.
    }

    getId(): string {
        return 'empty';
    }

    startNewSubgroup(
        mainTileId: number,
        ...dependentTiles: Array<number>
    ): IDataStreaming {
        return undefined;
    }

    getSubgroup(subgroupId: string): IDataStreaming {
        return undefined;
    }

    clone(): IDataStreaming {
        return undefined;
    }
}

function tileKey(req: { tileId: number; queryIdx?: number }): string {
    return `${req.tileId}.${req.queryIdx}`;
}

/**
 * Converts a raw EventSource message data into an EventItem
 * according to the request's content type.
 */
/**
 * APIGuard reports any failed request as JSON {"error": string, "code": number}
 * (no matter what content type or encoding was requested). This function
 * detects such error in data of a non-JSON request.
 */
function decodeNonJSONError(
    req: TileRequest | OtherTileRequest,
    rawData: unknown
): EventItem | undefined {
    if (typeof rawData !== 'string' || !rawData.startsWith('{')) {
        return undefined;
    }
    try {
        const tmp = JSON.parse(rawData);
        if (typeof tmp?.error === 'string' && typeof tmp?.code === 'number') {
            return {
                data: undefined,
                error: tmp.error,
                status: tmp.code,
                tileId: req.tileId,
                queryIdx: req.queryIdx,
            };
        }
    } catch (e) {
        // not an error response
    }
    return undefined;
}

export function decodeEvent(
    req: TileRequest | OtherTileRequest,
    rawData: unknown
): EventItem {
    if (req.contentType !== 'application/json') {
        const errItem = decodeNonJSONError(req, rawData);
        if (errItem) {
            return errItem;
        }
    }
    if (req.contentType == 'application/json') {
        try {
            const tmp = JSON.parse(rawData as string);
            const error =
                !!tmp && tmp.hasOwnProperty('error') ? tmp.error : undefined;
            return {
                data: tmp,
                error,
                status:
                    !!tmp && tmp.hasOwnProperty('code') ? tmp.code : undefined,
                tileId: req.tileId,
                queryIdx: req.queryIdx,
            };
        } catch (e) {
            return {
                data: undefined,
                error: `Failed to process response for tile ${req.tileId}: ${e}`,
                tileId: req.tileId,
                queryIdx: req.queryIdx,
            };
        }
    } else if (req.base64EncodeResult && typeof rawData === 'string') {
        return {
            data: atob(rawData),
            tileId: req.tileId,
            queryIdx: req.queryIdx,
        };
    }
    return {
        data: rawData,
        tileId: req.tileId,
        queryIdx: req.queryIdx,
    };
}

interface DataStreamingArgs {
    id: string | null;
    tileIds: Array<string | number>;
    rootUrl: string | null;
    tilesReadyTimeoutSecs: number;
    userSession: UserConf | null;
    apiReporting: APIReporting | null;

    /**
     * A response cache shared among all the DataStreaming instances
     * of a session (clones, subgroups). If omitted (or null), responses
     * are not cached.
     */
    cache?: DataStreamingCache | null;
}

/**
 * DataStreaming serves as a controller for EventSource-based communication
 * between EventSource-capable server (APIGuard in case of the CNC) and individual
 * tiles who register themselves via registerTileRequest() method and wait
 * for their data.
 * The class is written in a way capable of handling fully asynchronous nature
 * of WaG tiles where each tile reacts to the current word data individually and
 * also individually processes its data.
 */
export class DataStreaming implements IDataStreaming {
    private readonly origTileIds: Array<string | number>;

    private readonly requestSubject: Subject<TileRequest | OtherTileRequest>;

    private readonly responseStream: Observable<EventItem>;

    private readonly eventSources: Set<EventSource>;

    private readonly subscriptions: Set<Subscription>;

    private readonly rootUrl: string | null;

    private readonly tilesReadyTimeoutSecs: number;

    private readonly tilesDataStreams: Map<string, DataStreaming>;

    private readonly id: string;

    private readonly userSession: UserConf;

    private readonly apiReporting: APIReporting;

    private readonly cache: DataStreamingCache | null;

    private isCancelled = false;

    static readonly ID_GLOBAL = '__global__';

    constructor({
        id,
        tileIds,
        rootUrl,
        tilesReadyTimeoutSecs,
        userSession,
        apiReporting,
        cache,
    }: DataStreamingArgs) {
        this.cache = cache ? cache : null;
        this.id = id ? id : DataStreaming.ID_GLOBAL;
        this.origTileIds = tileIds;
        this.userSession = userSession;
        this.rootUrl = rootUrl;
        this.apiReporting = apiReporting
            ? apiReporting
            : { headerName: undefined, headerValue: undefined };
        this.tilesReadyTimeoutSecs = tilesReadyTimeoutSecs;
        this.tilesDataStreams = new Map();
        this.requestSubject = new Subject<TileRequest | OtherTileRequest>();
        this.eventSources = new Set<EventSource>();
        this.subscriptions = new Set<Subscription>();
        this.responseStream =
            this.rootUrl && userSession && userSession.answerMode
                ? this.requestSubject.pipe(
                      scan(
                          (acc, value) => {
                              const key = `${value.tileId}.${value.queryIdx}`;
                              if (acc.get(key) === undefined) {
                                  acc.set(key, value);
                              }
                              return acc;
                          },
                          new Map(
                              pipe(
                                  tileIds,
                                  List.map<
                                      number | string,
                                      Array<
                                          [
                                              string,
                                              (
                                                  | TileRequest
                                                  | OtherTileRequest
                                                  | undefined
                                              ),
                                          ]
                                      >
                                  >((v) =>
                                      List.repeat(
                                          (i) => tuple(`${v}.${i}`, undefined),
                                          userSession
                                              ? List.size(userSession.queries)
                                              : 1
                                      )
                                  ),
                                  List.flatMap((x) => x)
                              )
                          )
                      ),
                      first((v) => {
                          for (const [key, value] of v) {
                              if (value === undefined) {
                                  return false;
                              }
                          }
                          return true;
                      }),
                      timeout(this.tilesReadyTimeoutSecs),
                      catchError((err) =>
                          throwError(() =>
                              err instanceof TimeoutError
                                  ? new TileResponseError(
                                        'Data stream not started: some of the tiles ' +
                                            `${tileIds.join(',')} did not register their requests in time`,
                                        HTTP.Status.InternalServerError
                                    )
                                  : err
                          )
                      ),
                      concatMap((tileReqMap) =>
                          this.processRequests(Array.from(tileReqMap.values()))
                      ),
                      share()
                  )
                : EMPTY;
        if (typeof window !== 'undefined') {
            const responseSub = this.responseStream.subscribe({
                error: (error) => {
                    console.log(
                        `response stream error for tile group ${tileIds.join(',')}: ${error}`
                    );
                },
            });
            this.subscriptions.add(responseSub);
        }
    }

    getId(): string {
        return this.id;
    }

    cancel(): void {
        if (this.isCancelled) {
            return;
        }
        this.isCancelled = true;
        this.requestSubject.complete();
        this.subscriptions.forEach((subscription) => {
            subscription.unsubscribe();
        });
        this.subscriptions.clear();
        this.eventSources.forEach((evtSrc) => {
            evtSrc.onerror = null;
            evtSrc.close();
        });
        this.eventSources.clear();
        this.tilesDataStreams.forEach((stream) => {
            stream.cancel();
        });
        this.tilesDataStreams.clear();
    }

    clone(): DataStreaming {
        return new DataStreaming({
            id: this.id,
            tileIds: this.origTileIds,
            rootUrl: this.rootUrl,
            tilesReadyTimeoutSecs: this.tilesReadyTimeoutSecs,
            userSession: this.userSession,
            apiReporting: this.apiReporting,
            cache: this.cache,
        });
    }

    /**
     * Creates a new DataStreaming instance with custom
     * group of tiles. This is mostly used for:
     *
     * 1) obtaining source info (single tile stream)
     * 2) updating independent tile's parameters (single tile stream)
     * 3) updating dependent tiles (typically - two tile stream)
     *
     * The stream, once created, starts to measure time
     * and handle possible timeout so it is important
     * not to call this too early (like during a model
     * instantiation).
     *
     * The method returns a unique identifier of the subgroup
     * and the caller should dispatch an action informing
     * that the group is ready so dependent tiles may react
     * accordingly (i.e. get the stream and register their requests).
     *
     * @param tiles
     * @returns
     */
    startNewSubgroup(
        mainTileId: number,
        ...dependentTiles: Array<number>
    ): DataStreaming {
        const groupId = Ident.puid();
        this.tilesDataStreams.set(
            groupId,
            new DataStreaming({
                id: groupId,
                tileIds: [mainTileId, ...dependentTiles],
                rootUrl: this.rootUrl,
                tilesReadyTimeoutSecs: this.tilesReadyTimeoutSecs,
                userSession: this.userSession,
                apiReporting: this.apiReporting,
                cache: this.cache,
            })
        );
        return this.tilesDataStreams.get(groupId);
    }

    /**
     * A dependent tile must use a data stream
     * group where its data source tile is the "main tile".
     *
     * In case the group is not found, the method throws
     * an exception.
     *
     * @param subgroupId is the ID of the group
     */
    getSubgroup(subgroupId: string): DataStreaming {
        const curr = this.tilesDataStreams.get(subgroupId);
        if (!curr) {
            throw new Error(
                `DataStreaming subgroup ${subgroupId} does not exist.`
            );
        }
        return curr;
    }

    private prepareTileRequest(entry: TileRequest): TileRequest {
        const updEntry = { ...entry };
        if (entry.body && entry.url) {
            if (updEntry.method === HTTP.Method.GET) {
                const tmp = updEntry.url.split('?');
                const encArgs = encodeArgs(entry.body);
                updEntry.url =
                    tmp.length === 1
                        ? updEntry.url + '?' + encArgs
                        : updEntry.url + '&' + encArgs;
                updEntry.body = '';
            } else if (updEntry.contentType === 'application/json') {
                updEntry.body = JSON.stringify(updEntry.body);
            } else {
                updEntry.body = encodeArgs(entry.body);
            }
        } else if (!entry.url) {
            updEntry.body = '';
        }
        return updEntry;
    }

    /**
     * Resolves a complete group of tile requests. Requests found in the cache
     * are replaced by empty requests (the server resolves them immediately with
     * an empty response) and their data are replayed from the cache instead.
     * If all the requests are cached, the server is not contacted at all.
     */
    private processRequests(
        requests: Array<TileRequest | OtherTileRequest>
    ): Observable<EventItem> {
        const cached = new Map<string, Array<unknown>>();
        let numRealRequests = 0;
        const serverRequests = List.map((req) => {
            if (isOtherTileRequest(req)) {
                return req;
            }
            numRealRequests++;
            const hit =
                this.cache && !req.skipCache ? this.cache.get(req) : undefined;
            if (hit) {
                cached.set(tileKey(req), hit);
                return { ...req, url: '', body: '' };
            }
            return req;
        }, requests);

        if (cached.size > 0 && cached.size === numRealRequests) {
            return this.replayCached(requests, cached);
        }
        return ajax$<{ id: string }>(
            HTTP.Method.PUT,
            this.rootUrl,
            { requests: serverRequests },
            {
                contentType: 'application/json',
                timeout: STREAM_CREATE_TIMEOUT_MS,
                headers: this.apiReporting.headerName
                    ? {
                          [this.apiReporting.headerName]:
                              this.apiReporting.headerValue,
                      }
                    : undefined,
            }
        ).pipe(
            catchError((err) => {
                if (err instanceof AjaxTimeoutError) {
                    throw new StreamCreateTimeoutError();
                }
                throw err;
            }),
            concatMap((resp) => this.openEventSource(requests, cached, resp.id))
        );
    }

    private emitCached(
        requests: Array<TileRequest | OtherTileRequest>,
        cached: Map<string, Array<unknown>>,
        emit: (item: EventItem) => void
    ): void {
        List.forEach((req) => {
            if (!isOtherTileRequest(req)) {
                List.forEach(
                    (rawData) => emit(decodeEvent(req, rawData)),
                    cached.get(tileKey(req)) || []
                );
            }
        }, requests);
    }

    private replayCached(
        requests: Array<TileRequest | OtherTileRequest>,
        cached: Map<string, Array<unknown>>
    ): Observable<EventItem> {
        return new Observable<EventItem>((observer) => {
            // We must emit asynchronously as the last tile which completed
            // the request group has not subscribed for its data yet.
            const timer = setTimeout(() => {
                if (!this.isCancelled) {
                    this.emitCached(requests, cached, (item) =>
                        observer.next(item)
                    );
                }
                observer.complete();
            }, 0);
            return () => {
                clearTimeout(timer);
            };
        });
    }

    private openEventSource(
        requests: Array<TileRequest | OtherTileRequest>,
        cached: Map<string, Array<unknown>>,
        streamId: string
    ): Observable<EventItem> {
        return new Observable<EventItem>((observer) => {
            if (this.isCancelled) {
                observer.complete();
                return;
            }
            const evtSrc = new EventSource(urlJoin(this.rootUrl, streamId));
            this.eventSources.add(evtSrc);
            const closeEventSource = () => {
                evtSrc.onerror = null;
                evtSrc.close();
                this.eventSources.delete(evtSrc);
            };
            const handleClose = () => {
                observer.complete();
                closeEventSource();
            };
            // raw data of fresh (non-cached) responses waiting to be cached
            const collected = new Map<
                string,
                { req: TileRequest; events: Array<unknown>; failed: boolean }
            >();

            // tiles which have already obtained some data (incl. errors)
            const answered = new Set<string>();

            // Report an error to all the tiles still waiting for their data.
            // This is used in case the whole stream fails.
            const failUnanswered = (error: string, status?: number) => {
                List.forEach((val) => {
                    const key = tileKey(val);
                    if (
                        isOtherTileRequest(val) ||
                        cached.has(key) ||
                        answered.has(key)
                    ) {
                        return;
                    }
                    answered.add(key);
                    const coll = collected.get(key);
                    if (coll) {
                        coll.failed = true;
                    }
                    observer.next({
                        data: undefined,
                        error,
                        status,
                        tileId: val.tileId,
                        queryIdx: val.queryIdx,
                    });
                }, requests);
            };

            this.emitCached(requests, cached, (item) => observer.next(item));

            List.forEach((val) => {
                const key = tileKey(val);
                if (cached.has(key)) {
                    // the server responds with an empty response here
                    return;
                }
                if (
                    this.cache &&
                    !isOtherTileRequest(val) &&
                    DataStreamingCache.isCacheable(val)
                ) {
                    collected.set(key, { req: val, events: [], failed: false });
                }
                evtSrc.addEventListener(`DataTile-${key}`, (evt) => {
                    answered.add(key);
                    const item = decodeEvent(val, evt.data);
                    const coll = collected.get(key);
                    if (coll) {
                        coll.events.push(evt.data);
                        coll.failed = coll.failed || !!item.error;
                    }
                    observer.next(item);
                });
            }, requests);

            evtSrc.addEventListener('close', () => {
                // the stream finished regularly so we can cache the responses
                collected.forEach(({ req, events, failed }) => {
                    if (!failed) {
                        this.cache.set(req, events);
                    }
                });
                handleClose();
            });
            // an error of the whole stream as reported by APIGuard
            evtSrc.addEventListener(STREAM_ERROR_EVENT, (evt) => {
                let error = 'Data stream failed';
                let status: number | undefined;
                try {
                    const tmp = JSON.parse((evt as MessageEvent).data);
                    error = typeof tmp?.error === 'string' ? tmp.error : error;
                    status = typeof tmp?.code === 'number' ? tmp.code : status;
                } catch (e) {
                    // keep the generic error
                }
                failUnanswered(error, status);
            });
            evtSrc.onerror = (v) => {
                console.error(v);
                // We never let EventSource reconnect automatically
                // as it would make APIGuard run all the requests again.
                failUnanswered('Data stream connection failed');
                handleClose();
            };
            return () => {
                handleClose();
            };
        });
    }

    registerTileRequest<T>(
        entry: TileRequest | OtherTileRequest
    ): Observable<T> {
        if (!this.rootUrl || this.isCancelled) {
            return EMPTY;
        }
        const normEntry = normalizeRequest(entry);
        this.requestSubject.next(
            isOtherTileRequest(normEntry)
                ? normEntry
                : this.prepareTileRequest(normEntry)
        );
        return this.responseStream.pipe(
            filter((response: EventItem<unknown>) => {
                if (isOtherTileRequest(normEntry)) {
                    return (
                        response.tileId === normEntry.otherTileId &&
                        response.queryIdx === normEntry.otherTileQueryIdx
                    );
                } else {
                    return (
                        response.tileId === normEntry.tileId &&
                        response.queryIdx === normEntry.queryIdx
                    );
                }
            }),
            map((response) => {
                if (response.error) {
                    throw new TileResponseError(
                        response.error,
                        response.status
                    );
                }
                return response.data as T;
            })
        );
    }
}

export class DataStreamingPreview implements IDataStreaming {
    cancel(): void {
        // Preview mode has no active EventSource subscription to tear down.
    }

    registerTileRequest<T>(
        entry: TileRequest | OtherTileRequest
    ): Observable<T> {
        if (isOtherTileRequest(entry)) {
            return EMPTY;
        }
        // we assume that the fake preview api URLs are always absolute
        const splitUrl = entry.url.split('/');
        const tileId = splitUrl[1].endsWith('2')
            ? splitUrl[1].substring(0, entry.url.length - 1)
            : splitUrl[1];
        return new Observable<T>((observer) => {
            import(
                /* webpackChunkName: "previewData" */ '../conf/previewData.js'
            ).then((module) => {
                const tileData = module.loadTileData(tileId, entry.queryIdx);
                if (tileData) {
                    observer.next(tileData as T);
                } else {
                    observer.error(
                        new Error(
                            `No preview data for tile ${tileId} and query index ${entry.queryIdx}`
                        )
                    );
                }
                observer.complete();
            });
        });
    }

    getId(): string {
        return 'mock';
    }

    startNewSubgroup(
        mainTileId: number,
        ...dependentTiles: Array<number>
    ): IDataStreaming {
        return this;
    }

    getSubgroup(subgroupId: string): IDataStreaming {
        return this;
    }

    clone(): IDataStreaming {
        return new DataStreamingPreview();
    }
}
