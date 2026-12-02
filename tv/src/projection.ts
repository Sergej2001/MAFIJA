export type Phase = 'WAITING' | 'ROLE_REVEAL' | 'NIGHT' | 'DAY_RESULTS' | 'DISCUSSION' | 'VOTING' | 'VOTE_RESULTS' | 'GAME_OVER';
export type Winner = 'MAFIA' | 'TOWN' | 'JESTER' | 'SERIAL_KILLER' | 'EXECUTIONER' | 'DRAW';
export type VoteOutcome = 'ELIMINATED' | 'TIE' | 'SKIPPED' | 'NO_VOTES';
export type Elimination = { nickname: string; role?: string };
export type FinalDossier = {
  nickname: string;
  finalRole: string;
  finalTeam: 'MAFIA' | 'TOWN' | 'NEUTRAL';
  finalStatus: 'SURVIVED' | 'ELIMINATED' | 'DEPARTED';
};
export type Snapshot = {
  schemaVersion: number;
  cinemaGeneration: string;
  publicRevision: number;
  audioSequence: number;
  serverNow: string;
  state: {
    roomCode: string;
    mode: 'CLASSIC' | 'EXTENDED' | 'CUSTOM';
    capacity: number;
    gameId: string | null;
    phase: Phase;
    round: number;
    deadline: string | null;
    roster: { nickname: string; host: boolean; alive: boolean; departed: boolean }[];
    morning: { eliminated: Elimination[]; revived: string[] } | null;
    ballot: { outcome: VoteOutcome; eliminated: Elimination | null; totals?: { nickname: string; votes: number }[]; skipVotes?: number } | null;
    winner: Winner | null;
    finalDossiers?: FinalDossier[];
  };
};

export function createProjectionCursor() {
  let latest: Snapshot | undefined;
  let request = 0;
  const retiredGames = new Set<string>();

  return {
    apply(next: Snapshot, requestId: number) {
      if (requestId <= request) return false;
      request = requestId;
      if (next.schemaVersion !== 1 || (next.state.gameId && retiredGames.has(next.state.gameId))) return false;
      if (latest && (next.cinemaGeneration !== latest.cinemaGeneration
        || next.publicRevision < latest.publicRevision || next.audioSequence < latest.audioSequence
        || (next.publicRevision === latest.publicRevision && next.state.gameId !== latest.state.gameId))) {
        return false;
      }
      const previousGame = latest?.state.gameId;
      if (previousGame && previousGame !== next.state.gameId) retiredGames.add(previousGame);
      latest = next;
      return true;
    },
    clear() {
      latest = undefined;
      retiredGames.clear();
    },
  };
}

export function timerAt(snapshot: Snapshot, receivedAt: number) {
  if (!snapshot.state.deadline) return null;
  return receivedAt + Date.parse(snapshot.state.deadline) - Date.parse(snapshot.serverNow);
}

export function secondsRemaining(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function joinLink(code: string) {
  if (!/^[0-9]{6}$/.test(code)) throw new Error('Invalid room code');
  return `mobile://join-room?roomCode=${code}`;
}
