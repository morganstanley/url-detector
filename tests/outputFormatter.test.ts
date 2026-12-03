/*
 * Morgan Stanley makes this available to you under the Apache License,
 * Version 2.0 (the "License"). You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0.
 *
 * See the NOTICE file distributed with this work for additional information
 * regarding copyright ownership. Unless required by applicable law or agreed
 * to in writing, software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express
 * or implied. See the License for the specific language governing permissions
 * and limitations under the License.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { OutputFormatter } from '../src/outputFormatter';
import { FileResult } from '../src/urlDetector';
import { Logger, NullLogger } from '../src/logger';

function makeResult(file: string, url: string): FileResult {
    return {
        file,
        urls: [{ url, start: 0, end: url.length, line: 1, column: 1, sourceType: 'string' }],
    };
}

function captureLogger(): { logger: Logger; lines: string[] } {
    const lines: string[] = [];
    const logger: Logger = {
        log: (message: string) => {
            lines.push(message);
        },
        info: () => {},
        warn: () => {},
        error: () => {},
        debug: () => {},
    };
    return { logger, lines };
}

async function formatAsCsv(results: FileResult[]): Promise<string> {
    const { logger, lines } = captureLogger();
    const formatter = new OutputFormatter({ format: 'csv' }, logger);
    await formatter.formatAndOutput(results);
    return lines.join('\n');
}

describe('OutputFormatter CSV escaping', () => {
    describe('formula neutralization', () => {
        test.each([
            ['=', '=cmd|calc'],
            ['+', '+1+1'],
            ['-', '-1+1'],
            ['@', '@SUM(A1)'],
        ])('prefixes a leading %s with a single quote', async (_label, value) => {
            const csv = await formatAsCsv([makeResult(value, 'https://example.com')]);
            const dataRow = csv.split('\n')[1];

            expect(dataRow.startsWith(`'${value}`)).toBe(true);
        });

        test('prefixes a formula trigger appearing in a URL column', async () => {
            const csv = await formatAsCsv([makeResult('safe.js', '=HYPERLINK("https://evil.example")')]);
            const dataRow = csv.split('\n')[1];

            expect(dataRow).toContain(`'=HYPERLINK`);
        });

        test('leaves ordinary values untouched', async () => {
            const csv = await formatAsCsv([makeResult('src/app.ts', 'https://example.com/api')]);
            const dataRow = csv.split('\n')[1];

            expect(dataRow).not.toContain("'");
        });
    });

    describe('quoting', () => {
        test('quotes values containing a tab or carriage return', async () => {
            const csvTab = await formatAsCsv([makeResult('name\twith-tab.js', 'https://example.com')]);
            const csvCr = await formatAsCsv([makeResult('name\rwith-cr.js', 'https://example.com')]);

            expect(csvTab.split('\n')[1]).toContain('"name\twith-tab.js"');
            expect(csvCr.split('\n')[1]).toContain('"name\rwith-cr.js"');
        });

        test('still quotes and escapes existing comma/quote/newline cases', async () => {
            const csv = await formatAsCsv([makeResult('a,"b".js', 'https://example.com')]);
            const dataRow = csv.split('\n')[1];

            expect(dataRow).toContain('"a,""b"".js"');
        });
    });
});

describe('OutputFormatter JSON output', () => {
    test('emits a JSON document with a summary and per-file URLs', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'json', withLineNumbers: true }, logger);
        await formatter.formatAndOutput([makeResult('src/app.js', 'https://example.com/a')]);
        const parsed = JSON.parse(lines.join('\n'));

        expect(parsed.summary.totalFiles).toBe(1);
        expect(parsed.summary.totalUrls).toBe(1);
        expect(parsed.summary.uniqueUrls).toBe(1);
        expect(parsed.files[0].file).toBe('src/app.js');
        expect(parsed.files[0].urlCount).toBe(1);
        expect(parsed.files[0].urls[0].url).toBe('https://example.com/a');
        expect(parsed.files[0].urls[0].line).toBe(1);
    });

    test('counts unique URLs separately from total URLs in the summary', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'json' }, logger);
        await formatter.formatAndOutput([
            makeResult('a.js', 'https://example.com'),
            makeResult('b.js', 'https://example.com'),
        ]);
        const parsed = JSON.parse(lines.join('\n'));

        expect(parsed.summary.totalUrls).toBe(2);
        expect(parsed.summary.uniqueUrls).toBe(1);
    });
});

describe('OutputFormatter CycloneDX output', () => {
    test('emits a CycloneDX 1.5 BOM with one component per unique URL', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'cyclonedx' }, logger);
        await formatter.formatAndOutput([makeResult('src/app.js', 'https://example.com/a')]);
        const parsed = JSON.parse(lines.join('\n'));

        expect(parsed.bomFormat).toBe('CycloneDX');
        expect(parsed.specVersion).toBe('1.5');
        expect(parsed.serialNumber).toMatch(/^urn:uuid:/);
        expect(parsed.version).toBe(1);
        expect(parsed.metadata.timestamp).toBeTruthy();
        expect(parsed.components).toHaveLength(1);
        expect(parsed.components[0].type).toBe('library');
        expect(parsed.components[0].name).toBe('https://example.com/a');
        expect(parsed.components[0].externalReferences[0].type).toBe('distribution');
        expect(parsed.components[0].externalReferences[0].url).toBe('https://example.com/a');
    });

    test('deduplicates repeated URLs into one component and records every location', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'cyclonedx' }, logger);
        await formatter.formatAndOutput([
            makeResult('a.js', 'https://example.com'),
            makeResult('b.js', 'https://example.com'),
            makeResult('c.js', 'https://example.org'),
        ]);
        const parsed = JSON.parse(lines.join('\n'));

        expect(parsed.components).toHaveLength(2);
        const component = parsed.components.find(c => c.name === 'https://example.com');
        const locations = JSON.parse(component.properties.find(p => p.name === 'url-detector:locations').value);
        expect(locations).toHaveLength(2);
        expect(locations.map(l => l.file).sort()).toEqual(['a.js', 'b.js']);
    });

    test('records the generating tool name and version in metadata', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'cyclonedx' }, logger);
        await formatter.formatAndOutput([makeResult('a.js', 'https://example.com')]);
        const parsed = JSON.parse(lines.join('\n'));

        const tool = parsed.metadata.tools.components[0];
        expect(tool.name).toBe('url-detector');
        expect(tool.version).toBeTruthy();
        expect(tool.type).toBe('application');
    });
});

describe('OutputFormatter SARIF output', () => {
    test('reports each URL occurrence with a rule and source location', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'sarif' }, logger);
        const url = 'https://example.com/api';
        const first = makeResult(path.join(process.cwd(), 'src', 'app #1.js'), url);
        const second = makeResult('other.js', url);
        second.urls[0].line = 3;
        second.urls[0].column = 8;

        await formatter.formatAndOutput([first, second]);
        const sarif = JSON.parse(lines.join('\n'));

        expect(sarif.version).toBe('2.1.0');
        expect(sarif.runs).toHaveLength(1);
        const [run] = sarif.runs;
        expect(run.tool.driver.name).toBe('url-detector');
        expect(run.tool.driver.rules).toHaveLength(1);
        expect(run.results).toHaveLength(2);
        for (const result of run.results) {
            expect(result.ruleId).toBe(run.tool.driver.rules[0].id);
            expect(result.level).toBe('note');
            expect(result.message.text).toContain(url);
        }
        expect(run.results[0].locations[0].physicalLocation).toEqual({
            artifactLocation: { uri: 'src/app%20%231.js' },
            region: { startLine: 1, startColumn: 1 },
        });
        expect(run.results[1].locations[0].physicalLocation).toEqual({
            artifactLocation: { uri: 'other.js' },
            region: { startLine: 3, startColumn: 8 },
        });
    });
});

describe('OutputFormatter table output', () => {
    test('renders a table row per URL with line:col position', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'table' }, logger);
        await formatter.formatAndOutput([makeResult('src/app.js', 'https://example.com/a')]);
        const output = lines.join('\n');

        expect(output).toContain('FilePath');
        expect(output).toContain('1:1');
        expect(output).toContain('https://example.com/a');
    });

    test('reports when there are no files or URLs', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'table' }, logger);
        await formatter.formatAndOutput([]);

        expect(lines.join('\n')).toContain('No URLs found.');
    });

    test('truncates overly long cell values', async () => {
        const longUrl = `https://example.com/${'a'.repeat(60)}`;
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ format: 'table' }, logger);
        await formatter.formatAndOutput([makeResult('src/very/long/path/file.js', longUrl)]);
        const output = lines.join('\n');

        expect(output).toContain('...');
    });
});

describe('OutputFormatter URLs-only output', () => {
    test('emits only the URL strings, one per line', async () => {
        const { logger, lines } = captureLogger();
        const formatter = new OutputFormatter({ onlyUrls: true }, logger);
        await formatter.formatAndOutput([
            makeResult('a.js', 'https://example.com/a'),
            makeResult('b.js', 'https://example.com/b'),
        ]);

        expect(lines.join('\n')).toBe('https://example.com/a\nhttps://example.com/b');
    });
});

describe('OutputFormatter file output', () => {
    test('writes the formatted results to the output file', async () => {
        const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'url-detector-fmt-'));
        const outFile = path.join(dir, 'results.json');
        const formatter = new OutputFormatter({ format: 'json', outputFile: outFile }, NullLogger);
        await formatter.formatAndOutput([makeResult('a.js', 'https://example.com')]);

        const content = await fs.promises.readFile(outFile, 'utf8');
        await fs.promises.rm(dir, { recursive: true, force: true });

        expect(content).toContain('example.com');
    });
});
