import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canEditRoomSettings, changeRoleStatus, changeRoomCapacity, customErrorCodes, defaultCustomRules,
  discussionTimes, editRoomSettings, gameModes, isCustomErrorCode, maxMafia, neutralControlDisabled,
  requiredCount, roleStatuses, roomSettingsDraft, roomSettingsPayload, specialistGroups, submitRoomSettings,
  teamCapacity, validateCustomRules, validateRoomSettings,
} from '../src/services/roomSettings.ts';
import { ApiError } from '../src/services/roomApiError.ts';
import { customErrorMessageForCode, customRoomTranslations, modeLabelKeys } from '../src/i18n/customRoomTranslations.ts';
import { gameTranslations } from '../src/i18n/gameTranslations.ts';
import { translations } from '../src/i18n/translations.ts';

const room = { gameMode: 'CUSTOM', maxPlayers: 12, discussionTime: 120 };
function draft(settings = room) {
  return roomSettingsDraft(settings);
}

test('selects Custom alongside the two existing modes and retains mode labels and discussion choices', () => {
  assert.deepEqual(gameModes, ['CLASSIC', 'EXTENDED', 'CUSTOM']);
  assert.deepEqual(discussionTimes, [60, 120, 180]);
  for (const language of ['sr', 'en']) {
    const labels = gameModes.map(mode => translations[language].createRoom[modeLabelKeys[mode]]);
    assert.equal(new Set(labels).size, 3);
    assert.ok(labels.every(Boolean));
  }
  const classic = draft({ ...room, gameMode: 'CLASSIC' });
  const selected = editRoomSettings({ ...classic, gameMode: 'CUSTOM' });
  assert.deepEqual(roomSettingsPayload(selected), { ...room, customRules: defaultCustomRules() });
});

test('defaults to one mafioso and Off for exactly the 17 specialist enum values', () => {
  const rules = defaultCustomRules();
  assert.equal(rules.mafiaCount, 1);
  assert.equal(Object.keys(rules.roleStatuses).length, 17);
  assert.deepEqual(Object.keys(rules.roleStatuses).sort(),
    Object.keys(gameTranslations.en.roles).filter(role => !['MAFIOSO', 'CIVILIAN'].includes(role)).sort());
  const all = Object.values(specialistGroups).flat();
  assert.equal(new Set(all).size, 17);
  assert.deepEqual(specialistGroups.NEUTRAL, ['JESTER', 'SERIAL_KILLER', 'EXECUTIONER', 'MIMIC']);
  for (const role of all) {
    assert.equal(rules.roleStatuses[role], 'OFF');
    for (const status of roleStatuses) {
      assert.equal(changeRoleStatus(rules, role, status, 12).roleStatuses[role], status);
    }
  }
});

test('allows multiple Random neutrals and selecting Required disables and clears the others', () => {
  let rules = defaultCustomRules();
  rules = changeRoleStatus(rules, 'JESTER', 'RANDOM', 12);
  rules = changeRoleStatus(rules, 'MIMIC', 'RANDOM', 12);
  assert.equal(rules.roleStatuses.JESTER, 'RANDOM');
  assert.equal(rules.roleStatuses.MIMIC, 'RANDOM');
  for (const role of specialistGroups.NEUTRAL) assert.equal(neutralControlDisabled(rules, role, 12), false);
  rules = changeRoleStatus(rules, 'EXECUTIONER', 'REQUIRED', 12);
  for (const role of specialistGroups.NEUTRAL.filter(role => role !== 'EXECUTIONER')) {
    assert.equal(rules.roleStatuses[role], 'OFF');
    assert.equal(neutralControlDisabled(rules, role, 12), true);
    assert.equal(changeRoleStatus(rules, role, 'REQUIRED', 12), rules);
    assert.equal(changeRoleStatus(rules, role, 'RANDOM', 12), rules);
  }
  assert.equal(requiredCount(rules, 'NEUTRAL'), 1);
  assert.equal(neutralControlDisabled(rules, 'EXECUTIONER', 12), false);
  for (const next of ['RANDOM', 'OFF']) {
    const released = changeRoleStatus(rules, 'EXECUTIONER', next, 12);
    assert.equal(released.roleStatuses.EXECUTIONER, next);
    for (const role of specialistGroups.NEUTRAL.filter(role => role !== 'EXECUTIONER')) {
      assert.equal(released.roleStatuses[role], 'OFF');
      assert.equal(neutralControlDisabled(released, role, 12), false);
    }
  }
});

