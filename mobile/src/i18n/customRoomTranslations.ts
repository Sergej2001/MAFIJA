import type { Language } from './translations';
import type { GameMode, RoleStatus } from '../types/room';
import type { SettingsIssue, SpecialistTeam } from '../services/roomSettings';

type CustomRoomTranslations = {
  teams: Record<SpecialistTeam, string>;
  statusLabels: Record<RoleStatus, string>;
  statusDescriptions: Record<RoleStatus, string>;
  errors: Record<SettingsIssue, string>;
  roleSettings: string;
  timingAndRules: string;
  requiredSpecialists: string;
  confirmSection: string;
  nightSummary: string;
  votingSummary: string;
  mafiaCount: string;
  range: string;
  automatic: string;
  requiredCount: string;
  teamSummary: string;
  neutralOptional: string;
  neutralRequired: string;
  neutralNone: string;
  neutralThreshold: string;
  oneRequiredNeutral: string;
  defaults: string;
  edit: string;
  save: string;
  present: string;
  capacityPreview: string;
  increase: string;
  decrease: string;
};

export const modeLabelKeys = {
  CLASSIC: 'classic', EXTENDED: 'extended', CUSTOM: 'custom',
} as const satisfies Record<GameMode, string>;

export const customRoomTranslations = {
  sr: {
    teams: { MAFIA: 'Mafija', TOWN: 'Grad', NEUTRAL: 'Neutralni' },
    statusLabels: { OFF: 'Isključena', RANDOM: 'Nasumična', REQUIRED: 'Obavezna' },
    statusDescriptions: {
      OFF: 'Uloga se ne dodeljuje.',
      RANDOM: 'Uloga može biti izvučena.',
      REQUIRED: 'Uloga mora biti dodeljena.',
    },
    errors: {
      CUSTOM_RULES_NOT_ALLOWED: 'Podešavanje uloga dostupno je samo u prilagođenom režimu.',
      CUSTOM_INVALID_RULES: 'Podešavanja prilagođenog režima nisu ispravna.',
      CUSTOM_INVALID_PHASE_OPTION: 'Proveri trajanja i opcije faza.',
      CUSTOM_INVALID_ROLE_STATUSES: 'Proveri statuse svih 17 specijalnih uloga.',
      CUSTOM_TOO_FEW_PLAYERS: 'Potrebno je najmanje 4 igrača.',
      CUSTOM_INVALID_MAFIA_COUNT: 'Broj mafijaša je izvan dozvoljenog raspona za dati broj igrača.',
      CUSTOM_MULTIPLE_REQUIRED_NEUTRALS: 'Dozvoljena je najviše jedna obavezna neutralna uloga.',
      CUSTOM_NEUTRAL_REQUIRES_EIGHT: 'Za obaveznu neutralnu ulogu potrebno je najmanje 8 igrača.',
      CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER: 'Kurva i Čistač kao obavezne uloge zahtevaju bar dva mafijaška mesta.',
      CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY: 'Nema dovoljno mesta u timu za obavezne uloge.',
      CUSTOM_NO_VALID_COMPOSITION: 'Za ova podešavanja nema validne raspodele.',
      INVALID_CAPACITY: 'Kapacitet mora biti između 4 i 20 igrača.',
      CAPACITY_BELOW_ROSTER: 'Kapacitet ne može biti manji od broja prisutnih igrača.',
      INVALID_DISCUSSION_TIME: 'Izaberi dozvoljeno trajanje diskusije za ovaj režim.',
    },
    roleSettings: 'Podešavanje uloga',
    timingAndRules: 'Vreme i pravila',
    requiredSpecialists: 'Obaveznih specijalista',
    confirmSection: 'Potvrdi',
    nightSummary: 'Noć',
    votingSummary: 'Glasanje',
    mafiaCount: 'Broj mafijaša',
    range: 'Dozvoljeni raspon',
    automatic: 'Automatska dopuna',
    requiredCount: 'Obaveznih',
    teamSummary: 'Pregled mesta po timovima',
    neutralOptional: 'Najviše jedno neutralno mesto, na račun grada.',
    neutralRequired: 'Jedno obavezno neutralno mesto.',
    neutralNone: 'Bez neutralnog mesta.',
    neutralThreshold: 'Neutralne uloge su dostupne od 8 igrača.',
    oneRequiredNeutral: 'Dozvoljena je najviše jedna obavezna neutralna uloga.',
    defaults: 'Vrati podrazumevane uloge',
    edit: 'Izmeni podešavanja sobe',
    save: 'Sačuvaj podešavanja',
    present: 'Prisutnih igrača',
    capacityPreview: 'Pregled pri popunjenoj sobi',
    increase: 'Povećaj',
    decrease: 'Smanji',
  },
  en: {
    teams: { MAFIA: 'Mafia', TOWN: 'Town', NEUTRAL: 'Neutral' },
    statusLabels: { OFF: 'Off', RANDOM: 'Random', REQUIRED: 'Required' },
    statusDescriptions: {
      OFF: 'The role is excluded.',
      RANDOM: 'The role may be drawn.',
      REQUIRED: 'The role must be assigned.',
    },
    errors: {
      CUSTOM_RULES_NOT_ALLOWED: 'Role settings are available only in Custom mode.',
      CUSTOM_INVALID_RULES: 'The Custom settings are invalid.',
      CUSTOM_INVALID_PHASE_OPTION: 'Check the phase durations and options.',
      CUSTOM_INVALID_ROLE_STATUSES: 'Check the statuses of all 17 specialist roles.',
      CUSTOM_TOO_FEW_PLAYERS: 'At least 4 players are required.',
      CUSTOM_INVALID_MAFIA_COUNT: 'The mafia count is outside the allowed range for this player count.',
      CUSTOM_MULTIPLE_REQUIRED_NEUTRALS: 'At most one neutral role can be required.',
      CUSTOM_NEUTRAL_REQUIRES_EIGHT: 'A required neutral role needs at least 8 players.',
      CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER: 'Requiring the Silencer or Cleaner takes at least two mafia seats.',
      CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY: 'The team has too few seats for its required roles.',
      CUSTOM_NO_VALID_COMPOSITION: 'No valid composition fits these settings.',
      INVALID_CAPACITY: 'Room capacity must be between 4 and 20 players.',
      CAPACITY_BELOW_ROSTER: 'Capacity cannot be lower than the current player count.',
      INVALID_DISCUSSION_TIME: 'Choose a discussion duration allowed in this mode.',
    },
    roleSettings: 'Role settings',
    timingAndRules: 'Timing and rules',
    requiredSpecialists: 'Required specialists',
    confirmSection: 'Confirm',
    nightSummary: 'Night',
    votingSummary: 'Voting',
    mafiaCount: 'Mafia count',
    range: 'Allowed range',
    automatic: 'Automatic filler',
    requiredCount: 'Required',
    teamSummary: 'Team seats',
    neutralOptional: 'Up to one neutral seat, taken from the town.',
    neutralRequired: 'One required neutral seat.',
    neutralNone: 'No neutral seat.',
    neutralThreshold: 'Neutral roles are available from 8 players.',
    oneRequiredNeutral: 'At most one neutral role can be required.',
    defaults: 'Reset roles to defaults',
    edit: 'Edit room settings',
    save: 'Save settings',
    present: 'Players present',
    capacityPreview: 'At full room capacity',
    increase: 'Increase',
    decrease: 'Decrease',
  },
} as const satisfies Record<Language, CustomRoomTranslations>;

export function customErrorMessageForCode(code: SettingsIssue, language: Language, playerCount?: number): string {
  const t = customRoomTranslations[language];
  const message = t.errors[code];
  return playerCount === undefined ? message : `${message} ${t.present} ${playerCount}.`;
}
