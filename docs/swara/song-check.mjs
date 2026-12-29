// Practises with a made-up song in a real browser: add, split, repeat, move about, edit, reload, remove. Needs Playwright:
//   node docs/swara/song-check.mjs [folder for screenshots]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const { chromium } = createRequire(import.meta.url)('playwright');
// one made-up entry joins the song list
const page0 = (await readFile(new URL('../../apps/portal/public/swara/index.html', import.meta.url), 'utf8')).replace(/const SONGBOOK=\[/,
  "const SONGBOOK=[{id:'demo',name:'Demo song',film:'A film',about:'Slow',basis:'by ear',set:{sa:'D',raag:'Khamaj',raags:['Khamaj','Des'],oct:0,insts:['veena','sarod'],drone:true,taal:'Dadra (6)',bpm:80}},");
const requests = [];
const server = createServer((req, res) => {
  requests.push(`${req.method} ${req.url}`);
  if (req.url === '/swara/') res.writeHead(200, { 'content-type': 'text/html' }).end(page0);
  else res.writeHead(404).end();
});
await new Promise((ok) => server.listen(0, ok));

// 20 seconds of a rising tone
const sr = 8000, wav = Buffer.alloc(44 + sr * 20 * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(sr, 24);
wav.writeUInt32LE(sr * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(sr * 40, 40);
for (let i = 0; i < sr * 20; i++) wav.writeInt16LE(Math.round(6000 * Math.sin((i / sr) * 6.283 * (200 + i / sr))), 44 + i * 2);

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 892, height: 412 }, hasTouch: true });
await context.addInitScript(() => {
  localStorage.setItem('swara-tour', 'seen');
  const Real = window.Audio;
  window.Audio = function (...a) { return (window.player0 = new Real(...a)); };
});
const page = await context.newPage();
let failed = false;
const ok = (good, what) => { failed ||= !good; console.log(good ? 'ok  ' : 'FAIL', what); };
page.setDefaultTimeout(5000);
page.on('pageerror', (e) => ok(false, 'page error: ' + e.message));
const time = () => page.evaluate(() => player0.currentTime);
const seek = (t) => page.evaluate((t) => { player0.currentTime = t; }, t);
const parts = () => page.$$eval('#spart option', (o) => o.map((x) => x.textContent));
const wait = (ms) => page.waitForTimeout(ms);
const near = (a, b, by) => Math.abs(a - b) <= by;
const start = async () => {
  await page.goto(`http://localhost:${server.address().port}/swara/`);
  await page.click('#start'); await page.waitForSelector('#start', { state: 'detached' }); await page.click('#songsbtn');
};
const raag = async (id, name) => { await page.click(`#${id}btn`); await page.fill('#rfind', name); await page.locator('#rlist button', { has: page.locator('b', { hasText: name }) }).first().click(); };
const pick = (name) => page.locator('#slist button', { has: page.locator('b', { hasText: name }) }).click();
const learn = async () => { await page.click('#learn'); await page.waitForFunction(() => player0.duration > 19); await wait(300); };
const shot = async (name) => { if (process.argv[2]) await page.screenshot({ path: `${process.argv[2]}/${name}.png` }); };

// the Raags screen
const found = async (q) => { await page.fill('#rfind', q); return page.locator('#rlist button').evaluateAll((l) => l.map((b) => b.dataset.r)); };
await start(); await page.click('#songsbtn'); await page.click('#raagbtn'); await shot('raags');
ok((await found('')).length === await page.evaluate(() => Object.keys(RAAGS).length), 'every raag is listed');
ok(await page.evaluate(() => { const has = (r, tag) => !!document.querySelector(`#rlist [data-r="${r}"] small ${tag}`); return has('Yaman', 'i') && !has('Bilawal', 'i') && has('Bhairav', 'u') && !has('Yaman', 'u'); }), 'teevra Ma and komal notes are marked');
ok((await found('kalyani')).join() === 'Yaman,Kalyani,Saranga Tarangini', 'a Carnatic name finds its Hindustani twin'); await shot('raagfind');
ok((await found('Bageshree')).join() === 'Bageshri' && (await found('thodi')).includes('Todi (Carnatic)') && (await found('zzz')).length === 0, 'other spellings are found');
await found(''); await page.click('#rtop [data-f=Carnatic]'); ok(!(await page.locator('#rlist button').evaluateAll((l) => l.map((b) => b.dataset.r))).includes('Yaman'), 'one tradition at a time'); await shot('raagcarn');
await page.locator('#rlist [data-r=Mohanam]').click(); ok(await page.evaluate(() => raag.value) === 'Mohanam' && (await page.textContent('#raagbtn')).startsWith('Mohanam') && !(await page.isVisible('#raags')), 'choosing one uses it');
await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await wait(300); await page.setViewportSize({ width: 712, height: 343 });
await page.evaluate(() => { raag.value = 'Simhendramadhyamam'; }); ok(await page.evaluate(() => document.querySelector('header').offsetHeight < 52), 'a long raag name keeps the top bar on one line'); await page.evaluate(() => { raag.value = 'Mohanam'; }); await page.setViewportSize({ width: 892, height: 412 });
await page.click('#raagbtn'); ok(await page.locator('#rlist button').first().getAttribute('data-r') === 'Mohanam', 'and it comes first next time'); await page.locator('#rlist [data-r=Yaman]').first().click();

