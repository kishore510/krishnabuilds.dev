// Retakes the guide's pictures from the page as it is now, with the red numbers. Needs Playwright:
//   node docs/swara/guide-shots.mjs
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../apps/portal/public/', import.meta.url));
const out = root + 'swara/guide/img/';
const server = createServer(async (req, res) => {
  try {
    const body = await readFile(root + (req.url === '/swara/' ? 'swara/index.html' : req.url.slice(1)));
    res.writeHead(200, { 'content-type': req.url === '/swara/' ? 'text/html' : 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, ok));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

// red outlines with numbers under them; each entry is a list of selectors to outline together
const mark = (page, groups) =>
  page.evaluate((groups) => {
    document.querySelectorAll('.mark').forEach((m) => m.remove());
    const add = (css, text = '') => {
      const m = document.createElement('div');
      m.className = 'mark';
      m.textContent = text;
      m.style.cssText = 'position:fixed;z-index:99;box-sizing:border-box;pointer-events:none;' + css;
      document.body.append(m);
    };
    groups.forEach((group, i) => {
      const r = group.map((q) => document.querySelector(q).getBoundingClientRect());
      const [x, y] = [Math.min(...r.map((a) => a.left)) - 1, Math.min(...r.map((a) => a.top)) - 1];
      const [x2, y2] = [Math.max(...r.map((a) => a.right)) + 1, Math.max(...r.map((a) => a.bottom)) + 1];
      add(`left:${x}px;top:${y}px;width:${x2 - x}px;height:${y2 - y}px;border:2px solid #ff5a3c;border-radius:8px`);
      add(`left:${(x + x2) / 2 - 11}px;top:${y2 + 2}px;width:22px;height:22px;border-radius:50%;background:#ff5a3c;color:#fff;font:700 13px/22px system-ui;text-align:center`, i + 1);
    });
  }, groups);

async function shot(name, setUp, start = true) {
  const context = await browser.newContext({ viewport: { width: 892, height: 412 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => { console.error(name, e.message); process.exitCode = 1; });
  await page.addInitScript(() => {
    localStorage.setItem('swara-tour', 'seen');
    navigator.canShare = () => true;   // phones show Share
  });
  await page.goto(`http://localhost:${server.address().port}/swara/`);
  if (start) { await page.click('#start'); await page.waitForSelector('#start', { state: 'detached' }); await page.waitForTimeout(300); }
  await setUp(page, context);
  await page.screenshot({ path: `${out}${name}.jpg`, type: 'jpeg', quality: 85 });
  await context.close();
  console.log('ok  ', name);
}
const key = (page, col, row) =>
  page.evaluate(([col, row]) => {
    const r = document.querySelector('#c').getBoundingClientRect();
    return { x: r.left + ((col + 0.5) * r.width) / 13, y: r.top + ((row + 0.6) * r.height) / 5 };
  }, [col, row]);

await Promise.all([
  shot('start', async () => {}, false),
  shot('play', async (page) => {
    const [a, b, c] = [await key(page, 1, 2), await key(page, 4, 2), await key(page, 8, 2)];
    await page.evaluate(([a, b, c]) => {
      const ring = (p, t) => `<circle cx="${p.x}" cy="${p.y}" r="21"/><g stroke="none"><circle cx="${p.x}" cy="${p.y - 39}" r="12" fill="#ff5a3c"/><text x="${p.x}" y="${p.y - 34}" fill="#fff" font="700 14px system-ui" font-weight="700" font-size="14" font-family="system-ui" text-anchor="middle">${t}</text></g>`;
      const arrow = (x, x2, y) => { const s = Math.sign(x2 - x) * 14; return `<path d="M${x} ${y}H${x2}m${-s} -8l${s} 8l${-s} 8"/>`; };
      document.body.insertAdjacentHTML('beforeend', `<svg style="position:fixed;inset:0;width:100%;height:100%;z-index:99;pointer-events:none" fill="none" stroke="#ff5a3c" stroke-width="4">${ring(a, 'A')}${ring(b, 'B')}${ring(c, 'C')}${arrow(a.x + 21, b.x - 21, a.y)}${arrow(c.x + 21, c.x + 54, c.y)}${arrow(c.x - 21, c.x - 54, c.y)}</svg>`);
    }, [a, b, c]);
  }),
  shot('buttons', (page) => mark(page, [['#inst'], ['#raagbtn'], ['#sa'], ['.oct'], ['#rec'], ['#drone'], ['#tabla'], ['#tarafbtn'], ['#songsbtn'], ['#full'], ['#help'], ['#tonebtn']])),
  shot('tabla', async (page) => { await page.click('#drone'); await page.click('#tabla'); await mark(page, [['#taal'], ['#slower', '#faster']]); }),
  shot('rec', async (page) => { await page.click('#rec'); await page.waitForTimeout(300); await mark(page, [['#rec']]); }),
  shot('take', async (page) => {
    await page.click('#rec');
    const p = await key(page, 4, 2);
    await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(1200); await page.mouse.up();
    await page.click('#rec'); await page.waitForSelector('#take:not([hidden])'); await page.waitForTimeout(500);
  }),
  shot('settings', async (page) => { await page.click('#tonebtn'); await mark(page, [['#done']]); }),
  shot('learn', async (page) => {
    await page.click('#songsbtn'); await page.locator('#slist button', { hasText: 'Vaishnava Jana To' }).click();
    await page.click('#learn'); await page.click('#lplay'); await page.waitForTimeout(3000);
    await mark(page, [['#sedit'], ['#learn'], ['#tline'], ['#lplay'], ['#lslow', '#lfast'], ['#lloop'], ['#songsbtn']]);
  }),
  shot('song', async (page) => {
    // 90 seconds of silence stands in for a song
    const wav = Buffer.alloc(44 + 8000 * 90, 128);
    wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(8000 * 90, 40);
    await page.click('#songsbtn'); await page.click('#snew'); await page.fill('#newname', 'My favourite song'); await page.press('#newname', 'Enter'); await page.click('#sshut');
    await page.setInputFiles('#sfile', { name: 'My favourite song.wav', mimeType: 'audio/wav', buffer: wav });
    await page.waitForSelector('#strip:not([hidden])'); await page.waitForTimeout(500);
    const box = await page.locator('#strip').boundingBox();
    for (const [at, name] of [[0.2, 'Intro'], [0.45, 'Pallavi'], [0.75, 'Charanam']]) {
      await page.mouse.click(box.x + box.width * at, box.y + 10); await page.click('#scut'); await page.click('#sprev');
      await page.click('#sedit'); await page.selectOption('#spart', { index: [0.2, 0.45, 0.75].indexOf(at) + 1 }); await page.fill('#pname', name); await page.click('#sshut'); await page.selectOption('#spart', '-1');
    }
    await page.selectOption('#spart', '1');
    await mark(page, [['#spart'], ['#sprev', '#snext'], ['#sloop'], ['#sslow', '#sfast'], ['#scut'], ['#sedit'], ['#strip'], ['#sinsts button:first-child', '#sinsts button:nth-child(3)'], ['#songsbtn']]);
  }),
  shot('taraf', async (page, context) => {
    await page.selectOption('#inst', 'slide'); await page.click('#tarafbtn');
    const note = await key(page, 6, 2), cdp = await context.newCDPSession(page);
    const thumb = { x: 58, y: 170, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb, { ...note, id: 2 }] });
    await page.waitForTimeout(500);
    await mark(page, [['#tarafbtn']]);
  }),
]);
await browser.close();
server.close();
