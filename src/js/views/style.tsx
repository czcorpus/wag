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

import { styled, css } from 'styled-components';
import { Theme } from '../page/theme.js';

// ---------------- <WdglanceMain /> --------------------------------------

export const WdglanceMain = styled.div``;

// ---------------- <MessagesBox /> --------------------------------------

export const MessagesBox = styled.div`
    position: fixed;
    right: 20px;
    z-index: 10000;
    top: 20px;
`;

// ---------------- <Messages /> --------------------------------------

export const Messages = styled.ul`
    max-width: 30em;
    list-style-type: none;
    position: relative;
    margin: 0;
    padding: 0;
`;

// ---------------- <SystemMessage /> --------------------------------------

export const SystemMessage = styled.li<{ theme: Theme }>`
    background-color: ${(props) => props.theme.tileBackgroundColor};
    box-shadow: 0.05em 0.05em 0.15em 0.05em rgba(0, 0, 0, 0.2);
    color: ${(props) => props.theme.colorDefaultText};
    margin: 0;
    padding: 0;

    .wrapper {
        display: block;
        padding: 1.2em 0.5em 1.2em 0.5em;
        margin-top: 0.2em;
        margin-bottom: 0.2em;

        .flex {
            width: 100%;
            display: flex;
            flex-direction: row;
            align-items: center;
            justify-content: start;

            > *:not(:last-child):not(:first-child) {
                margin-left: 1em;
                margin-right: 1em;
            }

            > *:first-child {
                margin-left: 0.5em;
            }

            > *:last-child {
                margin-right: 0.5em;
            }

            .info-icon {
                width: 1.2em;
                display: block;
            }

            p.text {
                margin: 0;
                flex-grow: 1;
                overflow: hidden;
            }

            .close {
                a {
                    cursor: pointer;

                    img {
                        display: block;
                        width: 1em;
                    }
                }
            }
        }
    }
`;

// ---------------- <WdglanceControls /> --------------------------------------

export const WdglanceControls = styled.div<{ theme: Theme }>`
    display: flex;
    width: 100%;
    justify-content: center;
    padding: 0.5em 0 1em 0;

    &.result-page-mode {
        padding-bottom: 0;

        .main {
            margin-top: 1.5em;
            margin-bottom: 1em;

            ${(props) => props.theme.cssMobileScreen} {
                margin: 0.5em 0;
            }
        }
    }

    .main {
        margin-top: 5em;
        margin-bottom: 3em;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;

        .query {
            display: flex;
            align-items: center;
        }

        ${(props) => props.theme.cssMobileScreen} {
            margin: 0.5em 0;
        }
    }

    ${(props) => props.theme.cssMobileScreen} {
        padding: 0;
        margin-bottom: 2em;
    }
`;

// -------------- <StrictEqButton /> -----------------------------------------

export const StrictEqButton = styled.div<{ theme: Theme }>`
    display: flex;
    align-items: center;
    flex-grow: 1;
    justify-content: flex-end;
    font-size: 0.7rem;
    color: ${(props) => props.theme.colorLightText};

    span.label {
        display: flex;
        align-items: center;
        margin-right: 0.4rem;
    }
`;

// --------------- <CloseCmpInputButton /> ---------------------------------

export const CloseCmpInputButton = styled.div<{ theme: Theme }>`
    color: ${(props) => props.theme.colorLogoPink};
    font-size: 1.5rem;
    font-weight: bold;
    cursor: pointer;

    &.on {
        opacity: 0.9;
    }

    &.off {
        opacity: 0.3;
    }
`;

// -------------- <AddCmpQueryField /> ---------------------------------------

export const AddCmpQueryField = styled.div<{ theme: Theme }>`
    color: ${(props) => props.theme.colorLogoBlue};
    width: 1.2rem;
    height: 1.2rem;
    cursor: pointer;
    display: flex;

    img {
        display: block;
        width: 1.2rem;
        height: 1.2rem;
    }
`;

// -------------- <QueryFields /> --------------------------------------------

export const QueryFields = styled.div<{ theme: Theme }>`
    display: flex;
    flex-direction: column;

    &.single {
        width: 22.5em;
    }

    &.cmp {
        width: 25em;
    }

    &.translat {
        width: 30em;
    }

    .input-and-submit {
        display: flex;
        justify-content: center;
        align-items: center;
    }

    ${(props) => props.theme.cssMobileScreen} {
        width: 100% !important;
    }
`;

