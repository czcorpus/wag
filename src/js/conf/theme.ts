/*
 * Copyright 2020 Tomas Machalek <tomas.machalek@gmail.com>
 * Copyright 2020 Institute of the Czech National Corpus,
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

import { Observable } from 'rxjs';
import { LocalizedConfMsg } from '../types.js';
import { List, pipe } from 'cnc-tskit';
import * as fs from 'fs';
import path from 'path';

export interface ColorThemeIdent {
    themeId: string;
    themeLabel: LocalizedConfMsg;
    description?: LocalizedConfMsg;
}

/**
 * This specifies a 'theming' for
 * JavaScript generated stuff
 * (mainly chart colors).
 */
export interface ColorTheme<T = any> extends ColorThemeIdent {
    isDefault?: boolean;
    defaultFontFamily?: string;
    condensedFontFamily?: string;
    defaultFontSize?: string;
    backgroundImage?: string;
    pageBackgroundColor?: string;
    queryFormBackgroundColor?: string;
    queryFormBorderColor?: string;
    tileBackgroundColor?: string;
    tileHeadingSeparColor?: string;
    textInputBackgroundColor?: string;
    textInputBorderStyle?: string;
    textInputFocusStyle?: string | Array<string>;
    colorLogoBlue?: string;
    colorLogoBlueHiContrast?: string;
    colorLogoBlueShining?: string;
    colorWhitelikeBlue?: string;
    colorLightText?: string;
    colorDefaultText?: string;
    colorInvertText?: string;
    colorInvertedSecondaryText?: string;
    colorSecondaryText?: string;
    colorDefaultLink?: string;
    colorLogoPink?: string;
    colorLogoPinkHiContrast?: string;
    colorLogoOrange?: string;
    colorSuperlightGrey?: string;
    svgIconsFilter?: string;
    svgLogoFilter?: string;
    oddDataLineBackgroundColor?: string;
    dataLineHighlightColor?: string;

    boxBorderStyle?: string;
    tileBorderRadius?: string;
    tileEmptyStyle?: string | Array<string>;
    tileShadow?: string;
    tileFooterStyle?: string | Array<string>;
    modalBoxStyle?: string | Array<string>;
    speakerBoxStyle?: string | Array<string>;
    tooltipBoxStyle?: string | Array<string>;

    cssMobileScreen?: string;

    lineChartColor1: string;
    lineConfidenceAreaColor1: string;
    lineChartColor2: string;
    lineConfidenceAreaColor2: string;
    category: Array<string>;
    categoryOther: string;
    cmpCategory: Array<string>;
    scale: Array<string>;
    geoAreaSpotFillColor: string;
    geoAreaSpotTextColor?: string;

    chartTextColor?: string;
    chartGridColor?: string;

    /**
     * For some themes (e.g. dark ones, the circle's default
     * color - page background) may not be most readable.
     * For those cases, a custom color can be set.
     */
    toggleButtonCircleColor?: string;

    formElementsBorderRadius?: string;

    /**
     * Width of the main query input field (default: 15rem)
     */
    queryFormInputWidth?: string;

    queryFormButtonBackgroundColor?: string;
    queryFormButtonIconColor?: string;
    queryFormButtonIconHoverColor?: string;

    indexBorderStyle?: string;

    /**
     * Top margin (CSS length) of the floating tiles index.
     * Default is '1em'.
     */
    indexPosition?: string;

    switchLinkColor?: string;
    switchLinkHoverColor?: string;
    switchLinkCurrentColor?: string;

    tileHeaderIconSize?: string;
    tileHeaderIconSpacing?: string;

    extraTheme?: T;
}

export interface ColorsConf {
    themes: Array<ColorTheme>;
    default: string;
}

/**
 * Load color themes from a directory where each `*.json` file
 * contains a single theme (ColorTheme). Files are processed in
 * the alphabetical order of their names which also determines
 * the order of themes in the UI theme selection.
 *
 * Files which cannot be parsed or do not contain a `themeId` are
 * skipped (with an error logged). Themes with IDs listed in
 * `disabledThemes` are skipped too.
 *
 * The default theme is the first enabled theme with `isDefault: true`,
 * or the first enabled theme if no such theme is found.
 */
export function loadThemesFromFiles(
    confDirPath: string,
    disabledThemes: Array<string> = []
): Observable<ColorsConf> {
    return new Observable<ColorsConf>((observer) => {
        fs.readdir(confDirPath, (err, files) => {
            if (err) {
                observer.error(
                    new Error(
                        `Failed to read themes directory ${confDirPath}: ${err}`
                    )
                );
                return;
            }

            const allThemes = pipe(
                files,
                List.filter((file) => file.endsWith('.json')),
                List.sortedAlphaBy((v) => v),
                List.map((fName) => {
                    const filePath = path.join(confDirPath, fName);
                    try {
                        const data = JSON.parse(
                            fs.readFileSync(filePath, 'utf8')
                        ) as ColorTheme;
                        if (!data || typeof data.themeId !== 'string') {
                            console.error(
                                `Skipping theme file ${filePath}: missing themeId`
                            );
                            return undefined;
                        }
                        return data;
                    } catch (e) {
                        console.error(`Skipping theme file ${filePath}: ${e}`);
                        return undefined;
                    }
                }),
                List.filter((v) => v !== undefined)
            );

            List.forEach((themeId) => {
                if (!List.some((t) => t.themeId === themeId, allThemes)) {
                    console.warn(
                        `disabledThemes: unknown theme ID "${themeId}"`
                    );
                }
            }, disabledThemes);

            const themes = List.filter(
                (t) => !disabledThemes.includes(t.themeId),
                allThemes
            );
            if (List.empty(themes)) {
                observer.error(
                    new Error(`No enabled color theme found in ${confDirPath}`)
                );
                return;
            }
            const defaultSrch = List.find((v) => v.isDefault, themes);
            observer.next({
                default: defaultSrch ? defaultSrch.themeId : themes[0].themeId,
                themes,
            });
            observer.complete();
        });
    });
}
