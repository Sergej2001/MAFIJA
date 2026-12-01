import { request } from '../services/roomService';
import type { AudioGrant } from './lease';
import type { PublicScene } from './scenes';

export type CinemaMix = { master: number; music: number; ambience: number; effects: number; narrator: number };

export type NarratorLanguage = 'sr' | 'en';

export type AudioStatus = {
  contextId: string;
  gameId: string | null;
  revision: number;
  activePlayerId: string | null;
  candidateId: string | null;
  transferring: boolean;
  members: { playerId: string; consent: boolean; available: boolean }[];
  scene: PublicScene;
  narratorLanguage: NarratorLanguage;
  cinema?: { deviceId: string | null; ready: boolean; mix: CinemaMix };
  proposal: { requestId: string; playerId: string } | null;
};
export type AudioCommand = {
  action: 'SELECT' | 'ACCEPT' | 'DECLINE' | 'CANCEL_PROPOSAL' | 'WITHDRAW' | 'READY' | 'UNAVAILABLE' | 'ACQUIRE' | 'RELEASE' | 'SET_NARRATOR_LANGUAGE' | 'SELECT_TV' | 'SET_CINEMA_MIX';
  narratorLanguage?: NarratorLanguage;
  playerId?: string;
  requestId?: string;
  instanceId?: string;
  epoch?: number;
  sequence?: number;
  readinessSequence?: number;
  revision?: number;
  mix?: CinemaMix;
};

export function roomAudioApi(code: string, token: string) {
  const path = `/rooms/${code}/audio`;
  const headers = { 'X-Session-Token': token };
  return {
    read: (signal: AbortSignal) => request<AudioStatus>(path, { headers, signal }),
    command: (scope: Pick<AudioStatus, 'contextId' | 'gameId'>, action: AudioCommand, signal?: AbortSignal) =>
      request<{ status: AudioStatus; grant: AudioGrant | null }>(path, {
        method: 'POST', headers, signal, body: JSON.stringify({ contextId: scope.contextId, gameId: scope.gameId, ...action }),
      }),
  };
}

export function cancelProposalCommand(status: Pick<AudioStatus, 'proposal' | 'revision'>): AudioCommand | undefined {
  if (!status.proposal) return;
  return { action: 'CANCEL_PROPOSAL', requestId: status.proposal.requestId, revision: status.revision };
}
