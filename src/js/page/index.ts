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
/// <reference path="../translations.d.ts" />

// Fix webpack public path for dynamic imports when distFilesUrl is not configured
declare var __webpack_public_path__: string;
if (
    typeof __webpack_public_path__ !== 'undefined' &&
    __webpack_public_path__ === '/'
) {
    __webpack_public_path__ = '/dist/';
}

import { ActionDispatcher, ViewUtils } from 'kombo';
import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { fromEvent, Observable } from 'rxjs';
import { debounceTime, map } from 'rxjs/operators';
import { findIdenticalMatches, RecognizedQueries } from '../query/index.js';
import translations from 'translations';

import { IAppServices, AppServices } from '../appServices.js';
import { encodeArgs, encodeURLParameters } from './ajax.js';
import { ScreenProps } from './hostPage.js';
import {
    ClientConf,
    UserConf,
    HomepageTileConf,
    SYSTEM_THEME_ID,
    SYSTEM_THEME_COOKIE_NAME,
} from '../conf/index.js';
import { Actions } from '../models/actions.js';
import { SystemNotifications } from './notifications.js';
import { GlobalComponents } from '../views/common/index.js';
import { createRootComponent } from '../app.js';
import { MultiDict } from '../multidict.js';
import { Client, List, pipe, Dict } from 'cnc-tskit';
import { WdglanceMainProps } from '../views/main.js';
import { LayoutManager, TileGroup } from './layout.js';
import { TileConf } from './tile.js';
import {
    DataStreaming,
    IDataStreaming,
    DataStreamingPreview,
} from './streaming.js';
import { DataStreamingCache } from './streamingCache.js';
import { callWithExtraVal } from '../api/util.js';
import { DataApi, SystemMessageType } from '../types.js';
import { init as errPageInit, ErrPageProps } from '../views/error.js';
import { Theme } from './theme.js';
import urlJoin from 'url-join';

interface MountArgs {
    userSession: UserConf;
    component: React.FC<WdglanceMainProps> | React.FC<ErrPageProps>;
    layout: Array<TileGroup>;
    appServices: IAppServices;
    mountElement: HTMLElement;
    dispatcher: ActionDispatcher;
    homepage: Array<HomepageTileConf>;
    queryMatches: RecognizedQueries;
    supportsExactFormSearch: boolean;
}

const DATA_STREAMING_CLIENTS_READY_TIMEOUT_SECS = 10;

function mountReactComponent({
    component,
    mountElement,
    layout,
    dispatcher,
    appServices,
    queryMatches,
    homepage,
    userSession,
    supportsExactFormSearch,
}: MountArgs) {
    const onMount =
        !userSession.error || userSession.error[0] === 0
            ? () => {
                  if (userSession.error) {
                      dispatcher.dispatch<typeof Actions.SetEmptyResult>({
                          name: Actions.SetEmptyResult.name,
                          payload: {
                              error: userSession.error,
                          },
                      });
                  } else if (userSession.answerMode) {
                      if (queryMatches[0].find((v) => v.isCurrent)) {
                          dispatcher.dispatch<
                              typeof Actions.RequestQueryResponse
                          >({
                              name: Actions.RequestQueryResponse.name,
                              payload: {
                                  focusedTile:
                                      window.location.hash.replace('#', '') ||
                                      undefined,
                              },
                          });
                      } else {
                          dispatcher.dispatch<typeof Actions.SetEmptyResult>({
                              name: Actions.SetEmptyResult.name,
                          });
                      }
                  }
              }
            : () => undefined;

    const rootComp = React.createElement(component, {
        layout,
        homepageSections: homepage,
        isMobile: appServices.isMobileMode(),
        isAnswerMode: userSession.answerMode,
        error: userSession.error,
        queries: userSession.queries,
        supportsExactFormSearch,
        onMount,
    });
    const root =
        typeof __CLIENT_ONLY_RENDERING__ !== 'undefined' &&
        __CLIENT_ONLY_RENDERING__
            ? createRoot(mountElement)
            : hydrateRoot(mountElement, rootComp);
    root.render(rootComp);
}

export const attachNumericTileIdents = (config: {
    [ident: string]: TileConf;
}): { [ident: string]: number } => {
    const ans = {};
    Object.keys(config).forEach((k, i) => {
        ans[k] = i;
    });
    return ans;
};

/**
 * If the theme is selected by the system light/dark mode, keep
 * the mode stored in a cookie (the server cannot detect it) and
 * reload the page in case a different theme should be applied.
 */
function syncSystemColorScheme(config: ClientConf): void {
    if (
        config.themeSelection !== SYSTEM_THEME_ID ||
        !config.systemThemes ||
        !window.matchMedia
    ) {
        return;
    }
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const getStoredScheme = () =>
        pipe(
            document.cookie.split(';'),
            List.map((v) => v.trim().split('=')),
            List.find(([k]) => k === SYSTEM_THEME_COOKIE_NAME)
        )?.[1];
    const sync = () => {
        const scheme = query.matches ? 'dark' : 'light';
        if (getStoredScheme() !== scheme) {
            document.cookie = `${SYSTEM_THEME_COOKIE_NAME}=${scheme}; path=/; max-age=${5 * 365 * 24 * 3600}; SameSite=Lax`;
            // reload only on a mode change to prevent a reload loop
            // (and only if the cookie was really stored - cookies may be disabled)
            if (
                getStoredScheme() === scheme &&
                config.systemThemes[scheme] !== config.colors?.themeId
            ) {
                window.location.reload();
            }
        }
    };
    sync();
    fromEvent(query, 'change').subscribe(sync);
}

