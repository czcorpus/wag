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
import { RuleSet, css } from 'styled-components';
import { LogoRuntimeConf } from '../conf/index.js';
import { Dict, Color, pipe, List } from 'cnc-tskit';
import { ColorTheme } from '../conf/theme.js';

export interface ColorScaleFunctionGenerator {
    (min?: number): (v: number) => string;
}

export interface LogoStyles {
    logoDesktopStyle?: RuleSet;
    logoMobileStyle?: RuleSet;
    sublogoDesktopStyle?: RuleSet;
    sublogoMobileStyle?: RuleSet;
}

const fallbackTheme: ColorTheme = {
    themeId: 'default',
    themeLabel: 'Default',

    defaultFontFamily: '"Roboto", "Segoe UI", Arial, sans-serif',
    condensedFontFamily: '"Roboto Condensed", "Segoe UI", sans-serif',

    // app-wide colors

    colorLogoPink: '#E2007A',
    colorLogoBlue: '#009EE0',
    colorLogoOrange: '#d86928',
    colorLogoBlueShining: '#00CAF6',
    colorWhitelikeBlue: '#eff9fe',
    colorInvertedSecondaryText: '#dadada',
    colorLightText: '#888888',
    colorSuperlightGrey: '#efefef',
    colorDefaultText: '#010101',
    oddDataLineBackgroundColor: '#eff9fe',

    boxBorderStyle: 'solid 1px #dadada',
    tileBorderRadius: '0.25rem',
    tileShadow: 'rgba(0, 0, 0, 0.2) 0.05rem 0.05rem 0.15rem 0.05rem',

    // text color

    pageBackgroundColor: '#eeebe6',
    tileBackgroundColor: '#ffffff',

    cssMobileScreen: '@media screen and (max-width: 600px)',

    // charts

    lineChartColor1: '#DD8959',
    lineConfidenceAreaColor1: '#f2d9ca',
    lineChartColor2: '#1334FF',
    lineConfidenceAreaColor2: '#e0e3fb',
    category: [
        '#DD8959',
        '#1334FF',
        '#3A9179',
        '#FF3833',
        '#2DE239',
        '#07B4FF',
        '#E52E92',
        '#FFB700',
        '#CE536B',
        '#72BF4D',
    ],
    categoryOther: '#494949',
    cmpCategory: ['#7fc77e', '#4AB2A1', '#54A82C'],
    scale: [
        '#2a0017',
        '#3e0022',
        '#53002d',
        '#670038',
        '#7c0043',
        '#90004e',
        '#a50059',
        '#b90064',
        '#ce006f',
        '#e2007a',
    ],
    geoAreaSpotFillColor: '#212F3C',

    formElementsBorderRadius: '6px',

    queryFormInputWidth: '15rem',
};

/**
 * Theme class provides all the data-styling defined in
 * a specific ColorsConf configuration.
 */
export class Theme<T = any> {
    public readonly ident: string;

    // main styling

    public readonly pageBackgroundColor: string | undefined;

    public readonly queryFormBackgroundColor: string | undefined;

    public readonly queryFormBorderColor: string | undefined;

    public readonly queryFormInputWidth: string;

    public readonly queryFormButtonBackgroundColor: string;

    public readonly queryFormButtonIconColor: string;

    public readonly queryFormButtonIconHoverColor: string;

    public readonly indexBorderStyle: string;

    public readonly indexPosition: string;

    public readonly switchLinkColor: string;

    public readonly switchLinkHoverColor: string;

    public readonly switchLinkCurrentColor: string;

    public readonly tileHeaderIconSize: string;

    public readonly tileHeaderIconSpacing: string;

    public readonly tileBackgroundColor: string | undefined;

    public readonly tileHeadingSeparColor: string;

    public readonly textInputBackgroundColor: string;

    public readonly textInputBorderStyle: string;

    public readonly textInputFocusStyle: RuleSet | undefined;

    public readonly defaultFontFamily: string;

    public readonly condensedFontFamily: string;

    public readonly defaultFontSize: string;

    public readonly backgroundImage: string | undefined;

    public readonly colorLogoBlue: string;

    public readonly colorLogoBlueHiContrast: string;

    public readonly colorWhitelikeBlue: string;

    public readonly colorDefaultText: string;

