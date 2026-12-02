import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import { gameTranslations } from '../src/i18n/gameTranslations.ts';
import { helpCopy } from '../src/i18n/helpTranslations.ts';
import { howToPlay } from '../src/i18n/howToPlay.ts';
import { dossierRoles, roleDossiers, rolesForTeam } from '../src/i18n/roleDossiers.ts';

const visual = new URL('../assets/visual/', import.meta.url);
const art = JSON.parse(readFileSync(new URL('index.json', visual), 'utf8'));

test('dossier catalogue and all four filters agree with the backend role and team catalogue', () => {
  const source = readFileSync(new URL('../../backend/src/main/java/com/mafija/backend/model/Role.java', import.meta.url), 'utf8');
  const entries = [...source.matchAll(/^\s*([A-Z_]+)\(Team\.(MAFIA|TOWN|NEUTRAL)\)[,;]/gm)];
  assert.equal(entries.length, 19);
  assert.deepEqual([...dossierRoles].sort(), entries.map(([, role]) => role).sort());
  assert.deepEqual(Object.keys(art).sort(), [...dossierRoles].sort());
  assert.deepEqual(Object.values(art).map(entry => entry.slug).sort(),
    dossierRoles.map(role => role.toLowerCase().replaceAll('_', '-')).sort());
  assert.equal(rolesForTeam('ALL').length, 19);
  for (const team of ['MAFIA', 'TOWN', 'NEUTRAL']) {
    assert.deepEqual(rolesForTeam(team).sort(), entries.filter(([, , value]) => value === team).map(([, role]) => role).sort());
  }
});

test('approved originals and the 38 bundled WebP derivatives match the catalogue and budgets', () => {
  const originals = [];
  const derivatives = [];
  let total = 0;
  let thumbnailTotal = 0;
  for (const { original, slug, sha256 } of Object.values(art)) {
    const png = readFileSync(new URL(`originals/roles/${original}`, visual));
    assert.equal(createHash('sha256').update(png).digest('hex'), sha256.original);
    originals.push(original);
    for (const [kind, width, height, budget] of [['portrait', 768, 1024, 160], ['thumb', 256, 256, 32]]) {
      const filename = `${slug}-${kind}.webp`;
      const webp = readFileSync(new URL(`roles/${filename}`, visual));
      assert.equal(createHash('sha256').update(webp).digest('hex'), sha256[kind], filename);
      assert.equal(webp.toString('ascii', 8, 12), 'WEBP', filename);
      const format = webp.toString('ascii', 12, 16);
      assert.ok(format === 'VP8X' || format === 'VP8 ', filename);
      const storedWidth = format === 'VP8X' ? webp.readUIntLE(24, 3) + 1 : webp.readUInt16LE(26) & 0x3fff;
      const storedHeight = format === 'VP8X' ? webp.readUIntLE(27, 3) + 1 : webp.readUInt16LE(28) & 0x3fff;
      assert.equal(storedWidth, width, filename);
      assert.equal(storedHeight, height, filename);
      assert.ok(webp.byteLength <= budget * 1024, filename);
      derivatives.push(filename);
      total += webp.byteLength;
      if (kind === 'thumb') thumbnailTotal += webp.byteLength;
    }
  }
  assert.deepEqual(readdirSync(new URL('originals/roles/', visual)).sort(), originals.sort());
  assert.deepEqual(readdirSync(new URL('roles/', visual)).sort(), derivatives.sort());
  assert.ok(total <= 3.56 * 1024 * 1024);
  assert.ok(thumbnailTotal <= 608 * 1024);
});

test('every role has a localized name, description, ability, timing, limits, win condition and tip', () => {
  for (const language of ['sr', 'en']) {
    for (const role of dossierRoles) {
      const dossier = roleDossiers[role];
      const entry = dossier[language];
      const copy = helpCopy[language];
      const victory = entry.victory ?? (dossier.team === 'MAFIA' ? copy.mafiaWin : copy.townWin);
      assert.ok(gameTranslations[language].roles[role].name);
      assert.ok(gameTranslations[language].roles[role].description);
      for (const field of ['ability', 'timing', 'limits', 'tip']) {
        assert.ok(entry[field].trim().length > 0, `${role}/${language}/${field}`);
      }
      assert.ok(victory.trim().length > 12);
      if (dossier.team === 'NEUTRAL') assert.ok(entry.victory, role);
    }
    for (const role of ['SILENCER', 'EXECUTIONER', 'MIMIC']) {
      assert.ok(roleDossiers[role][language].transformation, role);
    }
  }
  assert.match(roleDossiers.EXECUTIONER.en.limits, /no active night ability/);
  assert.match(roleDossiers.MIMIC.en.limits, /neither an inheritance nor a replacement target/);
  assert.match(roleDossiers.MAYOR.en.limits, /one vote to skip discussion/);
});

test('both guides cover modes, gameplay, outcomes, public audio and Cinema without placeholders', () => {
  assert.deepEqual(howToPlay.map(({ id }) => id), [
    'objective', 'room', 'night', 'morning', 'discussion', 'voting', 'classic', 'extended',
    'custom', 'victory', 'rematch', 'audio', 'cinema',
  ]);
  for (const chapter of howToPlay) {
    assert.equal(chapter.sr.paragraphs.length, chapter.en.paragraphs.length);
    for (const language of ['sr', 'en']) {
      assert.ok(chapter[language].title.trim());
      assert.ok(chapter[language].paragraphs.every(paragraph => paragraph.length > 25));
    }
  }
});
