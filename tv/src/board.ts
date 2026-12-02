import { CaseDocument, InvestigationBoard, InvestigationHeader, PhaseCountdown, PlayerEvidenceGrid, PublicEventReport, RevealedEvidenceGrid, VotingReport, WinnerReport } from './investigation.js';
import qrcode from './qrcode.mjs';
import { joinLink, secondsRemaining, timerAt } from './projection.js';
import type { Elimination, Phase, Snapshot, VoteOutcome, Winner } from './projection.js';

type Language = 'sr' | 'en';
type Labels = {
  winners: Record<Winner, string>;
  votes: Record<VoteOutcome, string>;
  day: string; night: string; skipped: string; alive: string; rematch: string; players: string; join: string; host: string; departed: string; out: string;
  eliminated: string; revived: string; waiting: string; nobody: string;
};
const labels: Record<Language, Labels> = {
  sr: {
    winners: { MAFIA: 'Mafija je pobedila', TOWN: 'Grad je pobedio', JESTER: 'Luda je pobedila',
      SERIAL_KILLER: 'Serijski ubica je pobedio', EXECUTIONER: 'Dželat je pobedio', DRAW: 'Nerešen kraj partije' },
    votes: { ELIMINATED: 'Eliminacija', TIE: 'Nerešeno glasanje', SKIPPED: 'Bez eliminacije',
      NO_VOTES: 'Nema važećih glasova' },
    day: 'Dan', night: 'Noć', skipped: 'Preskočeni glasovi', alive: 'U igri', rematch: 'Domaćin može da pokrene revanš.', players: 'Igrači', join: 'Skeniraj za pridruživanje ili unesi kod u aplikaciji', host: 'Domaćin',
    departed: 'Otišao/la', out: 'Eliminisan', eliminated: 'Eliminisani', revived: 'Oživljeni',
    waiting: 'Čeka se nova faza', nobody: 'Nema eliminacija',
  },
  en: {
    winners: { MAFIA: 'Mafia wins', TOWN: 'Town wins', JESTER: 'Jester wins',
      SERIAL_KILLER: 'Serial Killer wins', EXECUTIONER: 'Executioner wins', DRAW: 'The game ends in a draw' },
    votes: { ELIMINATED: 'Elimination', TIE: 'Tied vote', SKIPPED: 'No elimination', NO_VOTES: 'No valid votes' },
    day: 'Day', night: 'Night', skipped: 'Skip votes', alive: 'In game', rematch: 'The host can start a rematch.', players: 'Players', join: 'Scan to join or enter the code in the app', host: 'Host', departed: 'Left',
    out: 'Eliminated', eliminated: 'Eliminated', revived: 'Revived', waiting: 'Waiting for the next phase',
    nobody: 'No eliminations',
  },
};