    public readonly colorInvertText: string;

    public readonly colorSecondaryText: string;

    public readonly colorLightText: string;

    public readonly colorDefaultLink: string;

    public readonly colorLogoPink: string;

    public readonly colorLogoOrange: string;

    public readonly colorLogoPinkHiContrast: string;

    public readonly colorSuperlightGrey: string;

    public readonly colorLogoBlueShining: string;

    public readonly colorInvertedSecondaryText: string;

    public readonly oddDataLineBackgroundColor: string;

    public readonly dataLineHighlightColor: string;

    public readonly cssMobileScreen: string;

    public readonly svgIconsFilter: string | undefined;

    /**
     * note: if you want to define "no filter", please use
     * an empty string as `undefined` means - use default
     * (which is the same filter as for the icons)
     */
    public readonly svgLogoFilter: string | undefined;

    private readonly catColors: Array<string>;

    // this is auto-generated
    private readonly catColorsHighlighted: Array<string>;

    private readonly cmpCategoryColors: Array<string>;

    // this is auto-generated
    private readonly cmpCategoryColorsHighlighted: Array<string>;

    public readonly unfinishedChartColor: string;

    public readonly unfinishedChartColorLight: string;

    private readonly scaleColors: Array<string>;

    public readonly infoGraphicsFont: string;

    public readonly geoAreaSpotFillColor: string;

    public readonly geoAreaSpotTextColor: string;

    public readonly lineChartColor1: string;

    public readonly lineConfidenceAreaColor1: string;

    public readonly lineChartColor2: string;

    public readonly lineConfidenceAreaColor2: string;

    public readonly boxBorderStyle: string;

    public readonly tileBorderRadius: string;

    public readonly tileEmptyStyle: RuleSet;

    public readonly tileShadow: string;

    public readonly tileFooterStyle: RuleSet;

    public readonly modalBoxStyle: RuleSet | undefined;

    public readonly speakerBoxStyle: RuleSet | undefined;

    public readonly tooltipBoxStyle: RuleSet | undefined;

    public readonly chartTextColor: string;

    public readonly chartGridColor: string;

    public readonly logoStyles: LogoStyles;

    public readonly toggleButtonCircleColor: string;

    public readonly formElementsBorderRadius: string;

    // extra themes that might be used for example only by special tiles
    public readonly extraTheme: T;

