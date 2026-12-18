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

/**
 * Return the number of fraction digits needed to display the value
 * so that a non-zero value is not rounded to zero. Values that would
 * be rounded to zero with the default number of digits get two
 * significant digits (e.g. 0.0034 instead of 0).
 */
export function significantFractionDigits(
    value: number,
    defaultDigits: number
): number {
    const absVal = Math.abs(value);
    if (
        !Number.isFinite(absVal) ||
        absVal === 0 ||
        absVal >= 0.5 * Math.pow(10, -defaultDigits)
    ) {
        return defaultDigits;
    }
    return Math.min(Math.ceil(-Math.log10(absVal)) + 1, 20);
}
