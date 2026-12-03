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

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { preid: { type: 'string' } },
});
const [increment] = positionals;
const npm = process.env.npm_execpath;
if (!npm || positionals.length !== 1 || !increment || increment.startsWith('-')) {
    throw new Error('Run npm run bump:version -- <increment-or-version> [--preid <identifier>]');
}

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const files = ['package.json', 'package-lock.json', 'action.yml', 'README.md'];
const originals = Object.fromEntries(files.map(file => [file, readFileSync(join(projectRoot, file), 'utf8')]));
const previousVersion = JSON.parse(originals['package.json']).version;
const image = /^([ \t]+image: 'docker:\/\/ghcr\.io\/morganstanley\/url-detector:)[^'\r\n]+(')$/m;
const actionPin = /^([ \t]*uses: morganstanley\/url-detector@v)([\w.-]+)(?=[ \t]*(?:#|$))/gm;

if (!image.test(originals['action.yml'])) {
    throw new Error('Could not find the URL Detector GHCR image in action.yml');
}

const npmArguments = [npm, 'version', increment, '--no-git-tag-version', '--ignore-scripts'];
if (values.preid !== undefined) {
    npmArguments.push(`--preid=${values.preid}`);
}

try {
    execFileSync(process.execPath, npmArguments, { cwd: projectRoot, stdio: 'inherit' });
    const { version } = JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8'));
    if (!/^\w[\w.-]{0,127}$/.test(version)) {
        throw new Error(`Version ${version} cannot be used as a GHCR image tag`);
    }
    const lockfile = JSON.parse(readFileSync(join(projectRoot, 'package-lock.json'), 'utf8'));
    if (lockfile.version !== version || lockfile.packages[''].version !== version) {
        throw new Error('npm did not update the version in package-lock.json');
    }

    const action = originals['action.yml'].replace(image, (_line, prefix, suffix) => `${prefix}${version}${suffix}`);
    const readme = originals['README.md'].replace(actionPin, (line, prefix, tag) =>
        tag === previousVersion ? `${prefix}${version}` : line,
    );
    writeFileSync(join(projectRoot, 'action.yml'), action);
    writeFileSync(join(projectRoot, 'README.md'), readme);
} catch (error) {
    for (const [file, original] of Object.entries(originals)) {
        const filename = join(projectRoot, file);
        if (readFileSync(filename, 'utf8') !== original) {
            writeFileSync(filename, original);
        }
    }
    throw error;
}
