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
