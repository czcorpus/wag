/*
 * Copyright 2026 Institute of the Czech National Corpus,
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

import { List, pipe } from 'cnc-tskit';
import { fromEvent } from 'rxjs';
import {
    ClientConf,
    SYSTEM_THEME_COOKIE_NAME,
    SYSTEM_THEME_ID,
} from '../conf/index.js';

/**
 * If the theme is selected by the system light/dark mode, keep
 * the mode stored in a cookie (the server cannot detect it) and
 * reload the page in case a different theme should be applied.
 */
export function initSystemTheme(config: ClientConf): void {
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