// a song is a setup first: it needs only a name, and a recording can come later
await start(); await page.click('#snew'); await page.fill('#newname', 'Maate <b>x</b>'); await page.press('#newname', 'Enter');
await page.waitForSelector('#songedit:not([hidden])');
ok(!(await page.isVisible('#erec')) && !(await page.isVisible('#learnbar')), 'a new song needs only a name, and opens on its setup');
await page.click('#sshut'); await page.click('#learn');
ok(await page.isVisible('#nobits') && !(await page.isVisible('#songbits')), 'Learn asks for a recording when there is nothing to learn from');
await page.setInputFiles('#sfile', { name: 'notes.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not a song') });
await page.waitForFunction(() => document.getElementById('smsg').textContent.includes('cannot play'));
ok(await page.isVisible('#nobits'), 'a file that is not a song is refused with a message');
await page.setInputFiles('#sfile', { name: 'x.wav', mimeType: 'audio/wav', buffer: wav });
await page.waitForSelector('#songbits:not([hidden])', { state: 'attached' }); await page.waitForFunction(() => player0.duration > 19);
const fits = await page.evaluate(() => [...document.querySelectorAll('#songbits > *')].every((e) => e.getBoundingClientRect().right <= innerWidth) && document.getElementById('learnbar').offsetHeight < 52);
ok(fits, 'controls fit on one line of a phone held sideways');
await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
for (const width of [640, 712, 800]) {   // smaller phones, held sideways
  await page.setViewportSize({ width, height: 343 });
  const off = await page.evaluate(() => [...document.querySelectorAll('#learnbar *, header *')].filter((e) => e.offsetWidth && e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.id || e.tagName));
  ok(!off.length, `every button is on the screen at ${width} wide ${off}`);
}
await page.setViewportSize({ width: 892, height: 412 });
await wait(200);
await seek(5); await page.click('#scut'); await seek(8); await page.click('#scut'); await seek(12); await page.click('#scut');
ok((await parts()).length === 5, 'three splits make four parts');
await page.click('#scut');
ok((await parts()).length === 5 && await page.isVisible('#smsg'), 'a second split in the same place is refused');

await page.selectOption('#spart', '1'); ok(near(await time(), 5, 0.05), 'choosing a part goes to its start');
await page.click('#splay'); await wait(600); ok((await time()) > 5.2, 'plays');
await shot('playing');
await seek(7.7); await wait(900); ok(near(await time(), 5.5, 0.45), 'repeats the part');
await page.click('#sloop'); await seek(7.7); await wait(800);
ok(near(await time(), 5, 0.05) && await page.evaluate(() => player0.paused), 'with Repeat off, stops back at the start of the part');
await page.click('#sloop');
await page.click('#snext'); ok(near(await time(), 8, 0.05), 'next part');
await seek(10.5); await page.click('#sprev'); ok(near(await time(), 8, 0.05), 'back to the start of this part');
await page.click('#sprev'); ok(near(await time(), 5, 0.05), 'then to the part before');
await page.click('#sfwd'); ok((await time()) < 8, 'forward 5s stays inside the part');
await page.click('#sback'); ok(near(await time(), 5, 0.05), 'back 5s stays inside the part');
const box = await page.locator('#strip').boundingBox();
await page.mouse.click(box.x + box.width * 0.7, box.y + 10);
ok(near(await time(), 14, 0.1) && await page.inputValue('#spart') === '3', 'touching the strip moves there and picks that part');

