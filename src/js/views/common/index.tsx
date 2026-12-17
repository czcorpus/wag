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
import { ViewUtils, IActionDispatcher } from 'kombo';
import * as React from 'react';
import { Observable } from 'rxjs';
import { List, Keyboard, pipe, Dict, Color, tuple } from 'cnc-tskit';

import { SystemMessageType, SourceDetails } from '../../types.js';
import { ScreenProps } from '../../page/hostPage.js';
import { Backlink, backlinkIsValid } from '../../page/tile.js';
import { Actions } from '../../models/actions.js';

import * as S from './style.js';
import {
    useIsomorphicLayoutEffect,
    useShrinkToText,
} from '../../page/hooks.js';
import { SourceCitation } from '../../api/abstract/sourceInfo.js';
import { Theme } from '../../page/theme.js';
import { significantFractionDigits } from '../../page/numbers.js';

export interface SourceInfo {
    corp: string;
    subcorp?: string;
    url?: string;
    label?: string;
}

export type TooltipValues = {
    [key: string]: Array<{ value: string | number; unit?: string }>;
} | null;

export interface GlobalComponents {
    TileMinHeightContext: React.Context<number>;

    AjaxLoader: React.FC<{
        htmlClass?: string;
    }>;

    MessageStatusIcon: React.FC<{
        statusType: SystemMessageType;
        isInline?: boolean;
        htmlClass?: string;
    }>;

    NotApplicable: React.FC<{}>;

    TileWrapper: React.FC<{
        isBusy: boolean;
        hasData: boolean;
        tileId: number;
        sourceIdent?: SourceInfo | Array<SourceInfo>;
        supportsTileReload: boolean;
        issueReportingUrl: string;
        isSubtileContainer: boolean;
        showDisambigLinkOnNoData?: boolean;
        backlink?: Backlink | Array<Backlink>;
        htmlClass?: string;
        error?: string;
        noDataMessage?: string;

        /**
         * In case WaG fails to render the subtile group
         * at all, it cannot possibly know any subtile heading.
         * In such situation, it is better to provide a fallback
         * title.
         */
        errorSubtileContainerLabel?: string;

        children: React.ReactNode;

        extraStyle?: string;
    }>;

    ErrorBoundary: React.ComponentClass;

    ModalBox: React.FC<{
        onCloseClick?: () => void;
        title: string;
        tileClass?: string;
        children?: React.ReactNode;
    }>;

    HorizontalBlockSwitch: React.FC<{
        blockIndices: Array<number>;
        currentIdx: number;
        htmlClass?: string;
        onChange: (idx: number) => void;
    }>;

    ImageWithMouseover: React.FC<{
        file: string;
        alt: string;
        file2?: string;
        htmlClass?: string;
    }>;

    ResponsiveWrapper: React.FC<{
        render: (
            width: number,
            height: number
        ) => React.ReactElement<{ width: number; height: number } & {}>;
        minWidth?: number;

        /**
         * Providing cell width fraction (1, 2, 3) may help
         * the wrapper to reduce size in case the box gets
         * potentially too big.
         */
        widthFract?: number;
    }>;

    ElementTooltip: React.FC<{
        x: number;
        y: number;
        visible: boolean;
        caption?: string;
        values: TooltipValues;
        customFooter?: React.ReactElement;

        multiWord?: boolean;
        colors?: (idx: number) => string;
    }>;

    SourceInfoBox: React.FC<{
        data: SourceDetails;
    }>;

    AlignedRechartsTooltip: React.FC<{
        active?: boolean;
        payload?: Array<{ [key: string]: any }>;
        label?: string;
        formatter?: (
            value: string,
            name: string,
            data: { [key: string]: any }
        ) => string | [string, string];
        payloadMapper?: (payload: {
            [key: string]: any;
        }) => Array<{ name: string; value: string | number; unit?: string }>;

        multiWord?: boolean;
        colors?: (idx: number) => string;
        labelFormatter?: (
            label: string,
            data: Array<{ [key: string]: any }>
        ) => string;
    }>;

    Paginator: React.FC<{
        page: number;
        numPages: number;

        onPrev: () => void;
        onNext: () => void;
    }>;

    ToggleButton: React.FC<{
        checked: boolean;
        onChange: (checked: boolean) => void;
        disabled?: boolean;
    }>;

    useMobileComponent: () => boolean;

    Subtile: React.FC<{
        tileId: number;
        heading?: string;
        children: React.ReactNode;
        sourceIdent?: SourceInfo | Array<SourceInfo>;
        backlink?: Backlink | Array<Backlink>;
        isBusy: boolean;
        hasData: boolean;
        setMaxHeight?: boolean;
        showDisambigLinkOnNoData?: boolean;
        noDataMessage?: string;
    }>;

    TweakBox: React.FC<{
        children: React.ReactNode;
    }>;

    SVGMaskIcon: React.FC<{
        src: string;
        className?: string;
    }>;

    /**
     * A vertical scroll container with an always visible custom scrollbar
     * and top/bottom faders. It should be placed in a flex column container
     * with a limited height.
     *
     * @param resetKey when changed, the content is scrolled back to the top
     * @param scrollTo a CSS selector of an element within the content; if set,
     *                 instead of scrolling to the top (on resetKey change),
     *                 the first matching element is scrolled to the center
     * @param follow a CSS selector of element(s) to be kept in view; whenever
     *               it changes, the matching elements are smoothly scrolled
     *               to the center (useful e.g. for following a playback)
     * @param onOverflowChange called (on content/viewport resize) with
     *                 the number of px the content overflows the viewport;
     *                 a negative value means the remaining free space
     */
    Scroller: React.FC<
        React.PropsWithChildren<{
            resetKey?: unknown;
            scrollTo?: string;
            follow?: string;
            className?: string;
            onOverflowChange?: (overflowPx: number) => void;
        }>
    >;
}

