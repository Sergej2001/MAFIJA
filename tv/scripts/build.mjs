import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { cpSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
assert.ok(args.length === 0 || (args.length === 1 && args[0] === '--audio-pilot'), 'Supported flag: --audio-pilot');
const pilot = args.includes('--audio-pilot');
const output = pilot ? 'dist-audio-pilot' : 'dist';
const staging = mkdtempSync('.build-');
const mobile = '../mobile/src/audio';

function copySharedAudio() {
  const dir = `${staging}/src/shared-audio`;
  mkdirSync(dir);
  // The browser uses the pure modules unchanged at runtime. Adapt the two type-only imports
  // whose mobile declarations pull in application-specific modules.
  const types = {
    narration: ["import type { NarratorLanguage } from './roomAudioApi';", "type NarratorLanguage = 'sr' | 'en';"],
    scenes: ["import type { Winner } from '../types/day';", "import type { Winner } from '../projection.js';"],
  };
  const lease = readFileSync(`${mobile}/lease.ts`, 'utf8').split('export function tracePublicAudio');
  assert.equal(lease.length, 2, 'Shared lease diagnostics boundary changed');
  writeFileSync(`${dir}/lease.ts`, lease[0]);
  for (const module of ['manager', 'preferences', 'scenes', 'narration', 'effects']) {
    let source = readFileSync(`${mobile}/${module}.ts`, 'utf8');
    if (types[module]) {
      const [before, after] = types[module];
      assert.ok(source.includes(before), `Shared audio type import changed: ${module}`);
      source = source.replace(before, after);
    }
    writeFileSync(`${dir}/${module}.ts`, source);
  }
}

function prepareAudio() {
  const files = new Set();
  const catalog = {};
  for (const [module, group, count] of [
    ['soundtrack', 'soundtrack', 15], ['effectCatalog', 'effects', 25], ['narrationAssets', 'narration', 159],
  ]) {
    const source = readFileSync(`${mobile}/${module}.ts`, 'utf8');
    const entries = [...source.matchAll(/'([a-z0-9_-]+)': require\('\.\.\/\.\.\/assets\/audio\/([a-z]+\/([a-z0-9_-]+\.m4a))'\),/g)];
    assert.equal(entries.length, count, `Unexpected ${module} catalog size`);
    const sourceDir = `../mobile/assets/audio/${group}`;
    assert.deepEqual(entries.map(([, , , name]) => name).sort(), readdirSync(sourceDir).filter(name => name.endsWith('.m4a')).sort());
    const destination = `${staging}/dist/audio/${group}`;
    mkdirSync(destination, { recursive: true });
    for (const [, key, path, name] of entries) {
      assert.ok(path.startsWith(group + '/') && !files.has(path) && !Object.hasOwn(catalog, key));
      copyFileSync(`${sourceDir}/${name}`, `${destination}/${name}`);
      files.add(path);
      catalog[key] = `/tv/audio/${path}`;
    }
  }
  const narration = JSON.parse(readFileSync(`${mobile}/narrationIndex.json`, 'utf8'));
  const activeNarration = narration.flatMap(clip => ['sr', 'en'].filter(language => clip[language] !== null)
    .map(language => `${clip.id}-${language}`));
  assert.deepEqual(activeNarration.sort(), Object.keys(catalog).filter(key => catalog[key].includes('/narration/')).sort());
  writeFileSync(`${staging}/src/shared-audio/catalog.ts`,
    `import type { NarrationClip } from './narration.js';\nexport const audioCatalog = ${JSON.stringify(catalog)};\n`
    + `export const narrationIndex: readonly NarrationClip[] = ${JSON.stringify(narration)};\n`);
}

function versionResources(directory) {
  const files = readdirSync(directory, { recursive: true }).filter(file => /\.(?:js|mjs|css|html|png|webp)$/.test(file)).sort();
  const hash = createHash('sha256');
  for (const file of files) hash.update(file).update('\0').update(readFileSync(`${directory}/${file}`));
  const version = hash.digest('hex').slice(0, 16);
  for (const file of files.filter(file => /\.(?:js|mjs|css|html)$/.test(file))) {
    const path = `${directory}/${file}`;
    const source = readFileSync(path, 'utf8');
    writeFileSync(path, source.replace(/(["'])(\.{1,2}\/[^"'\s]+\.(?:m?js|css|png|webp))\1/g,
      (_, quote, url) => `${quote}${url}?v=${version}${quote}`));
  }
}

function prepareRoleThumbnails() {
  const visual = '../mobile/assets/visual';
  const roles = JSON.parse(readFileSync(`${visual}/index.json`, 'utf8'));
  const thumbnails = {};
  const destination = `${staging}/dist/visual/roles`;
  mkdirSync(destination, { recursive: true });
  for (const [role, { slug, sha256 }] of Object.entries(roles)) {
    const name = `${slug}-thumb.webp`;
    const source = `${visual}/roles/${name}`;
    assert.match(slug, /^[a-z-]+$/);
    const bytes = readFileSync(source);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256.thumb, `Invalid thumbnail for ${role}`);
    assert.ok(bytes.length <= 32 * 1024, `Thumbnail over budget for ${role}`);
    copyFileSync(source, `${destination}/${name}`);
    thumbnails[role] = `./visual/roles/${name}`;
  }
  writeFileSync(`${staging}/src/role-thumbnails.ts`,
    `export const roleThumbnails: Readonly<Partial<Record<string, string>>> = ${JSON.stringify(thumbnails)};\n`);
}

try {
  cpSync('src', `${staging}/src`, { recursive: true });
  copyFileSync('tsconfig.json', `${staging}/tsconfig.json`);
  if (!pilot) rmSync(`${staging}/src/audio-pilot.ts`);
  copySharedAudio();
  prepareAudio();
  prepareRoleThumbnails();
  execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc'), '-p', `${staging}/tsconfig.json`], { stdio: 'inherit' });
  for (const asset of ['index.html', 'screen.css', ...(pilot ? ['audio-pilot.html'] : [])]) {
    copyFileSync(`src/${asset}`, `${staging}/dist/${asset}`);
  }
  copyFileSync('node_modules/qrcode-generator/dist/qrcode.mjs', `${staging}/dist/qrcode.mjs`);
  for (const name of ['mafija-mark.png', 'mafija-favicon.png']) {
    copyFileSync(`../mobile/assets/visual/brand/${name}`, `${staging}/dist/visual/${name}`);
  }
  versionResources(`${staging}/dist`);
  rmSync(output, { recursive: true, force: true });
  renameSync(`${staging}/dist`, output);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
