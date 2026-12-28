// Practises with a made-up song in a real browser: add, split, repeat, move about, edit, reload, remove. Needs Playwright:
//   node docs/swara/song-check.mjs [folder for screenshots]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)('playwright');
const page0 = await readFile(new URL('../../apps/portal/public/swara/index.html', import.meta.url));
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
page.on('pageerror', (e) => ok(false, 'page error: ' + e.message));
const time = () => page.evaluate(() => player0.currentTime);
const seek = (t) => page.evaluate((t) => { player0.currentTime = t; }, t);
const parts = () => page.$$eval('#spart option', (o) => o.map((x) => x.textContent));
const wait = (ms) => page.waitForTimeout(ms);
const near = (a, b, by) => Math.abs(a - b) <= by;
const start = async () => {
  await page.goto(`http://localhost:${server.address().port}/swara/`);
  await page.click('#start'); await page.waitForSelector('#start', { state: 'detached' }); await page.click('#learn');
};
const shot = async (name) => { if (process.argv[2]) await page.screenshot({ path: `${process.argv[2]}/${name}.png` }); };

await start();
await page.setInputFiles('#sfile', { name: 'notes.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not a song') });
await page.waitForFunction(() => document.getElementById('smsg').textContent.includes('cannot play'));
ok(true, 'a file that is not a song is refused with a message');
await page.setInputFiles('#sfile', { name: 'Maate <b>x</b>.wav', mimeType: 'audio/wav', buffer: wav });
await page.waitForSelector('#songbits:not([hidden])', { state: 'attached' }); await page.waitForFunction(() => player0.duration > 19);
ok((await page.textContent('#ltune optgroup option')) === 'Maate <b>x</b>', 'song is listed under its own name, as plain text');
const fits = await page.evaluate(() => [...document.querySelectorAll('#songbits > *')].every((e) => e.getBoundingClientRect().right <= innerWidth) && document.getElementById('learnbar').offsetHeight < 45);
ok(fits, 'controls fit on one line of a phone held sideways');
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

await wait(300); const names = await parts(); await start(); await page.waitForFunction(() => player0.duration > 19); await wait(200);
ok(JSON.stringify(await parts()) === JSON.stringify(names) && names.includes('2. Pallavi') && await page.textContent('#sspeed') === '80%', 'song, parts, names and speed are still there after a reload');
await page.click('#splay'); await wait(300); await page.click('#learn'); ok(await page.evaluate(() => player0.paused), 'closing Learn stops the song');
await page.click('#learn'); await page.waitForFunction(() => player0.duration > 19);
await page.selectOption('#ltune', '1'); await page.click('#lplay'); await wait(400);
ok(await page.isVisible('#tline') && !(await page.isVisible('#strip')) && await page.textContent('#lplay') !== '▶ Play', 'the built-in tunes still play');
await page.click('#lplay'); await shot('tunes');
await page.selectOption('#ltune', { label: 'Maate <b>x</b>' }); await page.click('#sedit'); await page.click('#sdel'); await page.click('#sdel');
await page.waitForFunction(() => !document.querySelector('#ltune optgroup'));
await wait(200); const left = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('swara-songs', 1); q.onsuccess = () => { const c = q.result.transaction('audio').objectStore('audio').count(); c.onsuccess = () => r(c.result); }; }));
ok(left === 0, 'removing a song deletes its file from the browser');
ok(requests.every((r) => /^(GET|POST) \/(swara\/|api\/swara\/plays|favicon)/.test(r)), 'nothing was sent anywhere');
await browser.close(); server.close();
process.exitCode = failed ? 1 : 0;