    constructor(conf?: ColorTheme, logoConf?: LogoRuntimeConf) {
        const confSrc =
            conf && Dict.size<any, string>(conf) > 0 ? conf : fallbackTheme;
        this.ident = confSrc.themeId;
        this.defaultFontFamily =
            confSrc.defaultFontFamily || fallbackTheme.defaultFontFamily;
        this.condensedFontFamily =
            confSrc.condensedFontFamily || fallbackTheme.condensedFontFamily;
        this.defaultFontSize = confSrc.defaultFontSize || '1em';
        this.backgroundImage = confSrc.backgroundImage || undefined;
        this.pageBackgroundColor =
            confSrc.pageBackgroundColor || fallbackTheme.pageBackgroundColor;
        this.queryFormBackgroundColor =
            confSrc.queryFormBackgroundColor || this.pageBackgroundColor;
        this.queryFormBorderColor =
            confSrc.queryFormBorderColor || this.pageBackgroundColor;
        this.queryFormInputWidth =
            confSrc.queryFormInputWidth || fallbackTheme.queryFormInputWidth;
        this.tileBackgroundColor =
            confSrc.tileBackgroundColor || fallbackTheme.tileBackgroundColor;
        this.tileHeadingSeparColor = confSrc.tileHeadingSeparColor;
        this.textInputBackgroundColor =
            confSrc.textInputBackgroundColor || this.tileBackgroundColor;
        this.boxBorderStyle =
            confSrc.boxBorderStyle || fallbackTheme.boxBorderStyle;
        this.tileBorderRadius =
            confSrc.tileBorderRadius || fallbackTheme.tileBorderRadius;
        this.tileShadow = confSrc.tileShadow || fallbackTheme.tileShadow;
        this.textInputBorderStyle =
            confSrc.textInputBorderStyle || this.boxBorderStyle;
        this.colorLogoBlue =
            confSrc.colorLogoBlue || fallbackTheme.colorLogoBlue;
        this.colorLogoBlueHiContrast =
            confSrc.colorLogoBlueHiContrast || this.colorLogoBlue;
        this.colorWhitelikeBlue =
            confSrc.colorWhitelikeBlue || fallbackTheme.colorWhitelikeBlue;
        this.colorLightText =
            confSrc.colorLightText || fallbackTheme.colorLightText;
        this.colorDefaultText =
            confSrc.colorDefaultText || fallbackTheme.colorDefaultText;
        this.colorInvertText =
            confSrc.colorInvertText || fallbackTheme.colorInvertedSecondaryText;
        this.colorSecondaryText =
            confSrc.colorSecondaryText ||
            fallbackTheme.colorInvertedSecondaryText;
        this.colorLogoPink =
            confSrc.colorLogoPink || fallbackTheme.colorLogoPink;
        this.colorLogoPinkHiContrast =
            confSrc.colorLogoPinkHiContrast || this.colorLogoPink;
        this.colorSuperlightGrey =
            confSrc.colorSuperlightGrey || fallbackTheme.colorSuperlightGrey;
        this.colorLogoBlueShining =
            confSrc.colorLogoBlueShining || fallbackTheme.colorLogoBlueShining;
        this.colorInvertedSecondaryText =
            confSrc.colorInvertedSecondaryText ||
            fallbackTheme.colorInvertedSecondaryText;
        this.colorDefaultLink =
            confSrc.colorDefaultLink || fallbackTheme.colorLogoBlue;

        this.queryFormButtonBackgroundColor =
            confSrc.queryFormButtonBackgroundColor || this.colorLogoBlue;
        this.queryFormButtonIconColor =
            confSrc.queryFormButtonIconColor || this.colorInvertText;
        this.queryFormButtonIconHoverColor =
            confSrc.queryFormButtonIconHoverColor || this.colorLogoBlueShining;
        this.indexBorderStyle =
            confSrc.indexBorderStyle || this.textInputBorderStyle;
        this.indexPosition = confSrc.indexPosition || '1em';
        this.switchLinkColor =
            confSrc.switchLinkColor || this.colorSecondaryText;
        this.switchLinkHoverColor =
            confSrc.switchLinkHoverColor || this.colorLogoBlue;
        this.switchLinkCurrentColor =
            confSrc.switchLinkCurrentColor || this.colorLogoBlue;
        this.tileHeaderIconSize = confSrc.tileHeaderIconSize || '1em';
        this.tileHeaderIconSpacing = confSrc.tileHeaderIconSpacing || '0.2em';

        this.oddDataLineBackgroundColor =
            confSrc.oddDataLineBackgroundColor ||
            fallbackTheme.oddDataLineBackgroundColor;
        this.dataLineHighlightColor =
            confSrc.dataLineHighlightColor ||
            fallbackTheme.colorLogoBlueShining;

        this.cssMobileScreen =
            confSrc.cssMobileScreen || fallbackTheme.cssMobileScreen;
        this.svgIconsFilter = confSrc.svgIconsFilter;
        this.svgLogoFilter =
            typeof confSrc.svgLogoFilter === 'string'
                ? confSrc.svgLogoFilter
                : confSrc.svgIconsFilter;

        this.catColors = confSrc.category || fallbackTheme.category;
        this.catColorsHighlighted = List.map(
            (color) =>
                pipe(
                    color,
                    Color.importColor(1),
                    Color.highlight(0.3),
                    Color.color2str()
                ),
            this.catColors
        );
        this.lineChartColor1 = confSrc.lineChartColor1 || this.catColors[0];
        this.lineConfidenceAreaColor1 =
            confSrc.lineConfidenceAreaColor1 || this.catColors[0];
        this.lineChartColor2 = confSrc.lineChartColor2 || this.catColors[1];
        this.lineConfidenceAreaColor2 =
            confSrc.lineConfidenceAreaColor2 || this.catColors[1];
        this.cmpCategoryColors =
            confSrc.cmpCategory ||
            confSrc.category ||
            fallbackTheme.cmpCategory;
        this.cmpCategoryColorsHighlighted = List.map(
            (color) =>
                pipe(
                    color,
                    Color.importColor(1),
                    Color.highlight(0.3),
                    Color.color2str()
                ),
            this.cmpCategoryColors
        );
        this.scaleColors = confSrc.scale || fallbackTheme.scale;
        this.unfinishedChartColor = '#dddddd';
        this.unfinishedChartColorLight = '#eeeeee';
        this.infoGraphicsFont = 'Roboto Condensed';
        this.geoAreaSpotFillColor = confSrc.geoAreaSpotFillColor;
        this.geoAreaSpotTextColor = confSrc.geoAreaSpotTextColor
            ? conf.geoAreaSpotTextColor
            : pipe(
                  this.geoAreaSpotFillColor,
                  Color.importColor(1),
                  Color.textColorFromBg(),
                  Color.color2str()
              );

        this.chartTextColor = confSrc.chartTextColor || this.colorDefaultText;
        this.chartGridColor = confSrc.chartGridColor || '#d9d9d9';
        this.logoStyles = {
            logoDesktopStyle: logoConf?.inlineStyleDesktop
                ? css`
                      ${logoConf.inlineStyleDesktop}
                  `
                : css``,
            logoMobileStyle: logoConf?.inlineStyleMobile
                ? css`
                      ${logoConf.inlineStyleMobile}
                  `
                : css``,
            sublogoDesktopStyle: logoConf?.subWag?.inlineStyleDesktop
                ? css`
                      ${logoConf.subWag.inlineStyleDesktop}
                  `
                : css``,
            sublogoMobileStyle: logoConf?.subWag?.inlineStyleMobile
                ? css`
                      ${logoConf.subWag.inlineStyleMobile}
                  `
                : css``,
        };
        this.toggleButtonCircleColor = confSrc.toggleButtonCircleColor
            ? confSrc.toggleButtonCircleColor
            : this.pageBackgroundColor;

        this.formElementsBorderRadius = fallbackTheme.formElementsBorderRadius; // TODO configurable
        this.extraTheme = confSrc.extraTheme;

        // style sets go last as they may reference other theme values
        this.tileEmptyStyle = this.prepareStyleSet(confSrc.tileEmptyStyle, '');
        this.tileFooterStyle = this.prepareStyleSet(
            confSrc.tileFooterStyle,
            ''
        );
        this.textInputFocusStyle = confSrc.textInputFocusStyle
            ? this.prepareStyleSet(confSrc.textInputFocusStyle, '')
            : undefined;
        this.modalBoxStyle = confSrc.modalBoxStyle
            ? this.prepareStyleSet(confSrc.modalBoxStyle, '')
            : undefined;
        this.speakerBoxStyle = confSrc.speakerBoxStyle
            ? this.prepareStyleSet(confSrc.speakerBoxStyle, '')
            : undefined;
        this.tooltipBoxStyle = confSrc.tooltipBoxStyle
            ? this.prepareStyleSet(confSrc.tooltipBoxStyle, '')
            : undefined;
    }

