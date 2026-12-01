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

import { pipe, List, Dict } from 'cnc-tskit';
import { PosItem, posTagsEqual } from '../postag.js';
import { MainPosAttrValues } from '../conf/index.js';
import { HTTPAction } from '../page/actions.js';

export type QueryType = 'single' | 'cmp' | 'translat' | 'preview';

export function queryTypeToAction(qt: QueryType): HTTPAction | undefined {
    switch (qt) {
        case 'cmp':
            return HTTPAction.COMPARE;
        case 'single':
            return HTTPAction.SEARCH;
        case 'translat':
            return HTTPAction.TRANSLATE;
        default:
            return undefined;
    }
}

export function importQueryTypeString(v: string, dflt: QueryType): QueryType {
    if (v === 'single' || v === 'cmp' || v === 'translat') {
        return v as QueryType;
    } else if (!v) {
        return dflt;
    }
    throw new Error(`Unknown query type '${v}'`);
}

export interface QueryTypeMenuItem {
    type: QueryType;
    label: string;
    isEnabled: boolean;
}

export type LemmatizationLevel = 'form' | 'sublemma' | 'lemma';

export type LemmatizationLevelTest = (ll: LemmatizationLevel) => boolean;

/**
 * importLemmatizationLevelOrError converts a general string value
 * to a respective LemmatizationLevel type. In case the value is empty,
 * it defaults to 'sublemma' (to make things compatible with older WaG versions
 * without the "lemmatization level" option). In case the value is unsupported,
 * the function throws an error.
 */
export function importLemmatizationLevelOrError(v: string): LemmatizationLevel {
    if (!v) {
        return 'sublemma';
    }
    if (v === 'form' || v === 'sublemma' || v === 'lemma') {
        return v as LemmatizationLevel;
    }
    throw new Error(`invalid value for LemmatizationLevel: ${v}`);
}

export interface SubQueryItem<T = string> {
    value: T;
    interactionId?: string;
    color?: string;
}

export interface SubqueryPayload {
    tileId: number;
    queryIdx: number;
    translatLanguage?: string;
}

/**
 * FreqBand is an arbitrary frequency band
 */
export type FreqBand = 1 | 2 | 3 | 4 | 5;

/**
 * calcFreqBand calculates a FreqBand based
 * on provided ipm (instances per million tokens):
 * [0, 1) => 1
 * [1, 10) => 2
 * [10, 100) => 3
 * [100, 1000) => 4
 * [1000, 1000000] => 5
 */
export function calcFreqBand(ipm: number): FreqBand {
    if (ipm < 1) return 1;
    if (ipm < 10) return 2;
    if (ipm < 100) return 3;
    if (ipm < 1000) return 4;
    return 5;
}

export interface QueryMatchCore {
    /**
     * An identifier allowing us to distinguish between
     * current multiple matches. I.e. it does not have to
     * be some persistent database ID. Just some per-search
     * generated identifiers like 'qm0', 'qm1', 'qm3'
     * attached by a dictionary backend should do the job.
     *
     * We use this e.g. to be able to refer individual matches
     * even if we filter, rerrange order of the original list.
     */
    localId: string;

    /**
     * note: space-based value for a multi-word query/match
     */
    lemma: string;

    /**
     * note: not used in case of:
     * 1) multi-word queries (as we cannot handle all the sublemma
     *    combinations and the number of variants would grow too much)
     * 2) grouped (aka "wildcard") matches
     */
    sublemma: string | null;

    otherSublemmas: Array<string>;

    /**
     * PoS of each word in a (possibly) multi-word query/match
     */
    pos: Array<PosItem>;

    /**
     * UD PoS of each word in a (possibly) multi-word query/match
     */
    upos: Array<PosItem>;

    /**
     * Specifying some additional morphological information (gender, aspect, ...)
     */
    tagKey: Array<string>;

    /**
     * Relative frequency
     */
    ipm: number;

    /**
     * Freq. band is just an ipm value scaled logarithmically
     * (up to 1, 10, 100, 1000, 1000000 with the last
     * category as "catch the rest")
     */
    flevel: FreqBand | null;

    initialCap: boolean;
}

/**
 * QueryMatch represents a single matching item
 * for a query as processed by WaG internal word
 * frequency database. The value can be ambiguous in
 * terms of part of speech (see 'pos' as an Array).
 */
