import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const out = await build({ entryPoints: ['src/books.ts'], bundle: true, write: false, format: 'esm' });
const { parseRef, BOOKS } = await import('data:text/javascript,' + encodeURIComponent(out.outputFiles[0].text));
const ref = (book, chapter, verse, end) => ({ book, chapter, verse, end });

for (const [input, expected] of [
  ['joh 3 16', ref(43, 3, 16)], ['Johannes 3:16', ref(43, 3, 16)], ['john3:16', ref(43, 3, 16)],
  ['ps 23', ref(19, 23, 1)], ['1 kor 13:4-7', ref(46, 13, 4, 7)], ['1kor 13 4', ref(46, 13, 4)],
  ['1 mos 1', ref(1, 1, 1)], ['höga 2 1', ref(22, 2, 1)], ['hoga 2 1', ref(22, 2, 1)],
  ['يو ٣ ١٦', ref(43, 3, 16)], ['يوحنا 3 16', ref(43, 3, 16)], ['مزمور 23', ref(19, 23, 1)],
  ['1 joh 4 8', ref(62, 4, 8)], ['jud 5', ref(65, 1, 5)], ['upp 21 4', ref(66, 21, 4)], ['rom 8.28', ref(45, 8, 28)],
]) assert.deepEqual(parseRef(input), expected, input);
assert.equal(parseRef('xyz 1'), null);
assert.equal(BOOKS.length, 66);

const index = JSON.parse(readFileSync('bibles/index.json'));
for (const { id } of index) {
  const bible = JSON.parse(readFileSync(`bibles/${id}.json`));
  assert.equal(Object.keys(bible).length, 66, id);
  assert.ok(bible[43][3].find(v => v[0] === 16)?.[1].length > 20, `${id} John 3:16`);
}
console.log(`OK: reference parsing + ${index.length} Bibles`);

// lyric sheets: numbered songs, a refrain written without empty lines, long stanzas cut into slides
const songs = await build({ entryPoints: ['src/songParse.ts'], bundle: true, write: false, format: 'esm' });
const { parseSheet, textToLines } = await import('data:text/javascript,' + encodeURIComponent(songs.outputFiles[0].text));
const sheet = parseSheet(textToLines(`1. FIRST

a
b
c
r1
r2
r3
d
e
f
r1
r2
r3

2. SECOND

x
y

x
y

1 a
2 b
3 c
4 d
5 e
6 f
7 g
8 h`), 'fallback');
assert.deepEqual(sheet.map(s => s.title), ['FIRST', 'SECOND']);
assert.deepEqual(sheet[0].sections.map(s => s.label), ['Vers 1', 'Refräng', 'Vers 2', 'Refräng']);
assert.deepEqual(sheet[1].sections.map(s => s.label), ['Vers 1', 'Vers 1', 'Vers 2']);
assert.equal(sheet[1].sections[2].text.split('\n\n').length, 2);
console.log('OK: lyric sheet parsing');

// the AI agent's song file: checked with the very example given in the instruction
const bundle = async entry => (await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm' })).outputFiles[0].text;
const { songsFromJson } = await import('data:text/javascript,' + encodeURIComponent(await bundle('src/songJson.ts')));
const [made] = songsFromJson('```json\n' + JSON.stringify({ songs: [{ title: 'T', sections: [
  { label: 'Vers 1', text: 'a\nb', second: '' }, { label: 'Refräng', text: 'r', second: '' }, { label: 'Stick', text: 's', second: '' },
], order: ['Vers 1', 'Refräng', 'Refräng'] }] }) + '\n```');
assert.deepEqual(made.order.map(id => made.sections.find(s => s.id === id).label), ['Vers 1', 'Refräng', 'Refräng']);
assert.equal(made.sections.length, 3);
assert.deepEqual(songsFromJson(JSON.stringify({ songs: [made] }))[0].order.length, 3); // a backup reads back
assert.throws(() => songsFromJson('{"songs":[{"title":"x","sections":[{"label":"A","text":"a"}],"order":["B"]}]}'), /finns inte/);
assert.throws(() => songsFromJson('{ nope'), /JSON/);
console.log('OK: song file');

// an exported service carries its songs and is told apart from a song file
const { newService, serviceFile, readServiceFile } = await import('data:text/javascript,' + encodeURIComponent(await bundle('src/service.ts')));
const plan = newService('S', [{ id: '1', type: 'bible', ref: ref(43, 3, 16) }, { id: '2', type: 'song', songId: made.id }]);
const back = readServiceFile(serviceFile(plan, [{ ...made, design: { dim: 10 } }, { ...made, id: 'unused' }]));
assert.equal(back.service.name, 'S');
assert.deepEqual(back.service.items.map(i => i.type), ['bible', 'song']);
assert.deepEqual(back.songs.map(s => [s.id, s.design.dim]), [[made.id, 10]]);
assert.equal(readServiceFile(JSON.stringify({ songs: [made] })), null);
console.log('OK: service file');
