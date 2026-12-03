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

import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';

const targets = new Map([
    ['url-detector-linux', 'linux-x64'],
    ['url-detector-macos', 'darwin-x64'],
    ['url-detector-win.exe', 'win32-x64'],
]);

const [bunVersion, ...executables] = process.argv.slice(2);
if (!bunVersion || !executables.length || executables.some(executable => !targets.has(executable))) {
    throw new Error('Pass the Bun version and at least one known release executable');
}

const npmSbom = JSON.parse(readFileSync(0, 'utf8'));
const bunRef = `pkg:github/oven-sh/bun@bun-v${bunVersion}`;
const checksums = [];

for (const executable of executables) {
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(executable)) {
        hash.update(chunk);
    }
    const digest = hash.digest('hex');

    const sbom = structuredClone(npmSbom);
    sbom.serialNumber = `urn:uuid:${randomUUID()}`;
    const component = sbom.metadata.component;
    component.type = 'application';
    component.hashes = [{ alg: 'SHA-256', content: digest }];
    component.properties = [
        ...(component.properties ?? []),
        { name: 'url-detector:executable', value: executable },
        { name: 'url-detector:target', value: targets.get(executable) },
    ];
    sbom.components.push({
        'bom-ref': bunRef,
        type: 'application',
        name: 'Bun',
        version: bunVersion,
        purl: bunRef,
    });
    sbom.dependencies.find(dependency => dependency.ref === component['bom-ref']).dependsOn.push(bunRef);

    const sbomFile = `${executable}.sbom.cdx.json`;
    const contents = `${JSON.stringify(sbom, null, 2)}\n`;
    writeFileSync(sbomFile, contents);
    checksums.push(`${digest}  ${executable}`, `${createHash('sha256').update(contents).digest('hex')}  ${sbomFile}`);
}

writeFileSync('SHA256SUMS', `${checksums.join('\n')}\n`);
