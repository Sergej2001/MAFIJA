import type { Elimination, FinalDossier, Snapshot } from './projection.js';
import { roleThumbnails } from './role-thumbnails.js';

type Member = Snapshot['state']['roster'][number];
type Status = 'alive' | 'out' | 'departed';
export type DossierLabels = Record<Status, string> & { host: string };

export function layoutFor(count: number) {
  return count <= 6 ? 'large' : count <= 12 ? 'compact' : 'dense';
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function EvidenceStamp(text: string) {
  return element('span', 'stamp', text);
}

type RevealedRole = { role: string; team: FinalDossier['finalTeam'] };

export function PlayerDossier(member: Member, labels: DossierLabels, compact = false, revealed?: RevealedRole,
                              publishedRole?: string) {
  const status = member.departed ? 'departed' : member.alive ? 'alive' : 'out';
  const card = element('li', compact ? 'dossier compact-dossier' : 'dossier');
  card.dataset.life = status;
  const portrait = element('span', 'portrait');
  portrait.setAttribute('aria-hidden', 'true');
  const source = publishedRole && Object.hasOwn(roleThumbnails, publishedRole) ? roleThumbnails[publishedRole] : undefined;
  if (source) {
    const image = element('img', 'role-thumbnail');
    image.alt = '';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = source;
    portrait.append(image);
  }
  const identity = element('span', 'identity');
  identity.append(element('span', 'member-name', member.nickname));
  const statusLabel = labels[status];
  if (revealed) {
    const role = element('span', 'member-role', revealed.role);
    role.dataset.team = revealed.team;
    identity.append(role, element('span', 'dossier-status-accessible', statusLabel));
    if (status === 'departed') {
      const mark = element('span', 'departure-mark');
      mark.setAttribute('aria-hidden', 'true');
      card.append(mark);
    }
  } else {
    identity.append(element('span', 'member-status', [statusLabel, member.host ? labels.host : ''].filter(Boolean).join(' · ')));
  }
  card.append(portrait, identity);
  return card;
}

export function CompactPlayerDossier(member: Member, labels: DossierLabels) {
  return PlayerDossier(member, labels, true);
}

export function PlayerEvidenceGrid(roster: HTMLElement, members: Member[], labels: DossierLabels) {
  const horizontal = layoutFor(members.length) === 'dense';
  roster.replaceChildren(...members.map(member => horizontal
    ? CompactPlayerDossier(member, labels) : PlayerDossier(member, labels)));
}

export function RevealedEvidenceGrid(roster: HTMLElement, dossiers: FinalDossier[], labels: DossierLabels,
                                     describeRole: (dossier: FinalDossier) => RevealedRole) {
  roster.replaceChildren(...dossiers.map(dossier => PlayerDossier({
    nickname: dossier.nickname, host: false,
    alive: dossier.finalStatus === 'SURVIVED', departed: dossier.finalStatus === 'DEPARTED',
  }, labels, false, describeRole(dossier), dossier.finalRole)));
}

export function PublicEventReport(lines: string[], casualties: Elimination[], labels: DossierLabels, horizontal: boolean) {
  const report = element('div', 'event-report');
  for (const line of lines) report.append(element('p', 'report-line', line));
  if (casualties.length) {
    const list = element('ul', 'featured-dossiers');
    list.append(...casualties.map(({ nickname, role }) => PlayerDossier(
      { nickname, alive: false, departed: false, host: false }, labels, horizontal, undefined, role,
    )));
    report.append(list);
  }
  return report;
}

export function VotingReport(totals: { nickname: string; votes: number }[]) {
  const tally = element('ul', 'vote-totals');
  const max = Math.max(1, ...totals.map(item => item.votes));
  for (const { nickname, votes } of totals) {
    const row = element('li', 'tally-row');
    const meter = document.createElement('progress');
    meter.max = max;
    meter.value = votes;
    meter.setAttribute('aria-label', nickname);
    row.append(element('span', 'tally-name', nickname), element('strong', 'tally-value', String(votes)), meter);
    tally.append(row);
  }
  return tally;
}

export function CaseDocument(stamp: HTMLElement, text: string) {
  stamp.replaceChildren(EvidenceStamp(text));
}

export function InvestigationHeader(summary: HTMLElement, text: string) {
  summary.textContent = text;
}

export function WinnerReport(text: string) {
  return element('p', 'rematch-note', text);
}

export function InvestigationBoard(board: HTMLElement, state: Snapshot['state']) {
  board.dataset.phase = state.phase;
  board.dataset.layout = layoutFor(state.roster.length);
  board.dataset.winner = state.winner ?? '';
}

export function PhaseCountdown(timer: HTMLElement, meter: HTMLProgressElement, seconds: number, total: number, waiting?: string) {
  timer.dataset.expired = String(waiting !== undefined);
  timer.textContent = waiting ?? `${seconds} s`;
  meter.max = total;
  meter.value = seconds;
}
