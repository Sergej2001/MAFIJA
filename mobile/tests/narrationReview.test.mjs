import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const page = readFileSync(new URL('../scripts/narration_review/index.html', import.meta.url), 'utf8');
const models = page.slice(page.indexOf('const versions ='), page.indexOf('function visible()'));
const exports = page.slice(page.indexOf('function exportRows('), page.indexOf('function download('));
const clip = (filename, digest) => ({ filename, digest, text:'Tekst.' });

function review(catalog, state) {
  const context = { catalog, state };
  runInNewContext(models + exports, context);
  return scope => JSON.parse(JSON.stringify(context.exportRows(scope)));
}

test('exports separate production and latest rejected candidates using their own ratings', () => {
  const row = { id:'start_05', file:'start_05-sr.m4a', language:'sr', original:'start_05-sr.mp3',
    candidate2:clip('start_05-sr.mp3','old'),
    candidate3_2:clip('start_05_v3_2-sr.mp3','new') };
  const ratings = { [row.file]:{ status:'regenerate', note:'AAC' },
    [row.file + ':candidate2:old']:{ status:'regenerate', note:'old MP3' },
    [row.file + ':candidate3_2:new']:{ status:'regenerate', note:'new MP3' } };
  const get = review([row], { ratings, compare:false });
  assert.equal(get('production')[0].review.note, 'AAC');
  assert.deepEqual(get('candidate').map(item => [item.version, item.filename, item.review.note]),
    [['candidate3_2', 'start_05_v3_2-sr.mp3', 'new MP3']]);
  assert.equal(get('full')[0].reviews.candidate2.note, 'old MP3');
});

test('verified selections supersede production rejections and stale browser choices', () => {
  const row = { id:'result_01', file:'result_01-sr.m4a',
    candidate2:clip('result_01-sr.mp3','verified'), acceptedVersion:'candidate2' };
  const get = review([row], {
    ratings:{ [row.file]:{ status:'regenerate' } },
    best:{ [row.file]:{ version:'candidate2', key:'changed digest' } },
  });
  assert.deepEqual(get('production'), []);
  assert.deepEqual(get('candidate'), []);
  assert.equal(get('full')[0].bestVersion, 'candidate2');
  assert.equal(get('full')[0].reviews.candidate2.status, 'good');
});

test('selecting a good fourth-attempt clip keeps it separate from rejected alternatives', () => {
  const row = { id:'dark_04', file:'dark_04-sr.m4a',
    candidate3_1:clip('dark_04_v3_1-sr.mp3','one'), candidate3_2:clip('dark_04_v3_2-sr.mp3','two') };
  const first = row.file + ':candidate3_1:one';
  const second = row.file + ':candidate3_2:two';
  const get = review([row], { compare:true, ratings:{ [first]:{status:'regenerate'}, [second]:{status:'good'} },
    best:{ [row.file]:{version:'candidate3_2', key:second} } });
  assert.equal(get('full')[0].bestVersion, 'candidate3_2');
  assert.equal(get('full')[0].reviews.candidate3_1.status, 'regenerate');
  assert.deepEqual(get('candidate'), []);
});

test('English review shortcut shows only unrated production AAC and preserves prior ratings', () => {
  const catalog = [
    { file:'pending-en.m4a', language:'en', category:'night' },
    { file:'good-en.m4a', language:'en', category:'night' },
    { file:'pending-sr.m4a', language:'sr', category:'night' },
  ];
  const controls = Object.fromEntries(['englishPending','compare','language','category','filter']
    .map(id => [id, {}]));
  const state = { compare:true, version:'candidate2', filters:{ language:'sr' },
    ratings:{ 'good-en.m4a':{status:'good'} } };
  const filter = page.slice(page.indexOf('function visible()'), page.indexOf('function render('));
  const shortcut = page.slice(page.indexOf("$('englishPending').onclick"), page.indexOf("$('advance').onchange"));
  let rendered = false;
  const context = { catalog, state, fields:['language','category','filter'], $:id => controls[id],
    render() { rendered = true; } };
  runInNewContext(models + filter + shortcut, context);
  controls.englishPending.onclick();
  assert.equal(rendered, true);
  assert.equal(state.version, 'production');
  assert.equal(controls.compare.checked, false);
  assert.equal(controls.filter.value, 'pending');
  assert.deepEqual(Array.from(context.visible(), row => row.file), ['pending-en.m4a']);
  assert.equal(state.ratings['good-en.m4a'].status, 'good');
});