export interface QueryMatch<T = any> extends QueryMatchCore {
    word: string;
    forms: Array<{ word: string; count: number; ipm: number }>;
    abs: number;
    arf: number;
    isCurrent: boolean;
    extraData?: T;
}

/**
 * Out of provided list of query matches, find the one with
 * the 'current' flag set to true. The function never returns
 * null/undefined - in case there is no match, value with
 * empty lemma, word etc. is returned.
 */
export function findCurrQueryMatch(
    queryMatches: Array<QueryMatch>
): QueryMatch {
    const srch = queryMatches.find((v) => v.isCurrent);
    return srch
        ? srch
        : {
              localId: '',
              lemma: undefined,
              sublemma: null,
              otherSublemmas: [],
              word: undefined,
              forms: [],
              pos: [],
              upos: [],
              tagKey: [],
              abs: -1,
              ipm: -1,
              arf: -1,
              flevel: null,
              isCurrent: true,
              initialCap: false,
          };
}

/**
 * For each query (1st array dimension) we provide possibly multiple
 * lemma variants (2nd array dimension).
 */
export type RecognizedQueries = Array<Array<QueryMatch>>;

export function testIsDictMatch(queryMatch: QueryMatch): boolean {
    return !!queryMatch.lemma;
}

export function testIsMultiWordMatch(queryMatch: QueryMatch): boolean {
    return /\s/.test(queryMatch.word);
}

/**
 * QueryMatchCQLData represents optional extra data of a QueryMatch
 * containing CQL queries prepared by a query match provider
 * (e.g. Frodo lex dictionary) for individual corpora.
 */
export interface QueryMatchCQLData {
    cql: { [corpname: string]: string };
}

/**
 * Test whether the query match contains a prepared CQL for the corpus.
 */
export function testHasPreparedCQL(
    queryMatch: QueryMatch,
    corpname: string
): queryMatch is QueryMatch<QueryMatchCQLData> {
    return !!queryMatch.extraData?.cql?.[corpname];
}

export function matchesPos(
    lv: QueryMatchCore,
    mainPosAttr: MainPosAttrValues,
    pos: Array<string>
): boolean {
    return posTagsEqual(
        List.map((v) => v.value, lv[mainPosAttr]),
        pos
    );
}

/**
 * The function finds QueryMatch items with the same lemma and for each
 * such group, it creates an additional QueryMatch item representing
 * "multiple PoS variant". The original items are always preserved
 * so user can select also the exact types.
 */
export function addWildcardMatches(qm: Array<QueryMatch>): Array<QueryMatch> {
    return pipe(
        qm,
        List.groupBy((match) => `${match.lemma}:${match.sublemma}`),
        List.map(([lm, matches], i) => {
            if (matches.length > 1) {
                const wildCard: QueryMatch = {
                    localId: `wildcard:${lm}:${i}`,
                    lemma: matches[0].lemma,
                    sublemma: matches[0].sublemma,
                    otherSublemmas: matches[0].otherSublemmas,
                    pos: [],
                    upos: [],
                    tagKey: [],
                    ipm: List.foldl((acc, m) => acc + m.ipm, 0, matches),
                    flevel: calcFreqBand(
                        List.foldl((acc, m) => acc + m.ipm, 0, matches)
                    ),
                    word: matches[0].word,
                    forms: [],
                    abs: List.foldl((acc, m) => acc + m.abs, 0, matches),
                    arf: -1,
                    isCurrent: false,
                    initialCap: matches[0].initialCap,
                };
                return [...matches, wildCard];
            }
            return matches;
        }),
        List.flatMap((v) => v)
    );
}

/**
 * Check whether all current query matches are unique in terms of
 * lemma + sublemma + pos + upos combination.
 */
export function findIdenticalMatches(queries: RecognizedQueries): string {
    const seen = {};
    for (const query of queries) {
        for (const match of query) {
            if (match.isCurrent === false || !match.lemma) {
                continue;
            }
            const key = [
                match.lemma,
                match.sublemma,
                match.pos.map((v) => v.value).join(','),
                match.upos.map((v) => v.value).join(','),
            ].join('|');
            if (Dict.hasKey(key, seen)) {
                return `${seen[key]}/${match.word}`;
            }
            seen[key] = match.word;
        }
    }
    return undefined;
}
