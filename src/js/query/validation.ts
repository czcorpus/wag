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

import { IAppServices } from '../appServices.js';

/**
 *
 */
export class QueryValidator {
    private readonly appServices: IAppServices;

    private readonly queryCheckRegexp: RegExp;

    private readonly hyphenChars: RegExp;

    constructor(appServices: IAppServices) {
        this.appServices = appServices;

        // these symbols are allowed and replaced by minus sign in query
        this.hyphenChars = new RegExp(
            '[' +
                [
                    '\u002D', // minus char
                    '\u2010', // hyphen
                    '\u2011', // non-breaking hyphen
                    '\u2012', // figure dash
                    '\u2013',
                    '\u2014',
                ].join('') +
                ']',
            'g'
        );
        // letters (incl. combining vowel signs etc.), digits, whitespace,
        // apostrophe (U+2019) and the hyphens above
        this.queryCheckRegexp =
            /^[\s0-9\p{Alphabetic}\u2019\u002D\u2010-\u2014]+$/u;
    }

    validateQuery(q: string, maxNgramSize: number): Array<Error> {
        const ans: Array<Error> = [];
        if (!this.queryCheckRegexp.test(q)) {
            ans.push(
                new Error(
                    this.appServices.translate(
                        'global__query_contains_unsupported_chars'
                    )
                )
            );
        }
        const spaceMatch = q.match(/\s/g);
        const spaceCount = spaceMatch ? spaceMatch.length : 0;
        if (spaceCount + 1 > maxNgramSize) {
            ans.push(
                new Error(
                    this.appServices.translate(
                        'global__query_words_exceeded_{num_words}',
                        { num_words: maxNgramSize }
                    )
                )
            );
        }
        return ans;
    }

    normalizeQuery(q: string): string {
        return q?.trim().replace(this.hyphenChars, '-') || '';
    }
}
