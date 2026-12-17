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
import { Action } from 'kombo';

import { SystemMessageType, SourceDetails } from '../types.js';
import { QueryMatch, QueryType } from '../query/index.js';
import { Backlink } from '../page/tile.js';

export class Actions {
    static RequestQueryResponse: Action<{
        focusedTile?: string;

        /**
         * If defined, we assume the action is actually tile reload.
         */
        tileId?: number;

        /**
         * In case of a tile reload, this is a prepared data stream
         * subgroup shared by the reloaded tile and its dependent tiles
         * (i.e. tiles reading data from the reloaded tile). The dependent
         * tiles reload along with their source tile.
         */
        subgroupId?: string;

        /**
         * In case of a tile reload, all the tiles to be reloaded
         * (i.e. the reloaded tile and its dependent tiles).
         */
        reloadedTileIds?: Array<number>;

        newQueryMatches?: Array<QueryMatch>;
    }> = {
        name: 'MAIN_REQUEST_QUERY_RESPONSE',
    };

    static UpdateQueryMatches: Action<{
        newQueryMatches?: Array<QueryMatch>;
    }> = {
        name: 'MAIN_UPDATE_QUERY_MATCHES',
    };

    static isUpdateQueryMatches(
        action: Action
    ): action is typeof Actions.UpdateQueryMatches {
        return action.name === Actions.UpdateQueryMatches.name;
    }

    static RetryTileLoad: Action<{
        tileId: number;
    }> = {
        name: 'MAIN_RETRY_TILE_LOAD',
    };

    static TileSubgroupReady: Action<{
        mainTileId: number;
        subgroupId: string;
    }> = {
        name: 'MAIN_TILE_SUBGROUP_READY',
    };

    static isTileSubgroupReady(
        a: Action
    ): a is typeof Actions.TileSubgroupReady {
        return (
            a.name === Actions.TileSubgroupReady.name &&
            typeof a.payload['mainTileId'] === 'number' &&
            typeof a.payload['subgroupId'] === 'string'
        );
    }

    static SetEmptyResult: Action<{
        error: [number, string];
    }> = {
        name: 'MAIN_SET_EMPTY_RESULT',
    };

    static TileDataLoaded: Action<{
        tileId: number;
        isEmpty: boolean;
        canBeAmbiguousResult?: boolean;
    }> = {
        name: 'MAIN_TILE_DATA_LOADED',
    };

    static isTileDataLoaded(a: Action): a is typeof Actions.TileDataLoaded {
        return (
            a.name === Actions.TileDataLoaded.name &&
            typeof a.payload['tileId'] === 'number' &&
            typeof a.payload['isEmpty'] === 'boolean' &&
            (a.payload['canBeAmbiguousResult'] === undefined ||
                typeof a.payload['canBeAmbiguousResult'] === 'boolean')
        );
    }

    static TilePartialDataLoaded: Action<{
        tileId: number;
    }> = {
        name: 'MAIN_TILE_PARTIAL_DATA_LOADED',
    };

    static ChangeQueryInput: Action<{
        value: string;
        queryIdx: number;
    }> = {
        name: 'MAIN_CHANGE_QUERY_INPUT',
    };

    static ChangeCurrQueryMatch: Action<{
        queryIdx: number;
        matchId: string;
        softReload?: boolean;
    }> = {
        name: 'MAIN_CHANGE_CURR_QUERY_MATCH',
    };

    static ChangeTranslatLanguage: Action<{
        lang: string;
    }> = {
        name: 'MAIN_CHANGE_TRANSLAT_LANGUAGE',
    };

    static ChangeQueryType: Action<{
        queryType: QueryType;
        closingQueryIdx?: number;
    }> = {
        name: 'MAIN_CHANGE_QUERY_TYPE',
    };

    static SetExactFormSearch: Action<{
        value: boolean;
    }> = {
        name: 'MAIN_SET_EXACT_FORM_SEARCH',
    };

