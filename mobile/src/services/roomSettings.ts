import type { CustomRules, GameMode, Room, RoomSettings, RoleStatus, SpecialistRole } from '../types/room';

export const gameModes = ['CLASSIC', 'EXTENDED', 'CUSTOM'] as const satisfies readonly GameMode[];
export const discussionTimes = [60, 120, 180] as const;
export const roleStatuses = ['OFF', 'RANDOM', 'REQUIRED'] as const satisfies readonly RoleStatus[];
export const specialistGroups = {
  MAFIA: ['SILENCER', 'HYPNOTIST', 'CLEANER', 'FRAMER', 'INFORMANT'],
  TOWN: ['DOCTOR', 'DETECTIVE', 'BODYGUARD', 'MAYOR', 'SHERIFF', 'JOURNALIST', 'JAILOR', 'PRIEST'],
  NEUTRAL: ['JESTER', 'SERIAL_KILLER', 'EXECUTIONER', 'MIMIC'],
} as const satisfies Record<string, readonly SpecialistRole[]>;
export type SpecialistTeam = keyof typeof specialistGroups;
export const specialistTeams = ['MAFIA', 'TOWN', 'NEUTRAL'] as const;
const specialists = specialistTeams.flatMap(team => [...specialistGroups[team]]);
const neutralRoles: readonly SpecialistRole[] = specialistGroups.NEUTRAL;

export const customErrorCodes = [
  'CUSTOM_RULES_NOT_ALLOWED',
  'CUSTOM_INVALID_RULES',
  'CUSTOM_INVALID_ROLE_STATUSES',
  'CUSTOM_TOO_FEW_PLAYERS',
  'CUSTOM_INVALID_MAFIA_COUNT',
  'CUSTOM_MULTIPLE_REQUIRED_NEUTRALS',
  'CUSTOM_NEUTRAL_REQUIRES_EIGHT',
  'CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER',
  'CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY',
  'CUSTOM_NO_VALID_COMPOSITION',
] as const;
export type CustomErrorCode = typeof customErrorCodes[number];
export type SettingsIssue = CustomErrorCode | 'INVALID_CAPACITY' | 'CAPACITY_BELOW_ROSTER' | 'INVALID_DISCUSSION_TIME';

export function isCustomErrorCode(code: unknown): code is CustomErrorCode {
  return customErrorCodes.some(value => value === code);
}

export function defaultCustomRules(): CustomRules {
  return {
    mafiaCount: 1,
    roleStatuses: Object.fromEntries(specialists.map(role => [role, 'OFF'])) as CustomRules['roleStatuses'],
  };
}

export function roomSettingsDraft(settings: RoomSettings): RoomSettings {
  const rules = settings.customRules ?? defaultCustomRules();
  return { ...settings, customRules: { ...rules, roleStatuses: { ...rules.roleStatuses } } };
}

export function maxMafia(players: number): number {
  return Math.floor((players - 1) / 2);
}

export function requiredCount(rules: CustomRules, team: SpecialistTeam): number {
  return specialistGroups[team].filter(role => rules.roleStatuses[role] === 'REQUIRED').length;
}

export function neutralControlDisabled(rules: CustomRules, role: SpecialistRole, capacity: number): boolean {
  return neutralRoles.includes(role) && (capacity < 8 || neutralRoles.some(other =>
    other !== role && rules.roleStatuses[other] === 'REQUIRED'));
}

function normalizeNeutrals(rules: CustomRules, capacity: number): CustomRules {
  const statuses = { ...rules.roleStatuses };
  const required = neutralRoles.find(role => statuses[role] === 'REQUIRED');
  for (const role of neutralRoles) {
    if (capacity < 8 || (required && role !== required)) statuses[role] = 'OFF';
  }
  return { ...rules, roleStatuses: statuses };
}

export function changeRoleStatus(rules: CustomRules, role: SpecialistRole, status: RoleStatus, capacity: number): CustomRules {
  if (neutralControlDisabled(rules, role, capacity)) return rules;
  // Normalize loaded alternatives before releasing a previously required neutral.
  const normalized = normalizeNeutrals(rules, capacity);
  return normalizeNeutrals({
    ...normalized, roleStatuses: { ...normalized.roleStatuses, [role]: status },
  }, capacity);
}

