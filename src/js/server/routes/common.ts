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
import { renderToString } from 'react-dom/server';
import * as React from 'react';
import { pipe, Dict, List } from 'cnc-tskit';
import { ServerStyleSheet } from 'styled-components';
import { Request } from 'express';
import { IFullActionControl, ViewUtils } from 'kombo';

import {
    UserConf,
    ClientConf,
    resolveThemeSelection,
    ThemeSelection,
    THEME_COOKIE_NAME,
    SYSTEM_THEME_COOKIE_NAME,
} from '../../conf/index.js';
import urlJoin from 'url-join';
import { encodeArgs } from '../../page/ajax.js';
import { Services } from '../actionServices.js';
import { GlobalComponents } from '../../views/common/index.js';
import { AppServices } from '../../appServices.js';
import { HtmlBodyProps, HtmlHeadProps } from '../../views/layout/layout.js';
import { HostPageEnv } from '../../page/hostPage.js';
import { QueryType, RecognizedQueries } from '../../query/index.js';
import { WdglanceMainProps } from '../../views/main.js';
import { ErrPageProps } from '../../views/error.js';
import { TileGroup } from '../../page/layout.js';
import { DataStreaming, DataStreamingPreview } from '../../page/streaming.js';
import { ServerNotifications } from '../../page/notifications.js';
import { Observable } from 'rxjs';
import { ColorThemeIdent } from '../../conf/theme.js';
import { ServerSideActionDispatcher } from '../core.js';

/**
 * Obtain value (or values if a key is provided multiple times) from
 * a URL query string as stored in the 'req' argument.
 */
export function getQueryValue(
    req: Request,
    name: string,
    dflt?: string
): Array<string> {
    // here we use the 'simple' query string parser so we don't need those
    // fancy crazy types provided by @type/express
    // see https://nodejs.org/api/querystring.html
    const val = (req.query as { [k: string]: string | Array<string> })[name];
    if (typeof val === 'string') {
        return [val];
    } else if (Array.isArray(val)) {
        return List.map((v) => v + '', val);
    }
    return typeof dflt !== 'undefined' ? [dflt] : [];
}

export function getPathParam(
    req: Request,
    name: string,
    dflt?: string
): Array<string> {
    // we assume `--` as parameter separator
    const val = req.params[name];
    if (typeof val === 'string') {
        return val.split('--');
    }

    return typeof dflt !== 'undefined' ? [dflt] : [];
}

export function getLangFromCookie(req: Request, services: Services): string {
    const cookieName = services.serverConf.langCookie?.name;
    const ans =
        cookieName && req.cookies[cookieName]
            ? req.cookies[cookieName]
            : services.toolbar.defaultHostLangCode();
    return services.toolbar.exportLangCode(ans, services.serverConf.languages);
}

/**
 * Resolve user's color theme selection based on cookies.
 * If there is no cookie (or it refers to an unknown or disabled theme),
 * the default theme is used.
 */
export function getThemeSelection(
    req: Request,
    services: Services
): ThemeSelection {
    return resolveThemeSelection(
        services.colors,
        services.clientConf.systemThemes,
        req.cookies[THEME_COOKIE_NAME],
        req.cookies[SYSTEM_THEME_COOKIE_NAME]
    );
}

/**
 * Resolve the currently applied color theme ID based on user's cookies.
 */
export function getThemeIdFromCookie(req: Request, services: Services): string {
    return getThemeSelection(req, services).themeId;
}

/**
 * This is only for overview purposes (logging) as the information is far from reliable.
 * To enable/disable features, WaG relies only on client-side detection.
 * @param req
 */
export function clientIsLikelyMobile(req: Request): boolean {
    return (
        req.headers['user-agent'].includes('mobile') ||
        req.headers['user-agent'].includes('iphone') ||
        req.headers['user-agent'].includes('tablet') ||
        req.headers['user-agent'].includes('android')
    );
}

export function fetchReqArgArray(
    req: Request,
    arg: string,
    minLen: number
): Array<string> {
    const mkEmpty = (len: number) => {
        const ans: Array<string> = [];
        for (let i = 0; i < len; i += 1) {
            ans.push('');
        }
        return ans;
    };

    const values = getQueryValue(req, arg);
    if (Array.isArray(values)) {
        return values.concat(mkEmpty(minLen - values.length));
    }
    return mkEmpty(minLen);
}

export function fetchUrlParamArray(
    req: Request,
    param: string,
    minLen: number
): Array<string> {
    const mkEmpty = (len: number) => {
        const ans: Array<string> = [];
        for (let i = 0; i < len; i += 1) {
            ans.push('');
        }
        return ans;
    };

    const values = getPathParam(req, param);
    if (Array.isArray(values)) {
        return values.concat(mkEmpty(minLen - values.length));
    }
    return mkEmpty(minLen);
}

export function mkPageReturnUrl(req: Request, rootUrl: string): string {
    const args = Dict.filter((_, k) => k !== 'uiLang', req.query);
    return (
        rootUrl.replace(/\/$/, '') +
        req.path +
        (req.query && Dict.keys(args).length > 0 ? '?' + encodeArgs(args) : '')
    );
}

