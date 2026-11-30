import type { PublicScene } from './scenes';

export const effectAssets = {
  click: 'click', menuOpen: 'menu-open', menuClose: 'menu-close', confirm: 'confirm',
  invalid: 'invalid', notice: 'notice', roomCreated: 'door-open', playerJoined: 'door-bell',
  playerLeft: 'door-close', start: 'start', deviceChanged: 'confirm', deal: 'cards-deal',
  flip: 'card-flip', reveal: 'role-reveal', roleConfirmed: 'confirm', night: 'night-bell',
  warning: 'warning', dawn: 'town-bell', morning: 'morning', eliminated: 'elimination',
  noElimination: 'mystery', revived: 'rise', discussion: 'notice', discussionVote: 'confirm',
  voting: 'vote-start', selectPlayer: 'click', voteConfirmed: 'stamp', voteEnded: 'gavel',
  tie: 'mystery', gameOver: 'finish', rematch: 'cards-shuffle',
} as const;
export type Effect = keyof typeof effectAssets;

export type Haptic = 'soft' | 'light' | 'medium' | 'heavy' | 'error' | 'finish';
export const hapticFor: Partial<Record<Effect, Haptic>> = {
  click: 'soft', selectPlayer: 'light', confirm: 'medium', invalid: 'error', reveal: 'heavy',
  roleConfirmed: 'medium', start: 'medium', night: 'medium', dawn: 'medium', discussion: 'medium',
  discussionVote: 'medium', voting: 'medium', voteConfirmed: 'medium', voteEnded: 'medium', eliminated: 'heavy', gameOver: 'finish',
};

export function allowsLocalFeedback(path: string, phase: PublicScene['phase'] | undefined, event: Effect) {
  if (phase === 'NIGHT') return false;
  if (path !== '/game') return true;
  if (phase === 'ROLE_REVEAL') return event === 'reveal' || event === 'flip' || event === 'roleConfirmed';
  if (phase === 'DISCUSSION') return event === 'discussionVote';
  if (phase === 'VOTING') return event === 'selectPlayer' || event === 'voteConfirmed';
  return false;
}

export function phaseEffects(scene: PublicScene): Effect[] {
  switch (scene.phase) {
    case 'ROLE_REVEAL': return ['start', 'deal'];
    case 'NIGHT': return ['night'];
    case 'DAY_RESULTS': return ['dawn', 'morning', scene.eliminated ? 'eliminated' : 'noElimination',
      ...(scene.revived ? ['revived' as const] : [])];
    case 'DISCUSSION': return ['discussion'];
    case 'VOTING': return ['voting'];
    case 'VOTE_RESULTS': return ['voteEnded', ...(scene.voteOutcome === 'TIE' ? ['tie' as const] : []),
      ...(scene.voteOutcome === 'ELIMINATED' ? ['eliminated' as const] : [])];
    case 'GAME_OVER': return ['gameOver'];
    case 'WAITING': return ['rematch'];
  }
}

export function createEffectTimeline() {
  let previous: { context: string; scene: PublicScene; members: readonly string[] } | undefined;
  let live = false;
  let warning = false;
  let voteSecond: number | undefined;
  return {
    observe(context: string, scene: PublicScene, members: readonly string[], carry = false): Effect[] {
      const last = previous;
      previous = { context, scene, members };
      if (!last || last.context !== context || last.scene.phase !== scene.phase || last.scene.round !== scene.round) {
        warning = false;
        voteSecond = undefined;
        live = last?.context === context || carry;
        return live ? phaseEffects(scene) : [];
      }
      if (scene.phase !== 'WAITING') return [];
      if (members.some(member => !last.members.includes(member))) return ['playerJoined'];
      if (last.members.some(member => !members.includes(member))) return ['playerLeft'];
      return [];
    },
    tick(now: number) {
      let nightWarning = false;
      let votingPulse = false;
      if (!previous) return { nightWarning, votingPulse };
      const { scene } = previous;
      if (live && scene.phase === 'NIGHT' && !warning) {
        const remaining = Date.parse(scene.nightDeadline ?? '') - now;
        if (remaining > 0 && remaining <= 2000) {
          warning = true;
          nightWarning = true;
        }
      }
      if (live && scene.phase === 'VOTING') {
        const second = Math.ceil((Date.parse(scene.votingDeadline ?? '') - now) / 1000);
        if (second >= 1 && second <= 3 && (voteSecond === undefined || second < voteSecond)) {
          votingPulse = true;
          voteSecond = second;
        }
      }
      return { nightWarning, votingPulse };
    },
    reset() { previous = undefined; live = false; warning = false; voteSecond = undefined; },
  };
}

export function createPublicEffectQueue(
  manager: Pick<import('./manager').AudioManager, 'play' | 'stop'>,
  allowed: () => boolean,
) {
  let generation = 0;
  let busy = false;
  const waiting: Effect[] = [];

  function next() {
    if (busy || !allowed()) return;
    const event = waiting.shift();
    if (!event) return;
    busy = true;
    const version = generation;
    const valid = () => version === generation && allowed();
    function finished() {
      if (!valid()) return;
      busy = false;
      next();
    }
    void manager.play('SOUND_EFFECTS', effectAssets[event], { level: 0.44, canStart: valid, onFinish: finished })
      .then(started => { if (!started) finished(); });
  }

  return {
    enqueue(events: Effect[]) {
      if (!allowed()) return;
      waiting.push(...events.slice(0, Math.max(0, 4 - waiting.length)));
      next();
    },
    reset() {
      generation++;
      waiting.length = 0;
      if (busy) manager.stop('SOUND_EFFECTS');
      busy = false;
    },
  };
}
