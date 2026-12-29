// Checks the experimental Find screen and the return to full screen. The sounds are made with the page's own engine.
// Run: node docs/swara/find-check.mjs   (needs Playwright; about a minute)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const html = readFileSync(new URL('../../apps/portal/public/swara/index.html', import.meta.url), 'utf8');
const script = (id) => html.split(`<script id="${id}">`)[1].split('</script>')[0];
const makeEngine = new Function(`${script('engine')}; return makeEngine`)();
const { guessRaag, heldNote } = new Function(`${script('listen')}; return { guessRaag, heldNote }`)();
const RAAGS = new Function(`return {${html.split('const RAAGS={')[1].split('};')[0]}}`)();
let bad = 0;
const ok = (good, what) => { console.log(good ? 'ok  ' : 'FAIL', what); if (!good) bad++; };
const dir = mkdtempSync(join(tmpdir(), 'swara-find-'));
const SR = 22050;

// every raag, from a random Sa, played as a wandering tune with and without the tanpura
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tune(notes, f0, drone, count = 48) {
  const e = makeEngine(SR), out = new Float32Array(SR * (count * 0.46 + 1)), n = notes.length; let i = n, p = 0;
  e.msg({ t: 'tone', warm: 0.65, glide: 0.6, room: 0.55, sus: 1, vib: 0.3, symp: 0.3, drone: 0.5 });
  if (drone) e.msg({ t: 'drone', on: true, sa: f0, ratio: 2 ** ((notes.includes(7) ? 7 : notes.includes(5) ? 5 : 9) / 12), oct: 1, tempo: 60, tone: 'shimmer' });
  for (let k = 0; k < count; k++) {
    i = k % 12 === 11 ? n : Math.max(0, Math.min(2 * n, i + Math.floor(rnd() * 5) - 2));
    e.msg({ t: 'on', id: k, f: f0 * 2 ** ((notes[i % n] + 12 * Math.floor(i / n)) / 12), inst: 'bansuri', b: 0.5 });
    const d = Math.floor(SR * (k % 12 === 11 ? 0.9 : 0.42)); e.render(out.subarray(p, p + d)); p += d; e.msg({ t: 'off', id: k });
  }
  return out.subarray(0, p);
}
const half = (x) => Float32Array.from({ length: x.length >> 1 }, (_, i) => (x[2 * i] + x[2 * i + 1]) / 2);
const names = Object.keys(RAAGS).filter((n) => RAAGS[n].length <= 9);
for (const drone of [true, false]) {
  let first = 0, listed = 0;
  for (const name of names) {
    const sa = Math.floor(rnd() * 12), at = guessRaag(half(tune(RAAGS[name], 130.81 * 2 ** (sa / 12), drone)), RAAGS, SR / 2).findIndex((g) => g.sa === sa && g.names.includes(name));
    if (at === 0) first++; if (at >= 0) listed++;
  }
  ok(listed >= names.length * 0.9 && first >= names.length * 0.75, `${drone ? 'with' : 'without'} tanpura: ${listed} of ${names.length} raags in the list, ${first} first`);
}
const swap = guessRaag(half(tune(RAAGS.Yaman, 130.81, false)), RAAGS, SR / 2);
ok(swap.length === 5 && swap.some((g) => g.sa === 7 && g.names.includes('Bilawal')), 'C Yaman also offers G Bilawal, the same notes from another Sa');
ok(guessRaag(new Float32Array(99999), RAAGS, 11025).length === 0 && heldNote(new Float32Array(8000), 11025) === null, 'silence gives no answer');
ok(heldNote(Float32Array.from({ length: 8000 }, () => rnd() * 0.4 - 0.2), 11025) === null, 'noise is not a note');

const wav = (name, x) => {
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF'); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32000, 44 + i * 2)); writeFileSync(join(dir, name), b); return join(dir, name);
};
const hum = (hz) => { let p = 0; return Float32Array.from({ length: SR * 8 }, (_, i) => { const t = (i / SR) % 4, f = hz[Math.floor(i / SR / 4)]; p += (2 * Math.PI * f * (1 + 0.004 * Math.sin(31 * t))) / SR; return (t < 2.8 ? Math.min(1, t * 8, (2.8 - t) * 8) : 0) * (0.2 * Math.sin(p) + 0.15 * Math.sin(2 * p) + 0.1 * Math.sin(3 * p)); }); };
const files = { voice: wav('voice.wav', hum([155.56, 311.13])), tune: wav('tune.wav', tune(RAAGS.Yaman, 146.83, true, 80)) };

