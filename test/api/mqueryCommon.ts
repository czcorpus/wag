/*
 * Copyright 2026 Martin Zimandl <martin.zimandl@gmail.com>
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
import { queryMatchToCQL } from '../../src/js/api/vendor/mquery/common.js';
import { QueryMatch } from '../../src/js/query/index.js';

describe('queryMatchToCQL', function () {
    const generator: [string, string] = ['tag', 'ppTagset'];
    const allLevels = () => true;
    const queryMatch: QueryMatch = {
        localId: '0',
        word: 'už',
        lemma: 'už',
        sublemma: 'už',
        otherSublemmas: [],
        forms: [],
        pos: [{ label: 'adverb', value: 'D' }],
        upos: [],
        tagKey: [],
        abs: 0,
        ipm: 0,
        arf: 0,
        flevel: null,
        isCurrent: true,
        initialCap: false,
        extraData: {
            cql: {
                syn2020: '[lemma=="už" & sublemma=="už" & tag="[DT].*"]',
            },
        },
    };

    it('uses prepared CQL of the corpus regardless of lemmatization level', function () {
        for (const lemlevel of ['form', 'sublemma', 'lemma'] as const) {
            assert.equal(
                queryMatchToCQL(
                    queryMatch,
                    generator,
                    lemlevel,
                    allLevels,
                    'syn2020'
                ),
                '[lemma=="už" & sublemma=="už" & tag="[DT].*"]'
            );
        }
    });

    it('builds CQL for a corpus without prepared CQL', function () {
        assert.equal(
            queryMatchToCQL(queryMatch, generator, 'lemma', allLevels, 'other'),
            '[lemma=="už" & tag="D.+"]'
        );
        assert.equal(
            queryMatchToCQL(queryMatch, generator, 'form', allLevels, 'other'),
            '[lemma=="už" & tag="D.+" & word=="už"]'
        );
    });
});