export function initClient(
    mountElement: HTMLElement,
    config: ClientConf,
    userSession: UserConf,
    suggestions: Array<string>,
    queryMatches: RecognizedQueries
): ActionDispatcher {
    syncSystemColorScheme(config);
    const dispatcher = new ActionDispatcher();
    const notifications = new SystemNotifications(dispatcher);
    const uiLangSel = userSession.uiLang || 'en-US';
    const viewUtils = new ViewUtils<GlobalComponents>({
        uiLang: uiLangSel,
        translations: translations,
        staticUrlCreator: (path) =>
            urlJoin(
                config.runtimeAssetsUrl,
                config.colors?.themeId || '',
                path
            ),
        actionUrlCreator: (path, args) => {
            const argsStr =
                Array.isArray(args) || MultiDict.isMultiDict(args)
                    ? encodeURLParameters(args)
                    : encodeArgs(args);
            return (
                config.hostUrl +
                (path.substring(0, 1) === '/' ? path.substring(1) : path) +
                (argsStr.length > 0 ? '?' + argsStr : '')
            );
        },
        runtimeValueTranslator: (corpusId: string, value: string) => {
            const tmp = config.dataReadability[corpusId] || {};
            return (tmp[value] || {})[userSession.uiLang];
        },
    });
    const tileIdentMap = attachNumericTileIdents(config.tiles);
    const dataStreaming =
        userSession.queryType === 'preview'
            ? new DataStreamingPreview()
            : new DataStreaming({
                  id: null,
                  tileIds: pipe(
                      config.tiles,
                      Dict.keys(),
                      List.map((v) => tileIdentMap[v])
                  ),
                  rootUrl: config.dataStreamingUrl,
                  tilesReadyTimeoutSecs:
                      DATA_STREAMING_CLIENTS_READY_TIMEOUT_SECS * 1000,
                  userSession,
                  apiReporting: config.apiReporting,
                  cache: config.dataStreamingCache
                      ? DataStreamingCache.createSessionCache()
                      : null,
              });
    const appServices = new AppServices({
        notifications,
        uiLang: userSession.uiLang,
        translator: viewUtils,
        staticUrlCreator: viewUtils.createStaticUrl,
        actionUrlCreator: viewUtils.createActionUrl,
        dataReadability: config.dataReadability || {
            metadataMapping: {},
            commonStructures: {},
        },
        apiHeadersMapping: config.apiHeaders,
        apiCaller: {
            callAPI: (api, streaming, tileId, queryIdx, queryArgs) =>
                api.call(streaming, tileId, queryIdx, queryArgs),
            callAPIWithExtraVal: <T, U, V>(
                api: DataApi<T, U>,
                streaming: IDataStreaming,
                tileId: number,
                queryIdx: number,
                args: T,
                passThrough: V
            ) =>
                callWithExtraVal(
                    streaming,
                    api,
                    tileId,
                    queryIdx,
                    args,
                    passThrough
                ),
        },
        dataStreaming,
        dispatcher,
        mobileModeTest: () => Client.isMobileTouchDevice(),
    });

    const identicalMatches = findIdenticalMatches(queryMatches);
    if (identicalMatches !== undefined) {
        notifications.showMessage(
            SystemMessageType.WARNING,
            appServices.translate(
                'global__some_cmp_words_have_identical_lemma'
            ) +
                ': ' +
                identicalMatches
        );
    }

    //appServices.forceMobileMode(); // DEBUG

    (config.onLoadInit || []).forEach((initFn) => {
        if (initFn in window) {
            try {
                window[initFn].init();
            } catch (err) {
                console.error(err);
            }
        }
    });

    const windowResize$: Observable<ScreenProps> = fromEvent(
        window,
        'resize'
    ).pipe(
        debounceTime(500),
        map((v) => ({
            isMobile: appServices.isMobileMode(),
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
        }))
    );

    try {
        const layoutManager = new LayoutManager(
            config.layouts,
            tileIdentMap,
            appServices,
            userSession.queryType
        );

        if (userSession.error) {
            const theme = new Theme(config.colors, config.logo);
            const component = errPageInit(viewUtils, theme);
            mountReactComponent({
                userSession,
                component,
                mountElement,
                layout: [],
                dispatcher,
                appServices,
                queryMatches,
                homepage: [...config.homepage.tiles],
                supportsExactFormSearch: config.supportsExactFormSearch,
            });
        } else {
            const { component, tileGroups } = createRootComponent({
                config,
                userSession,
                suggestions,
                queryMatches,
                appServices,
                dispatcher,
                onResize: windowResize$,
                viewUtils,
                layoutManager,
            });
            console.info('tile map: ', tileIdentMap); // DEBUG TODO

            mountReactComponent({
                userSession,
                component,
                mountElement,
                layout: tileGroups,
                dispatcher,
                appServices,
                queryMatches,
                homepage: [...config.homepage.tiles],
                supportsExactFormSearch: config.supportsExactFormSearch,
            });
        }
    } catch (e) {
        // No need to do anything more as being
        // here means the configuration is broken.
        console.error(e);
    }
    return dispatcher;
}
