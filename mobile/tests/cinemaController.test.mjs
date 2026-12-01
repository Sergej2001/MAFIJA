import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');

test('controller presentation uses shared room state without changing the phase component identity', () => {
  const game = source('app/game.tsx');
  assert.match(game, /controllerMode = session\.cinemaControllerActive === true && !connectionError/);
  assert.match(game, /const phaseKey =\s*`\$\{session\.room\.code\}-\$\{session\.playerId\}-\$\{game\.gameId\}-\$\{game\.round\}-\$\{game\.phase\}`/);
  for (const view of ['NightAction', 'DayResults', 'Discussion', 'Voting', 'VoteResults', 'GameOver']) {
    assert.match(game, new RegExp(`<${view}View\\s+key=\\{phaseKey\\}`));
  }
  assert.match(game, /<CinemaHostPanel investigationStyle \/>/);
  assert.match(game, /<RoomControls title=/);
});

test('controller variants retain night choices, private reports, compact timers and day voting', () => {
  const night = source('components/game/NightActionView.tsx');
  assert.match(night, /\(!controllerMode \|\| \(state\.canAct/);
  for (const control of ['JournalistChoices', 'NightChoices']) {
    assert.match(night, new RegExp(`<${control}\\s+key=\\{\`\\$\\{state.round\\}-\\$\\{state.mafiaVotingRound\\}`));
  }
  const voting = source('components/game/VotingView.tsx');
  assert.match(voting, /useState<Selection>\(null\)/);
  assert.match(voting, /\(!controllerMode \|\| \(state\.canVote/);
  assert.match(voting, /state\.selectedTargetId|state\?\.selectedTargetId/);
  const morning = source('components/game/DayResultsView.tsx');
  assert.match(morning, /investigation\.targetNickname/);
  assert.match(morning, /<PrivateNightReportsView/);
  const copy = source('components/game/FollowOnTv.tsx');
  assert.match(copy, /Prati igru na televizoru\./);
  assert.match(copy, /Follow the game on the TV\./);
});
