import { showBoard, updateClock } from './board.js';
const variants = {
  phase: ['WAITING', 'ROLE_REVEAL', 'NIGHT', 'DAY_RESULTS', 'DISCUSSION', 'VOTING', 'VOTE_RESULTS', 'GAME_OVER'],
  players: Array.from({ length: 17 }, (_, index) => String(index + 4)),
  language: ['sr', 'en'],
  morning: ['combined', 'none', 'one', 'multiple', 'revived'],
  ballot: ['ELIMINATED', 'TIE', 'SKIPPED', 'NO_VOTES'],
  winner: ['TOWN', 'MAFIA', 'SERIAL_KILLER', 'JESTER', 'EXECUTIONER', 'DRAW'],
  names: ['long', 'normal'],
  status: ['mixed', 'alive'],
  timer: ['running', 'expired'],
};
const query = new URLSearchParams(location.search);
const defaults = { phase: 'DISCUSSION', players: '6' };
let settings = Object.fromEntries(Object.entries(variants).map(([key, values]) => [
  key, values.includes(query.get(key)) ? query.get(key) : defaults[key] ?? values[0],
]));
let revision = 0;
const panel = document.querySelector('#preview-panel');
for (const [key, values] of Object.entries(variants)) {
  const label = document.createElement('label');
  label.textContent = key[0].toUpperCase() + key.slice(1);
  const select = document.createElement('select');
  select.name = key;
  select.append(...values.map(value => new Option(value)));
  select.value = settings[key];
  select.addEventListener('change', () => {
    settings = { ...settings, [key]: select.value };
    history.replaceState(null, '', '?' + new URLSearchParams(settings));
    render();
  });
  label.append(select);
  panel.append(label);
}
document.querySelector('#preview-toggle').addEventListener('click', () => { panel.hidden = !panel.hidden; });
document.querySelector('#language').addEventListener('click', () => {
  settings.language = settings.language === 'sr' ? 'en' : 'sr';
  panel.querySelector('[name="language"]').value = settings.language;
  render();
});
const fullscreen = document.querySelector('#fullscreen');
fullscreen.hidden = false;
fullscreen.addEventListener('click', () => document.fullscreenElement
  ? document.exitFullscreen() : document.documentElement.requestFullscreen());
document.addEventListener('fullscreenchange', () => fullscreen.setAttribute('aria-pressed', String(Boolean(document.fullscreenElement))));
const names = ['Mila Petrović', 'Viktor Kovač', 'Nina Jovanović', 'Aleksa Marković', 'Lena Milošević',
  'Marko Nikolić', 'Sara Đorđević', 'Ivan Ilić', 'Ana Stojanović', 'Vuk Pavlović'];
function render() {
  const { phase, language, morning, ballot, winner, status, timer, names: nameStyle } = settings;
  document.documentElement.lang = language === 'sr' ? 'sr-Latn' : 'en';
  document.querySelector('#language').textContent = language === 'sr' ? 'English' : 'Srpski';
  fullscreen.textContent = language === 'sr' ? 'Ceo ekran' : 'Full screen';
  const connection = document.querySelector('#connection');
  connection.dataset.state = 'connected';
  connection.textContent = language === 'sr' ? 'Lokalni vizuelni pregled' : 'Local visual preview';
  const roster = Array.from({ length: Number(settings.players) }, (_, index) => ({
    nickname: nameStyle === 'long' && index % 4 === 1 ? `Aleksandar Petrović-Jovanović ${index + 1}` :
      names[index % names.length] + (index >= names.length ? ` ${index + 1}` : ''),
    host: index === 0,
    departed: phase !== 'WAITING' && status === 'mixed' && index === 3,
    alive: phase === 'WAITING' || status !== 'mixed' || ![1, 3, 5].includes(index),
  }));
  const named = index => ({ nickname: roster[index].nickname });
  const eliminated = morning === 'none' || morning === 'revived' ? [] :
    morning === 'one' ? [named(1)] : [named(1), named(2)];
  const revived = ['combined', 'revived'].includes(morning) ? [roster[0].nickname] : [];
  const current = Date.now();
  showBoard({
    schemaVersion: 1, cinemaGeneration: 'demo', publicRevision: ++revision, audioSequence: revision,
    serverNow: new Date(current).toISOString(),
    state: {
      roomCode: '473820', mode: 'CUSTOM', capacity: roster.length,
      gameId: phase === 'WAITING' ? null : 'demo-game', phase, round: phase === 'WAITING' ? 0 : 1,
      deadline: ['WAITING', 'GAME_OVER'].includes(phase) ? null :
        new Date(current + (timer === 'expired' ? -1000 : 46_000)).toISOString(),
      roster, morning: phase === 'DAY_RESULTS' ? { eliminated, revived } : null,
      ballot: phase === 'VOTE_RESULTS' ? {
        outcome: ballot, eliminated: ballot === 'ELIMINATED' ? named(1) : null,
        totals: roster.map((member, index) => ({ nickname: member.nickname, votes: ballot === 'NO_VOTES' ? 0 : index % 7 })),
        skipVotes: ['SKIPPED', 'ELIMINATED'].includes(ballot) ? 3 : 0,
      } : null,
      winner: phase === 'GAME_OVER' ? winner : null,
    },
  }, language, performance.now());
}
render();
setInterval(updateClock, 200);