// -------------- <SubmitButton /> -------------------------------------------

export const SubmitButton = styled.span<{ theme: Theme }>`
    && {
        flex-grow: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding-top: 1rem;
        padding-bottom: 1rem;

        button {
            cursor: pointer;
            display: flex;
            justify-content: center;
            width: 5rem;
            border: none;
            background-color: ${(props) =>
                props.theme.queryFormButtonBackgroundColor};
            padding: 0.3rem 0;
            //border: 1px solid rgba(0, 0, 0, 0.8);
            box-shadow:
                0 4px 14px rgba(0, 0, 0, 0.25),
                0 2px 4px rgba(0, 0, 0, 0.15);
            border-radius: ${(props) => props.theme.formElementsBorderRadius};

            .icon {
                background-color: ${(props) =>
                    props.theme.queryFormButtonIconColor};
                width: 1rem;
                height: 1rem;
            }
        }

        button:hover {
            .icon {
                background-color: ${(props) =>
                    props.theme.queryFormButtonIconHoverColor};
            }
        }
    }

    ${(props) => props.theme.cssMobileScreen} {
        button {
            padding: 0.5em 1.5em 0.5em 1.5em;
        }

        button:hover {
            .icon {
                background-color: ${(props) =>
                    props.theme.queryFormButtonIconColor} !important;
            }
        }
    }
`;

// -------------- <SingleQueryInput /> ---------------------------------------

export const SingleQueryInput = styled.span<{
    theme: Theme;
    $cmpContext: boolean;
}>`
    &&& {
        padding: 0.2rem 0 0.2rem 0;
        margin: 0;
        align-items: center;
        display: flex;
        flex-grow: 2;

        .input-box {
            display: flex;
            align-items: center;
            flex-grow: 1;
            min-width: 0;
            border-radius: ${(props) => props.theme.formElementsBorderRadius};
        }

        input {
            width: 100%;
            border: ${(props) => props.theme.textInputBorderStyle};
            outline: none;
            border-radius: ${(props) => props.theme.formElementsBorderRadius};
            background-color: ${(props) =>
                props.theme.textInputBackgroundColor};
        }

        input:focus {
            border: ${(props) => props.theme.textInputBorderStyle};
            border-color: ${(props) => props.theme.colorLogoBlue};
            outline: none;
            background-color: ${(props) =>
                props.theme.textInputBackgroundColor};
        }

        input::placeholder {
            opacity: 0.6;
        }
    }

    &&&:not(.integrated-submit) input:focus {
        ${(props) => props.theme.textInputFocusStyle}
    }

    &&&.integrated-submit {
        padding: 1.2rem 0;

        .input-box {
            align-items: stretch;
            overflow: hidden;
            border: ${(props) => props.theme.textInputBorderStyle};
            background-color: ${(props) =>
                props.theme.textInputBackgroundColor};
        }

        input,
        input:focus {
            border: none;
            border-radius: 0;
        }

        ${SubmitButton} {
            padding: 0;
            align-self: stretch;
        }

        button {
            width: 2.5rem;
            height: 100%;
            padding: 0.5rem 0;
            border: none;
            border-radius: 0;
            box-shadow: none;
        }

        .input-box:focus-within {
            border-color: ${(props) => props.theme.colorLogoBlue};
            ${(props) => props.theme.textInputFocusStyle}
        }
    }

    .num {
        color: ${(props) => props.theme.colorDefaultText};
        font-weight: bold;
    }

    &&.invalid {
        border-color: ${(props) => props.theme.colorLogoOrange};
    }

    .controls {
        display: flex;
        flex-direction: row;
        margin-left: 0.3rem;
    }
`;

// ------

const generalQueryFieldProps = css<{ theme: Theme }>`
    border-color: ${(props) => props.theme.queryFormBorderColor};
    border-width: 1.5px;
    border-style: solid;
    border-radius: ${(props) => props.theme.formElementsBorderRadius};
    background-color: ${(props) => props.theme.queryFormBackgroundColor};
`;