test('capacity 8 → 7 clears and locks neutrals, and 7 → 8 restores controls only', () => {
  const settings = draft({ ...room, maxPlayers: 8 });
  settings.customRules.roleStatuses.SERIAL_KILLER = 'REQUIRED';
  const smaller = changeRoomCapacity(settings, 7);
  for (const role of specialistGroups.NEUTRAL) {
    assert.equal(smaller.customRules.roleStatuses[role], 'OFF');
    assert.equal(neutralControlDisabled(smaller.customRules, role, 7), true);
    assert.equal(changeRoleStatus(smaller.customRules, role, 'RANDOM', 7), smaller.customRules);
  }
  const larger = changeRoomCapacity(smaller, 8);
  for (const role of specialistGroups.NEUTRAL) {
    assert.equal(larger.customRules.roleStatuses[role], 'OFF');
    assert.equal(neutralControlDisabled(larger.customRules, role, 8), false);
  }
});

test('loads the exact server draft and normalizes on edit or save without changing stored settings', () => {
  const saved = draft();
  saved.customRules.mafiaCount = 3;
  saved.customRules.roleStatuses.EXECUTIONER = 'REQUIRED';
  saved.customRules.roleStatuses.MIMIC = 'RANDOM';
  const editing = draft(saved);
  assert.deepEqual(editing, saved);
  assert.notEqual(editing.customRules.roleStatuses, saved.customRules.roleStatuses);
  assert.equal(neutralControlDisabled(editing.customRules, 'MIMIC', 12), true);
  assert.equal(editRoomSettings({ ...editing, discussionTime: 180 }).customRules.roleStatuses.MIMIC, 'OFF');
  assert.equal(roomSettingsPayload(editing).customRules.roleStatuses.MIMIC, 'OFF');
  const released = changeRoleStatus(editing.customRules, 'EXECUTIONER', 'OFF', 12);
  assert.equal(released.roleStatuses.MIMIC, 'OFF');
  assert.equal(saved.customRules.roleStatuses.MIMIC, 'RANDOM');
});

test('abandoning edits keeps server configuration for a later lobby and rematch', () => {
  const saved = draft();
  saved.customRules.roleStatuses.MAYOR = 'REQUIRED';
  const edited = draft(saved);
  edited.customRules.mafiaCount = 2;
  edited.customRules.roleStatuses.MAYOR = 'OFF';
  edited.discussionTime = 60;
  assert.deepEqual(roomSettingsDraft(saved), saved);
  assert.equal(saved.discussionTime, 120);
  assert.equal(saved.customRules.mafiaCount, 1);
  assert.equal(saved.customRules.roleStatuses.MAYOR, 'REQUIRED');
});

test('sends only API fields with enum values and omits Custom rules from both legacy modes', () => {
  const settings = draft();
  settings.customRules.roleStatuses.JAILOR = 'REQUIRED';
  const outgoing = { nickname: 'Host', ...roomSettingsPayload(settings) };
  assert.deepEqual(Object.keys(outgoing).sort(), ['customRules', 'discussionTime', 'gameMode', 'maxPlayers', 'nickname']);
  assert.equal(outgoing.customRules.roleStatuses.JAILOR, 'REQUIRED');
  assert.deepEqual(outgoing.customRules, settings.customRules);
  for (const mode of ['CLASSIC', 'EXTENDED']) {
    assert.deepEqual(roomSettingsPayload({ ...settings, gameMode: mode }), { ...room, gameMode: mode });
  }
});

test('validates capacity separately from the actual roster of 4 in a 12-player room', () => {
  const settings = draft();
  settings.customRules.roleStatuses.EXECUTIONER = 'REQUIRED';
  assert.equal(validateRoomSettings(settings, 4), undefined);
  assert.equal(neutralControlDisabled(settings.customRules, 'EXECUTIONER', settings.maxPlayers), false);
  assert.equal(validateCustomRules(settings.customRules, 4), 'CUSTOM_NEUTRAL_REQUIRES_EIGHT');
  assert.equal(validateCustomRules(settings.customRules, 8), undefined);
  assert.equal(validateCustomRules(settings.customRules, 3), 'CUSTOM_TOO_FEW_PLAYERS');
  settings.customRules.mafiaCount = 4;
  assert.equal(validateRoomSettings(settings, 4), undefined);
  assert.equal(validateCustomRules(settings.customRules, 4), 'CUSTOM_INVALID_MAFIA_COUNT');
  assert.equal(validateRoomSettings(settings, 13), 'CAPACITY_BELOW_ROSTER');
});

test('checks mafia limits, required partner and team capacities without requiring filler roles', () => {
  assert.equal(maxMafia(4), 1);
  assert.equal(maxMafia(20), 9);
  const settings = draft({ ...room, maxPlayers: 6 });
  settings.customRules.mafiaCount = 3;
  assert.equal(validateRoomSettings(settings, 0), 'CUSTOM_INVALID_MAFIA_COUNT');
  assert.equal(changeRoomCapacity({ ...settings, maxPlayers: 8 }, 6).customRules.mafiaCount, 2);
  settings.customRules.mafiaCount = 1;
  settings.customRules.roleStatuses.CLEANER = 'REQUIRED';
  assert.equal(validateRoomSettings(settings, 0), 'CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER');
  settings.customRules.mafiaCount = 2;
  for (const role of ['CLEANER', 'SILENCER', 'DOCTOR', 'MAYOR', 'PRIEST', 'JAILOR']) {
    settings.customRules.roleStatuses[role] = 'REQUIRED';
  }
  assert.equal(validateRoomSettings(settings, 0), undefined);
  settings.customRules.roleStatuses.INFORMANT = 'REQUIRED';
  assert.equal(validateRoomSettings(settings, 0), 'CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY');
  assert.equal(validateRoomSettings({ ...settings, maxPlayers: 21 }, 0), 'INVALID_CAPACITY');
  assert.equal(validateRoomSettings({ ...settings, gameMode: 'EXTENDED', discussionTime: 300 }, 0), 'INVALID_DISCUSSION_TIME');
});