    categoryPalette = (
        values: Array<string | number>
    ): ((ident: string | number) => string) => {
        const mapping: { [key: string]: string } = {};
        values.forEach((v, i) => {
            mapping[typeof v === 'string' ? v : v.toFixed()] =
                this.catColors[i % this.catColors.length];
        });
        return (v) => mapping[typeof v === 'string' ? v : v.toFixed()];
    };

    /**
     * Generate category color out of catColors.
     * This is intended to be used for 'single' and 'translat'
     * modes.
     */
    categoryColor(idx: number): string {
        return this.catColors[idx % this.catColors.length];
    }

    numCategoryColors(): number {
        return Array.isArray(this.catColors) ? this.catColors.length : 0;
    }

    categoryColorHighlighted(idx: number): string {
        return this.catColorsHighlighted[idx % this.catColors.length];
    }

    /**
     * Produce a category color for word comparison mode where
     * each word data is expected to be of a specific color
     * (i.e. 1st word => idx = 0, 2nd word => idx 1,...)
     *
     * Provide also dynamic size (typically - number of involved categorical
     * values) in case your themes do not contain predefined colors
     * for categories.
     */
    cmpCategoryColor(idx: number, dynamicSize?: number): string {
        if (dynamicSize && this.cmpCategoryColors.length === 1) {
            return this.getDynamicColor(
                idx,
                dynamicSize,
                this.cmpCategoryColors[0]
            );
        }
        return this.cmpCategoryColors[idx % this.cmpCategoryColors.length];
    }

