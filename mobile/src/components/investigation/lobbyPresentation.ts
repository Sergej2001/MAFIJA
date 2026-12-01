import type { Room } from '../../types/room';
import type { DossierStatus } from './presentation';

export function lobbyDossiers(room: Room, playerId: string, labels: { you: string; joined: string; host: string }) {
  return room.players.map(player => {
    const status: DossierStatus = player.departed ? 'departed' : player.alive ? 'connected' : 'eliminated';
    return {
      id: player.id, name: player.nickname, host: player.host, status,
      selfLabel: player.id === playerId ? labels.you : undefined,
      publicStatusLabel: status === 'connected' ? [labels.joined, player.host ? labels.host : null].filter(Boolean).join(' · ') : undefined,
    };
  });
}

export function roomCodeForSharing(code: string) {
  return /^[0-9]{6}$/.test(code) ? code : null;
}
