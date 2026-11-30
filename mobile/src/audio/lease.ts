export type AudioGrant = {
  contextId: string;
  gameId: string | null;
  epoch: number;
  sequence: number;
  expiresAt: string;
  serverTime: string;
};

export function localGrantDeadline(grant: AudioGrant, sentAt: number, receivedAt: number,
  expected: { contextId: string; gameId: string | null; epoch?: number; sequence: number }) {
  if (grant.contextId !== expected.contextId || grant.gameId !== expected.gameId
    || (expected.epoch !== undefined && grant.epoch !== expected.epoch) || grant.sequence !== expected.sequence) return null;
  const remaining = Date.parse(grant.expiresAt) - Date.parse(grant.serverTime);
  if (!(remaining > 0 && remaining <= 5000)) return null;
  const deadline = sentAt + remaining - 350;
  return deadline > receivedAt ? deadline : null;
}

export function createReadinessCommands(instanceId: string) {
  let readinessSequence = 0;
  return (action: 'READY' | 'UNAVAILABLE', revision: number) =>
    ({ action, instanceId, revision, readinessSequence: ++readinessSequence });
}

export function tracePublicAudio(event: string, sequence?: number) {
  if (__DEV__ && process.env.EXPO_PUBLIC_AUDIO_DIAGNOSTICS === '1') {
    console.info('[public-audio]', new Date().toISOString(), event, sequence ?? '');
  }
}
