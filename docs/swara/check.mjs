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

// Learn tunes: line lengths add up, notes run in order, sit in the raag and fit the default keyboard
const cut = (from, to) => html.split(from)[1].split(to)[0];
const RAAGS = new Function(`return {${cut('const RAAGS={', '};')}}`)();
const TUNES = new Function(`${cut('<script id="tunes">', '</script>')}; return TUNES`)();
const TAALS = new Function(`return {${cut('const TAALS={', '};')}}`)();
for (const { name, raag, lines, notes, taal, beat } of TUNES) {
  const pitches = notes.flatMap(([, , n]) => (Array.isArray(n) ? n.map((p) => p[1]) : [n]));
  const ok =
    lines.reduce((sum, [, count]) => sum + count, 0) === notes.length &&
    notes.every(([at, len], i) => len > 0 && (i === 0 || at > notes[i - 1][0])) &&
    pitches.every((n) => n >= 0 && n <= 32 && RAAGS[raag]?.includes(n % 12)) &&
    // with tabla, every line fills whole cycles
    (!taal || lines.every(([, , from, to]) => (to - from) % (TAALS[taal].split(/[ |]/).length * beat) === 0));
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} tune: ${name}`);
}
process.exit(failed ? 1 : 0);
