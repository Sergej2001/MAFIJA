import type { AudioManager } from './manager';
import type { Winner } from '../types/day';

export type PublicScene = {
  phase: 'WAITING' | 'ROLE_REVEAL' | 'NIGHT' | 'DAY_RESULTS' | 'DISCUSSION' | 'VOTING' | 'VOTE_RESULTS' | 'GAME_OVER';
  round: number;
  votingDeadline: string | null;
  winner: Winner | null;
  phaseDeadline?: string | null;
  nightDeadline?: string | null;
  eliminated?: number;
  revived?: number;
  voteOutcome?: string | null;
};
export type Track = { key: string; level: number; loop: boolean };

const finale: Record<Winner, string> = {
  MAFIA: 'win-mafia', TOWN: 'win-town', SERIAL_KILLER: 'win-serial',
  JESTER: 'win-jester', EXECUTIONER: 'win-executioner', DRAW: 'draw',
};

export function music(key: string, level = 0.65, loop = true): Track {
  return { key, level, loop };
}

export function sceneTracks(scene: PublicScene, serverNow: number, transient: boolean) {
  let musicTrack: Track | null = null;
  let ambience: Track | null = null;
  let clock: Track | null = null;
  switch (scene.phase) {
    case 'WAITING':
      musicTrack = music('lobby');
      ambience = music('bar', 0.22);
      break;
    case 'ROLE_REVEAL':
      musicTrack = music('reveal');
      break;
    case 'NIGHT':
      musicTrack = music('night');
      ambience = music('rain', 0.3);
      break;
    case 'DAY_RESULTS':
      if (transient) ambience = music('birds', 0.35, false);
      break;
    case 'DISCUSSION':
      musicTrack = music('lobby', 0.35);
      ambience = music('city', 0.25);
      break;
    case 'VOTING': {
      musicTrack = music('voting', 0.55);
      const remaining = Date.parse(scene.votingDeadline ?? '') - serverNow;
      if (remaining > 0 && remaining <= 10000) clock = music('clock', 0.25);
      break;
    }
    case 'GAME_OVER':
      musicTrack = transient && scene.winner && finale[scene.winner]
        ? music(finale[scene.winner], 0.74, false) : music('home', 0.28);
      break;
  }
  return { MUSIC: musicTrack, AMBIENCE: ambience, SOUND_EFFECTS: clock };
}

/** A first snapshot or a newly acquired lease establishes a baseline without replaying cues. */
export function createSceneTimeline() {
  let previous: { key: string; scene: PublicScene } | undefined;
  let transient = false;
  return {
    observe(context: string, scene: PublicScene) {
      const key = `${context}/${scene.round}/${scene.phase}`;
      if (previous?.key !== key) {
        transient = Boolean(previous?.key.startsWith(`${context}/`)
          && (scene.phase === 'GAME_OVER' || (scene.phase === 'DAY_RESULTS'
            && previous.scene.phase === 'NIGHT' && previous.scene.round === scene.round)));
        previous = { key, scene };
      }
    },
    tracks(now: number) {
      return previous && sceneTracks(previous.scene, now, transient);
    },
    finishFinale() {
      if (previous?.scene.phase === 'GAME_OVER') transient = false;
    },
    reset() {
      previous = undefined;
      transient = false;
    },
  };
}

const channels = ['MUSIC', 'AMBIENCE', 'SOUND_EFFECTS'] as const;

export function createScenePlayback(
  manager: AudioManager, allowed: () => boolean, serverNow: () => number, hasTrack: (key: string) => boolean = () => true,
) {
  const timeline = createSceneTimeline();
  const requested = new Map<string, { key: string; revision: number }>();

  function reconcile() {
    if (!allowed()) return;
    const tracks = timeline.tracks(serverNow());
    if (!tracks) return;
    for (const channel of channels) {
      const track = tracks[channel];
      const previous = requested.get(channel);
      if (!track || !hasTrack(track.key)) {
        if (previous) manager.stop(channel, channel === 'SOUND_EFFECTS' ? 0 : 1500);
        requested.delete(channel);
        continue;
      }
      const revision = manager.categoryDisableRevision(channel);
      if (!manager.categoryEnabled(channel)) {
        if (channel === 'MUSIC' && !track.loop) timeline.finishFinale();
        if (track.loop || channel === 'MUSIC') requested.delete(channel);
        else requested.set(channel, { key: track.key, revision });
        continue;
      }
      const finale = channel === 'MUSIC' && !track.loop;
      // A disable can stop a voice between two observations of the same scene.
      if (previous?.key === track.key) {
        if (previous.revision === revision) continue;
        if (!track.loop) {
          if (finale) {
            timeline.finishFinale();
            reconcile();
            return;
          }
          continue;
        }
      }
      const request = { key: track.key, revision };
      requested.set(channel, request);
      const canStart = () => allowed() && requested.get(channel) === request
        && manager.categoryDisableRevision(channel) === revision
        && timeline.tracks(serverNow())?.[channel]?.key === track.key;
      const onFinish = () => {
        if (canStart() && finale) {
          timeline.finishFinale();
          reconcile();
        }
      };
      void manager.play(channel, track.key, {
        loop: track.loop,
        level: track.level,
        fadeMs: channel === 'SOUND_EFFECTS' || !track.loop ? 0 : 1500,
        crossfade: track.loop,
        canStart,
        onFinish,
      }).then(started => {
        if (started || !canStart()) return;
        manager.stop(channel, channel === 'SOUND_EFFECTS' ? 0 : 1500);
        onFinish();
      });
    }
  }

  return {
    observe(context: string, scene: PublicScene) {
      timeline.observe(context, scene);
      reconcile();
    },
    reconcile,
    reset() {
      requested.clear();
      timeline.reset();
      manager.stopAll();
    },
  };
}
