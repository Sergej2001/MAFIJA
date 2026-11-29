import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canEditRoomSettings, changeRoomCapacity, confirmCustomSettingsSection, customSettingsSummary, defaultCustomRules,
  defaultPhaseOptions, openCustomSettingsSection, resetRoleConfiguration, roomSettingsPayload, validateRoomSettings,
} from '../src/services/roomSettings.ts';
import { customRoomTranslations } from '../src/i18n/customRoomTranslations.ts';

function settings() {
  return { gameMode: 'CUSTOM', maxPlayers: 12, discussionTime: 120, customRules: defaultCustomRules() };
}

test('both cards open independent drafts with all existing settings and localized labels', () => {
  const original = settings();
  original.customRules.nightSeconds = 45;
  original.customRules.roleStatuses.DOCTOR = 'REQUIRED';
  for (const section of ['roles', 'timing']) {
    const draft = openCustomSettingsSection(original, section);
    assert.equal(draft.section, section);
    assert.deepEqual(draft.settings, original);
    assert.notEqual(draft.settings.customRules.roleStatuses, original.customRules.roleStatuses);
  }
  for (const language of ['sr', 'en']) {
    const labels = customRoomTranslations[language];
    assert.ok(labels.roleSettings && labels.timingAndRules && labels.confirmSection);
  }
});

test('confirm updates the matching summary, while reopening and discarding preserves confirmed edits', () => {
  const original = settings();
  const roles = openCustomSettingsSection(original, 'roles');
  roles.settings.customRules.mafiaCount = 2;
  roles.settings.customRules.roleStatuses.DOCTOR = 'REQUIRED';
  assert.deepEqual(customSettingsSummary(original), { mafia: 1, required: 0, night: 30, discussion: 120, voting: 30 });
  const withRoles = confirmCustomSettingsSection(original, roles);
  const timing = openCustomSettingsSection(withRoles, 'timing');
  timing.settings.discussionTime = 300;
  timing.settings.customRules.nightSeconds = 60;
  timing.settings.customRules.votingSeconds = 15;
  timing.settings.customRules.allowDiscussionSkip = false;
  const confirmed = confirmCustomSettingsSection(withRoles, timing);
  assert.deepEqual(customSettingsSummary(confirmed), { mafia: 2, required: 1, night: 60, discussion: 300, voting: 15 });
  for (const section of ['roles', 'timing']) {
    const abandoned = openCustomSettingsSection(confirmed, section);
    abandoned.settings.customRules.roleStatuses.DOCTOR = 'OFF';
    abandoned.settings.customRules.nightSeconds = 15;
    assert.deepEqual(openCustomSettingsSection(confirmed, section).settings, confirmed);
  }
  assert.equal(confirmed.customRules.roleStatuses.DOCTOR, 'REQUIRED');
  assert.equal(confirmed.customRules.nightSeconds, 60);
});

test('role and timing resets merge only their own section into the current draft', () => {
  const current = settings();
  current.discussionTime = 300;
  Object.assign(current.customRules, { mafiaCount: 2, nightSeconds: 60, allowEliminationSkip: false });
  current.customRules.roleStatuses.MAYOR = 'REQUIRED';
  const roles = openCustomSettingsSection(current, 'roles');
  roles.settings.customRules = resetRoleConfiguration(roles.settings.customRules);
  const roleReset = confirmCustomSettingsSection(current, roles);
  assert.equal(roleReset.customRules.mafiaCount, 1);
  assert.equal(roleReset.customRules.roleStatuses.MAYOR, 'OFF');
  assert.equal(roleReset.customRules.nightSeconds, 60);
  assert.equal(roleReset.customRules.allowEliminationSkip, false);
  assert.equal(roleReset.discussionTime, 300);

  const timing = openCustomSettingsSection(current, 'timing');
  timing.settings.discussionTime = 120;
  Object.assign(timing.settings.customRules, defaultPhaseOptions);
  const timeReset = confirmCustomSettingsSection(current, timing);
  assert.equal(timeReset.customRules.mafiaCount, 2);
  assert.equal(timeReset.customRules.roleStatuses.MAYOR, 'REQUIRED');
  assert.equal(timeReset.customRules.nightSeconds, 30);
  assert.equal(timeReset.customRules.allowEliminationSkip, true);
  assert.equal(timeReset.discussionTime, 120);
});

test('capacity changes revalidate the result and apply the existing neutral rule', () => {
  const original = settings();
  original.customRules.mafiaCount = 3;
  original.customRules.roleStatuses.EXECUTIONER = 'REQUIRED';
  original.customRules.roleStatuses.SILENCER = 'REQUIRED';
  const small = changeRoomCapacity(original, 4);
  assert.equal(small.customRules.roleStatuses.EXECUTIONER, 'OFF');
  assert.equal(small.customRules.mafiaCount, 1);
  assert.equal(validateRoomSettings(small, 4), 'CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER');
  const roles = openCustomSettingsSection(small, 'roles');
  roles.settings.customRules.roleStatuses.SILENCER = 'OFF';
  assert.equal(validateRoomSettings(confirmCustomSettingsSection(small, roles), 4), undefined);
});

test('lobby editor starts from the server settings and builds one full payload on save', () => {
  const saved = { ...settings(), discussionTime: 180 };
  saved.customRules.roleStatuses.DETECTIVE = 'REQUIRED';
  const room = { status: 'WAITING', settings: saved, players: [{ id: 'host', host: true }] };
  assert.equal(canEditRoomSettings(room, 'host'), true);
  assert.equal(canEditRoomSettings(room, 'guest'), false);
  const timing = openCustomSettingsSection(room.settings, 'timing');
  timing.settings.customRules.votingSeconds = 45;
  const confirmed = confirmCustomSettingsSection(room.settings, timing);
  assert.equal(room.settings.customRules.votingSeconds, 30);
  assert.deepEqual(roomSettingsPayload(confirmed), {
    ...saved, customRules: { ...saved.customRules, votingSeconds: 45 },
  });
});

test('legacy modes have no section and never send CUSTOM payload fields', () => {
  const oldSection = openCustomSettingsSection(settings(), 'timing');
  for (const mode of ['CLASSIC', 'EXTENDED']) {
    const legacy = { ...settings(), gameMode: mode };
    assert.equal(openCustomSettingsSection(legacy, 'roles'), null);
    assert.equal(openCustomSettingsSection(legacy, 'timing'), null);
    assert.equal(confirmCustomSettingsSection(legacy, oldSection), legacy);
    assert.deepEqual(roomSettingsPayload(legacy), { maxPlayers: 12, discussionTime: 120, gameMode: mode });
  }
});
