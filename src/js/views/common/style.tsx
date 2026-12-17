/*
 * Copyright (c) 2021 Charles University in Prague, Faculty of Arts,
 *                    Institute of the Czech National Corpus
 * Copyright (c) 2021 Martin Zimandl <martin.zimandl@gmail.com>
 *
 * This program is free software; you can redistribute it and/or
 * modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation; version 2
 * dated June, 1991.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.

 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software
 * Foundation, Inc., 51 Franklin Street, Fifth Floor, Boston, MA  02110-1301, USA.
 */

import { Theme } from '../../page/theme.js';
import { styled } from 'styled-components';

// ---------------- <AjaxLoader /> --------------------------------------

export const AjaxLoader = styled.img`
    &.centered {
        display: block;
        margin: 2em auto 2em auto;
    }
`;

// ---------------- <TileWrapper /> --------------------------------------

export const TileWrapper = styled.div<{ theme: Theme; $extraStyle?: string }>`
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 100%;

    .loader-wrapper {
        position: relative;
        height: 0;

        .loader-wrapper-abs {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 0.2rem;
            overflow: hidden;
        }
    }

    .content {
        border-radius: 0 0 ${(props) => props.theme.tileBorderRadius}
            ${(props) => props.theme.tileBorderRadius};
    }

    :not(.wag-subtile-container) .content {
        padding: 1.25rem;
    }

    .source {
        font-size: 0.9em;
        padding: 1.25em;
        color: ${(props) => props.theme.colorLightText};

        a {
            cursor: pointer;
            text-decoration: none;
            color: ${(props) => props.theme.colorDefaultLink};
        }

        a:hover {
            text-decoration: underline;
        }

        .footer-box {
            display: inline-block;
            ${(props) => props.theme.tileFooterStyle};
        }
    }

    .empty {
        ${(props) => props.theme.tileEmptyStyle};

        .not-applicable-box {
            height: 100%;
            display: flex;
            flex-direction: column;
            padding: 1em;

            p.not-applicable {
                display: flex;
                flex-grow: 1;
                margin: 0;
                justify-content: center;
                align-items: center;
            }
        }
    }

    hr {
        border: none;
        height: 2px;
        color: ${(props) => props.theme.colorWhitelikeBlue};
        background-color: ${(props) => props.theme.colorWhitelikeBlue};
    }

    ${(props) => props.theme.cssMobileScreen} {
        p.not-applicable {
            display: none !important;
        }
    }

    .recharts-wrapper {
        // this is to fix displaying tooltip overflowing
        // over the neighboring tile with chart

        .recharts-tooltip-wrapper {
            z-index: 100;
        }

        .recharts-legend-wrapper {
            z-index: 10;
        }

        .recharts-surface {
            z-index: -1;
        }
    }

    ${(props) => (props.$extraStyle ? props.$extraStyle : '')};
`;

// ---------------- <TileLoaderBar /> --------------------------------------

export const TileLoaderBar = styled.div<{ theme: Theme }>`
    @keyframes slidein {
        0% {
            transform: translate(0);
        }
        100% {
            transform: translate(220%);
        }
    }

    animation: slidein 3s linear 0s infinite running;

    .grad {
        position: relative;
        margin-left: -110%;
        width: 100%;
        height: 0.2rem;
        background: linear-gradient(
            0.25turn,
            ${(props: { theme: Theme }) => props.theme.tileBackgroundColor},
            ${(props: { theme: Theme }) => props.theme.colorLogoPink},
            ${(props: { theme: Theme }) => props.theme.tileBackgroundColor}
        );
    }
`;

// ---------------- <HorizontalBlockSwitch /> --------------------------------------

export const HorizontalBlockSwitch = styled.div<{ theme: Theme }>`
    padding-top: 0.3em;
    padding-top: 0.3em;
    text-align: center;

    a {
        color: ${(props) => props.theme.colorDefaultText};
        cursor: pointer;
        font-size: 2em;
        padding: 0.2em;
        display: inline-block;
    }

    a:hover {
        text-decoration: none;
    }

    a.current {
        color: ${(props) => props.theme.colorLogoBlueShining};
    }
`;

// ---------------- <TileReloadControl /> --------------------------------------