const server = createServer((q, r) => (q.url === '/swara/' ? r.writeHead(200, { 'content-type': 'text/html' }).end(html) : r.writeHead(404).end())); await new Promise((r) => server.listen(0, r));
async function open(sound) {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${sound}`, '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 712, height: 343 } }); p.setDefaultTimeout(45000); p.on('pageerror', (e) => ok(false, e.message));
  await p.addInitScript(() => localStorage.setItem('swara-tour', 'seen')); await p.goto(`http://localhost:${server.address().port}/swara/`);
  await p.click('#start'); await p.waitForSelector('#start', { state: 'detached' });
  p.state = () => p.evaluate(() => [KEYS[+document.getElementById('sa').value], document.getElementById('raag').value, document.getElementById('drone').getAttribute('aria-pressed')].join(' '));
  p.fits = () => p.evaluate(() => [...document.querySelectorAll('#fbtns button, #fring, #fshut')].every((e) => { const q = e.getBoundingClientRect(); return q.top >= 0 && q.left >= 0 && q.right <= innerWidth && q.bottom <= innerHeight; }));
  return p;
}
await Promise.all([
  (async () => {
    const p = await open(files.voice); await p.click('#tonebtn'); await p.click('#fvoice'); await p.waitForSelector('#fbtns button');
    ok(await p.textContent('#ftitle') === 'Your Sa is D#' && await p.state() === 'D# Yaman true' && await p.fits(), 'two matching notes, an octave apart, give the Sa');
    await p.click('#fbtns .main'); ok(await p.state() === 'D# Yaman false' && !(await p.isVisible('#find')), 'using it changes the Sa and leaves the tanpura as it was'); await p.context().browser().close();
  })(),
  (async () => {
    const p = await open(files.tune); const was = await p.state(); await p.click('#tonebtn'); await p.click('#fsong'); await p.waitForSelector('#fbtns button');
    const offered = [await p.textContent('#ftitle')]; let fits = await p.fits();
    for (let i = 0; i < 4; i++) { await p.locator('#fbtns button', { hasText: 'try the next' }).click(); offered.push(await p.textContent('#ftitle')); fits &&= await p.fits(); }
    ok(offered.includes('D · Yaman') && new Set(offered).size === 5 && fits, `a song through the microphone, tried one by one: ${offered.join(', ')}`); await p.click('#fshut');
    ok(await p.state() === was, 'closing without choosing changes nothing'); await p.context().browser().close();
  })(),
  (async () => {
    const p = await open(files.tune); await p.click('#songsbtn'); await p.click('#snew'); await p.fill('#newname', 'Test'); await p.press('#newname', 'Enter'); await p.click('#sshut'); await p.click('#learn');
    await p.setInputFiles('#sfile', files.tune); await p.waitForSelector('#strip:not([hidden])'); await p.click('#sedit'); await p.click('#esong'); await p.waitForSelector('#fbtns button');
    ok(await p.textContent('#ftitle') === 'D · Yaman', 'a song from its recording'); await p.click('#fbtns .main'); await p.click('#songsbtn'); await p.click('#songsbtn'); await p.locator('#slist button', { hasText: 'Test' }).click();
    ok((await p.state()).startsWith('D Yaman'), 'the song keeps what was found'); await p.click('#sedit'); await p.click('#esong'); await p.waitForSelector('#fbtns button');
    const both = p.locator('#fbtns button', { hasText: 'Use both' }); for (let i = 0; i < 4 && !(await both.count()); i++) await p.locator('#fbtns button', { hasText: 'try the next' }).click();
    ok(await p.fits(), 'every choice is on the screen'); await p.screenshot({ path: join(process.argv[2] || dir, 'both.png') }); await both.click(); await p.click('#sraag');
    ok(/^D (?!Yaman)/.test(await p.state()), 'two raags can be kept, with a button between them'); await p.context().browser().close();
  })(),
  (async () => {
    const p = await open(files.voice), full = () => p.evaluate(() => !!document.fullscreenElement), tap = async () => { await p.mouse.click(300, 250); await p.waitForTimeout(400); };
    const leave = (first) => p.evaluate(async (f) => { if (f) expectAway(); await document.exitFullscreen(); }, first);
    if (!(await full())) await p.click('#full'); await p.waitForTimeout(400); ok(await full(), 'full screen');
    await leave(true); await p.waitForTimeout(300); await tap(); ok(await full(), 'the first touch after a save or file picker brings full screen back');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(400);
    await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); ok(!(await full()), 'switching away leaves it'); await tap(); ok(await full(), 'and coming back restores it');
    await p.evaluate(() => { awayUntil = 0; }); await leave(false); await p.waitForTimeout(300); await tap(); ok(!(await full()), 'leaving on purpose stays left'); await p.context().browser().close();
  })(),
]);
server.close(); rmSync(dir, { recursive: true }); process.exit(bad ? 1 : 0);