const collapsedQueryFieldProps = css<{ theme: Theme }>`
    border-radius: ${(props) => props.theme.formElementsBorderRadius};
    background-color: ${(props) => props.theme.queryFormBackgroundColor};
`;

// -------------- <MultiQueryField /> --------------------------------------

export const MultiQueryField = styled.ul<{
    theme: Theme;
    $isCollapsed: boolean;
}>`
    display: flex;
    flex-direction: column;
    align-items: center;
    margin: 0;
    padding: ${(props) =>
        props.$isCollapsed ? '0.1rem 0.3rem' : '1.4rem 1.4rem 0 1.4rem'};
    width: ${(props) => props.theme.queryFormInputWidth};
    ${(props) =>
        props.$isCollapsed ? collapsedQueryFieldProps : generalQueryFieldProps}
    list-style-type: none;

    .input-group {
        list-style-type: none;
        text-align: left;
        margin: 0;
        padding: 0;
        flex-grow: 2;
    }

    li {
        display: flex;
        width: 100%;
        box-sizing: content-box;
    }

    > .controls {
        display: flex;
        align-items: center;
        padding-left: 0.5rem;
        padding-right: 0.5rem;
        margin-top: 0.4rem;
    }
`;

// -------------- <ExactFormCheckbox /> --------------------------------------

export const ExactFormCheckbox = styled.span<{ theme: Theme }>`
    display: flex;
    align-items: center;
    justify-content: flex-start;
    font-size: 0.8em;
    margin-top: 0.5em;
    padding-left: 0.6em;
    color: ${(props) => props.theme.colorDefaultText};
`;

// -------------- <RemoveCmpQueryField /> ---------------------------------------

export const RemoveCmpQueryField = styled.div`
    display: inline-block;
    padding: 0;
    margin: 0;

    button {
        display: block;
        background: none;
        border: none;
        padding: 0;
        cursor: pointer;

        img {
            width: 1em;
            display: block;
        }
    }
`;

// -------------- <LemmaSelector /> ------------------------------------------

export const LemmaSelector = styled.div<{ theme: Theme }>`
    font-size: 80%;
    padding: 0.8em 0 0 0;
    text-align: center;
    color: ${(props) => props.theme.colorLightText};

    .curr {
        font-size: 125%;
        color: ${(props) => props.theme.colorLogoPinkHiContrast};
    }

    .variants > ul {
        display: inline;
        margin: 0;
        padding: 0;
        list-style-type: none;

        li {
            margin: 0;
            padding: 0;
            display: inline-block;

            a {
                color: ${(props) => props.theme.colorLogoBlueHiContrast};
                cursor: pointer;
            }

            a:hover {
                text-decoration: underline;
            }

            span {
                white-space: pre;
            }
        }
    }

    a.modal-box-trigger {
        cursor: pointer;
        color: ${(props) => props.theme.colorLogoPink};
    }

    .multiple-queries {
        font-size: 1.25em;
        text-align: left;
        padding: 0 1em 1em 1em;

        .variants {
            text-align: left;

            select {
                padding: 0.4em 0.7em 0.4em 0;
            }

            .single {
                padding-left: 0.3em;
            }

            h2.query-num {
                font-size: 1.1em;
                margin-right: 1em;
                display: inline-block;
                letter-spacing: 0.1em;
            }

            ul {
                display: block;
                list-style-type: none;
                text-align: left;
            }

            li {
                margin: 0;
                padding: 0.1em 0;
                display: block;

                em {
                    font-style: normal;
                    color: ${(props) => props.theme.colorLogoPink};
                }

                input[type='radio'] {
                    display: inline-block;
                    padding: 0;
                    vertical-align: middle;
                    margin: 0 0.3em 0 0;
                }
            }
        }

        h2.query-num:first-child h2.query-num {
            margin-top: 0;
        }

        .buttons {
            margin-top: 2em;
            text-align: center;
        }
    }
`;

// -------------- <Suggestions /> --------------------------------------------

export const Suggestions = styled.div<{ theme: Theme }>`
    font-size: 90%;
    padding: 0;
    color: ${(props) => props.theme.colorLightText};
    text-align: center;

    a {
        text-decoration: none;
        color: ${(props) => props.theme.colorDefaultLink};
    }
`;

