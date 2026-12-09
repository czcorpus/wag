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
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { HTTP } from 'cnc-tskit';
import urlJoin from 'url-join';

import { encodeURLParameters } from '../../../page/ajax.js';
import { DataApi } from '../../../types.js';
import { IDataStreaming } from '../../../page/streaming.js';

interface HTTPResponse {
    total: number;
    arf: number;
    ipm: number;
    corpusSize: number;
    subcSize?: number;
}

export interface TermFrequencyArgs {
    corpname: string;
    q: string;
}

export interface TermFrequency {
    abs: number;
    ipm: number;
    arf: number;
}

/**
 * TermFrequencyApi returns an aggregated frequency of a CQL query
 * (possibly a multi-word one) within a corpus.
 */
export class TermFrequencyApi
    implements DataApi<TermFrequencyArgs, TermFrequency>
{
    private readonly apiURL: string;

    constructor(apiURL: string) {
        this.apiURL = apiURL;
    }

    call(
        streaming: IDataStreaming,
        tileId: number,
        queryIdx: number,
        args: TermFrequencyArgs
    ): Observable<TermFrequency> {
        return streaming
            .registerTileRequest<HTTPResponse>({
                tileId,
                queryIdx,
                method: HTTP.Method.GET,
                url:
                    urlJoin(this.apiURL, 'term-frequency', args.corpname) +
                    '?' +
                    encodeURLParameters([['q', args.q]]),
                body: {},
                contentType: 'application/json',
            })
            .pipe(
                map((resp) => ({
                    abs: resp.total,
                    ipm: resp.ipm,
                    arf: resp.arf,
                }))
            );
    }
}