// splitting while it plays keeps repeating what was just heard
await page.click('#splay'); await wait(300); await seek(16); await wait(100); await page.click('#scut'); await wait(500);
ok(await page.inputValue('#spart') === '3' && (await time()) < 13.2 && (await parts()).length === 6, 'splitting while playing repeats the piece just heard');
await page.click('#splay');

await page.click('#sslow'); await page.click('#sslow'); ok(await page.evaluate(() => player0.playbackRate === 0.8 && player0.preservesPitch), '80% speed at the same pitch');
await page.selectOption('#spart', '1'); await page.click('#sedit'); await page.fill('#pname', 'Pallavi'); await page.click('#pearly');
ok(near(await time(), 4.8, 0.05), 'the start of a part can be moved'); await shot('edit');
await page.selectOption('#spart', '2'); await page.click('#pjoin'); ok((await parts()).length === 5, 'parts can be joined');
await page.click('#sshut');

// the recording must hold only the instrument: with nothing played it should be silent while the song runs
const heard = await page.evaluate(async () => {
  const an = ctx.createAnalyser(), src = ctx.createMediaStreamSource(tap.stream), d = new Float32Array(2048); src.connect(an);
  document.getElementById('splay').click(); let top = 0;
  for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 80)); an.getFloatTimeDomainData(d); top = Math.max(top, ...d.map(Math.abs)); }
  const playing = !player0.paused; document.getElementById('splay').click(); return { top, playing };
});
ok(heard.playing && heard.top < 0.001, 'the song is not in the recording');

// song mode: each song has its own setup, and the player's own comes back afterwards
const state = () => page.evaluate(() => ({ sa: KEYS[+sa.value], raag: raag.value, inst: inst.value, oct, drone: drone.getAttribute('aria-pressed'), tabla: tablaOn, taal: taal.value, bpm }));
await page.selectOption('#spart', '0'); await page.click('#sedit');
await page.selectOption('#esa', 'D'); await raag('eraag', 'Shankarabharanam'); await page.selectOption('#edrone', '1'); await page.selectOption('#etaal', 'Keherwa (8)');
await page.click('#einsts [data-v=violin]'); await page.selectOption('#pinst', 'sarangi'); await shot('setup'); await page.click('#sshut');
let now = await state();
ok(now.sa === 'D' && now.raag === 'Shankarabharanam' && now.drone === 'true' && now.inst === 'sarangi' && !now.tabla, 'the setup takes effect; the tabla waits to be tapped');
ok(!(await page.isVisible('#raagbtn')) && !(await page.isVisible('#inst')) && await page.locator('#sinsts button').count() === 4, 'instrument buttons take the place of the settings');
ok(await page.evaluate(() => document.querySelector('header').offsetHeight < 52), 'the top bar stays on one line');
await page.click('#sinsts [data-v=violin]'); ok((await state()).inst === 'violin', 'one tap changes instrument');
await page.selectOption('#spart', '1'); await page.selectOption('#spart', '0'); ok((await state()).inst === 'sarangi', 'a part brings its own instrument');
await page.selectOption('#spart', '1'); await page.click('#sedit'); await raag('praag', 'Charukeshi'); await page.click('#sshut');
ok((await state()).raag === 'Charukeshi', 'a part can have its own raag');
await page.selectOption('#spart', '0'); ok((await state()).raag === 'Shankarabharanam', 'and the next part goes back to the song\'s');
await page.click('#tabla'); await page.click('#faster'); await page.click('#up'); await page.click('#tarafbtn'); await shot('songmode'); now = await state();
await page.click('#learn'); ok(!(await page.isVisible('#strip')) && await page.isVisible('#sinsts') && await page.evaluate(() => player0.paused), 'turning Learn off leaves the song ready to play');
await shot('play');
ok(await page.textContent('#songsbtn') === '✕ Maate <b>x</b>' && (await page.getAttribute('#songsbtn', 'aria-label')).startsWith('Close song'), 'the button that closes a song shows its name');
await page.click('#songsbtn'); const back = await state();
ok(await page.textContent('#songsbtn') === 'Songs' && !(await page.isVisible('#learn')), 'and Songs comes back');
await page.evaluate(() => { names.value = 'abc'; names.dispatchEvent(new Event('change', { bubbles: true })); });
ok(await page.evaluate(() => noteName(0)) === 'C#', 'Western note names, from Settings');
await page.evaluate(() => { names.value = 'sargam'; names.dispatchEvent(new Event('change', { bubbles: true })); });
ok(back.sa === 'C#' && back.raag === 'Yaman' && back.inst === 'sitar' && back.oct === 1 && back.drone === 'false' && !back.tabla && back.bpm === 120 && back.taal === 'Teental (16)' && await page.isVisible('#raagbtn') && !(await page.isVisible('#pad')) && !(await page.evaluate(() => localStorage.getItem('swara-taraf'))), 'closing puts everything back: ' + JSON.stringify(back));
await page.click('#songsbtn'); await shot('list');
ok(await page.locator('#slist b').first().textContent() === 'Maate <b>x</b>', 'the song is listed under its own name, as plain text');
await pick('Maate <b>'); const again = await state();
ok(again.oct === now.oct && again.bpm === now.bpm && again.taal === 'Keherwa (8)' && await page.isVisible('#pad'), 'the song remembers its octave, taal, speed and Taraf pad');
await learn(); const names1 = await parts(); await start(); await pick('Maate <b>'); await learn();
ok((await state()).sa === 'D' && JSON.stringify(await parts()) === JSON.stringify(names1) && names1.includes('2. Pallavi') && await page.textContent('#sspeed') === '80%', 'song, parts, names and speed are still there after a reload');
await page.click('#splay'); await wait(300); await page.click('#songsbtn'); ok(await page.evaluate(() => player0.paused), 'closing the song stops it');