export const TileReloadControl = styled.p`
    text-align: center;

    a {
        cursor: pointer;
        font-size: 1.5em;
    }
`;

// ---------------- <TileReloadControl /> --------------------------------------

export const ResponsiveWrapper = styled.div<{ $minWidth: number }>`
    width: 100%;
    height: 100%;
    min-height: 0;
    box-sizing: border-box;
    min-width: ${(props) => (props.$minWidth ? `${props.$minWidth}px` : '0')};
`;

// ---------------- <ModalOverlay /> --------------------------------------

export const ModalOverlay = styled.div<{ theme: Theme }>`
    position: fixed;
    z-index: 10000;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    background-color: hsla(0, 0%, 8%, 0.7);

    .box {
        position: absolute;
        top: 30%;
        left: 50%;
        transform: translate(-50%, -30%);
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        max-height: calc(100vh - 2rem);
        box-shadow: 0.05em 0.05em 0.15em 0.05em rgba(0, 0, 0, 0.2);
        background-color: ${(props) => props.theme.tileBackgroundColor};
        color: ${(props) => props.theme.colorSecondaryText};
        border: ${(props) => props.theme.boxBorderStyle};
        border-color: ${(props) => props.theme.tileHeadingSeparColor};

        header {
            font-size: 1.5rem;
            flex-shrink: 0;
            padding: 0.5rem 1rem;
            margin-bottom: 1rem;
            border-width: 0 0 1px 0;
            border-style: solid;
            border-color: ${(props) => props.theme.tileHeadingSeparColor};

            span:first-letter {
                text-transform: uppercase;
            }
        }
    }

    button.close {
        border: none;
        padding: 0 0 0 2em;
        background-color: transparent;
        cursor: pointer;

        img {
            width: 1.2em;
            display: inline-block;
            margin: 0;
            padding: 0;
        }
    }

    button.close:focus {
        outline: none;
    }

    button.close::-moz-focus-inner {
        border: 0;
    }

    header {
        display: flex;
        flex-direction: row;
        justify-content: space-between;
        align-items: center;
        font-size: 1.2rem;
    }

    .modal-content {
        flex-grow: 1;
        min-height: 0;
        overflow: auto;
        padding: 1.25em;
        font-size: 1rem;

        &,
        .raw-html {
            > :first-child {
                margin-top: 0;
            }

            > :last-child {
                margin-bottom: 0;
            }
        }
    }

    .box {
        ${(props) => props.theme.modalBoxStyle}
    }

    ${(props) => props.theme.cssMobileScreen} {
        background-color: hsla(0, 0%, 8%, 0.7);

        .box {
            height: calc(100vh - 2em);
            width: calc(100vw - 1em);
            margin: 0 auto;
        }

        button.close {
            img {
                width: 1.8em;
            }
        }
    }
`;

// ---------------- <WdgTooltip /> --------------------------------------

export const WdgTooltip = styled.div<{ $multiword?: boolean; theme: Theme }>`
    background-color: ${(props: { theme: Theme }) =>
        props.theme.tileBackgroundColor};
    z-index: 10000;
    padding: ${(props) => (props.$multiword ? '0.3em 1em 1.3em 1em' : '1em')};
    border: 1px solid ${(props) => props.theme.colorInvertedSecondaryText};
    border-radius: 3px;
    border-spacing: 0;
    border-collapse: collapse;
    line-height: 1.2em;
    box-shadow: 0 0 5px rgba(0, 0, 0, 0.25);

    .footer {
        margin-top: 0.7em;
    }

    table {
        .value {
            ${(props) => (props.$multiword ? null : 'font-weight: bold')};
            text-align: left;
        }

        .label {
            text-align: ${(props) => (props.$multiword ? 'center' : 'right')};
            padding: ${(props) =>
                props.$multiword ? '0 10px 0 10px' : '0 0.4em 0 0'};
            ${(props) => (props.$multiword ? 'font-weight: 900' : null)};
            ${(props) => (props.$multiword ? 'color: white' : null)};
        }

        th {
            padding: ${(props) => (props.$multiword ? '10px 0' : '0 0 1em 0')};
            ${(props) => (props.$multiword ? 'text-align: left' : null)};
            ${(props) => (props.$multiword ? 'font-weight: bolder' : null)};
        }

        td {
            text-align: left;
        }

        td.numWh {
            text-align: right;
            padding: ${(props) =>
                props.$multiword ? '0 0 0 10px' : '0 0 0 1em'};
        }

        td.numDec {
            padding: 0;
        }

        td.unit {
            text-align: left;
        }
    }

    ${(props) => props.theme.tooltipBoxStyle}
`;

