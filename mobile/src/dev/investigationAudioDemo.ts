// Fixture matching RoomAudio.Mix.DEFAULT. Production public mix contains only percentages.
export const demoMix = { master: 100, music: 40, ambience: 35, effects: 70, narrator: 100 };
export type DemoMix = typeof demoMix;
export type AudioDemoScenario = 'host' | 'noConsent' | 'lockedTv' | 'recipient' | 'observer';
export type DemoDevice = 'iphone' | 'other' | 'tv';

export function audioDemoState(scenario: AudioDemoScenario) {
  return {
    host: scenario !== 'recipient' && scenario !== 'observer',
    consent: scenario !== 'noConsent' && scenario !== 'observer' && scenario !== 'recipient',
    tvReady: scenario !== 'lockedTv',
    active: (scenario === 'noConsent' ? 'other' : 'iphone') as DemoDevice,
    proposal: scenario === 'recipient' ? 'other' as const : null,
  };
}

export function applyDemoCategorySwitch(value: number, priorValue: number, enabled: boolean) {
  return enabled ? (priorValue > 0 ? priorValue : value) : 0;
}
