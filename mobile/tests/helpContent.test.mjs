import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { gameTranslations } from '../src/i18n/gameTranslations.ts';
import { helpCopy } from '../src/i18n/helpTranslations.ts';
import { howToPlay } from '../src/i18n/howToPlay.ts';
import { dossierRoles, roleDossiers, rolesForTeam } from '../src/i18n/roleDossiers.ts';

test('dossier catalogue and all four filters agree with the backend role and team catalogue', () => {
  const source = readFileSync(new URL('../../backend/src/main/java/com/mafija/backend/model/Role.java', import.meta.url), 'utf8');
  const entries = [...source.matchAll(/^\s*([A-Z_]+)\(Team\.(MAFIA|TOWN|NEUTRAL)\)[,;]/gm)];
  assert.equal(entries.length, 19);
  assert.deepEqual([...dossierRoles].sort(), entries.map(([, role]) => role).sort());
  assert.equal(rolesForTeam('ALL').length, 19);
  for (const team of ['MAFIA', 'TOWN', 'NEUTRAL']) {
    assert.deepEqual(rolesForTeam(team).sort(), entries.filter(([, , value]) => value === team).map(([, role]) => role).sort());
  }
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
