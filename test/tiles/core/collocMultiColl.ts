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
import { MQueryMultiCollAPI } from '../../../src/js/tiles/core/colloc/api/multicoll.js';
import { MQueryCollArgs } from '../../../src/js/tiles/core/colloc/api/index.js';

describe('MQueryMultiCollAPI', function () {
    const api = new MQueryMultiCollAPI('http://localhost', null, null, [
        {
            action: 'coll',
            corpusId: 'corp1',
            args: { minFreq: 5, minItems: 10 },
        },
        {
            action: 'coll',
            corpusId: 'corp2',
            args: { minFreq: 5, minItems: 10 },
        },
        { action: 'conc', corpusId: 'corp3', args: { maxRows: 20 } },
    ]);
    const args: MQueryCollArgs = {
        corpusId: 'corp1',
        q: '[lemma=="pes"]',
        subcorpus: '',
        measure: 'logDice',
        srchLeft: 3,
        srchRight: 3,
        srchAttr: 'lemma',
        minCollFreq: 3,
        maxItems: 10,
        corpusQueries: {
            corp1: '[lemma=="pes" & sublemma=="pes"]',
            corp3: '[lemma=="pes" & tag="N.*"]',
        },
    };

    it('lists source corpora', function () {
        assert.deepEqual(api.getSourceCorpora(), ['corp1', 'corp2', 'corp3']);
    });

    it('uses query of each source corpus', function () {
        const sources = api.makeArgs(args);
        assert.equal(sources[0].args.q, '[lemma=="pes" & sublemma=="pes"]');
        assert.equal(sources[1].args.q, '[lemma=="pes"]');
        assert.equal(sources[2].args.q, '[lemma=="pes" & tag="N.*"]');
        assert.notProperty(sources[0].args, 'corpusQueries');
    });
});
