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

import * as React from 'react';
import { ViewUtils } from 'kombo';
import { ThemeProvider } from 'styled-components';
import { GlobalComponents } from './common/index.js';
import * as S from './style.js';
import { Theme } from '../page/theme.js';
import { GlobalStyle } from './layout/style.js';

export interface ErrPageProps {
    error: [number, string] | null;
}

export function init(
    ut: ViewUtils<GlobalComponents>,
    dynamicTheme: Theme
): React.FC<ErrPageProps> {
    const GlobalStyleWithDynamicTheme = GlobalStyle(dynamicTheme);

    const ErrPage: React.FC<ErrPageProps> = (props) => (
        <ThemeProvider theme={dynamicTheme}>
            <S.ErrPage>
                <GlobalStyleWithDynamicTheme
                    createStaticUrl={ut.createStaticUrl}
                />
                <S.TileContainer
                    className="wag-tile"
                    $isSubtileContainer={false}
                >
                    <div className="tile">
                        <header className="wag-tile-header panel err">
                            {ut.translate('global__server_error')}
                        </header>
                        <div className="tile-body text">
                            <p>
                                <strong>{props.error[0]}:</strong>{' '}
                                {props.error[1]}
                            </p>
                            <p className="centered">
                                <a href={ut.createActionUrl('/')}>
                                    {ut.translate('global__go_to_main_page')}
                                </a>
                            </p>
                        </div>
                    </div>
                </S.TileContainer>
            </S.ErrPage>
        </ThemeProvider>
    );

    return ErrPage;
}