    cmpCategoryColorHighlighted(idx: number, dynamicSize?: number): string {
        if (dynamicSize && this.cmpCategoryColors.length === 1) {
            const ans = this.getDynamicColor(
                idx,
                dynamicSize,
                this.cmpCategoryColors[0]
            );
            return pipe(
                ans,
                Color.importColor(1),
                Color.highlight(0.3),
                Color.color2str()
            );
        }
        return this.cmpCategoryColorsHighlighted[
            idx % this.cmpCategoryColors.length
        ];
    }

    /**
     * Map linearly any range min...max to defined 'scaleColors'.
     */
    scaleColor = (min: number, max: number): ((v: number) => string) => {
        const a = max !== min ? (this.scaleColors.length - 1) / (max - min) : 0;
        const b = -1 * a * min;
        return (v: number) => this.scaleColors[Math.round(a * v + b)];
    };

    /**
     * Map values min, min+1, ..., min+N to color taken from
     * 'scaleColors'. Anything below or above is replaced by
     * a grey placeholder color.
     */
    scaleColorIndexed = (min: number = 0): ((v: number) => string) => {
        return (v: number) => {
            const idx = Math.max(v - min, 0);
            return this.scaleColors[idx] || '#dddddd';
        };
    };

    scaleColorSuperfine = (
        min: number,
        max: number,
        subdivisions: number = 3,
        maxUsedScaleColors: number = undefined
    ): ((v: number) => string) => {
        const colors = pipe(
            this.scaleColors,
            List.slice(
                0,
                maxUsedScaleColors
                    ? maxUsedScaleColors
                    : List.size(this.scaleColors)
            ),
            List.map((baseColor) => {
                const superfineColors = [];
                for (let i = subdivisions - 1; i > 0; i--) {
                    const luminosityFactor =
                        1 + (i / subdivisions) * 0.5 - 0.25;
                    const variant = pipe(
                        baseColor,
                        Color.importColor(1),
                        Color.luminosity(luminosityFactor),
                        Color.color2str()
                    );
                    superfineColors.push(variant);
                }
                return superfineColors;
            }),
            List.flatMap((v) => v)
        );
        const a = max !== min ? (colors.length - 1) / (max - min) : 0;
        const b = -1 * a * min;
        return (v: number) => colors[Math.round(a * v + b)];
    };

    /**
     * Produce a function which generates variants with
     * different luminosity based on a color selected
     * from "cmp" mode categories (barIdx). E.g. barIdx = 3 selects
     * 4th color and individual values 'v' produce lighter
     * variants as 'v' increases.
     */
    scaleColorCmpDerived =
        (barIdx: number, dynamicSize?: number) => (v: number) => {
            return pipe(
                this.cmpCategoryColor(barIdx, dynamicSize),
                Color.importColor(1),
                Color.luminosity(1 + 0.04 * v),
                Color.color2str()
            );
        };

    /**
     * Returns dynamically calculated color for item derived from base color
     * colors are positioned equally on hue circle in HSL color space
     * where color of index 0 is identical to provided base color
     */
    private getDynamicColor(idx: number, size: number, baseColor: string) {
        const hslBaseColor = pipe(
            baseColor,
            Color.importColor(1),
            Color.rgb2Hsl()
        );

        const newHue = hslBaseColor[0] + idx / size;
        return pipe(
            [
                newHue > 1 ? newHue - 1 : newHue,
                hslBaseColor[1],
                hslBaseColor[2],
            ],
            Color.hsl2Rgb(),
            Color.color2str()
        );
    }

    private prepareStyleSet(
        style: string | Array<string>,
        defaultStyle: string
    ): RuleSet {
        const src = Array.isArray(style)
            ? style.join(' ')
            : style || defaultStyle;
        const resolved = src.replace(
            /\{\{\s*theme\.([\w.]+)\s*\}\}/g,
            (ref, path: string) => {
                const value = path
                    .split('.')
                    .reduce((acc, key) => acc?.[key], this as any);
                return typeof value === 'string' || typeof value === 'number'
                    ? String(value)
                    : ref;
            }
        );
        return css`
            ${resolved}
        `;
    }
}