test('reports projected town seats with required, optional and infeasible neutral branches', () => {
  const rules = defaultCustomRules();
  rules.mafiaCount = 3;
  rules.roleStatuses.JESTER = 'RANDOM';
  assert.deepEqual(teamCapacity(rules, 8), { mafia: 3, town: 5, optionalNeutral: true, requiredNeutral: false });
  assert.equal(teamCapacity(rules, 7).optionalNeutral, false);
  for (const role of ['MAYOR', 'DOCTOR', 'DETECTIVE', 'JOURNALIST', 'JAILOR']) rules.roleStatuses[role] = 'REQUIRED';
  assert.equal(teamCapacity(rules, 8).optionalNeutral, false);
  rules.roleStatuses.JESTER = 'REQUIRED';
  assert.equal(teamCapacity(rules, 8).town, 4);
  assert.equal(validateCustomRules(rules, 8), 'CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY');
  rules.roleStatuses.EXECUTIONER = 'REQUIRED';
  assert.equal(validateCustomRules(rules, 8), 'CUSTOM_MULTIPLE_REQUIRED_NEUTRALS');
  rules.roleStatuses.CIVILIAN = 'OFF';
  assert.equal(validateCustomRules(rules, 8), 'CUSTOM_INVALID_ROLE_STATUSES');
});

test('permits edits only for the current host while waiting', () => {
  const waiting = { status: 'WAITING', players: [{ id: 'host', host: true }, { id: 'guest', host: false }] };
  assert.equal(canEditRoomSettings(waiting, 'host'), true);
  assert.equal(canEditRoomSettings(waiting, 'guest'), false);
  assert.equal(canEditRoomSettings(waiting, 'missing'), false);
  for (const status of ['IN_PROGRESS', 'FINISHED']) {
    assert.equal(canEditRoomSettings({ ...waiting, status }, 'host'), false);
  }
});

test('ignores late success and late error from an abandoned editor', async () => {
  const obsolete = new AbortController();
  let resolve;
  const previous = submitRoomSettings(obsolete.signal, () => new Promise(done => { resolve = done; }));
  obsolete.abort();
  resolve();
  assert.equal(await previous, false);
  assert.equal(await submitRoomSettings(obsolete.signal, () => assert.fail('obsolete request was sent')), false);

  const current = new AbortController();
  assert.equal(await submitRoomSettings(current.signal, async () => {}), true);
  await assert.rejects(submitRoomSettings(current.signal, async () => { throw new Error('server rejected'); }), /rejected/);
  assert.equal(await submitRoomSettings(current.signal, async () => {
    current.abort();
    throw new Error('late failure');
  }), false);
});

test('parses and localizes all CUSTOM backend codes and the actual roster count', async () => {
  for (const code of customErrorCodes) {
    const error = await ApiError.fromResponse(Response.json({ code, message: 'server detail', playerCount: 7 }, { status: 409 }));
    assert.equal(error.status, 409);
    assert.equal(error.code, code);
    assert.equal(error.playerCount, 7);
    assert.equal(isCustomErrorCode(error.code), true);
    for (const language of ['sr', 'en']) {
      assert.notEqual(customRoomTranslations[language].errors[code], undefined);
      assert.ok(customErrorMessageForCode(code, language, error.playerCount).endsWith('7.'));
    }
  }
  const legacy = await ApiError.fromResponse(new Response('plain', { status: 403 }));
  assert.equal(legacy.message, 'HTTP 403');
  assert.equal(isCustomErrorCode(legacy.code), false);
  assert.equal(isCustomErrorCode('UNKNOWN'), false);
});

test('localizes every status description, team and role name in Serbian and English', () => {
  for (const language of ['sr', 'en']) {
    const t = customRoomTranslations[language];
    for (const status of roleStatuses) assert.ok(t.statusLabels[status] && t.statusDescriptions[status]);
    for (const [team, roles] of Object.entries(specialistGroups)) {
      assert.ok(t.teams[team]);
      for (const role of roles) assert.ok(gameTranslations[language].roles[role].name);
    }
    for (const role of ['MAFIOSO', 'CIVILIAN']) assert.ok(gameTranslations[language].roles[role].name);
  }
});
