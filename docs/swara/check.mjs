// Renders each instrument from the live page's sound engine and checks pitch and level.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../apps/portal/public/swara/index.html', import.meta.url), 'utf8');
const source = html.split('<script id="engine">')[1].split('</script>')[0];
const makeEngine = new Function(`${source}; return makeEngine`)();
const sr = 48000;
const names = [...html.split('<select id="inst"')[1].split('</select>')[0].matchAll(/value="(\w+)"/g)].map((m) => m[1]);

function cents(out, f) {
  const s = out.subarray(sr / 2, sr / 2 + 10000);
  const period = Math.round(sr / f);
  const match = (lag) => {
    let sum = 0;
    for (let i = 0; i < 6000; i++) sum += s[i] * s[i + lag];
    return sum;
  };
  let best = period;
  for (let lag = Math.floor(period * 0.96); lag <= Math.ceil(period * 1.04); lag++) {
    if (match(lag) > match(best)) best = lag;
  }
  const [a, b, c] = [match(best - 1), match(best), match(best + 1)];
  return 1200 * Math.log2(sr / (best + (0.5 * (a - c)) / (a - 2 * b + c)) / f);
}

let failed = false;
for (const inst of names) {
  for (const f of [138.6, 277.2, 554.4]) {
    const engine = makeEngine(sr);
    engine.msg({ t: 'tone', warm: 0.65, glide: 0.6, room: 0.55, sus: 1, vib: 0.3 });
    engine.msg({ t: 'on', id: 1, f, inst, b: 0.5 });
    const out = new Float32Array(sr);
    engine.render(out);
    const rms = Math.sqrt(out.reduce((t, v) => t + v * v, 0) / out.length);
    const off = cents(out, f);
    const ok = rms > 0.01 && Math.abs(off) < 8;
    failed ||= !ok;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${inst.padEnd(10)} ${f} Hz  ${off.toFixed(1)} cents  level ${rms.toFixed(3)}`);
  }
}
process.exit(failed ? 1 : 0);
