import qrcode from './qrcode.mjs';
import { joinLink, secondsRemaining, timerAt } from './projection.js';
import type { Elimination, Phase, Snapshot, VoteOutcome, Winner } from './projection.js';

type Language = 'sr' | 'en';
type Labels = {
  phases: Record<Phase, string>;
  winners: Record<Winner, string>;
  votes: Record<VoteOutcome, string>;
  day: string; night: string; skipped: string; alive: string; rematch: string; players: string; join: string; host: string; departed: string; out: string;
  eliminated: string; revived: string; waiting: string; nobody: string;
};
const labels: Record<Language, Labels> = {
  sr: {
    phases: { WAITING: 'Lobi', ROLE_REVEAL: 'Početak partije', NIGHT: 'Noć', DAY_RESULTS: 'Jutro',
      DISCUSSION: 'Diskusija', VOTING: 'Glasanje', VOTE_RESULTS: 'Rezultat glasanja', GAME_OVER: 'Kraj partije' },
    winners: { MAFIA: 'Mafija je pobedila', TOWN: 'Grad je pobedio', JESTER: 'Luda je pobedila',
      SERIAL_KILLER: 'Serijski ubica je pobedio', EXECUTIONER: 'Dželat je pobedio', DRAW: 'Nerešen kraj partije' },
    votes: { ELIMINATED: 'Eliminacija', TIE: 'Nerešeno glasanje', SKIPPED: 'Bez eliminacije',
      NO_VOTES: 'Nema važećih glasova' },
    day: 'Dan', night: 'Noć', skipped: 'Preskočeni glasovi', alive: 'U igri', rematch: 'Domaćin može da pokrene revanš.', players: 'Igrači', join: 'Skeniraj za pridruživanje ili unesi kod u aplikaciji', host: 'Domaćin',
    departed: 'Otišao/la', out: 'Van igre', eliminated: 'Eliminisani', revived: 'Oživljeni',
    waiting: 'Čeka se nova faza', nobody: 'Nema eliminacija',
  },
  en: {
    phases: { WAITING: 'Lobby', ROLE_REVEAL: 'Game start', NIGHT: 'Night', DAY_RESULTS: 'Morning',
      DISCUSSION: 'Discussion', VOTING: 'Voting', VOTE_RESULTS: 'Vote result', GAME_OVER: 'Game over' },
    winners: { MAFIA: 'Mafia wins', TOWN: 'Town wins', JESTER: 'Jester wins',
      SERIAL_KILLER: 'Serial Killer wins', EXECUTIONER: 'Executioner wins', DRAW: 'The game ends in a draw' },
    votes: { ELIMINATED: 'Elimination', TIE: 'Tied vote', SKIPPED: 'No elimination', NO_VOTES: 'No valid votes' },
    day: 'Day', night: 'Night', skipped: 'Skip votes', alive: 'Alive', rematch: 'The host can start a rematch.', players: 'Players', join: 'Scan to join or enter the code in the app', host: 'Host', departed: 'Left',
    out: 'Out', eliminated: 'Eliminated', revived: 'Revived', waiting: 'Waiting for the next phase',
    nobody: 'No eliminations',
  },
};

const roleNames: Record<string, [string, string]> = {
  MAFIOSO: ['Mafijaš', 'Mafioso'], SILENCER: ['Kurva', 'Silencer'], CLEANER: ['Čistač', 'Cleaner'],
  FRAMER: ['Falsifikator', 'Framer'], INFORMANT: ['Doušnik', 'Informant'], HYPNOTIST: ['Hipnotizer', 'Hypnotist'],
  CIVILIAN: ['Civil', 'Civilian'], DOCTOR: ['Doktor', 'Doctor'], DETECTIVE: ['Detektiv', 'Detective'],
  JOURNALIST: ['Novinar', 'Journalist'], JAILOR: ['Tamničar', 'Jailor'], SHERIFF: ['Šerif', 'Sheriff'],
  SERIAL_KILLER: ['Serijski ubica', 'Serial Killer'], EXECUTIONER: ['Dželat', 'Executioner'],
  PRIEST: ['Sveštenik', 'Priest'], MIMIC: ['Mimic', 'Mimic'], BODYGUARD: ['Telohranitelj', 'Bodyguard'],
  MAYOR: ['Gradonačelnik', 'Mayor'], JESTER: ['Luda', 'Jester'],
};

function named(entry: Elimination, language: Language) {
  const role = entry.role && roleNames[entry.role]?.[language === 'sr' ? 0 : 1];
  return role ? `${entry.nickname} · ${role}` : entry.nickname;
}