// -------------- <SubmenuTile /> --------------------------------------------

export const SubmenuTile = styled.section<{ theme: Theme }>`
    display: flex;
    flex-direction: column;
    padding: 0;
    justify-content: center;

    .hline {
        width: 50%;
        margin: 0.5em auto;
        height: 0;
        border-top: 1px solid ${(props) => props.theme.colorLightText};
    }
`;

// --------------- <HamburgerButton /> --------------------------------------

export const HamburgerButton = styled.button<{ theme: Theme }>`
    position: relative;

    .hamburger-icon {
        margin: 0 0.5em;
        position: absolute;
        left: 0;
    }
`;

// --------------- <MenuTabs /> --------------------------------------

export const MenuTabs = styled.div<{ theme: Theme }>`
    display: flex;
    justify-content: space-between;
    margin-top: 2em;
    flex-grow: 1;

    &.empty {
        display: none;
    }

    nav {
        display: flex;
        align-items: center;
        color: ${(props) => props.theme.colorDefaultText};

        .item {
            display: block;
            position: relative;
            padding: 0.2em 0.8em;

            a {
                display: flex;
                align-items: center;
                cursor: pointer;
                text-decoration: none;
                color: ${(props) => props.theme.switchLinkColor};
            }

            a:hover {
                color: ${(props) => props.theme.switchLinkHoverColor};
            }
        }

        .separ {
            display: flex;
            align-items: center;
            font-size: 1.5em;
            color: ${(props) => props.theme.switchLinkCurrentColor};
        }

        .item.current a::after {
            content: '';
            position: absolute;
            left: 10px;
            right: 10px;
            bottom: 0;
            height: 2px;
            background-color: ${(props) => props.theme.switchLinkCurrentColor};
            transform: translateY(3px);
        }
    }

    ${(props) => props.theme.cssMobileScreen} {
        flex-direction: column;
        margin-top: 2em;
        background-color: ${(props) => props.theme.tileBackgroundColor};
        border-radius: ${(props) => props.theme.formElementsBorderRadius};

        nav {
            flex-direction: column;

            .separ {
                display: none;
            }

            .item.current {
                display: none;
            }
        }

        nav.collapsed {
            overflow: hidden;
            border-style: none;
            height: 0em;
        }
    }
`;

// --------------- <OtherVariantsMenu /> --------------------------------------

export const OtherVariantsMenu = styled.div<{ theme: Theme }>`
    ${(props) => props.theme.cssMobileScreen} {
        border-style: solid;
        border-color: ${(props) => props.theme.tileHeadingSeparColor};
        border-width: 1px 0 0 0;
    }
`;

// -------------- <QueryTypeSelector /> --------------------------------------

export const QueryTypeSelector = styled.div<{ theme: Theme }>`
    &:only-child {
        margin: 0 auto;
    }

    span.disabled {
        color: ${(props) => props.theme.colorLightText};
        opacity: 0.5;
        cursor: default;
    }
`;

// ---------------- <TileContainer /> ----------------------------------------

