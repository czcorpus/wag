/*
 * Copyright 2023 Martin Zimandl <martin.zimandl@gmail.com>
 * Copyright 2023 Institute of the Czech National Corpus,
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
import { posQueryFactory } from '../../../postag.js';
import {
    LemmatizationLevel,
    QueryMatch,
    testHasPreparedCQL,
} from '../../../query/index.js';

export interface FreqRowResponse {
    word: string;
    freq: number;
    base: number;
    ipm: number;
    collScore: number;
}

function escapeDQuotes(v: string): string {
    return v.replaceAll('"', '\\"');
}

/**
 * Transform a provided QueryMatch into a valid CQL query
 * based on QueryMatch properties and required lemlevel.
 *
 * The `generator` argument contains information
 *
 * a) lemma with a PoS information like e.g.: lemma='foo bar', tag=['A', 'B']
 * is transformed into: [lemma=="foo" & tag="A"] [lemma=="bar" & tag="B"].
 * b) lemma without a PoS information, e.g.: lemma='foo bar'
 * is transformed into: [lemma=="foo"] [lemma=="bar"]
 *
 * In case the QueryMatch contains a prepared CQL for the corpus
 * (`extraData.cql`, e.g. from Frodo lex dictionary), it is used
 * as it is, regardless of the lemmatization level.
 */
export function queryMatchToCQL(
    qm: QueryMatch,
    generator: [string, string],
    lemlevel: LemmatizationLevel,
    llSupport: (ll: LemmatizationLevel) => boolean,
    corpname: string
): string {
    if (testHasPreparedCQL(qm, corpname)) {
        return qm.extraData.cql[corpname];
    }
    const levels: Array<LemmatizationLevel> = ['form', 'sublemma', 'lemma'];
    const idx = List.findIndex((v) => v === lemlevel, levels);
    if (idx === -1) {
        throw new Error(`unsupported lemmatization level ${lemlevel}`);
    }
    const trueLL = pipe(
        levels,
        List.slice(idx, List.size(levels)),
        List.find((v) => llSupport(v))
    );

    switch (trueLL) {
        case 'form':
            return mkWordMatchQuery(qm, generator);
        case 'sublemma':
            return mkLemmaMatchQuery(qm, generator, true);
        case 'lemma':
            return mkLemmaMatchQuery(qm, generator, false);
        default:
            throw new Error(`unsupported lemmatization level ${lemlevel}`);
    }
}

export function mkLemmaMatchQuery(
    lvar: QueryMatch,
    generator: [string, string],
    withSublemma?: boolean
): string {
    const fn = posQueryFactory(generator[1]);
    return pipe(
        lvar.lemma.split(' '),
        List.zipAll(lvar.sublemma.split(' ')),
        List.map(([lemma, sublemma], i) => {
            const expr = [`lemma=="${escapeDQuotes(lemma)}"`];
            if (lvar.pos[i] !== undefined && lvar.pos[i].value !== null) {
                expr.push(
                    `${generator[0]}="${fn(lvar.pos[i].value, lvar.tagKey[i])}"`
                );
            }
            if (sublemma && withSublemma) {
                expr.push(`sublemma=="${escapeDQuotes(sublemma)}"`);
            }
            return `[${expr.join(' & ')}]`;
        })
    ).join('');
}

/**
 * Creates a 'word' matching query based on the provided QueryMatch.
 *
 * @see mkLemmaMatchQuery
 */
export function mkWordMatchQuery(
    lvar: QueryMatch,
    generator: [string, string],
    withSublemma?: boolean
): string {
    const words = lvar.word.split(' ');
    const lemmas = (lvar.lemma || '').split(' ');
    const sublemmas = (lvar.sublemma || '').split(' ');
    const fn = posQueryFactory(generator[1]);
    return pipe(
        words,
        List.map((word, i) => {
            const expr = [];
            if (lemmas[i]) {
                expr.push(`lemma=="${escapeDQuotes(lemmas[i])}"`);
                if (lvar.pos[i] !== undefined && lvar.pos[i].value !== null) {
                    expr.push(
                        `${generator[0]}="${fn(lvar.pos[i].value, lvar.tagKey[i])}"`
                    );
                }
            }
            if (sublemmas[i] && withSublemma) {
                expr.push(`sublemma=="${escapeDQuotes(sublemmas[i])}"`);
            }
            expr.push(`word=="${escapeDQuotes(word)}"`);
            return `[${expr.join(' & ')}]`;
        })
    ).join('');
}

/**
 * Create either lemma (preferably) or word matching CQL query.
 *
 * @see mkLemmaMatchQuery
 * @see mkWordMatchQuery
 */
export function mkMatchQuery(
    lvar: QueryMatch,
    generator: [string, string]
): string {
    if (lvar.pos.length > 0) {
        return mkLemmaMatchQuery(lvar, generator);
    } else if (lvar.word) {
        return mkWordMatchQuery(lvar, generator);
    }
}
