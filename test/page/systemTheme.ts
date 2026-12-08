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

import { assert } from 'chai';
import {
    getThemeList,
    resolveThemeSelection,
    SYSTEM_THEME_ID,
    SystemThemesConf,
} from '../../src/js/conf/index.js';
import { ColorsConf, ColorTheme } from '../../src/js/conf/theme.js';

const colors: ColorsConf = {
    themes: [
        { themeId: 'light-a', themeLabel: 'Light A' } as ColorTheme,
        { themeId: 'dark-a', themeLabel: 'Dark A' } as ColorTheme,
        { themeId: 'other', themeLabel: 'Other' } as ColorTheme,
    ],
    default: 'other',
};

const systemThemes: SystemThemesConf = { light: 'light-a', dark: 'dark-a' };

describe('resolveThemeSelection', function () {
    it('applies the theme for the reported dark mode', function () {
        assert.deepEqual(
            resolveThemeSelection(
                colors,
                systemThemes,
                SYSTEM_THEME_ID,
                'dark'
            ),
            { selected: SYSTEM_THEME_ID, themeId: 'dark-a' }
        );
    });

    it('uses the light mode theme if the mode is unknown', function () {
        assert.deepEqual(
            resolveThemeSelection(
                colors,
                systemThemes,
                SYSTEM_THEME_ID,
                undefined
            ),
            { selected: SYSTEM_THEME_ID, themeId: 'light-a' }
        );
    });

    it('falls back to the default theme without systemThemes', function () {
        assert.deepEqual(
            resolveThemeSelection(colors, undefined, SYSTEM_THEME_ID, 'dark'),
            { selected: 'other', themeId: 'other' }
        );
    });

    it('keeps an explicitly selected theme', function () {
        assert.deepEqual(
            resolveThemeSelection(colors, systemThemes, 'dark-a', 'light'),
            { selected: 'dark-a', themeId: 'dark-a' }
        );
    });

    it('uses the default theme if there is no selection', function () {
        assert.deepEqual(
            resolveThemeSelection(colors, systemThemes, undefined, 'dark'),
            { selected: 'other', themeId: 'other' }
        );
    });

    it('uses the system theme by default if set explicitly', function () {
        assert.deepEqual(
            resolveThemeSelection(
                colors,
                { ...systemThemes, isDefault: true },
                undefined,
                'dark'
            ),
            { selected: SYSTEM_THEME_ID, themeId: 'dark-a' }
        );
    });

    it('does not override an explicit selection by the default', function () {
        assert.deepEqual(
            resolveThemeSelection(
                colors,
                { ...systemThemes, isDefault: true },
                'other',
                'dark'
            ),
            { selected: 'other', themeId: 'other' }
        );
    });
});

describe('getThemeList', function () {
    it('offers the system item first if systemThemes are configured', function () {
        assert.deepEqual(
            getThemeList(colors, systemThemes).map((v) => v.themeId),
            [SYSTEM_THEME_ID, 'light-a', 'dark-a', 'other']
        );
    });

    it('does not offer the system item otherwise', function () {
        assert.deepEqual(
            getThemeList(colors).map((v) => v.themeId),
            ['light-a', 'dark-a', 'other']
        );
    });
});