export function createHelperServices(
    services: Services,
    uiLang: string,
    themeId: string,
    queryType?: QueryType
): [ViewUtils<GlobalComponents>, AppServices, ServerSideActionDispatcher] {
    const viewUtils = new ViewUtils<GlobalComponents>({
        uiLang: uiLang,
        translations: services.translations,
        staticUrlCreator: (path) =>
            urlJoin(services.clientConf.runtimeAssetsUrl, themeId, path),
        actionUrlCreator: (path, args) =>
            services.clientConf.hostUrl +
            (path.substr(0, 1) === '/' ? path.substr(1) : path) +
            (Object.keys(args || {}).length > 0 ? '?' + encodeArgs(args) : ''),
    });
    const streaming =
        queryType === 'preview'
            ? new DataStreamingPreview()
            : new DataStreaming({
                  id: null,
                  tileIds: [],
                  rootUrl: null,
                  tilesReadyTimeoutSecs: 1000,
                  userSession: null,
                  apiReporting: null,
              });

    const dispatcher = new ServerSideActionDispatcher();

    return [
        viewUtils,
        new AppServices({
            notifications: new ServerNotifications(),
            apiCaller: {
                callAPI: (api, streaming, tileId, queryIdx, queryArgs) =>
                    new Observable((observer) => {
                        setTimeout(() => {
                            observer.complete();
                        });
                    }),
                callAPIWithExtraVal: (
                    api,
                    streaming,
                    tileId,
                    queryIdx,
                    queryArgs,
                    passThrough
                ) =>
                    new Observable((observer) => {
                        setTimeout(() => {
                            observer.complete();
                        });
                    }),
            },
            uiLang: uiLang,
            translator: viewUtils,
            staticUrlCreator: viewUtils.createStaticUrl,
            actionUrlCreator: viewUtils.createActionUrl,
            dataReadability: { metadataMapping: {}, commonStructures: {} },
            dataStreaming: streaming,
            dispatcher,
            apiHeadersMapping: services.clientConf.apiHeaders || {},
            mobileModeTest: () => false,
        }),
        dispatcher,
    ];
}

/**
 * DummyStyleSheet is a replacement for ServerStyleSheet when in development mode.
 * This allows using dynamic style generation with live code reloading.
 */
class DummyStyleSheet {
    collectStyles(elm: React.ReactElement): React.ReactElement {
        return elm;
    }

    seal(): void {}

    getStyleElement(): Array<React.ReactElement> {
        return [];
    }
}

interface RenderResultArgs {
    HtmlBody: React.FC<HtmlBodyProps>;
    HtmlHead: React.FC<HtmlHeadProps>;
    services: Services;
    toolbarData: HostPageEnv;
    suggestions: Array<string>;
    queryMatches: RecognizedQueries;
    userConfig: UserConf;
    clientConfig: ClientConf;
    returnUrl: string;
    themes: Array<ColorThemeIdent>;
    currTheme: string;
    rootView: React.FC<WdglanceMainProps> | React.FC<ErrPageProps>;
    homepageSections: Array<{
        label: string;
        html: string;
        isFooterIntegrated: boolean;
    }>;
    htmlTitle?: string;
    layout: Array<TileGroup>;
    isMobile: boolean;
    isAnswerMode: boolean;
    version: string;
    repositoryUrl: string;
    error?: [number, string];
}

export function renderResult({
    HtmlBody,
    HtmlHead,
    toolbarData,
    suggestions,
    queryMatches,
    userConfig,
    clientConfig,
    returnUrl,
    currTheme,
    themes,
    rootView,
    layout,
    isMobile,
    isAnswerMode,
    htmlTitle,
    homepageSections,
    version,
    services,
    repositoryUrl,
    error,
}: RenderResultArgs): string {
    const sheet =
        process.env['NODE_ENV'] === 'production'
            ? new ServerStyleSheet()
            : new DummyStyleSheet();
    try {
        const bodyString = renderToString(
            sheet.collectStyles(
                React.createElement<HtmlBodyProps>(HtmlBody, {
                    config: clientConfig,
                    userConfig,
                    hostPageEnv: toolbarData,
                    suggestions,
                    queryMatches: queryMatches,
                    uiLanguages: pipe(
                        userConfig.uiLanguages,
                        Dict.mapEntries(([code, label]) => ({ code, label })),
                        List.map(([, v]) => v)
                    ),
                    uiLang: userConfig.uiLang,
                    returnUrl,
                    currTheme,
                    themes,
                    homepageTiles: [...clientConfig.homepage.tiles],
                    RootComponent: rootView,
                    layout,
                    homepageSections,
                    isMobile,
                    isAnswerMode,
                    version,
                    repositoryUrl,
                    error,
                    scriptNonce: services.scriptNonce,
                    issueReportingUrl: clientConfig.issueReportingUrl,
                })
            )
        );
        const headString = renderToString(
            React.createElement<HtmlHeadProps>(HtmlHead, {
                hostPageEnv: toolbarData,
                config: clientConfig,
                scStyles: sheet.getStyleElement(),
                htmlTitle: htmlTitle,
            })
        );
        return `<!DOCTYPE html>\n<html lang=${userConfig.uiLang}>\n${headString}\n${bodyString}</html>`;
    } finally {
        sheet.seal();
    }
}