// built-in songs: ready to play, can be changed without a recording, and put back
await page.click('#songsbtn'); await pick('Vaishnava Jana To'); now = await state();
ok(now.raag === 'Khamaj' && now.drone === 'true' && await page.isVisible('#tarafbtn'), 'a built-in song opens ready to play');
await page.click('#drone'); await page.click('#sedit'); await page.click('#einsts [data-v=sitar]'); await page.selectOption('#etaraf', '1'); await shot('setup2'); await page.click('#sshut');
await page.click('#songsbtn'); await page.click('#songsbtn'); await pick('Vaishnava Jana To'); now = await state();
ok(now.drone === 'false' && await page.isVisible('#pad') && await page.locator('#sinsts [data-v]').count() === 4, 'its tanpura, Taraf and instruments can be changed with no recording, and are remembered');
await page.click('#learn'); await page.click('#lplay'); await wait(400);
ok(await page.isVisible('#tline') && !(await page.isVisible('#strip')) && await page.textContent('#lplay') !== '▶ Play', 'Learn lights up its notes'); await shot('notes');
await page.click('#learn'); ok(!(await page.isVisible('#swars')) && await page.textContent('#lplay') === '▶ Play', 'and stops when turned off');
await page.setInputFiles('#sfile', { name: 'x.wav', mimeType: 'audio/wav', buffer: wav }); await page.waitForSelector('#strip:not([hidden])');
await page.selectOption('#lmode', 'notes'); ok(await page.isVisible('#swars') && !(await page.isVisible('#strip')), 'with a recording too, Learn offers either');
await page.selectOption('#lmode', 'rec'); await wait(300);
await page.click('#sedit'); await page.click('#srecdel'); await page.click('#srecdel'); await page.waitForFunction(() => !document.getElementById('swars').hidden);
ok((await state()).drone === 'false', 'taking the recording away keeps the setup');
await page.click('#sdel'); await page.click('#sdel'); await page.waitForFunction(() => document.getElementById('drone').getAttribute('aria-pressed') === 'true');
ok(await page.locator('#sinsts [data-v]').count() === 3 && !(await page.isVisible('#pad')), 'Reset to original puts it back');
await page.click('#songsbtn'); await page.click('#songsbtn'); await pick('Demo song'); now = await state(); await shot('book');
ok(now.sa === 'D' && now.raag === 'Khamaj' && now.oct === 0 && now.inst === 'veena', 'a song from the list opens as listed');
await page.click('#sraag'); ok((await state()).raag === 'Des', 'its other raag is one tap away');
await page.click('#songsbtn'); await page.click('#songsbtn'); await pick('Maate <b>'); await page.click('#sedit'); await page.click('#sdel'); await page.click('#sdel');
await page.waitForFunction(() => !document.getElementById('songlist').hidden && !document.getElementById('slist').textContent.includes('Maate <b>'));
const left = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('swara-songs', 1); q.onsuccess = () => { const c = q.result.transaction('audio').objectStore('audio').count(); c.onsuccess = () => r(c.result); }; }));
ok(left === 0, 'deleting a song deletes its file from the browser');
// raag practice: at the player's own Sa, with Learn already on
await page.evaluate(() => { const q = document.getElementById('sa'); q.value = 5; q.dispatchEvent(new Event('change', { bubbles: true })); });
if (await page.isVisible('#songlist')) await page.click('#sdone'); await page.click('#songsbtn'); await pick('Yaman practice'); now = await state(); await shot('practice');
ok(now.sa === 'F' && now.raag === 'Yaman' && now.drone === 'true' && await page.isVisible('#tunebits') && await page.locator('#tline option').count() === 4, 'raag practice opens at the player\'s Sa, ready to learn');
await page.selectOption('#tline', '2'); ok((await page.locator('#swars span').allTextContents()).join(' ') === '.Ni Re Ga Re Sa Pa~Ma Ga Re~Sa', 'its slides are named by their notes');
await page.click('#songsbtn'); await page.evaluate(() => { const q = document.getElementById('sa'); q.value = 1; q.dispatchEvent(new Event('change', { bubbles: true })); });
// songs saved before a song could be without a recording
await page.evaluate((b) => new Promise((r) => { const q = indexedDB.open('swara-songs', 1); q.onsuccess = () => { const t = q.result.transaction(['songs', 'audio'], 'readwrite');
  t.objectStore('songs').put({ id: 1798465467236, name: 'Older song', dur: 20, cuts: [{ t: 0, name: 'One' }, { t: 9, name: 'Two' }], speed: 0.7, vol: 0.4 }); t.objectStore('audio').put(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: 'audio/wav' }), 1798465467236); t.oncomplete = r; }; }), wav.toString('base64'));