function printQr(canvas: HTMLCanvasElement, code: string) {
  const qr = qrcode(0, 'M');
  const link = joinLink(code);
  qr.addData(link);
  qr.make();
  const size = qr.getModuleCount();
  const modulePixels = 8;
  canvas.width = canvas.height = (size + 8) * modulePixels;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (qr.isDark(row, column)) context.fillRect((column + 4) * modulePixels, (row + 4) * modulePixels, modulePixels, modulePixels);
    }
  }
  canvas.dataset.join = link;
}

const section = document.querySelector<HTMLElement>('#board')!;
const heading = document.querySelector<HTMLElement>('#phase')!;
const timer = document.querySelector<HTMLElement>('#timer')!;
const roster = document.querySelector<HTMLElement>('#roster')!;
const detail = document.querySelector<HTMLElement>('#detail')!;
const join = document.querySelector<HTMLElement>('#join')!;
const qr = document.querySelector<HTMLCanvasElement>('#join-qr')!;
let deadline: number | null = null;
let snapshot: Snapshot | undefined;
let previousLanguage: Language | undefined;

export function hideBoard() {
  section.hidden = true;
  snapshot = undefined;
  deadline = null;
}

export function showBoard(next: Snapshot, expectedLanguage: Language, receivedAt: number) {
  if (!snapshot || snapshot.publicRevision !== next.publicRevision || previousLanguage !== expectedLanguage) {
    layout(next, expectedLanguage);
  }
  snapshot = next;
  previousLanguage = expectedLanguage;
  deadline = timerAt(next, receivedAt);
  section.hidden = false;
  updateClock();
}

export function relabelBoard(language: Language) {
  if (snapshot) {
    previousLanguage = language;
    layout(snapshot, language);
    updateClock();
  }
}

function layout({ state }: Snapshot, language: Language) {
  const t = labels[language];
  section.dataset.phase = state.phase;
  heading.textContent = state.winner ? t.winners[state.winner] : t.phases[state.phase];
  document.querySelector('#summary')!.textContent = state.round ? `${state.mode} · ${state.phase === 'NIGHT' ? t.night : t.day} ${state.round}` : state.mode;
  join.hidden = state.phase !== 'WAITING';
  const link = document.querySelector<HTMLAnchorElement>('#join-link')!;
  if (!join.hidden) {
    const target = joinLink(state.roomCode);
    if (qr.dataset.join !== target) printQr(qr, state.roomCode);
    document.querySelector('#join-instructions')!.textContent = t.join;
    link.href = target;
    link.textContent = state.roomCode;
    qr.setAttribute('aria-label', `${t.join}: ${state.roomCode}`);
  }
  document.querySelector('#roster-title')!.textContent = t.players;
  roster.replaceChildren(...state.roster.map(member => {
    const entry = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'member-name';
    name.textContent = member.nickname;
    entry.append(name);
    entry.dataset.life = member.departed || !member.alive ? 'out' : 'alive';
    const badges = [member.host && t.host, member.departed ? t.departed : member.alive ? t.alive : t.out].filter(Boolean);
    if (badges.length) {
      const badge = document.createElement('span');
      badge.className = 'member-status';
      badge.textContent = badges.join(' · ');
      entry.append(badge);
    }
    return entry;
  }));
  document.querySelector('#count')!.textContent = `${state.roster.length} / ${state.capacity}`;
  const outcomes: string[] = [];
  if (state.morning) {
    const { eliminated, revived } = state.morning;
    outcomes.push(eliminated.length ? `${t.eliminated}: ${eliminated.map(entry => named(entry, language)).join(', ')}` : t.nobody);
    if (revived.length) outcomes.push(`${t.revived}: ${revived.join(', ')}`);
  }
  if (state.ballot) {
    outcomes.push(t.votes[state.ballot.outcome]);
    if (state.ballot.eliminated) outcomes.push(named(state.ballot.eliminated, language));
  }
  if (state.winner) outcomes.push(t.rematch);
  detail.replaceChildren(...outcomes.map(text => {
    const line = document.createElement('p');
    line.textContent = text;
    return line;
  }));
  if (state.ballot && (state.ballot.totals?.length || state.ballot.skipVotes)) {
    const tally = document.createElement('ul');
    tally.className = 'vote-totals';
    const totals = [...(state.ballot.totals ?? [])];
    if (state.ballot.skipVotes) totals.push({ nickname: t.skipped, votes: state.ballot.skipVotes });
    for (const { nickname, votes } of totals) {
      const row = document.createElement('li');
      row.textContent = `${nickname} · ${votes}`;
      tally.append(row);
    }
    detail.append(tally);
  }
}

export function updateClock() {
  timer.hidden = deadline === null;
  if (deadline === null || !previousLanguage) return;
  const seconds = secondsRemaining(deadline, performance.now());
  const waiting = seconds === 0 && section.dataset.phase !== 'NIGHT';
  timer.dataset.expired = String(waiting);
  timer.textContent = waiting ? labels[previousLanguage].waiting : `${seconds} s`;
}
