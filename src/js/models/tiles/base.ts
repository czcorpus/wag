/*
 * Copyright 2026 Tomas Machalek <tomas.machalek@gmail.com>
 * Copyright 2026 Department of Linguistics,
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

import {
    IActionQueue,
    IFullActionControl,
    INewStateReducer,
    SEDispatcher,
    StatefulModel,
    StatelessModel,
} from 'kombo';
import { IAppServices } from '../../appServices.js';
import { Actions } from '../actions.js';
import { LemmatizationLevel } from '../../query/index.js';
import { List } from 'cnc-tskit';
import { IDataStreaming } from '../../page/streaming.js';

function lemLevelSupport(
    conf: Array<LemmatizationLevel> | undefined,
    ll: LemmatizationLevel
): boolean {
    if (!conf || List.empty(conf)) {
        return true;
    }
    return List.findIndex((x) => x === ll, conf) > -1;
}

interface StatelessModelArgs<T> {
    dispatcher: IActionQueue;
    initState: T;
    tileId: number;
    dependentTiles: Array<number>;
    readDataFromTile?: number;
    appServices: IAppServices;
    lemLevelSupport: Array<LemmatizationLevel>;
    multiWordSupport: boolean;
}

/**
 * TileStatelessModel is a WaG-specific extension of
 * StatelessModel with some necessary and/or useful
 * properties required by tile logic. It also provides
 * a simpler way how to handle the main search action
 * (RequestQueryResponse) with DataStreaming already
 * properly prepared.
 */
export abstract class TileStatelessModel<
    T extends object,
> extends StatelessModel<T> {
    protected readonly tileId: number;

    protected readonly appServices: IAppServices;

    protected readonly dependentTiles: Array<number>;

    protected readonly readDataFromTile?: number;

    protected readonly supportedLemLevels: Array<LemmatizationLevel>;

    protected readonly multiWordSupport: boolean;

    constructor({
        dispatcher,
        initState,
        tileId,
        dependentTiles,
        readDataFromTile,
        appServices,
        lemLevelSupport,
        multiWordSupport,
    }: StatelessModelArgs<T>) {
        super(dispatcher, initState);
        this.tileId = tileId;
        this.dependentTiles = dependentTiles;
        this.readDataFromTile = readDataFromTile;
        this.appServices = appServices;
        this.supportedLemLevels = lemLevelSupport;
        this.multiWordSupport = multiWordSupport;
    }

    addSearchActionHandler(
        reducer: INewStateReducer<
            T,
            typeof Actions.RequestQueryResponse
        > | null,
        seProducer?: (
            state: T,
            action: typeof Actions.RequestQueryResponse,
            seDispatch: SEDispatcher,
            dataStream: IDataStreaming
        ) => void
    ) {
        this.addActionSubtypeHandler(
            Actions.RequestQueryResponse,
            (action) => this.isSearchActionForTile(action),
            reducer,
            (state, action, seDispatch) => {
                seProducer(
                    state,
                    action,
                    seDispatch,
                    this.getSearchDataStream(action)
                );
            }
        );
    }

    /**
     * Test whether the search action concerns the tile - i.e. either
     * a search for all tiles or a reload of the tile or of its source tile
     * (a dependent tile must be reloaded along with its source tile).
     */
    private isSearchActionForTile(
        action: typeof Actions.RequestQueryResponse
    ): boolean {
        const tileId = action.payload?.tileId;
        return (
            tileId === undefined ||
            tileId === this.tileId ||
            (!!action.payload?.subgroupId &&
                typeof this.readDataFromTile === 'number' &&
                tileId === this.readDataFromTile)
        );
    }

    private getSearchDataStream(
        action: typeof Actions.RequestQueryResponse
    ): IDataStreaming {
        if (action.payload?.tileId === undefined) {
            return this.appServices.dataStreaming();
        }
        if (action.payload.subgroupId) {
            return this.appServices
                .dataStreaming()
                .getSubgroup(action.payload.subgroupId);
        }
        return this.appServices
            .dataStreaming()
            .startNewSubgroup(this.tileId, ...this.dependentTiles);
    }

    lemLevelSupport(ll: LemmatizationLevel): boolean {
        return lemLevelSupport(this.supportedLemLevels, ll);
    }
}

interface StatefulModelArgs<T> {
    dispatcher: IFullActionControl;
    initState: T;
    tileId: number;
    dependentTiles: Array<number>;
    readDataFromTile?: number;
    appServices: IAppServices;
    lemLevelSupport: Array<LemmatizationLevel>;
    multiWordSupport: boolean;
}

/**
 * TileStatefulModel is a WaG-specific extension of
 * StatefulModel with some necessary and/or useful
 * properties required by tile logic. It also provides
 * a simpler way how to handle the main search action
 * (RequestQueryResponse) with DataStreaming already
 * properly prepared.
 */
export abstract class TileStatefulModel<
    T extends object,
> extends StatefulModel<T> {
    protected readonly tileId: number;

    protected readonly dependentTiles: Array<number>;

    protected readonly readDataFromTile?: number;

    protected readonly appServices: IAppServices;

    protected readonly supportedLemLevels: Array<LemmatizationLevel>;

    protected readonly multiWordSupport: boolean;

    constructor({
        dispatcher,
        initState,
        tileId,
        dependentTiles,
        readDataFromTile,
        appServices,
        lemLevelSupport,
        multiWordSupport,
    }: StatefulModelArgs<T>) {
        super(dispatcher, initState);
        this.tileId = tileId;
        this.dependentTiles = dependentTiles;
        this.readDataFromTile = readDataFromTile;
        this.appServices = appServices;
        this.supportedLemLevels = lemLevelSupport;
        this.multiWordSupport = multiWordSupport;
    }

    addSearchActionHandler(
        handler: (
            action: typeof Actions.RequestQueryResponse,
            dataStream: IDataStreaming
        ) => void
    ) {
        this.addActionSubtypeHandler(
            Actions.RequestQueryResponse,
            (action) => this.isSearchActionForTile(action),
            (action) => {
                handler(action, this.getSearchDataStream(action));
            }
        );
    }

    /**
     * Test whether the search action concerns the tile - i.e. either
     * a search for all tiles or a reload of the tile or of its source tile
     * (a dependent tile must be reloaded along with its source tile).
     */
    private isSearchActionForTile(
        action: typeof Actions.RequestQueryResponse
    ): boolean {
        const tileId = action.payload?.tileId;
        return (
            tileId === undefined ||
            tileId === this.tileId ||
            (!!action.payload?.subgroupId &&
                typeof this.readDataFromTile === 'number' &&
                tileId === this.readDataFromTile)
        );
    }

    private getSearchDataStream(
        action: typeof Actions.RequestQueryResponse
    ): IDataStreaming {
        if (action.payload?.tileId === undefined) {
            return this.appServices.dataStreaming();
        }
        if (action.payload.subgroupId) {
            return this.appServices
                .dataStreaming()
                .getSubgroup(action.payload.subgroupId);
        }
        return this.appServices
            .dataStreaming()
            .startNewSubgroup(this.tileId, ...this.dependentTiles);
    }

    lemLevelSupport(ll: LemmatizationLevel): boolean {
        return lemLevelSupport(this.supportedLemLevels, ll);
    }
}