export function editRoomSettings(settings: RoomSettings): RoomSettings {
  if (settings.gameMode !== 'CUSTOM' || !settings.customRules) return settings;
  return { ...settings, customRules: normalizeNeutrals(settings.customRules, settings.maxPlayers) };
}

export function changeRoomCapacity(settings: RoomSettings, maxPlayers: number): RoomSettings {
  const rules = normalizeNeutrals(settings.customRules ?? defaultCustomRules(), maxPlayers);
  return { ...settings, maxPlayers, customRules: { ...rules, mafiaCount: Math.min(rules.mafiaCount, maxMafia(maxPlayers)) } };
}

export function roomSettingsPayload(settings: RoomSettings): RoomSettings {
  const { gameMode, maxPlayers, discussionTime } = settings;
  return {
    gameMode, maxPlayers, discussionTime,
    ...(gameMode === 'CUSTOM' && {
      customRules: normalizeNeutrals(settings.customRules ?? defaultCustomRules(), maxPlayers),
    }),
  };
}

export function canEditRoomSettings(room: Room, playerId: string): boolean {
  return room.status === 'WAITING' && room.players.some(player => player.id === playerId && player.host);
}

export function validateCustomRules(rules: CustomRules, players: number): CustomErrorCode | undefined {
  const { mafiaCount, roleStatuses: statuses } = rules;
  if (players < 4) return 'CUSTOM_TOO_FEW_PLAYERS';
  if (!Number.isInteger(mafiaCount) || mafiaCount < 1 || mafiaCount > maxMafia(players)) {
    return 'CUSTOM_INVALID_MAFIA_COUNT';
  }
  if (Object.keys(statuses).length !== specialists.length || specialists.some(role => !roleStatuses.includes(statuses[role]))) {
    return 'CUSTOM_INVALID_ROLE_STATUSES';
  }
  const neutral = requiredCount(rules, 'NEUTRAL');
  if (neutral > 1) return 'CUSTOM_MULTIPLE_REQUIRED_NEUTRALS';
  if (neutral && players < 8) return 'CUSTOM_NEUTRAL_REQUIRES_EIGHT';
  if (mafiaCount < 2 && (statuses.SILENCER === 'REQUIRED' || statuses.CLEANER === 'REQUIRED')) {
    return 'CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER';
  }
  if (requiredCount(rules, 'MAFIA') > mafiaCount || requiredCount(rules, 'TOWN') > players - mafiaCount - neutral) {
    return 'CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY';
  }
}

export function validateRoomSettings(settings: RoomSettings, currentPlayers: number): SettingsIssue | undefined {
  if (!Number.isInteger(settings.maxPlayers) || settings.maxPlayers < 4 || settings.maxPlayers > 20) return 'INVALID_CAPACITY';
  if (settings.maxPlayers < currentPlayers) return 'CAPACITY_BELOW_ROSTER';
  if (!discussionTimes.some(time => time === settings.discussionTime)) return 'INVALID_DISCUSSION_TIME';
  if (settings.gameMode === 'CUSTOM') {
    return validateCustomRules(settings.customRules ?? defaultCustomRules(), settings.maxPlayers);
  }
}

export function teamCapacity(rules: CustomRules, players: number) {
  const mafia = rules.mafiaCount;
  const town = players - mafia;
  const requiredNeutral = requiredCount(rules, 'NEUTRAL');
  const optionalNeutral = neutralRoles.some(role => rules.roleStatuses[role] === 'RANDOM') &&
    players >= 8 && requiredCount(rules, 'TOWN') < town;
  return { mafia, town: town - Number(requiredNeutral > 0), optionalNeutral: !requiredNeutral && optionalNeutral,
    requiredNeutral: requiredNeutral > 0 };
}

export async function submitRoomSettings(
  signal: AbortSignal,
  send: () => Promise<unknown>,
): Promise<boolean> {
  if (signal.aborted) return false;
  try {
    await send();
    return !signal.aborted;
  } catch (error) {
    if (signal.aborted) return false;
    throw error;
  }
}