export const TileContainer = styled.section<{
    theme: Theme;
    $isSubtileContainer: boolean;
}>`
    padding: 0.2em;
    display: flex;

    &.headless {
        .loader-wrapper {
            .loader-wrapper-abs {
                height: ${(props) => props.theme.tileBorderRadius};
                border-radius: ${(props) => props.theme.tileBorderRadius}
                    ${(props) => props.theme.tileBorderRadius} 0 0;
            }
        }
    }

    .tile {
        box-sizing: border-box;
        height: 100%;
        display: flex;
        flex-direction: column;
        flex-grow: 1;
        font-size: 0.92em;
        color: ${(props) => props.theme.colorSecondaryText};
        border-radius: ${(props) =>
            props.$isSubtileContainer ? 'none' : props.theme.tileBorderRadius};
        box-shadow: ${(props) =>
            props.$isSubtileContainer ? 'none' : props.theme.tileShadow};
        background-color: ${(props) =>
            props.$isSubtileContainer
                ? 'transparent'
                : props.theme.tileBackgroundColor};
    }

    .tile-body {
        padding: 1.35em;
        text-align: justify;
        line-height: 1.6;
    }

    ${(props) => props.theme.cssMobileScreen} {
        scroll-snap-align: start;
        scroll-margin-top: 1em;
    }

    &.highlighted {
        box-shadow: 0.09em 0.09em 0.15em 0.09em rgba(226, 0, 122, 0.7);
    }

    &&&.hidden-no-data {
        display: none;
    }

    .wag-tile-body {
        display: flex;
        flex-grow: 1;
        flex-direction: column;
        padding: ${(props) => (props.$isSubtileContainer ? '' : '1.25em')};
    }

    .wag-tile-body a {
        color: ${(props) => props.theme.colorDefaultLink};
        text-decoration: none;
    }

    .wag-tile-body a:hover {
        text-decoration: underline;
    }

    .wag-tile-body.error .message,
    .wag-tile-body.empty .message {
        display: flex;
        align-items: center;
        align-content: center;

        p {
            font-size: 1.1em;
        }

        .MessageStatusIcon {
            margin-right: 1.3em;

            img {
                width: 1.7em;
                display: block;
            }
        }
    }

    .wag-tile-body.error .report {
        font-size: 1.2em;
        text-align: center;
    }

    .wag-tile-header {
        border-radius: ${(props) => props.theme.tileBorderRadius}
            ${(props) => props.theme.tileBorderRadius} 0 0;
        padding: 0.625em 1.25em;
        border-bottom: 0.1em solid
            ${(props) => props.theme.tileHeadingSeparColor};
    }

    .tile-body.text,
    .wag-tile-body.text {
        .raw-html {
            em {
                color: ${(props) => props.theme.colorLogoPink};
            }

            a {
                color: ${(props) => props.theme.colorDefaultLink};
            }

            a:hover {
                text-decoration: none;
            }

            img {
                width: 1em;
                display: inline-block;
                margin-left: 0em;
                margin-right: 0.1em;
            }
        }
    }

    .panel {
        display: flex;
        flex-direction: row;
        justify-content: space-between;
        align-items: center;

        .window-buttons {
            display: flex;
            flex-direction: row;
            align-items: center;

            span.bar-button {
                display: flex;
                padding: 0 ${(props) => props.theme.tileHeaderIconSpacing};

                &:last-child {
                    padding-right: 0;
                }

                button {
                    display: block;
                    border: none;
                    background-color: transparent;
                    padding: 0;
                    cursor: pointer;

                    img {
                        display: block;
                        width: calc(
                            1.2 * ${(props) => props.theme.tileHeaderIconSize}
                        );
                    }
                }

                button:focus {
                    outline: none;
                }

                button::-moz-focus-inner {
                    border: 0;
                }
            }

            span.TweakButton.bar-button {
                img {
                    width: calc(
                        1.3 * ${(props) => props.theme.tileHeaderIconSize}
                    );
                }
            }

            span.SaveButton.bar-button {
                img {
                    width: ${(props) => props.theme.tileHeaderIconSize};
                }
            }
        }

        .window-buttons > span.disabled {
            button {
                cursor: default;
            }
        }

        h2 {
            margin: 0;
            padding: 0;
            font-size: 1.4rem;
            font-weight: normal;
        }

        h3 {
            font-size: 1.1em;
        }
    }
`;

// ---------------- <NothingFoundBox /> --------------------------------------

export const NothingFoundBox = styled.div`
    font-size: 130%;
    text-align: center;
    max-width: 40em;
    margin: 0 auto;
`;

// ---------------- <TooManyErrorsBox /> --------------------------------------

export const TooManyErrorsBox = styled(NothingFoundBox)`
    font-size: 130%;
    margin-top: 2em;

    a {
        cursor: pointer;
    }
`;

// ---------------- <TilesSections /> --------------------------------------

export const TilesSections = styled.section<{ theme: Theme }>`
    padding: 0.7em;

    & > header .loader {
        position: absolute;
        left: calc(100% - 100px);
    }

    ${(props) => props.theme.cssMobileScreen} {
        padding: 0;
        scroll-snap-type: y proximity;
        overflow-y: auto;
    }

    .wordcloud {
        h3 {
            margin: 1em 0 1em 0;
            font-size: 1rem;
            font-weight: normal;
            color: ${(props) => props.theme.colorDefaultText};
        }

        .clickable:hover {
            filter: brightness(110%);
            cursor: pointer;
        }

        margin-bottom: 2em;
    }
`;

