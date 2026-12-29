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

// the song list: every entry can be opened
{
  const { SONGBOOK } = new Function(html.split('<script id="songbook">')[1].split('</script>')[0] + '; return { SONGBOOK }')();
  const keys = 'C C# D D# E F F# G G# A A# B'.split(' '), seen = new Set();
  const raags = html.split('const RAAGS={')[1].split('};')[0], taals = html.split('const TAALS={')[1].split('};')[0];
  for (const { id, name, basis, set, tune } of SONGBOOK) {
    const good = /^[a-z0-9-]+$/.test(id) && !seen.has(id) && name && basis && (!tune || html.includes(`{name:'${tune}',`)) && keys.includes(set.sa) && raags.includes(`'${set.raag}':`) && (set.raags ?? []).every((x) => raags.includes(`'${x}':`)) && (!set.raags || set.raags.includes(set.raag)) && Number.isInteger(set.oct) && Math.abs(set.oct) <= 2 &&
      set.insts.length >= 1 && set.insts.length <= 4 && set.insts.every((i) => names.includes(i)) && (!set.taal || (taals.includes(`'${set.taal}':`) && set.bpm >= 40 && set.bpm <= 240));
    seen.add(id); failed ||= !good;
    console.log(`${good ? 'ok  ' : 'FAIL'} song list: ${name}`);
  }
}

// Taraf pad: rings on after the note, stays within the loudness of the loudest instruments, and dies away once let go
for (const inst of names) {
  const ring = (pad) => {
    const engine = makeEngine(sr);
    const part = (seconds) => {
      const out = new Float32Array(sr * seconds);
      engine.render(out);
      return { level: Math.sqrt(out.reduce((t, v) => t + v * v, 0) / out.length), peak: out.reduce((t, v) => Math.max(t, Math.abs(v)), 0) };
    };
    engine.msg({ t: 'tone', warm: 0.65, glide: 0.6, room: 0.55, sus: 1, vib: 0.3, symp: 0.5 });
    engine.msg({ t: 'symp', freqs: [0, 4, 7, 12, 16, 19, 24].map((s) => 138.6 * 2 ** (s / 12)) });
    if (pad) engine.msg({ t: 'taraf', a: 1, b: 1 });
    engine.msg({ t: 'on', id: 1, f: 277.2, inst, b: 0.5 });
    const held = part(1.5);
    engine.msg({ t: 'off', id: 1 });
    part(0.5);
    const after = part(0.5);
    engine.msg({ t: 'taraf', a: 0 });
    part(3);
    return { held, after, end: part(0.5) };
  };
  const [off, on] = [ring(false), ring(true)];
  const ok = on.after.level > off.after.level * 1.5 && on.held.peak < 0.99 && on.held.level < 0.4 && on.end.level < 0.005;
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} taraf ${inst.padEnd(10)} ring ${off.after.level.toFixed(3)} to ${on.after.level.toFixed(3)}, held ${off.held.level.toFixed(3)} to ${on.held.level.toFixed(3)}, peak ${on.held.peak.toFixed(2)}, end ${on.end.level.toFixed(4)}`);
}

// Learn tunes: line lengths add up, notes run in order, sit in the raag and fit the default keyboard
const cut = (from, to) => html.split(from)[1].split(to)[0];
const RAAGS = new Function(`return {${cut('const RAAGS={', '};')}}`)();
const lists = new Function(`return {${cut('const FAMILIES={', '};')}}`)(), placed = Object.values(lists).flatMap((f) => Object.values(f).flat());
const TWINS = new Function(`return [${cut('const TWINS=[', '];')}]`)();
const sorted = placed.length === Object.keys(RAAGS).length && Object.keys(RAAGS).every((r) => placed.includes(r)) && TWINS.every(([a, b]) => String(RAAGS[a]) === String(RAAGS[b]) && RAAGS[a]);
failed ||= !sorted; console.log(`${sorted ? 'ok  ' : 'FAIL'} every raag is in the list once, and twins share their notes`);
const TUNES = new Function(`${cut('<script id="tunes">', '</script>')}; return TUNES`)();
for (const { name, raag, lines, notes, practice } of TUNES) {
  const pitches = notes.flatMap(([, , n]) => (Array.isArray(n) ? n.filter((p) => !p[2]).map((p) => p[1]) : [n]));
  const ok =
    lines.reduce((sum, [, count]) => sum + count, 0) === notes.length &&
    notes.every(([at, len], i) => len > 0 && (i === 0 || at > notes[i - 1][0])) &&
    pitches.every((n) => n >= 0 && n <= 32 && RAAGS[raag]?.includes(n % 12));
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} tune: ${name}`);
  if (practice) {
    // the aaroh only rises to upper Sa, the avroh reaches Sa without rising, and every step is on the beat
    const up = pitches.slice(0, lines[0][1]), down = pitches.slice(lines[0][1], lines[0][1] + lines[1][1]), sa = down.indexOf(12);
    const good = up.at(-1) === 24 && up.every((n, i) => !i || n > up[i - 1]) && down[0] === 24 && sa > 0 && down.slice(0, sa + 1).every((n, i) => !i || n < down[i - 1]) && notes.every(([at]) => at % 750 === 0)
      && notes.every(([, len, n]) => n.every((p, i) => p[0] < len && (!i || p[0] >= n[i - 1][0])));
    failed ||= !good; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}: up, down and timing`);
  }
}
process.exit(failed ? 1 : 0);