await start(); await pick('Older song'); await learn();
ok((await parts()).join() === 'Whole song,1. One,2. Two' && await page.evaluate(() => player0.volume === 0.4), 'a song saved by an earlier version opens with its parts and volume');
await page.click('#songsbtn'); await page.click('#songsbtn');
// a screen recording: only its sound is kept (made with ffmpeg, so skipped where there is none)
const video = spawnSync('ffmpeg', '-loglevel error -f lavfi -i testsrc=s=320x240:r=15 -f lavfi -i sine=f=300 -t 20 -c:v libvpx-vp9 -deadline realtime -cpu-used 8 -b:v 200k -c:a libopus -strict -2 -f mp4 -y /tmp/swara-check.mp4'.split(' '));
if (video.status === 0) {
  const kept = () => page.evaluate(() => new Promise((r) => { const q = indexedDB.open('swara-songs', 1); q.onsuccess = () => { const c = q.result.transaction('audio').objectStore('audio').getAll(); c.onsuccess = () => r(c.result.map((b) => [b.type, b.size])); }; }));
  const file = await readFile('/tmp/swara-check.mp4');
  await page.click('#snew'); await page.fill('#newname', 'Screen'); await page.press('#newname', 'Enter'); await page.click('#sshut');
  await page.setInputFiles('#sfile', { name: 'screen.mp4', mimeType: 'video/mp4', buffer: file }); await page.waitForSelector('#strip:not([hidden])'); await wait(500);
  const small = (await kept()).find((k) => k[0] === 'audio/mp4');
  ok(small && small[1] < file.length * 0.6, `only the sound of a video is kept: ${file.length} to ${small?.[1]} bytes`);
  await page.click('#splay'); await seek(10); await wait(500); ok((await time()) > 10.2, 'and it plays, and can be moved about in');
  await page.click('#splay');
  // one saved whole by an earlier version
  await page.evaluate((b) => new Promise((r) => { const q = indexedDB.open('swara-songs', 1); q.onsuccess = () => { const a = q.result.transaction('audio', 'readwrite').objectStore('audio'), k = a.getAllKeys(); k.onsuccess = () => { a.put(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: 'video/mp4' }), k.result.at(-1)); a.transaction.oncomplete = r; }; }; }), file.toString('base64'));
  await start(); await pick('Screen'); await learn();
  ok(!(await kept()).some((k) => k[0] === 'video/mp4'), 'a video saved whole earlier is slimmed when opened');
} else console.log('skip screen recording (no ffmpeg)');
ok(requests.every((r) => /^(GET|POST) \/(swara\/|api\/swara\/plays|favicon)/.test(r)), 'nothing was sent anywhere');
await browser.close(); server.close();
process.exitCode = failed ? 1 : 0;