// ---------------- <BacklinkForm /> --------------------------------------

export const BacklinkButton = styled.a<{
    $createStaticUrl: (file: string) => string;
    theme: Theme;
}>`
    cursor: pointer;
    text-decoration: none;
    color: ${(props) => props.theme.colorDefaultLink};

    &:hover {
        text-decoration: underline;
    }

    .icon {
        margin-left: 0.1em;
        width: 0.7em;
        height: 0.7em;
        vertical-align: top;
        display: inline-block;
        background-color: ${(props) => props.theme.colorDefaultLink};
    }
`;

// ---------------- <SourceInfoBox /> --------------------------------------

export const SourceInfoBox = styled.div<{
    theme: Theme;
    $createStaticUrl: (file: string) => string;
}>`
    font-size: 1.1em;

    ul.information-tab-sel {
        list-style-type: none;
        text-align: center;
        margin-top: 0;
        margin-bottom: 2.5em;
        padding: 0;

        li {
            display: inline-block;
            font-size: 1em;

            a {
                color: ${(props) => props.theme.colorDefaultText};
                cursor: pointer;
                margin: 0 0.6em;
                text-decoration: none;
            }

            a.current {
                border-color: ${(props) => props.theme.colorLogoBlueShining};
                border-style: solid;
                border-width: 0 0 2px 0;
            }

            .separ {
            }
        }
    }

    table.struct-info {
        th {
            text-align: left;
            font-weight: normal;
            color: ${(props) => props.theme.colorLogoPink};
        }
    }

    h2 {
        margin-bottom: 0;
        margin-top: 0.9em;
        font-size: 1.2em;
        font-weight: normal;
    }

    dl {
        dt {
            margin-bottom: 0.4em;
            color: ${(props) => props.theme.colorLightText};
            font-family: ${(props) => props.theme.condensedFontFamily};
        }

        dd {
            margin-left: 1.2em;
        }

        dd:not(:last-child) {
            margin-bottom: 0.9em;
        }
    }

    .empty-citation-info {
        margin-bottom: 0.7em;
    }

    td.numeric {
        padding-left: 1em;
        text-align: right;
    }

    .keyword {
        border-style: solid;
        border-color: ${(props) => props.theme.colorLogoBlue};
        border-width: 1pt;
        border-radius: 5px;
        margin: 0.4em 0.2em;
        padding: 0.2em 0.4em;
        font-size: small;
    }

    .citation {
        em {
            color: ${(props) => props.theme.colorLogoPink};
        }

        a {
            color: ${(props) => props.theme.colorDefaultLink};
        }
    }

    a.external {
        color: ${(props) => props.theme.colorDefaultLink};

        .icon {
            margin-left: 0.1em;
            width: 0.7em;
            height: 0.7em;
            vertical-align: top;
            display: inline-block;
            background-color: ${(props) => props.theme.colorDefaultLink};
        }
    }
`;

export const Paginator = styled.span`
    a {
        cursor: pointer;
    }

    a.disabled {
        cursor: default;
    }

    .arrow {
        width: 1em;
        display: inline-block;
        vertical-align: middle;
    }

    input.page {
        width: 3em;
        margin-left: 0.3em;
        margin-right: 0.3em;
    }
`;

// ---------------- <ToggleButton /> --------------------------------------