    static ToggleMobileMenu: Action<{}> = {
        name: 'MAIN_TOGGLE_MOBILE_MENU',
    };

    static SetScreenMode: Action<{
        isMobile: boolean;
        innerWidth: number;
        innerHeight: number;
    }> = {
        name: 'MAIN_SET_SCREEN_MODE',
    };

    static AddSystemMessage: Action<{
        ident: string;
        type: SystemMessageType;
        text: string;
        ttl: number;
    }> = {
        name: 'MAIN_ADD_SYSTEM_MESSAGE',
    };

    static RemoveSystemMessage: Action<{
        ident: string;
    }> = {
        name: 'MAIN_REMOVE_SYSTEM_MESSAGE',
    };

    static SubmitQuery: Action<{}> = {
        name: 'MAIN_SUBMIT_QUERY',
    };

    static SwitchToLemmaAndSubmitQuery: Action<{}> = {
        name: 'MAIN_SWITCH_TO_LEMMA_AND_SUBMIT_QUERY',
    };

    static EnableAltViewMode: Action<{
        ident: number;
    }> = {
        name: 'MAIN_ENABLE_ALT_VIEW_MODE',
    };

    static DisableAltViewMode: Action<{
        ident: number;
    }> = {
        name: 'MAIN_DISABLE_ALT_VIEW_MODE',
    };

    static EnableTileTweakMode: Action<{
        ident: number;
    }> = {
        name: 'MAIN_ENABLE_TILE_TWEAK_MODE',
    };

    static DisableTileTweakMode: Action<{
        ident: number;
    }> = {
        name: 'MAIN_DISABLE_TILE_TWEAK_MODE',
    };

    static OverwriteTileLabel: Action<{
        tileId: number;
        value: string;
    }> = {
        name: 'MAIN_OVERWRITE_TILE_LABEL',
    };

    static GetSourceInfo: Action<{
        tileId: number;
        corpusId: string;
        subcorpusId?: string;
    }> = {
        name: 'MAIN_GET_SOURCE_INFO',
    };

    static FollowBacklink: Action<{
        tileId: number;
        backlink: Backlink;
    }> = {
        name: 'MAIN_FOLLOW_BACKLINK',
    };

    static BacklinkPreparationDone: Action<{
        tileId: number;
        message: string;
    }> = {
        name: 'MAIN_BACKLINK_PREPARATION_DONE',
    };

    static CloseSourceInfo: Action<{}> = {
        name: 'MAIN_CLOSE_SOURCE_INFO',
    };

    static GetSourceInfoDone: Action<{
        data: SourceDetails;
    }> = {
        name: 'MAIN_GET_SOURCE_INFO_DONE',
    };

    static ToggleGroupVisibility: Action<{
        groupIdx: number;
    }> = {
        name: 'MAIN_TOGGLE_GROUP_VISIBILITY',
    };

    static OpenGroupAndHighlightTile: Action<{
        groupIdx: number;
        tileId: number;
    }> = {
        name: 'MAIN_OPEN_GROUP_AND_FOCUS_TILE',
    };

    static HighlightTile: Action<{
        tileId: number;
    }> = {
        name: 'MAIN_HIGHLIGHT_TILE',
    };

    static DehighlightTile: Action<{
        tileId: number;
    }> = {
        name: 'MAIN_DEHIGHLIGHT_TILE',
    };

    static ShowGroupHelp: Action<{
        groupIdx: number;
        url: string;
    }> = {
        name: 'MAIN_SHOW_GROUP_HELP',
    };

    static ShowGroupHelpDone: Action<{
        groupIdx: number;
        html: string;
    }> = {
        name: 'MAIN_SHOW_GROUP_HELP_DONE',
    };

    static HideGroupHelp: Action<{}> = {
        name: 'MAIN_HIDE_GROUP_HELP',
    };

