import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { layoutFor, PlayerEvidenceGrid, PublicEventReport, RevealedEvidenceGrid } from '../dist/investigation.js';

test('dossier layout keeps every roster size in its approved column tier', () => {
  for (let count = 0; count <= 20; count++) {
    const tier = count < 7 ? 'large' : count < 13 ? 'compact' : 'dense';
    assert.equal(layoutFor(count), tier);
  }
});

test('only published eliminations and final roles select artwork', async t => {
  class Element {
    children = [];
    dataset = {};
    constructor(tagName) { this.tagName = tagName; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute() {}
    addEventListener() {}
  }
  const bundle = new URL('../dist/investigation.js', import.meta.url);
  const [, catalog] = (await readFile(bundle, 'utf8')).match(/from '(\.\/role-thumbnails\.js[^']*)'/);
  const { roleThumbnails } = await import(new URL(catalog, bundle));
  const previousDocument = globalThis.document;
  const previousThumbnails = { ...roleThumbnails };
  globalThis.document = { createElement: tagName => new Element(tagName) };
  roleThumbnails.JESTER = './visual/roles/jester-thumb.webp';
  roleThumbnails.DETECTIVE = './visual/roles/detective-thumb.webp';
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    for (const key of ['JESTER', 'DETECTIVE']) {
      if (key in previousThumbnails) roleThumbnails[key] = previousThumbnails[key];
      else delete roleThumbnails[key];
    }
  });

  const labels = { alive: 'Alive', out: 'Eliminated', departed: 'Left', host: 'Host' };
  const roster = new Element('ul');
  const imageSources = node => [
    ...(node.tagName === 'img' ? [node.src] : []),
    ...node.children.flatMap(imageSources),
  ];

  // Roster entries can never provide a role to PlayerDossier, even if an extra field is present.
  PlayerEvidenceGrid(roster, [{ nickname: 'Player', alive: true, departed: false, host: true, role: 'DETECTIVE' }], labels);
  assert.deepEqual(imageSources(roster), []);
  const result = PublicEventReport([], [
    { nickname: 'Hidden' }, { nickname: 'Published', role: 'DETECTIVE' },
    { nickname: 'Unknown', role: '__proto__' },
  ], labels, false);
  assert.deepEqual(imageSources(result), ['./visual/roles/detective-thumb.webp']);

  RevealedEvidenceGrid(roster, [{
    nickname: 'Player', initialRole: 'EXECUTIONER', finalRole: 'JESTER', finalTeam: 'NEUTRAL', finalStatus: 'ELIMINATED',
  }], labels, () => ({ role: 'Jester', team: 'NEUTRAL' }));
  assert.deepEqual(imageSources(roster), ['./visual/roles/jester-thumb.webp']);
  assert.equal(roster.children[0].dataset.life, 'out');
  PlayerEvidenceGrid(roster, [], labels);
  assert.deepEqual(imageSources(roster), []);
});