export const ToggleButton = styled.div<{
    $checked: boolean;
    $disabled?: boolean;
    $higherContractCircle?: boolean;
    theme: Theme;
}>`
    position: relative;
    display: inline-block;
    width: 3em;
    height: 1.5em;
    background-color: ${(props) =>
        props.$checked
            ? props.theme.colorLogoBlue
            : props.theme.pageBackgroundColor};
    border-radius: 0.75em;
    cursor: ${(props) => (props.$disabled ? 'not-allowed' : 'pointer')};
    transition: background-color 0.3s ease;
    opacity: ${(props) => (props.$disabled ? 0.5 : 1)};

    &:hover {
        background-color: ${(props) =>
            props.$disabled
                ? props.$checked
                    ? props.theme.pageBackgroundColor
                    : props.theme.pageBackgroundColor
                : props.$checked
                  ? props.theme.colorLogoBlue
                  : props.theme.pageBackgroundColor};
    }

    .toggle-circle {
        position: absolute;
        top: 0.15em;
        left: ${(props) => (props.$checked ? '1.5em' : '0.15em')};
        width: 1.2em;
        height: 1.2em;
        background-color: ${(props) => props.theme.toggleButtonCircleColor};
        border-radius: 50%;
        transition: left 0.3s ease;
        box-shadow: 0 2px 4px
            color-mix(
                in srgb,
                ${(props) => props.theme.toggleButtonCircleColor} 20%,
                black
            );
    }
`;

// ---------------- <Subtile /> --------------------------------------

export const Subtile = styled.div<{
    theme: Theme;
    $isHeadless: boolean;
    $isMaxHeight: boolean;
}>`
    margin-top: ${(props) => (props.$isHeadless ? '0' : '1em')};
    flex-grow: ${(props) => (props.$isMaxHeight ? '1' : 'initial')};
    color: ${(props) => props.theme.colorSecondaryText};
    border-radius: ${(props) => props.theme.tileBorderRadius};
    box-shadow: ${(props) => props.theme.tileShadow};
    background-color: ${(props) => props.theme.tileBackgroundColor};
    display: flex;
    flex-direction: column;

    .wag-tile-body {
        display: flex;
        padding: 1.25em;
    }

    .disambig {
        display: block;
        margin-top: 0.4em;
        cursor: pointer;
    }
`;

// -------------- <TweakBox /> --------------------------------------

export const TweakBox = styled.div<{ theme: Theme }>`
    left: 0;
    right: 0;
    border-radius: ${(props) => props.theme.formElementsBorderRadius};
    background-color: ${(props) => props.theme.colorSuperlightGrey};
    padding: 1em;
    margin-bottom: 1.5em;
`;

// ------------ <SVGMask /> ----------------------------

export const SVGMaskIcon = styled.span<{ theme: Theme; src: string }>`
    display: block;
    mask-image: url(${(props) => props.src});
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
`;

// ---------------- <Scroller /> --------------------------------------

export const ScrollerWrapper = styled.div<{ theme: Theme }>`
    position: relative;
    min-height: 0;
    display: flex;
    flex-direction: column;

    .scrollbar-track {
        position: absolute;
        top: 0.25em;
        bottom: 0.25em;
        right: 0.15em;
        width: 0.5em;
        border-radius: 0.2em;
        background-color: ${(props) =>
            `color-mix(in srgb, ${props.theme.colorDefaultText} 6%, transparent)`};
    }

    .scrollbar-thumb {
        position: absolute;
        left: 0;
        right: 0;
        border-radius: 0.25em;
        background-color: ${(props) => props.theme.colorDefaultText};
        opacity: 0.5;
        cursor: grab;
        touch-action: none;

        &:hover,
        &.dragging {
            opacity: 0.8;
        }

        &.dragging {
            cursor: grabbing;
        }
    }
`;

export const Scroller = styled.div<{ theme: Theme }>`
    padding: 0.5em;
    overflow-y: auto;

    /* Native scrollbar is hidden and a custom always-visible one is rendered
       instead - Firefox overlay scrollbars cannot be forced visible via CSS. */
    scrollbar-width: none;
    &::-webkit-scrollbar {
        display: none;
    }

    /* top/bottom faders - a mask keeps them independent of the background */
    --fade-top: 0px;
    --fade-bottom: 0px;
    mask-image: linear-gradient(
        to bottom,
        transparent 0,
        black var(--fade-top),
        black calc(100% - var(--fade-bottom)),
        transparent 100%
    );

    &.fade-top {
        --fade-top: 2.5em;
    }

    &.fade-bottom {
        --fade-bottom: 2.5em;
    }

    &.scrollable {
        padding-right: 1em;
    }
`;
