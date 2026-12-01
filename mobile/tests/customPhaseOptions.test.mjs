import assert from 'node:assert/strict';
import test from 'node:test';
import {
  actionTimes, customDiscussionTimes, defaultCustomRules, defaultPhaseOptions, discussionTimes, editRoomSettings,
  phaseFlags, resetRoleConfiguration, roomSettingsDraft, roomSettingsPayload, validateRoomSettings,
} from '../src/services/roomSettings.ts';
import { canShowSkip, eliminatedPlayerLabel, localNightDeadline, phaseSeconds, secondsUntilDeadline } from '../src/services/phasePresentation.ts';
import { customPhaseTranslations } from '../src/i18n/customPhaseTranslations.ts';
import { gameTranslations } from '../src/i18n/gameTranslations.ts';

const base = { gameMode: 'CUSTOM', maxPlayers: 12, discussionTime: 120 };

test('defaults and older CUSTOM snapshots get the approved phase settings', () => {
  assert.deepEqual(defaultPhaseOptions, {
    nightSeconds: 30, votingSeconds: 30, revealRoleOnElimination: false,
    allowDiscussionSkip: true, allowEliminationSkip: true,
  });
  const { mafiaCount, roleStatuses } = defaultCustomRules();
  const older = { ...base, customRules: { mafiaCount, roleStatuses } };
  assert.deepEqual(roomSettingsDraft(older).customRules, defaultCustomRules());
  assert.deepEqual(roomSettingsPayload(older).customRules, defaultCustomRules());
});

test('accepts all approved durations, and CLASSIC and EXTENDED keep their discussion choices', () => {
  assert.deepEqual(actionTimes, [15, 30, 45, 60]);
  assert.deepEqual(customDiscussionTimes, [60, 120, 180, 300]);
  assert.deepEqual(discussionTimes, [60, 120, 180]);
  for (const discussionTime of customDiscussionTimes) {
    for (const duration of actionTimes) {
      const settings = { ...base, discussionTime,
        customRules: { ...defaultCustomRules(), nightSeconds: duration, votingSeconds: duration } };
      assert.equal(validateRoomSettings(settings, 4), undefined);
      assert.deepEqual(roomSettingsPayload(settings), settings);
    }
  }
  assert.equal(validateRoomSettings({ ...base, customRules: { ...defaultCustomRules(), votingSeconds: 20 } }, 4),
    'CUSTOM_INVALID_PHASE_OPTION');
  assert.equal(validateRoomSettings({ ...base, customRules: { ...defaultCustomRules(), allowDiscussionSkip: 'false' } }, 4),
    'CUSTOM_INVALID_PHASE_OPTION');
  for (const gameMode of ['CLASSIC', 'EXTENDED']) {
    assert.equal(validateRoomSettings({ ...base, gameMode, discussionTime: 300 }, 4), 'INVALID_DISCUSSION_TIME');
    assert.deepEqual(roomSettingsPayload(editRoomSettings({ ...base, gameMode, discussionTime: 300,
      customRules: defaultCustomRules() })), { ...base, gameMode, discussionTime: 120 });
  }
});

test('all switches survive save and rematch, and cancel keeps the server snapshot', () => {
  const saved = { ...base, discussionTime: 300, customRules: { ...defaultCustomRules(),
    nightSeconds: 45, votingSeconds: 15, revealRoleOnElimination: true, allowDiscussionSkip: false,
    allowEliminationSkip: false } };
  const edited = roomSettingsDraft(saved);
  for (const flag of phaseFlags) edited.customRules[flag] = !saved.customRules[flag];
  const payload = roomSettingsPayload(edited);
  for (const flag of phaseFlags) assert.equal(payload.customRules[flag], !saved.customRules[flag]);
  assert.deepEqual(roomSettingsDraft(saved), saved);
  const rematch = roomSettingsDraft({ ...saved, customRules: payload.customRules });
  assert.deepEqual(roomSettingsPayload(rematch), payload);
});