const dossierCopy = {
  sr: { title: 'Otkriveni dosijei', survived: 'Preživeo', departed: 'Napustio partiju' },
  en: { title: 'Revealed dossiers', survived: 'Survived', departed: 'Left the game' },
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
const meter = document.querySelector<HTMLProgressElement>('#timer-progress')!;
const stamp = document.querySelector<HTMLElement>('#case-stamp')!;
const instruction = document.querySelector<HTMLElement>('#case-instruction')!;
let deadline: number | null = null;
let clockKey = '';
let clockTotal = 1;

const caseCopy = {
  sr: {
    stamps: ['Čekamo igrače', 'Poverljivo', 'Strogo poverljivo', 'Policijski izveštaj', 'Istraga u toku', 'Tajno glasanje', 'Presuda', 'Slučaj zatvoren'],
    titles: ['Novi slučaj', 'Otkrivanje uloga', 'Noć', 'Jutarnji izveštaj', 'Diskusija', 'Glasanje', 'Rezultati glasanja', 'Kraj partije'],
    notes: ['', 'Pogledajte tajni identitet na telefonu.', 'Pratite uputstva na telefonu.', '', 'Pronađite krivca.', 'Izaberite igrača na telefonu.', '', ''],
    active: 'U igri', case: 'Slučaj', winner: 'Pobednik', noElimination: 'Bez eliminacije', eliminated: 'Eliminisan',
  },
  en: {
    stamps: ['Waiting for players', 'Confidential', 'Strictly confidential', 'Police report', 'Investigation underway', 'Secret ballot', 'Verdict', 'Case closed'],
    titles: ['New case', 'Role reveal', 'Night', 'Morning report', 'Discussion', 'Voting', 'Voting results', 'Game over'],
    notes: ['', 'Check your secret identity on your phone.', 'Follow the instructions on your phone.', '', 'Find the culprit.', 'Choose a player on your phone.', '', ''],
    active: 'In game', case: 'Case', winner: 'Winner', noElimination: 'No elimination', eliminated: 'Eliminated',
  },
};
const phases: Phase[] = ['WAITING', 'ROLE_REVEAL', 'NIGHT', 'DAY_RESULTS', 'DISCUSSION', 'VOTING', 'VOTE_RESULTS', 'GAME_OVER'];
let snapshot: Snapshot | undefined;
let previousLanguage: Language | undefined;

export function hideBoard() {
  section.hidden = true;
  if (section.dataset.revealed === 'true') roster.replaceChildren();
  detail.replaceChildren();
  delete section.dataset.revealed;
  snapshot = undefined;
  deadline = null;
}

export function showBoard(next: Snapshot, expectedLanguage: Language, receivedAt: number) {
  if (!snapshot || snapshot.publicRevision !== next.publicRevision || snapshot.state.gameId !== next.state.gameId
    || snapshot.state.phase !== next.state.phase || previousLanguage !== expectedLanguage) {
    layout(next, expectedLanguage);
  }
  snapshot = next;
  previousLanguage = expectedLanguage;
  deadline = timerAt(next, receivedAt);
  const key = `${next.state.gameId}:${next.state.phase}:${next.state.round}:${next.state.deadline}`;
  if (clockKey !== key) {
    clockKey = key;
    clockTotal = deadline === null ? 1 : Math.max(1, secondsRemaining(deadline, receivedAt));
  }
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
  const copy = caseCopy[language];
  const index = phases.indexOf(state.phase);
  InvestigationBoard(section, state);
  heading.textContent = state.winner ? t.winners[state.winner] : copy.titles[index];
  const period = state.round ? ` · ${state.phase === 'NIGHT' ? t.night : t.day} ${state.round}` : '';
  InvestigationHeader(document.querySelector('#summary')!, state.winner
    ? `${copy.case} № ${state.roomCode}${state.winner === 'DRAW' ? '' : ' · ' + copy.winner}`
    : `${state.mode}${period}`);
  const stampText = state.ballot
    ? state.ballot.eliminated ? copy.eliminated : copy.noElimination
    : copy.stamps[index];
  CaseDocument(stamp, stampText);
  instruction.textContent = copy.notes[index];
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
  const dossiers = state.phase === 'GAME_OVER' && state.gameId && state.winner ? state.finalDossiers : undefined;
  section.dataset.revealed = String(Boolean(dossiers));
  const rosterTitle = document.querySelector('#roster-title')!;
  const count = document.querySelector('#count')!;
  if (dossiers) {
    const final = dossierCopy[language];
    rosterTitle.textContent = final.title;
    count.textContent = String(dossiers.length);
    RevealedEvidenceGrid(roster, dossiers, { ...t, alive: final.survived, departed: final.departed },
      dossier => ({
        role: roleNames[dossier.finalRole]?.[language === 'sr' ? 0 : 1] ?? dossier.finalRole,
        team: dossier.finalTeam,
      }));
  } else {
    rosterTitle.textContent = t.players;
    PlayerEvidenceGrid(roster, state.roster, t);
    const active = state.roster.filter(member => member.alive && !member.departed).length;
    count.textContent = state.phase === 'WAITING'
      ? `${state.roster.length} / ${state.capacity}` : `${copy.active} · ${active} / ${state.roster.length}`;
  }
  const morning = state.phase === 'DAY_RESULTS' ? state.morning : null;
  const ballot = state.phase === 'VOTE_RESULTS' ? state.ballot : null;
  const outcomes: string[] = [];
  if (morning) {
    const { eliminated, revived } = morning;
    outcomes.push(eliminated.length ? `${t.eliminated}: ${eliminated.map(entry => named(entry, language)).join(', ')}` : t.nobody);
    if (revived.length) outcomes.push(`${t.revived}: ${revived.join(', ')}`);
  }
  if (ballot) {
    outcomes.push(t.votes[ballot.outcome]);
    if (ballot.eliminated) outcomes.push(named(ballot.eliminated, language));
  }
  const casualties = morning?.eliminated ?? (ballot?.eliminated ? [ballot.eliminated] : []);
  detail.replaceChildren();
  if (outcomes.length) detail.append(PublicEventReport(outcomes, casualties, t, state.roster.length > 12));
  if (state.winner) detail.append(WinnerReport(t.rematch));
  if (ballot && (ballot.totals?.length || ballot.skipVotes)) {
    const totals = [...(ballot.totals ?? [])];
    if (ballot.skipVotes) totals.push({ nickname: t.skipped, votes: ballot.skipVotes });
    detail.append(VotingReport(totals));
  }
}

export function updateClock() {
  timer.hidden = deadline === null;
  meter.hidden = deadline === null;
  if (deadline === null || !previousLanguage) return;
  const seconds = secondsRemaining(deadline, performance.now());
  const waiting = seconds === 0 && section.dataset.phase !== 'NIGHT';
  PhaseCountdown(timer, meter, seconds, clockTotal, waiting ? labels[previousLanguage].waiting : undefined);
  meter.setAttribute('aria-label', previousLanguage === 'sr' ? 'Preostalo vreme' : 'Time remaining');
}
