import assert from 'node:assert/strict';
import test from 'node:test';
import { lobbyDossiers, roomCodeForSharing } from '../src/components/investigation/lobbyPresentation.ts';

test('room sharing accepts only a six-digit public code', () => {
  assert.equal(roomCodeForSharing('001234'), '001234');
  assert.equal(roomCodeForSharing('123456?token=secret'), null);
  assert.equal(roomCodeForSharing('12345'), null);
});

test('lobby dossiers preserve public roster order and never copy private role data', () => {
  for (const size of [1, 4, 6, 12, 16, 20]) {
    const players = Array.from({ length: size }, (_, index) => ({
      id: String(index), nickname: `Aleksandar Jovanović ${index}`, alive: true, host: index === 0,
      departed: index === 2, role: 'MAFIOSO', token: 'secret',
    }));
    const dossiers = lobbyDossiers({ players }, '0', { you: 'TI', joined: 'U sobi', host: 'Domaćin' });
    assert.deepEqual(dossiers.map(player => player.id), players.map(player => player.id));
    assert.equal(dossiers[0].publicStatusLabel, 'U sobi · Domaćin');
    assert.equal(dossiers[0].selfLabel, 'TI');
    assert.ok(dossiers.every(player => !('role' in player) && !('token' in player)));
    if (size > 2) assert.equal(dossiers[2].status, 'departed');
  }
});