    static ShowTileHelp: Action<{
        tileId: number;
    }> = {
        name: 'MAIN_SHOW_TILE_HELP',
    };

    static HideTileHelp: Action<{
        tileId: number;
    }> = {
        name: 'MAIN_HIDE_TILE_HELP',
    };

    static LoadTileHelpDone: Action<{
        tileId: number;
        html: string;
    }> = {
        name: 'MAIN_LOAD_TILE_HELP_DONE',
    };

    static SubqItemHighlighted: Action<{
        interactionId: string;
        text: string;
    }> = {
        name: 'MAIN_SUBQ_ITEM_HIGHLIGHTED',
    };

    static SubqItemDehighlighted: Action<{
        interactionId: string;
    }> = {
        name: 'MAIN_SUBQ_ITEM_DEHIGHLIGHTED',
    };

    static TileAreaClicked: Action<{
        tileId: number;
    }> = {
        name: 'MAIN_TILE_AREA_CLICKED',
    };

    static ShowAmbiguousResultHelp: Action<{}> = {
        name: 'MAIN_SHOW_AMBIGUOUS_TILE_HELP',
    };

    static HideAmbiguousResultHelp: Action<{}> = {
        name: 'MAIN_HIDE_AMBIGUOUS_TILE_HELP',
    };

    static AddCmpQueryInput: Action<{}> = {
        name: 'MAIN_ADD_CMP_QUERY_INPUT',
    };

    static RemoveCmpQueryInput: Action<{
        queryIdx: number;
    }> = {
        name: 'MAIN_REMOVE_CMP_QUERY_INPUT',
    };

    static ShowQueryMatchModal: Action<{}> = {
        name: 'MAIN_SHOW_QUERY_MATCH_MODAL',
    };

    static HideQueryMatchModal: Action<{}> = {
        name: 'MAIN_HIDE_QUERY_MATCH_MODAL',
    };

    static SelectModalQueryMatch: Action<{
        queryIdx: number;
        variantIdx: number;
    }> = {
        name: 'MAIN_SELECT_MODAL_QUERY_MATCH',
    };

    static ApplyModalQueryMatchSelection: Action<{}> = {
        name: 'MAIN_APPLY_MODAL_QUERY_MATCH_SELECTION',
    };

    static SetColorTheme: Action<{
        ident: string;
    }> = {
        name: 'MAIN_SET_COLOR_THEME',
    };

    static SaveSVGFigure: Action<{
        tileId: number;
    }> = {
        name: 'MAIN_SAVE_SVG_FIGURE',
    };

    static AboutAppLinkClicked: Action<{
        label: string;
        body: string;
    }> = {
        name: 'MAIN_ABOUT_APP_LINK_CLICKED',
    };

    static AboutAppInfoClosed: Action<{}> = {
        name: 'MAIN_ABOUT_APP_INFO_CLOSED',
    };

    static LoadHomepageWordCloud: Action<{}> = {
        name: 'MAIN_LOAD_HOMEPAGE_WORD_CLOUD',
    };

    static LoadHomepageWordCloudDone: Action<{
        data: Array<{ value: string; score: number }>;
    }> = {
        name: 'MAIN_LOAD_HOMEPAGE_WORD_CLOUD_DONE',
    };

    static ExtendIndex: Action<{
        extend: boolean;
    }> = {
        name: 'MAIN_EXTEND_INDEX',
    };

    static SetLemmaOnlyHelpVisibility: Action<{
        visible: boolean;
    }> = {
        name: 'MAIN_SET_LEMMA_ONLY_HELP_VISIBILITY',
    };
}

/**
 * Tests whether the action is either  TileDataLoaded or TilePartialDataLoaded.
 * This can be used when syncing dependent tile.
 */
export function isTileSomeDataLoadedAction(action: Action): boolean {
    return (
        action.name === Actions.TileDataLoaded.name ||
        action.name === Actions.TilePartialDataLoaded.name
    );
}