test('phase reset and role reset affect separate settings', () => {
  const rules = { ...defaultCustomRules(), mafiaCount: 3, nightSeconds: 60, votingSeconds: 15,
    allowDiscussionSkip: false };
  rules.roleStatuses.MAYOR = 'REQUIRED';
  const roleReset = resetRoleConfiguration(rules);
  assert.equal(roleReset.mafiaCount, 1);
  assert.equal(roleReset.roleStatuses.MAYOR, 'OFF');
  assert.equal(roleReset.nightSeconds, 60);
  assert.equal(roleReset.allowDiscussionSkip, false);
  const phaseReset = roomSettingsPayload({ ...base, discussionTime: 120,
    customRules: { ...rules, ...defaultPhaseOptions } });
  assert.equal(phaseReset.customRules.mafiaCount, 3);
  assert.equal(phaseReset.customRules.roleStatuses.MAYOR, 'REQUIRED');
  for (const key of Object.keys(defaultPhaseOptions)) {
    assert.equal(phaseReset.customRules[key], defaultPhaseOptions[key]);
  }
});

test('uses the active game settings for the progress scale and keeps runoff fixed', () => {
  const room = { gameId: 'current', settings: { ...base, discussionTime: 300,
    customRules: { ...defaultCustomRules(), nightSeconds: 60, votingSeconds: 15 } } };
  assert.equal(phaseSeconds(room, 'current', 'NIGHT'), 60);
  assert.equal(phaseSeconds(room, 'current', 'NIGHT', true), 30);
  assert.equal(phaseSeconds(room, 'current', 'DISCUSSION'), 300);
  assert.equal(phaseSeconds(room, 'current', 'VOTING'), 15);
  assert.equal(phaseSeconds(room, 'old', 'VOTING'), 30);
  assert.equal(phaseSeconds(room, 'old', 'DISCUSSION'), 120);
});

test('resume and resync continue from the server deadline and clamp expiry to zero', () => {
  const deadline = new Date(70_000).toISOString();
  assert.equal(secondsUntilDeadline(deadline, 9_000, 1_000), 60);
  assert.equal(secondsUntilDeadline(deadline, 49_000, 1_000), 20);
  assert.equal(secondsUntilDeadline(deadline, 49_001, 2_000), 19);
  assert.equal(secondsUntilDeadline(deadline, 70_000, 1_000), 0);
  assert.equal(secondsUntilDeadline(null, 70_000, 0), 0);
});

test('explicit server flags hide only the relevant skip controls', () => {
  assert.equal(canShowSkip({ allowDiscussionSkip: false, allowEliminationSkip: true }, 'discussion'), false);
  assert.equal(canShowSkip({ allowDiscussionSkip: false, allowEliminationSkip: true }, 'elimination'), true);
  assert.equal(canShowSkip({ allowEliminationSkip: false }, 'elimination'), false);
  assert.equal(canShowSkip({}, 'discussion'), true);
  assert.equal(canShowSkip({}, 'elimination'), true);
});

test('only an actual role in a server elimination record is rendered, in both languages', () => {
  for (const language of ['sr', 'en']) {
    const name = role => gameTranslations[language].roles[role].name;
    assert.equal(eliminatedPlayerLabel({ id: 'a', nickname: 'A' }, name), 'A');
    assert.equal(eliminatedPlayerLabel({ id: 'a', nickname: 'A', role: 'DETECTIVE' }, name), `A · ${name('DETECTIVE')}`);
    const translations = customPhaseTranslations[language];
    for (const flag of phaseFlags) assert.ok(translations.flags[flag] && translations.descriptions[flag]);
  }
});

test('the first private night uses a fresh monotonic deadline, including after rematch', () => {
  const original = localNightDeadline('2026-12-01T20:00:15Z', '2026-12-01T20:00:00Z', 100, 300);
  const later = localNightDeadline('2026-12-01T20:03:15Z', '2026-12-01T20:03:00Z', 180_100, 180_300);
  assert.equal(original, 15_200);
  assert.equal(later, 195_200);
  assert.equal(Math.ceil((later - 181_300) / 1000), 14);
});