// ---------------- <AboutApp /> -----------------------------------

export const AboutApp = styled.div<{ theme: Theme }>`
    padding: 1em;
`;

// ---------------- <Group /> --------------------------------------

export const Group = styled.section<{ theme: Theme }>`
    & > header {
        padding: 0;
        margin-top: 0;
        margin-bottom: 0.5em;
        margin-left: -1em;

        display: flex;
        align-items: flex-start;
        justify-content: flex-start;
    }

    ${TilesSections} > &:not(:first-child) {
        margin-top: 1.2rem;
    }

    ${(props) => props.theme.cssMobileScreen} {
        & > header {
            margin-left: 0;
            display: block;

            .description {
                margin-top: 0.7em;
                margin-left: 0;
            }
        }
    }
`;

// ---------------- <MinimizedGroup /> --------------------------------------

export const MinimizedGroup = styled.ul<{ theme: Theme }>`
    background-color: ${(props) => props.theme.tileBackgroundColor};
    border-radius: ${(props) => props.theme.formElementsBorderRadius};

    list-style-type: none;
    margin: 0;
    padding: 1.25em;

    li {
        a {
            color: ${(props) => props.theme.colorDefaultLink};
            cursor: pointer;
        }

        a:hover {
            text-decoration: underline;
        }
    }

    li:not(:last-child) {
        margin-bottom: 0.3em;
    }
`;

// ---------------- <Tiles /> --------------------------------------

export const Tiles = styled.section<{ theme: Theme }>`
    display: grid;
    grid-gap: 0.5rem;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr);
    color: #444;

    .app-output {
        display: flex;
        flex-direction: column;

        &.span-1 {
            grid-column: span 1;
        }

        &.span-2 {
            grid-column: span 2;
        }

        &.span-3 {
            grid-column: span 3;
        }
    }

    ${(props) => props.theme.cssMobileScreen} {
        display: flex;
        flex-direction: column;

        .app-output .panel h2 {
            font-size: 1.1em;
        }
    }
`;

// ---------------- <TileGroupButton /> --------------------------------------

export const TileGroupButton = styled.section<{ theme: Theme }>`
    width: 25em;

    &.disabled {
        h2 {
            background-color: ${(props) => props.theme.colorLightText};

            .flex {
                a:hover {
                    color: inherit;
                }

                .switch-common {
                    cursor: default;
                }
            }
        }
    }

    & > * {
        vertical-align: middle;
    }

    h2 {
        background-color: ${(props) => props.theme.colorLogoBlue};
        color: ${(props) => props.theme.colorInvertText};
        border-radius: 6px;
        font-weight: 400;
        font-size: 1.3em;
        box-shadow: 0 -0.1em 0 0 rgba(0, 0, 0, 0.25) inset;
        margin: 0;
        padding: 0.1em;

        .flex {
            display: flex;
            align-items: center;
            justify-content: flex-start;

            > * {
                margin: 0.2em 0;
            }

            > *:first-child {
                margin-left: 0.4em;
            }

            > *:last-child {
                margin-right: 0.4em;
            }

            a {
                cursor: pointer;
            }

            a:hover {
                color: ${(props) => props.theme.colorLogoBlueShining};

                .triangle-wrapper {
                    .triangle-down {
                        border-top: 0.5em solid
                            ${(props) => props.theme.colorLogoBlueShining};
                    }

                    .triangle-right {
                        border-left: 0.5em solid
                            ${(props) => props.theme.colorLogoBlueShining};
                    }
                }
            }

            .triangle-wrapper {
                display: inline-block;
                width: 1.4em;

                > * {
                    vertical-align: center;
                    display: inline-block;
                    width: 0;
                    height: 0;
                }

                .triangle-down {
                    border-left: 0.5em solid transparent;
                    border-right: 0.5em solid transparent;
                    border-top: 0.5em solid
                        ${(props) => props.theme.colorInvertText};
                }

                .triangle-right {
                    border-left: 0.5em solid
                        ${(props) => props.theme.colorInvertText};
                    border-top: 0.5em solid transparent;
                    border-bottom: 0.5em solid transparent;
                }
            }

            .switch-common {
                flex-grow: 2;
                margin-left: 0.4em;
            }

            .help {
                border-style: solid;
                border-color: ${(props) => props.theme.colorInvertText};
                border-width: 0 0 0 1px;
                padding-left: 0.3em;
                font-size: 1.1em;
            }
        }
    }

    ${(props) => props.theme.cssMobileScreen} {
        width: 100%;
        white-space: normal;

        h2 {
            display: block;
            font-size: 1.1em;

            .flex {
                display: flex;
                align-items: center;
                justify-content: space-between;

                a:hover {
                    color: ${(props) => props.theme.colorInvertText};

                    .triangle-wrapper {
                        .triangle-down {
                            border-top: 0.5em solid
                                ${(props) => props.theme.colorInvertText};
                        }

                        .triangle-right {
                            border-left: 0.5em solid
                                ${(props) => props.theme.colorInvertText};
                        }
                    }
                }

                .help {
                    border-width: 0;
                    font-weight: bold;
                    font-size: 120%;
                    padding-right: 0.2em;
                }
            }
        }
    }
`;

