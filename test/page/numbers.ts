/*
 * Copyright 2026 Charles University - Faculty of Arts, Institute of the Czech National Corpus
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
import { significantFractionDigits } from '../../src/js/page/numbers.js';

const fmt = (v: number) =>
    new Intl.NumberFormat('en-US', {
        maximumFractionDigits: significantFractionDigits(v, 1),
    }).format(v);

describe('significantFractionDigits', function () {
    it('keeps the default digits for values that are not rounded to zero', function () {
        assert.equal(fmt(12.345), '12.3');
        assert.equal(fmt(0.07), '0.1');
        assert.equal(fmt(0.05), '0.1');
        assert.equal(fmt(1204), '1,204');
    });

    it('keeps zero and non-finite values', function () {
        assert.equal(significantFractionDigits(0, 1), 1);
        assert.equal(significantFractionDigits(NaN, 1), 1);
        assert.equal(significantFractionDigits(Infinity, 1), 1);
    });

    it('shows two significant digits for small non-zero values', function () {
        assert.equal(fmt(0.04), '0.04');
        assert.equal(fmt(0.0034), '0.0034');
        assert.equal(fmt(0.00346), '0.0035');
        assert.equal(fmt(0.001), '0.001');
        assert.equal(fmt(-0.0034), '-0.0034');
    });
});
