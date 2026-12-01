import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { dossierColumns, dossierState, roomCodeInput, timerDisplay } from '../src/components/investigation/presentation.ts';
import { investigation } from '../src/components/investigation/theme.ts';

test('public dossier statuses have distinct SR and EN labels and only elimination crosses the portrait', () => {
  const statuses = ['active', 'eliminated', 'departed', 'connected', 'disconnected'];
  for (const language of ['sr', 'en']) {
    const states = statuses.map(status => dossierState(status, false, undefined, language));
    assert.equal(new Set(states.map(state => state.publicLabel)).size, 5);
    assert.deepEqual(states.map(state => state.crossedOut), [false, true, false, false, false]);
  }
  assert.equal(dossierState('connected', true, undefined, 'sr').publicLabel, 'Povezan · Domaćin');
  assert.equal(dossierState('connected', true, undefined, 'en').publicLabel, 'Connected · Host');
});

test('selection has non-color labels and disables unavailable, disabled and confirmed interactions', () => {
  for (const language of ['sr', 'en']) {
    const states = ['available', 'selected', 'unavailable', 'disabled', 'confirmed']
      .map(selection => dossierState('active', false, selection, language));
    assert.equal(new Set(states.map(state => state.selectionLabel)).size, 5);
    assert.deepEqual(states.map(state => state.selected), [false, true, false, false, true]);
    assert.deepEqual(states.map(state => state.disabled), [false, false, true, true, true]);
  }
});

test('grids adapt to narrow screens, larger fonts and two-column target selection', () => {
  assert.equal(dossierColumns(200, 1, 3), 1);
  assert.equal(dossierColumns(260, 1, 3), 2);
  assert.equal(dossierColumns(360, 1, 3), 3);
  assert.equal(dossierColumns(700, 1, 2), 2);
  assert.equal(dossierColumns(360, 1.7, 3), 1);
  assert.ok(investigation.size.touch >= 48);
});

test('room codes accept complete pasted text and keep leading zeros', () => {
  assert.equal(roomCodeInput(' 00-12 34 '), '001234');
  assert.equal(roomCodeInput('473820999'), '473820');
  assert.equal(roomCodeInput('č12#'), '12');
});

test('timer formats supplied values without owning a countdown', () => {
  assert.equal(timerDisplay(60), '01:00');
  assert.equal(timerDisplay(3.1), '00:04');
  assert.equal(timerDisplay(-10), '00:00');
  assert.equal(timerDisplay(NaN), '00:00');
});

test('development preview starts before session providers and contains only demo data', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const root = read('../src/app/_layout.tsx');
  const preview = read('../src/dev/InvestigationPreview.tsx');
  const guard = root.indexOf("__DEV__ && process.env.EXPO_PUBLIC_INVESTIGATION_PREVIEW === '1'");
  assert.ok(guard >= 0 && guard < root.indexOf('<RoomProvider>'));
  assert.doesNotMatch(preview, /\b(?:fetch|useRoom|useAudio|sessionToken|API_BASE_URL)\b/);
  const components = read('../src/components/investigation/dossiers.tsx');
  assert.match(components, /accessibilityLabel=\{copy\}/);
  assert.match(components, /key=\{id\}/);
  const controls = read('../src/components/investigation/controls.tsx');
  assert.match(controls, /aria-disabled=\{inactive\}[\s\S]*aria-busy=\{loading\}/);
  assert.match(controls, /onRequestClose=\{onDismiss\}/);
});

test('audio demo offers host, consent, TV readiness and recipient cases without changing audio settings', async () => {
  const { applyDemoCategorySwitch, audioDemoState, demoMix } = await import('../src/dev/investigationAudioDemo.ts');
  const { defaults } = await import('../src/audio/preferences.ts');
  assert.deepEqual(demoMix, { master: 100, music: 40, ambience: 35, effects: 70, narrator: 100 });
  assert.equal(defaults().AMBIENCE.volume, 0.35);
  assert.equal(defaults().vibration, true);
  assert.equal(audioDemoState('host').host, true);
  assert.equal(audioDemoState('noConsent').consent, false);
  assert.equal(audioDemoState('lockedTv').tvReady, false);
  assert.equal(audioDemoState('recipient').host, false);
  assert.equal(audioDemoState('recipient').proposal, 'other');
  assert.equal(audioDemoState('observer').proposal, null);
  assert.equal(applyDemoCategorySwitch(40, 40, false), 0);
  assert.equal(applyDemoCategorySwitch(0, 40, true), 40);
});

test('settings panels stay in the demo and use the existing preferences and shared dialog', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const preview = read('../src/dev/InvestigationPreview.tsx');
  const settings = read('../src/dev/InvestigationSettingsPreview.tsx');
  const controls = read('../src/components/investigation/controls.tsx');
  assert.match(preview, /action=\{inRoom \? <InvestigationHeaderActions/);
  assert.match(preview, /leave=\{inRoom \?/);
  assert.match(settings, /AUDIO_CATEGORIES, defaults.*audio\/preferences/);
  assert.match(settings, /<InvestigationDialog visible presentation="sheet"/);
  assert.match(controls, /aria-pressed=\{selected\}/);
  assert.doesNotMatch(settings, /\b(?:fetch|useAudio|useRoom|AsyncStorage|sessionToken)\b/);
});