export function init(
    dispatcher: IActionDispatcher,
    ut: ViewUtils<{}>,
    resize$: Observable<ScreenProps>,
    theme: Theme
): GlobalComponents {
    // --------------- <AjaxLoader /> -------------------------------------------

    const AjaxLoader: GlobalComponents['AjaxLoader'] = (props) => {
        return (
            <S.AjaxLoader
                src={ut.createStaticUrl('ajax-loader.svg')}
                alt={ut.translate('global__alt_loading')}
                className={props.htmlClass}
            />
        );
    };

    // --------------- <TileLoaderBar /> -------------------------------------------

    const TileLoaderBar: React.FC<{}> = (props) => {
        return (
            <S.TileLoaderBar title={ut.translate('global__alt_loading')}>
                <div className="grad"></div>
            </S.TileLoaderBar>
        );
    };

    // --------------- <MessageStatusIcon /> -------------------------------------------

    const MessageStatusIcon: GlobalComponents['MessageStatusIcon'] = (
        props
    ) => {
        const m = {
            [SystemMessageType.INFO]: 'info-icon.svg',
            [SystemMessageType.WARNING]: 'warning-icon.svg',
            [SystemMessageType.ERROR]: 'error-icon.svg',
        };

        const renderImg = () => {
            if (props.statusType && m[props.statusType]) {
                return (
                    <img
                        className="info-icon"
                        src={ut.createStaticUrl(m[props.statusType])}
                        alt={props.statusType}
                    />
                );
            }
            return null;
        };

        if (props.isInline) {
            return (
                <span
                    className={`MessageStatusIcon${props.htmlClass ? ' ' + props.htmlClass : ''}`}
                >
                    {renderImg()}
                </span>
            );
        } else {
            return (
                <div
                    className={`MessageStatusIcon${props.htmlClass ? ' ' + props.htmlClass : ' icon-box'}`}
                >
                    {renderImg()}
                </div>
            );
        }
    };

    // ------------- <BacklinkButton /> ----------------------------------

    const BacklinkButton: React.FC<{
        backlink: Backlink;
        backlinkHandler: () => void;
    }> = (props) => {
        return (
            <S.BacklinkButton
                $createStaticUrl={ut.createStaticUrl}
                type="button"
                onClick={props.backlinkHandler}
            >
                {typeof props.backlink.label === 'string'
                    ? props.backlink.label
                    : props.backlink.label['en-US']}
                <SVGMaskIcon
                    className="icon"
                    src={ut.createStaticUrl('external-link.svg')}
                />
            </S.BacklinkButton>
        );
    };

    // --------------- <SourceLink /> ------------------------------------------------

    const SourceLink: React.FC<{
        data: SourceInfo;
        onClick: (corp: string, subcorp?: string) => void;
    }> = (props) => {
        if (props.data.url) {
            return (
                <a href={props.data.url} target="_blank">
                    {props.data.label || props.data.corp || props.data.url}
                </a>
            );
        } else if (props.data.corp) {
            return (
                <>
                    <a
                        onClick={() =>
                            props.onClick(props.data.corp, props.data.subcorp)
                        }
                    >
                        {props.data.label || props.data.corp}
                    </a>
                    {!props.data.label && props.data.subcorp ? (
                        <span> / {props.data.subcorp}</span>
                    ) : null}
                </>
            );
        } else {
            return (
                <a
                    onClick={() =>
                        props.onClick(props.data.corp, props.data.subcorp)
                    }
                >
                    {props.data.label ||
                        ut.translate('global__click_for_details')}
                </a>
            );
        }
    };

    // --------------- <SourceReference /> -------------------------------------------

    const SourceReference: React.FC<{
        tileId: number;
        data?: SourceInfo | Array<SourceInfo>;
        backlink?: Backlink | Array<Backlink>;
    }> = (props) => {
        const footerBoxRef = React.useRef<HTMLDivElement>(null);
        useShrinkToText(footerBoxRef);

        const handleSourceClick = (
            corp: string,
            subcorp: string | undefined
        ) => {
            dispatcher.dispatch<typeof Actions.GetSourceInfo>({
                name: Actions.GetSourceInfo.name,
                payload: {
                    tileId: props.tileId,
                    corpusId: corp,
                    subcorpusId: subcorp,
                },
            });
        };

        const handleBacklinkClick = (backlink: Backlink) => {
            dispatcher.dispatch<typeof Actions.FollowBacklink>({
                name: Actions.FollowBacklink.name,
                payload: {
                    tileId: props.tileId,
                    backlink,
                },
            });
        };

        return (
            <div className="source">
                <div className="footer-box" ref={footerBoxRef}>
                    {props.data
                        ? ut.translate('global__source') + ':\u00a0'
                        : null}
                    {props.data
                        ? List.map(
                              (item, i) => (
                                  <React.Fragment
                                      key={`${item.corp}:${item.subcorp}`}
                                  >
                                      {i > 0 ? <span> + </span> : null}
                                      <SourceLink
                                          data={item}
                                          onClick={handleSourceClick}
                                      />
                                  </React.Fragment>
                              ),
                              Array.isArray(props.data)
                                  ? props.data
                                  : [props.data]
                          )
                        : null}
                    {backlinkIsValid(props.backlink) ? (
                        <>
                            ,{'\u00a0'}
                            {ut.translate('global__more_info')}:{'\u00a0'}
                            {pipe(
                                Array.isArray(props.backlink)
                                    ? props.backlink
                                    : [props.backlink],
                                List.filter((v) => !!v),
                                List.sortAlphaBy((v) =>
                                    typeof v.label === 'string'
                                        ? v.label
                                        : v.label['en-US']
                                ),
                                List.map((item, i) => (
                                    <React.Fragment key={`${item.label}:${i}`}>
                                        {i > 0 ? <span>, </span> : null}
                                        <BacklinkButton
                                            backlink={item}
                                            backlinkHandler={() =>
                                                handleBacklinkClick(item)
                                            }
                                        />
                                    </React.Fragment>
                                ))
                            )}
                        </>
                    ) : null}
                </div>
            </div>
        );
    };

    // ------------------- <SourceCitations /> -----------------------------------------

    const SourceCitations: React.FC<{
        data: SourceCitation;
    }> = (props) => {
        if (
            props.data.papers.length > 0 ||
            props.data.main ||
            props.data.otherBibliography
        ) {
            return (
                <>
                    <h2>
                        {ut.translate('global__corpus_as_resource_{corpus}', {
                            corpus: props.data.sourceName,
                        })}
                        :
                    </h2>
                    <div
                        className="html"
                        dangerouslySetInnerHTML={{ __html: props.data.main }}
                    />
                    {props.data.papers.length > 0 ? (
                        <>
                            <h2>{ut.translate('global__references')}:</h2>
                            {List.map(
                                (item, i) => (
                                    <div
                                        key={i}
                                        className="html"
                                        dangerouslySetInnerHTML={{
                                            __html: item,
                                        }}
                                    />
                                ),
                                props.data.papers
                            )}
                        </>
                    ) : null}
                    {props.data.otherBibliography ? (
                        <>
                            <h2>
                                {ut.translate('global__general_references')}:
                            </h2>
                            <div
                                className="html"
                                dangerouslySetInnerHTML={{
                                    __html: props.data.otherBibliography,
                                }}
                            />
                        </>
                    ) : null}
                </>
            );
        } else {
            return (
                <div className="empty-citation-info">
                    {ut.translate('global__no_citation_info')}
                </div>
            );
        }
    };

    // ------------------ <SourceInfoBox /> --------------------------------------------

    const SourceInfoBox: React.FC<{
        data: SourceDetails;
    }> = (props) => {
        const mkStyle = (bgCol: string) => ({
            color: pipe(
                bgCol,
                Color.importColor(1),
                Color.textColorFromBg(),
                Color.color2str()
            ),
            backgroundColor: pipe(
                bgCol,
                Color.importColor(1),
                ([r, g, b, o]) => {
                    return tuple(r, g, b, 0.6);
                },
                Color.color2str()
            ),
        });

        const renderKeywords = () => {
            if (props.data.keywords && props.data.keywords.length > 0) {
                return props.data.keywords.map((kw) => (
                    <span
                        key={kw.name}
                        className="keyword"
                        style={kw.color ? mkStyle(kw.color) : undefined}
                    >
                        {kw.name}
                    </span>
                ));
            } else {
                return '-';
            }
        };

        return (
            <S.SourceInfoBox $createStaticUrl={ut.createStaticUrl}>
                {props.data.backlink ? (
                    <>
                        <h2>
                            <b>{props.data.backlink.key}</b>{' '}
                            {List.map(
                                (link, i) => (
                                    <>
                                        {i > 0 ? ', ' : null}
                                        <a
                                            className="external"
                                            href={link.url}
                                            target="_blank"
                                            rel="noopener"
                                        >
                                            {link.label}
                                            <SVGMaskIcon
                                                className="icon"
                                                src={ut.createStaticUrl(
                                                    'external-link.svg'
                                                )}
                                            />
                                        </a>
                                    </>
                                ),
                                props.data.backlink.links
                            )}
                        </h2>
                        <hr />
                    </>
                ) : null}
                <h2>{props.data.title}</h2>
                <p>{props.data.description}</p>
                {props.data.href ? (
                    <p>
                        {ut.translate('global__more_info')}:{' '}
                        <a
                            className="external"
                            href={props.data.href}
                            target="_blank"
                            rel="noopener"
                        >
                            {props.data.href}
                            <SVGMaskIcon
                                className="icon"
                                src={ut.createStaticUrl('external-link.svg')}
                            />
                        </a>
                    </p>
                ) : null}
                {props.data.keywords && props.data.keywords.length > 0 ? (
                    <>
                        <h2>{ut.translate('global__keywords')}:</h2>
                        <p>{renderKeywords()}</p>
                    </>
                ) : null}
                {props.data.citationInfo ? (
                    <SourceCitations data={props.data.citationInfo} />
                ) : null}
            </S.SourceInfoBox>
        );
    };

    // --------------- <TileReloadControl /> -------------------------------------------

    const TileReloadControl: React.FC<{
        tileId: number;
    }> = (props) => {
        const handleClick = () => {
            dispatcher.dispatch<typeof Actions.RetryTileLoad>({
                name: Actions.RetryTileLoad.name,
                payload: { tileId: props.tileId },
            });
        };

        return (
            <S.TileReloadControl>
                <a onClick={handleClick}>
                    {ut.translate('global__retry_reload')} {'\u21bb'}
                </a>
            </S.TileReloadControl>
        );
    };

    // --------------- <ErrorReportControl /> -------------------------------------------

    const ErrorReportControl: React.FC<{
        url: string;
    }> = (props) => {
        return (
            <p className="report">
                <a href={props.url} target="_blank" rel="noopener">
                    {ut.translate('global__report_the_problem')}
                </a>
            </p>
        );
    };

    // --------------- <NotApplicable /> -------------------------------------------

    const NotApplicable: React.FC<{}> = (props) => {
        const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

        React.useEffect(() => {
            const canvas = canvasRef.current;
            if (!canvas) {
                return;
            }

            const parent = canvas.parentElement;
            const width = parent?.clientWidth || canvas.width || 120;
            const height = parent?.clientHeight || canvas.height || 40;

            canvas.width = width;
            canvas.height = height;
            canvas.style.width = '100%';
            canvas.style.height = 'auto';
            canvas.style.aspectRatio = `${width} / ${height}`;

            const context = canvas.getContext('2d');
            if (!context) {
                return;
            }

            const fontWidth = Math.min(width / 3, (4 * height) / 5);
            context.clearRect(0, 0, width, height);
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.font = `normal ${fontWidth}px sans-serif`;
            context.fillStyle = theme.colorSuperlightGrey;
            context.fillText('N/A', width / 2, height / 2);
        }, []);

        return <canvas ref={canvasRef} {...props} />;
    };

    // --------------- <TileWrapper /> -------------------------------------------

    const TileWrapper: GlobalComponents['TileWrapper'] = (props) => {
        const handleAreaClick = () => {
            dispatcher.dispatch<typeof Actions.TileAreaClicked>({
                name: Actions.TileAreaClicked.name,
                payload: {
                    tileId: props.tileId,
                },
            });
        };
        if (props.isBusy && !props.hasData) {
            return (
                <S.TileWrapper $extraStyle={props.extraStyle}>
                    <div
                        className={
                            'wag-tile-body' +
                            (!props.isSubtileContainer ? ' content' : '')
                        }
                    >
                        {props.isSubtileContainer ? (
                            <Subtile
                                hasData={false}
                                isBusy={true}
                                tileId={props.tileId}
                            >
                                <p>
                                    <AjaxLoader htmlClass="centered" />
                                </p>
                            </Subtile>
                        ) : (
                            <p>
                                <AjaxLoader htmlClass="centered" />
                            </p>
                        )}
                    </div>
                </S.TileWrapper>
            );
        } else if (props.error) {
            return (
                <S.TileWrapper $extraStyle={props.extraStyle}>
                    <div
                        className={
                            'wag-tile-body error' +
                            (!props.isSubtileContainer ? ' content' : '')
                        }
                    >
                        {wrapInSubtileIfTrue(
                            {
                                hasData: true,
                                isBusy: false,
                                tileId: props.tileId,
                                showDisambigLinkOnNoData:
                                    props.showDisambigLinkOnNoData,
                            },
                            <>
                                <div className="message">
                                    <MessageStatusIcon
                                        statusType={SystemMessageType.ERROR}
                                        isInline={false}
                                    />
                                    <p>{props.error}</p>
                                </div>
                                <div />
                                {props.supportsTileReload ? (
                                    <TileReloadControl tileId={props.tileId} />
                                ) : null}
                                {props.issueReportingUrl ? (
                                    <ErrorReportControl
                                        url={props.issueReportingUrl}
                                    />
                                ) : null}
                            </>,
                            props.errorSubtileContainerLabel || '--',
                            props.isSubtileContainer
                        )}
                    </div>
                </S.TileWrapper>
            );
        } else {
            const htmlClasses = [];
            if (props.htmlClass) {
                htmlClasses.push(props.htmlClass);
            }
            if (!props.hasData && !props.isBusy) {
                htmlClasses.push('empty');
            }
            return (
                <S.TileWrapper
                    $extraStyle={props.extraStyle}
                    className={htmlClasses.join(' ')}
                    onClick={handleAreaClick}
                >
                    {props.isSubtileContainer ? null : (
                        <div
                            className="loader-wrapper"
                            style={{
                                visibility:
                                    props.hasData && props.isBusy
                                        ? 'visible'
                                        : 'hidden',
                            }}
                        >
                            <div className="loader-wrapper-abs">
                                {props.hasData && props.isBusy ? (
                                    <TileLoaderBar />
                                ) : null}
                            </div>
                        </div>
                    )}
                    <div
                        className={`wag-tile-body${!props.isSubtileContainer ? ' content' : ''}${props.hasData ? '' : ' empty'}`}
                    >
                        {props.hasData
                            ? props.children
                            : wrapInSubtileIfTrue(
                                  {
                                      hasData: false,
                                      isBusy: false,
                                      tileId: props.tileId,
                                      showDisambigLinkOnNoData:
                                          props.showDisambigLinkOnNoData,
                                  },
                                  <div className="not-applicable-box">
                                      <div className="message">
                                          <MessageStatusIcon
                                              statusType={
                                                  SystemMessageType.WARNING
                                              }
                                              isInline={false}
                                          />
                                          <p>
                                              {props.noDataMessage ||
                                                  ut.translate(
                                                      'global__no_data_for_current_query'
                                                  )}
                                          </p>
                                      </div>
                                      <p className="not-applicable">
                                          <NotApplicable />
                                      </p>
                                  </div>,
                                  props.errorSubtileContainerLabel || '--',
                                  props.isSubtileContainer
                              )}
                    </div>
                    {!props.isSubtileContainer &&
                    props.hasData &&
                    (props.sourceIdent || props.backlink) ? (
                        <SourceReference
                            data={props.sourceIdent}
                            backlink={props.backlink}
                            tileId={props.tileId}
                        />
                    ) : null}
                </S.TileWrapper>
            );
        }
    };

    // --------------- <ErrorBoundary /> -------------------------------------------

    class ErrorBoundary extends React.Component<
        { children: React.ReactNode },
        { error: string | null }
    > {
        constructor(props) {
            super(props);
            this.state = { error: null };
        }

        componentDidCatch(error, info) {
            console.error(error);
            this.setState({ error: error });
        }

        render() {
            if (this.state.error) {
                return (
                    <div className="wag-tile-body error">
                        <div className="message">
                            <MessageStatusIcon
                                statusType={SystemMessageType.ERROR}
                                isInline={false}
                            />
                            <p>
                                {ut.translate(
                                    'global__failed_to_render_component'
                                )}
                            </p>
                        </div>
                        <div />
                    </div>
                );
            } else {
                return this.props.children;
            }
        }
    }

    // --------------- <ModalBox /> -------------------------------------------

    const ModalBox: GlobalComponents['ModalBox'] = (props) => {
        const ref: React.RefObject<HTMLButtonElement> = React.useRef(null);

        React.useEffect(() => {
            if (ref.current) {
                ref.current.focus();
            }
        }, []);

        const handleKey = (evt: React.KeyboardEvent) => {
            if (evt.key === Keyboard.Value.ESC) {
                props.onCloseClick();
            }
        };

        return (
            <S.ModalOverlay id="modal-overlay">
                <div className="box">
                    <header className="wag-tile-header">
                        <span>{props.title}</span>
                        <button
                            className="close"
                            ref={ref}
                            onClick={props.onCloseClick}
                            onKeyDown={handleKey}
                            title={ut.translate('global__close_modal')}
                        >
                            <img
                                className="filtered"
                                src={ut.createStaticUrl('close-icon.svg')}
                                alt={ut.translate('global__img_alt_close_icon')}
                            />
                        </button>
                    </header>
                    <div
                        className={`modal-content${props.tileClass ? ` ${props.tileClass}` : ''}`}
                    >
                        {props.children}
                    </div>
                    <footer>
                        <div className="fcontent" />
                    </footer>
                </div>
            </S.ModalOverlay>
        );
    };

    // ------- <HorizontalBlockSwitch /> ---------------------------------------------------

    const HorizontalBlockSwitch: GlobalComponents['HorizontalBlockSwitch'] = (
        props
    ) => {
        return (
            <S.HorizontalBlockSwitch className={props.htmlClass}>
                {List.map(
                    (ident) => (
                        <a
                            key={ident}
                            className={`${props.currentIdx === ident ? 'current' : ''}`}
                            onClick={
                                ident != null
                                    ? () => props.onChange(ident)
                                    : undefined
                            }
                        >
                            {'\u25A0'}
                        </a>
                    ),
                    props.blockIndices
                )}
            </S.HorizontalBlockSwitch>
        );
    };

    // --------- <ImageWithMouseover /> ---------------------------------------------------------

    const ImageWithMouseover: GlobalComponents['ImageWithMouseover'] = (
        props
    ) => {
        const [is2ndState, set2ndState] = React.useState(false);

        let file2 = props.file2;
        if (!file2) {
            const items = props.file.split('.');
            file2 = `${items.slice(0, items.length - 1).join('.')}_s.${items[items.length - 1]}`;
        }

        return (
            <img
                src={ut.createStaticUrl(is2ndState ? file2 : props.file)}
                onMouseOver={() => set2ndState(!is2ndState)}
                onMouseOut={() => set2ndState(!is2ndState)}
                alt={props.alt}
            />
        );
    };

    // --------- <ResponsiveWrapper /> ----------------------------------------------

    const ResponsiveWrapper: React.FC<{
        render: (
            width: number,
            height: number
        ) => React.ReactElement<{ width: number; height: number } & {}>;
        minWidth?: number;
        widthFract?: number;
    }> = (props) => {
        const ref = React.useRef<HTMLDivElement>(null);

        const [state, updateState] = React.useState<{
            width: number;
            height: number;
            frameWidth: number;
            frameHeight: number;
        }>({
            width: 1,
            height: 1,
            frameWidth: 1,
            frameHeight: 1,
        });

        const calcAndSetSizes = (): void => {
            if (ref.current) {
                const wrapper = ref.current.closest('.wag-tile  ');
                const cellWidthFract = props.widthFract ?? 1;
                const maxHeightPortion = cellWidthFract > 2 ? 0.4 : 0.5;
                const newWidth = wrapper.getBoundingClientRect().width;
                const newHeight = wrapper.getBoundingClientRect().height;

                updateState({
                    width: newWidth,
                    height: Math.min(
                        window.innerHeight * maxHeightPortion,
                        newHeight
                    ),
                    frameWidth: window.innerWidth,
                    frameHeight: window.innerHeight,
                });
            }
        };

        React.useEffect(() => {
            calcAndSetSizes();
        }, []);

        React.useEffect(() => {
            const subscription = resize$.subscribe(() => {
                calcAndSetSizes();
            });
            return () => {
                subscription.unsubscribe();
            };
        }, []);

        return (
            <S.ResponsiveWrapper $minWidth={props.minWidth} ref={ref}>
                {props.render(state.width, state.height)}
            </S.ResponsiveWrapper>
        );
    };

    // -------------------- <ElementTooltip /> ----------------------------------------------

    const ElementTooltip: GlobalComponents['ElementTooltip'] = (props) => {
        const ref = React.useRef<HTMLDivElement>(null);

        const calcXPos = () =>
            ref.current
                ? Math.max(
                      0,
                      props.x - ref.current.getBoundingClientRect().width - 20
                  )
                : props.x;

        const calcYPos = () => (ref.current ? props.y + 10 : props.y);

        const style: React.CSSProperties = {
            display: props.visible ? 'block' : 'none',
            visibility: ref.current ? 'visible' : 'hidden',
            position: 'absolute',
            top: calcYPos(),
            left: calcXPos(),
        };

        const decimalSeparator = ut.formatNumber(0.1).slice(1, -1);

        return (
            <S.WdgTooltip $multiword={props.multiWord} ref={ref} style={style}>
                <table>
                    <thead>
                        <tr>
                            <th className="value" colSpan={4}>
                                {props.caption}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {pipe(
                            props.values || {},
                            Dict.toEntries(),
                            List.map(([label, values], i) => {
                                const labelTheme =
                                    props.multiWord && props.colors
                                        ? { backgroundColor: props.colors(i) }
                                        : null;
                                return (
                                    <tr key={label}>
                                        <td
                                            className="label"
                                            style={labelTheme}
                                        >
                                            {label}
                                        </td>
                                        {List.flatMap((data, index) => {
                                            if (
                                                typeof data.value === 'number'
                                            ) {
                                                const [numWh, numDec] = ut
                                                    .formatNumber(
                                                        data.value,
                                                        significantFractionDigits(
                                                            data.value,
                                                            1
                                                        )
                                                    )
                                                    .split(decimalSeparator);
                                                return [
                                                    <td
                                                        key={`numWh${index}`}
                                                        className="value numWh"
                                                    >
                                                        {numWh}
                                                    </td>,
                                                    <td
                                                        key={`numDec${index}`}
                                                        className="value numDec"
                                                    >
                                                        {numDec
                                                            ? decimalSeparator +
                                                              numDec
                                                            : null}
                                                    </td>,
                                                    <td
                                                        key={`unit${index}`}
                                                        className="value"
                                                    >
                                                        {data.unit}
                                                    </td>,
                                                ];
                                            } else if (
                                                typeof data.value === 'string'
                                            ) {
                                                return [
                                                    <td
                                                        key={`value${index}`}
                                                        className="value"
                                                        colSpan={2}
                                                    >
                                                        {data.value}
                                                    </td>,
                                                    <td
                                                        key={`unit${index}`}
                                                        className="value"
                                                    >
                                                        {data.unit}
                                                    </td>,
                                                ];
                                            }
                                        }, values)}
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
                {props.customFooter ? (
                    <div className="footer">{props.customFooter}</div>
                ) : null}
            </S.WdgTooltip>
        );
    };

    // -------------------- <AlignedRechartsTooltip /> ----------------------------------------------

    const AlignedRechartsTooltip: GlobalComponents['AlignedRechartsTooltip'] = (
        props?
    ) => {
        const {
            active,
            payload,
            label,
            formatter,
            payloadMapper,
            multiWord,
            colors,
            labelFormatter,
        } = props;
        if (active && payload) {
            const decimalSeparator = ut.formatNumber(0.1).slice(1, -1);
            const formatedLabel = labelFormatter
                ? labelFormatter(label, payload)
                : label;
            return (
                <S.WdgTooltip $multiword={multiWord}>
                    <table>
                        {formatedLabel ? (
                            <thead>
                                <tr>
                                    <th className="value" colSpan={4}>
                                        {formatedLabel}
                                    </th>
                                </tr>
                            </thead>
                        ) : null}
                        <tbody>
                            {List.map(
                                (data, index) => {
                                    const formated_value = formatter
                                        ? formatter(data.value, data.name, data)
                                        : [data.value, data.name];
                                    const [value, label] = Array.isArray(
                                        formated_value
                                    )
                                        ? formated_value
                                        : [formated_value, data.name];
                                    const labelTheme =
                                        multiWord && colors
                                            ? { backgroundColor: colors(index) }
                                            : null;

                                    if ((value || value === 0) && label) {
                                        if (typeof value === 'string') {
                                            return (
                                                <tr key={`${index}:${label}`}>
                                                    <td
                                                        key="name"
                                                        className="label"
                                                        style={labelTheme}
                                                    >
                                                        {label}
                                                    </td>
                                                    <td
                                                        key="value"
                                                        className="value"
                                                        colSpan={2}
                                                    >
                                                        {value}
                                                    </td>
                                                    <td
                                                        key="unit"
                                                        className="value"
                                                    >
                                                        {data.unit}
                                                    </td>
                                                </tr>
                                            );
                                        } else if (Array.isArray(value)) {
                                            return (
                                                <tr key={label}>
                                                    <td
                                                        key="name"
                                                        className="label"
                                                        style={labelTheme}
                                                    >
                                                        {label}
                                                    </td>
                                                    {List.map(([val, unit]) => {
                                                        if (
                                                            typeof val ===
                                                            'string'
                                                        ) {
                                                            return (
                                                                <React.Fragment
                                                                    key={`value:${val}:${unit}`}
                                                                >
                                                                    <td
                                                                        className="value"
                                                                        colSpan={
                                                                            2
                                                                        }
                                                                    >
                                                                        {val}
                                                                    </td>
                                                                    <td className="value">
                                                                        {unit}
                                                                    </td>
                                                                </React.Fragment>
                                                            );
                                                        } else {
                                                            const [
                                                                numWh,
                                                                numDec,
                                                            ] = ut
                                                                .formatNumber(
                                                                    val,
                                                                    significantFractionDigits(
                                                                        val,
                                                                        1
                                                                    )
                                                                )
                                                                .split(
                                                                    decimalSeparator
                                                                );
                                                            return (
                                                                <React.Fragment
                                                                    key={`value:${numWh}:${unit}`}
                                                                >
                                                                    <td className="value numWh">
                                                                        {numWh}
                                                                    </td>
                                                                    <td className="value numDec">
                                                                        {numDec
                                                                            ? decimalSeparator +
                                                                              numDec
                                                                            : null}
                                                                    </td>
                                                                    <td className="value">
                                                                        {unit}
                                                                    </td>
                                                                </React.Fragment>
                                                            );
                                                        }
                                                    }, value)}
                                                </tr>
                                            );
                                        } else if (typeof value === 'number') {
                                            const [numWh, numDec] = ut
                                                .formatNumber(
                                                    value,
                                                    significantFractionDigits(
                                                        value,
                                                        1
                                                    )
                                                )
                                                .split(decimalSeparator);
                                            return (
                                                <tr key={label}>
                                                    <td
                                                        key="name"
                                                        className="label"
                                                        style={labelTheme}
                                                    >
                                                        {label}
                                                    </td>
                                                    <td
                                                        key="valueWh"
                                                        className="numWh"
                                                    >
                                                        {numWh}
                                                    </td>
                                                    <td
                                                        key="valueDec"
                                                        className="numDec"
                                                    >
                                                        {numDec
                                                            ? decimalSeparator +
                                                              numDec
                                                            : null}
                                                    </td>
                                                    <td
                                                        key="unit"
                                                        className="unit"
                                                    >
                                                        {data.unit}
                                                    </td>
                                                </tr>
                                            );
                                        }
                                    }
                                    return null;
                                },
                                payloadMapper
                                    ? List.flatMap(
                                          (p) => payloadMapper(p.payload),
                                          payload
                                      )
                                    : payload
                            )}
                        </tbody>
                    </table>
                </S.WdgTooltip>
            );
        }

        return null;
    };

    // ------------------ <ToggleButton /> -----------------------------------------

    const ToggleButton: GlobalComponents['ToggleButton'] = (props) => {
        const handleClick = () => {
            if (!props.disabled) {
                props.onChange(!props.checked);
            }
        };

        return (
            <S.ToggleButton
                onClick={handleClick}
                $checked={props.checked}
                $disabled={props.disabled}
                role="switch"
                aria-checked={props.checked}
                aria-disabled={props.disabled}
                tabIndex={props.disabled ? -1 : 0}
            >
                <div className="toggle-circle" />
            </S.ToggleButton>
        );
    };

    // ------------------ <Paginator /> --------------------------------------------

    const Paginator: React.FC<{
        page: number;
        numPages: number;

        onPrev: () => void;
        onNext: () => void;
    }> = (props) => {
        return (
            <S.Paginator>
                <a
                    onClick={props.onPrev}
                    className={`${props.page === 1 ? 'disabled' : null}`}
                >
                    <img
                        className="filtered arrow"
                        src={ut.createStaticUrl(
                            props.page === 1
                                ? 'triangle_left_gr.svg'
                                : 'triangle_left.svg'
                        )}
                        alt={ut.translate('global__img_alt_triable_left')}
                    />
                </a>
                <input
                    className="page"
                    type="text"
                    readOnly={true}
                    value={props.page}
                />
                <a
                    onClick={props.onNext}
                    className={`${props.page === props.numPages ? 'disabled' : null}`}
                >
                    <img
                        className="filtered arrow"
                        src={ut.createStaticUrl(
                            props.page === props.numPages
                                ? 'triangle_right_gr.svg'
                                : 'triangle_right.svg'
                        )}
                        alt={ut.translate('global__img_alt_triable_right')}
                    />
                </a>
            </S.Paginator>
        );
    };

    // -------------------- <TweakBox /> -----------------------------

    const TweakBox: React.FC<{
        children: React.ReactNode;
    }> = (props) => {
        return <S.TweakBox>{props.children}</S.TweakBox>;
    };

    // -------------------- <Scroller /> -----------------------------------------------

    const Scroller: GlobalComponents['Scroller'] = (props) => {
        const MIN_THUMB_PX = 20;
        const scrollerRef = React.useRef<HTMLDivElement>(null);
        const contentRef = React.useRef<HTMLDivElement>(null);
        const trackRef = React.useRef<HTMLDivElement>(null);
        const thumbRef = React.useRef<HTMLDivElement>(null);
        // current thumb geometry in px (relative to the track); it is written
        // directly to the thumb element (see update()) so that it gets applied
        // within the same frame as a resize - going through React state would
        // render it one frame late and the thumb would visibly jump
        const thumbGeomRef = React.useRef<{
            top: number;
            height: number;
        } | null>(null);
        const dragRef = React.useRef<{
            startY: number;
            startScrollTop: number;
        } | null>(null);
        const [isScrollable, setIsScrollable] = React.useState(false);
        const [dragging, setDragging] = React.useState(false);
        const [fadeTop, setFadeTop] = React.useState(false);
        const [fadeBottom, setFadeBottom] = React.useState(false);
        const onOverflowChangeRef = React.useRef(props.onOverflowChange);
        onOverflowChangeRef.current = props.onOverflowChange;

        const update = React.useCallback(() => {
            const scroller = scrollerRef.current;
            if (scroller && contentRef.current && onOverflowChangeRef.current) {
                const cs = window.getComputedStyle(scroller);
                const overflow = Math.max(
                    Math.ceil(
                        contentRef.current.getBoundingClientRect().height +
                            parseFloat(cs.paddingTop) +
                            parseFloat(cs.paddingBottom) -
                            scroller.clientHeight
                    ),
                    scroller.scrollHeight - scroller.clientHeight
                );
                onOverflowChangeRef.current(overflow);
            }
            if (
                !scroller ||
                scroller.scrollHeight <= scroller.clientHeight + 1
            ) {
                thumbGeomRef.current = null;
                setIsScrollable(false);
                setFadeTop(false);
                setFadeBottom(false);
                return;
            }
            const { scrollHeight, clientHeight, scrollTop } = scroller;
            setIsScrollable(true);
            setFadeTop(scrollTop > 1);
            setFadeBottom(scrollTop + clientHeight < scrollHeight - 1);
            const trackHeight = trackRef.current
                ? trackRef.current.clientHeight
                : clientHeight;
            const height = Math.max(
                MIN_THUMB_PX,
                (trackHeight * clientHeight) / scrollHeight
            );
            const top =
                (scrollTop / (scrollHeight - clientHeight)) *
                (trackHeight - height);
            thumbGeomRef.current = { top, height };
            if (thumbRef.current) {
                thumbRef.current.style.top = `${top}px`;
                thumbRef.current.style.height = `${height}px`;
            }
        }, []);

        // observe both the viewport and the content so that the scrollbar
        // reacts to tile resizing and to expanding/collapsing items
        // (ResizeObserver callbacks run after layout but before paint)
        React.useEffect(() => {
            if (typeof ResizeObserver === 'undefined') {
                return;
            }
            const observer = new ResizeObserver(() => update());
            if (scrollerRef.current) {
                observer.observe(scrollerRef.current);
            }
            if (contentRef.current) {
                observer.observe(contentRef.current);
            }
            return () => observer.disconnect();
        }, [update]);

        /**
         * Returns scrollTop value centering the box containing
         * all the elements matching the selector (or null if none).
         */
        const findCenteredScrollTop = (
            scroller: HTMLElement,
            selector: string
        ): number | null => {
            const targets = scroller.querySelectorAll<HTMLElement>(selector);
            if (targets.length === 0) {
                return null;
            }
            let top = Infinity;
            let bottom = -Infinity;
            targets.forEach((t) => {
                const rect = t.getBoundingClientRect();
                top = Math.min(top, rect.top);
                bottom = Math.max(bottom, rect.bottom);
            });
            // scroll only the container, not the whole page
            const offset =
                top - scroller.getBoundingClientRect().top + scroller.scrollTop;
            return offset - (scroller.clientHeight - (bottom - top)) / 2;
        };

        // new content - start from the top or from the requested element
        useIsomorphicLayoutEffect(() => {
            const scroller = scrollerRef.current;
            if (scroller) {
                const top = props.scrollTo
                    ? findCenteredScrollTop(scroller, props.scrollTo)
                    : null;
                scroller.scrollTop = top ?? 0;
            }
            update();
        }, [props.resetKey, props.scrollTo, update]);

        // keep the followed element(s) in view
        React.useEffect(() => {
            const scroller = scrollerRef.current;
            if (scroller && props.follow) {
                const top = findCenteredScrollTop(scroller, props.follow);
                if (top !== null) {
                    scroller.scrollTo({ top, behavior: 'smooth' });
                }
            }
        }, [props.follow]);

        // the track is mounted only once content is known to be scrollable,
        // so recompute with its real height (before it gets painted)
        useIsomorphicLayoutEffect(() => {
            if (isScrollable) {
                update();
            }
        }, [isScrollable, update]);

        const handleThumbPointerDown = (e: React.PointerEvent) => {
            if (!scrollerRef.current) {
                return;
            }
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = {
                startY: e.clientY,
                startScrollTop: scrollerRef.current.scrollTop,
            };
            setDragging(true);
        };

        const handleThumbPointerMove = (e: React.PointerEvent) => {
            const scroller = scrollerRef.current;
            const track = trackRef.current;
            const thumb = thumbGeomRef.current;
            if (!dragRef.current || !scroller || !track || !thumb) {
                return;
            }
            const scrollRange = scroller.scrollHeight - scroller.clientHeight;
            const thumbRange = track.clientHeight - thumb.height;
            if (thumbRange > 0) {
                scroller.scrollTop =
                    dragRef.current.startScrollTop +
                    ((e.clientY - dragRef.current.startY) * scrollRange) /
                        thumbRange;
            }
        };

        const handleThumbPointerUp = (e: React.PointerEvent) => {
            dragRef.current = null;
            setDragging(false);
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
            }
        };

        const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
            const scroller = scrollerRef.current;
            const thumb = thumbGeomRef.current;
            if (!scroller || !thumb || e.target !== e.currentTarget) {
                return;
            }
            const offsetY =
                e.clientY - e.currentTarget.getBoundingClientRect().top;
            scroller.scrollBy({
                top:
                    (offsetY < thumb.top ? -1 : 1) *
                    scroller.clientHeight *
                    0.9,
                behavior: 'smooth',
            });
        };

        return (
            <S.ScrollerWrapper className={props.className}>
                <S.Scroller
                    ref={scrollerRef}
                    onScroll={update}
                    className={
                        [
                            isScrollable ? 'scrollable' : '',
                            fadeTop ? 'fade-top' : '',
                            fadeBottom ? 'fade-bottom' : '',
                        ]
                            .filter(Boolean)
                            .join(' ') || undefined
                    }
                >
                    <div ref={contentRef} style={{ display: 'flow-root' }}>
                        {props.children}
                    </div>
                </S.Scroller>
                {isScrollable ? (
                    <div
                        className="scrollbar-track"
                        ref={trackRef}
                        onClick={handleTrackClick}
                    >
                        <div
                            ref={thumbRef}
                            className={
                                'scrollbar-thumb' +
                                (dragging ? ' dragging' : '')
                            }
                            onPointerDown={handleThumbPointerDown}
                            onPointerMove={handleThumbPointerMove}
                            onPointerUp={handleThumbPointerUp}
                            onPointerCancel={handleThumbPointerUp}
                        />
                    </div>
                ) : null}
            </S.ScrollerWrapper>
        );
    };

    // -------------------- <SVGMask /> -----------------------------

    const SVGMaskIcon: React.FC<{
        src: string;
        className?: string;
    }> = (props) => (
        <S.SVGMaskIcon className={props.className} src={props.src} />
    );

    // ----------------- <Subtile /> ------------------------------

    const Subtile: GlobalComponents['Subtile'] = ({
        tileId,
        heading,
        children,
        sourceIdent,
        backlink,
        isBusy,
        hasData,
        showDisambigLinkOnNoData,
        setMaxHeight,
        noDataMessage,
    }) => {
        const htmlClasses = ['wag-tile-body', 'content'];
        if (!hasData && !isBusy) {
            htmlClasses.push('empty');
        }

        const handleDisambigClick = () => {
            dispatcher.dispatch<typeof Actions.ShowQueryMatchModal>({
                name: Actions.ShowQueryMatchModal.name,
            });
        };

        return (
            <S.Subtile $isHeadless={!heading} $isMaxHeight={!!setMaxHeight}>
                {heading ? (
                    <header className="wag-tile-header panel">
                        <h2>{heading}</h2>
                    </header>
                ) : null}
                {React.Children.count(children) > 1 ? (
                    <>
                        {children[0]}
                        <div
                            className="loader-wrapper"
                            style={{
                                visibility:
                                    hasData && isBusy ? 'visible' : 'hidden',
                            }}
                        >
                            <div className="loader-wrapper-abs">
                                {hasData && isBusy ? <TileLoaderBar /> : null}
                            </div>
                        </div>
                        <div className={htmlClasses.join(' ')}>
                            {!hasData && isBusy ? (
                                <p>
                                    <AjaxLoader htmlClass="centered" />
                                </p>
                            ) : null}
                            {!hasData && !isBusy ? (
                                <div className="not-applicable-box">
                                    <div className="message">
                                        <MessageStatusIcon
                                            statusType={
                                                SystemMessageType.WARNING
                                            }
                                            isInline={false}
                                        />
                                        <p>
                                            {noDataMessage ||
                                                ut.translate(
                                                    'global__no_data_for_current_query'
                                                )}
                                            {showDisambigLinkOnNoData ? (
                                                <>
                                                    <br />
                                                    <a
                                                        className="disambig"
                                                        onClick={
                                                            handleDisambigClick
                                                        }
                                                    >
                                                        {ut.translate(
                                                            'global__click_to_specify_ambiguous_queries_in_tile'
                                                        )}
                                                    </a>
                                                </>
                                            ) : null}
                                        </p>
                                    </div>
                                    <p className="not-applicable">
                                        <NotApplicable />
                                    </p>
                                </div>
                            ) : null}
                            {hasData && Array.isArray(children)
                                ? children.slice(1)
                                : null}
                        </div>
                    </>
                ) : (
                    <>
                        <div
                            className="loader-wrapper"
                            style={{
                                visibility:
                                    hasData && isBusy ? 'visible' : 'hidden',
                            }}
                        >
                            <div className="loader-wrapper-abs">
                                {hasData && isBusy ? <TileLoaderBar /> : null}
                            </div>
                        </div>
                        <div className="wag-tile-body content">{children}</div>
                    </>
                )}
                {sourceIdent || backlink ? (
                    <SourceReference
                        data={sourceIdent}
                        backlink={backlink}
                        tileId={tileId}
                    />
                ) : null}
            </S.Subtile>
        );
    };

    function wrapInSubtileIfTrue(
        stProps: {
            hasData: boolean;
            isBusy: boolean;
            tileId: number;
            showDisambigLinkOnNoData: boolean;
        },
        children: React.ReactNode,
        title: string,
        pred: boolean
    ): React.ReactNode {
        return pred ? (
            <Subtile
                hasData={stProps.hasData}
                isBusy={stProps.isBusy}
                tileId={stProps.tileId}
                showDisambigLinkOnNoData={stProps.showDisambigLinkOnNoData}
            >
                <header className="wag-tile-header panel">
                    <h2>{title}</h2>
                </header>
                {children}
            </Subtile>
        ) : (
            children
        );
    }

    /**
     * useMobileComponent is a React hook providing information if the current
     * environment is a mobile screen. The condition is equivalent to the CSS
     * media query we use.
     */
    function useMobileComponent(): boolean {
        const [shouldUseMobile, setShouldUseMobile] = React.useState(false);
        const [isClient, setIsClient] = React.useState(false);
        const testQuery = theme.cssMobileScreen.replace('@media', '');

        React.useEffect(() => {
            setIsClient(true);
        }, []);

        React.useEffect(() => {
            if (!isClient) {
                return;
            }
            const mediaQuery = window.matchMedia(testQuery);
            setShouldUseMobile(mediaQuery.matches);

            const handleChange = (e: MediaQueryListEvent) => {
                setShouldUseMobile(e.matches);
            };
            mediaQuery.addEventListener?.('change', handleChange);

            return () => {
                mediaQuery.removeEventListener?.('change', handleChange);
            };
        }, [isClient]);
        return shouldUseMobile;
    }

    // ===================

    return {
        AjaxLoader,
        MessageStatusIcon,
        NotApplicable,
        TileWrapper,
        ErrorBoundary,
        ModalBox,
        HorizontalBlockSwitch,
        ImageWithMouseover,
        ResponsiveWrapper,
        ElementTooltip,
        SourceInfoBox,
        AlignedRechartsTooltip,
        Paginator,
        TileMinHeightContext: React.createContext(100),
        ToggleButton,
        Subtile,
        TweakBox,
        SVGMaskIcon,
        Scroller,
        useMobileComponent,
    };
}