// ---------------- <ErrPage /> --------------------------------------

export const ErrPage = styled.div<{ theme: Theme }>`
    margin: 2em auto 3em auto;
    margin-bottom: 2em;
    max-width: 20em;

    .wag-tile {
        color: #000000;
    }

    .centered {
        text-align: center;
    }

    header.err {
        color: ${(props) => props.theme.colorLogoPink};
    }

    a {
        color: ${(props) => props.theme.colorDefaultLink};
    }
`;

// ---------------- <Index /> --------------------------------------

export const Index = styled.div<{ $maxWidth: number; theme: Theme }>`
    position: fixed;
    right: 0;
    margin-top: ${(props) => props.theme.indexPosition};
    display: flex;
    flex-direction: row;
    align-items: stretch;
    z-index: 1000;
    background-color: ${(props) => props.theme.tileBackgroundColor};
    border: ${(props) => props.theme.indexBorderStyle};
    border-right: none;
    border-radius: ${(props) => props.theme.formElementsBorderRadius} 0 0
        ${(props) => props.theme.formElementsBorderRadius};
    overflow: hidden;

    &:hover {
        .index-button {
            color: ${(props) => props.theme.colorLogoBlueShining};
        }
    }

    .index-button {
        display: flex;
        align-items: center;
        padding: 0.5em;
        background-color: ${(props) => props.theme.colorLogoBlue};
        color: ${(props) => props.theme.colorInvertText};
        cursor: default;

        span {
            writing-mode: vertical-rl;
            text-orientation: upright;
            font-weight: bold;
        }
    }

    .index-content {
        white-space: nowrap;
        overflow: hidden;
        width: 0;
        transition: width 0.3s ease;

        a {
            display: block;
            color: ${(props) => props.theme.colorDefaultLink};
            cursor: pointer;
            margin: 0.5em 2em 0.5em 1em;
        }

        a:hover {
            text-decoration: underline;
        }
    }

    .extended {
        width: ${(props) =>
            props.$maxWidth ? `${0.7 * props.$maxWidth}em` : 'fit-content'};
    }

    ${(props) => props.theme.cssMobileScreen} {
        display: none;
    }
`;

// ----------- <LemmaOnlySupportWarning /> ----------------------------

export const LemmaOnlySupportWarning = styled.span`
    a {
        cursor: pointer;

        img {
            display: block;
            width: 1em;
        }
    }
`;

// -------------- <ModalTextContentContainer /> -------------------------------

export const ModalTextContentContainer = styled.div`
    padding: 1rem;
`;

// -------------- <TranslatQueryField /> --------------------------------------

export const TranslatQueryField = styled.div<{ theme: Theme }>`
    display: flex;
    align-items: center;
    flex-direction: column;
    padding: 1.4rem 1.4rem 0 1.4rem;

    ${generalQueryFieldProps}

    .inputs {
        display: flex;
        align-items: center;
        padding-bottom: 0.5rem;

        .arrow {
            margin-right: 0.7rem;
            margin-left: 0.7rem;
            font-size: 1.5rem;
            color: ${(props) => props.theme.colorLightText};
        }
    }

    .translat-lang-selector {
        margin: 0 1em 0 0;
    }
`;
