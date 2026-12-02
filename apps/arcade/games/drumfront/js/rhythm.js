// The call-and-response rhythm rules, with no DOM and no audio, so node tests
// can drive them. Positions are in beats (beat n is heard at songStart + n*BEAT).
//
// You drum 4 beats (mode 'call'); a known command makes the tribe chant it back
// for the next 4 beats (mode 'resp'); your next command must start on the first
// beat after the chant to keep the combo. Each call returns a list of events
// for the game to act on.
import { BEAT, WIN_PERFECT, WIN_GOOD, FRENZY_AT, CMDS } from './data.js';

export function createRhythm() {
  const st = {};
  resetRhythm(st);
  return st;
}
export function resetRhythm(st) {
  Object.assign(st, {
    mode: 'idle', callStart: 0, hits: [], cmd: null, respStart: 0, quality: 0,
    combo: 0, perfRun: 0, frenzy: false, braced: false, maxCombo: 0, frenzyReached: false,
  });
  return st;
}
export function candidates(seq, unlocked) {
  return unlocked.filter((c) => seq.every((d, i) => CMDS[c].seq[i] === d));
}
export function judgeOffset(errSec) {
  const a = Math.abs(errSec);
  return a <= WIN_PERFECT ? 2 : a <= WIN_GOOD ? 1 : 0;
}
const SLACK = WIN_GOOD / BEAT + 0.02;

function breakCombo(st, ev) {
  if (st.combo >= 2) ev.push({ type: 'comboLost', combo: st.combo });
  st.combo = 0; st.perfRun = 0;
  if (st.frenzy) { st.frenzy = false; ev.push({ type: 'frenzyEnd' }); }
}
function failCall(st, ev) {
  if (st.hits.length) ev.push({ type: 'huh' });
  st.mode = 'idle'; st.hits = [];
  if (st.braced && st.cmd !== 'guard') { st.braced = false; ev.push({ type: 'unbrace' }); }
  breakCombo(st, ev);
  ev.push({ type: 'confused' });
}

// A drum hit, already corrected for latency: `pos` is its beat position.
// opts: { unlocked: [...cmd ids], frenzyAt }
export function hit(st, drum, pos, opts) {
  const ev = [];
  const unlocked = opts.unlocked;
  const nb = Math.round(pos), err = (pos - nb) * BEAT, q = judgeOffset(err);
  if (st.mode === 'resp' && nb >= st.respStart + 4) chainCall(st);
  if (st.mode === 'resp') { // drumming over the chant
    ev.push({ type: 'judge', text: 'WAIT!', q: 0 });
    breakCombo(st, ev);
    return ev;
  }
  if (q === 0) { ev.push({ type: 'judge', text: err < 0 ? 'EARLY' : 'LATE', q: 0 }); failCall(st, ev); return ev; }
  ev.push({ type: 'judge', text: q === 2 ? 'PERFECT' : 'GOOD', q });
  if (st.mode === 'idle') { st.mode = 'call'; st.callStart = nb; st.hits = []; }
  let seq = st.hits.map((h) => h.d).concat(drum);
  if (nb !== st.callStart + st.hits.length || candidates(seq, unlocked).length === 0) {
    // Off the chain: the combo goes, but this hit starts a fresh command, so
    // a RING always braces at once.
    if (st.hits.length) ev.push({ type: 'huh' });
    breakCombo(st, ev);
    st.mode = 'call'; st.callStart = nb; st.hits = []; seq = [drum];
    if (!candidates(seq, unlocked).length) { st.mode = 'idle'; ev.push({ type: 'confused' }); return ev; }
  }
  st.hits.push({ d: drum, q, nb });
  if (st.hits.length === 1 && drum === 'ring' && unlocked.includes('guard') && !st.braced) { st.braced = true; ev.push({ type: 'brace' }); }
  // DUM-DUM can only be RETREAT, so the tribe leaps clear at once
  if (st.hits.length === 2 && st.hits[0].d === 'dum' && drum === 'dum' && unlocked.includes('retreat')) ev.push({ type: 'leap', until: st.callStart + 4 });
  if (st.hits.length === 4) execute(st, candidates(seq, unlocked)[0], opts, ev);
  return ev;
}

function execute(st, cmd, opts, ev) {
  const perfect = st.hits.filter((h) => h.q === 2).length;
  st.mode = 'resp'; st.cmd = cmd; st.respStart = st.callStart + 4; st.quality = perfect;
  st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo);
  st.perfRun = perfect >= 3 ? st.perfRun + 1 : 0;
  const wasBraced = st.braced;
  st.braced = cmd === 'guard';
  if (wasBraced && !st.braced) ev.push({ type: 'unbrace' });
  if (!wasBraced && st.braced) ev.push({ type: 'brace' });
  let frenzyStart = false;
  const need = opts.frenzyAt || FRENZY_AT;
  if (!st.frenzy && (st.combo >= need || (st.combo >= 3 && st.perfRun >= 3))) { st.frenzy = true; st.frenzyReached = true; frenzyStart = true; }
  ev.push({ type: 'execute', cmd, respStart: st.respStart, quality: perfect, combo: st.combo, frenzyStart });
}
function chainCall(st) { st.mode = 'call'; st.callStart = st.respStart + 4; st.hits = []; }

// Called every frame with the heard beat position: times out missed beats and
// moves from the chant back to your turn.
export function tick(st, pos) {
  const ev = [];
  if (st.mode === 'resp' && pos >= st.respStart + 4 - SLACK) chainCall(st);
  if (st.mode === 'call') {
    if (st.hits.length && pos > st.callStart + st.hits.length + SLACK) { ev.push({ type: 'judge', text: 'MISSED BEAT', q: 0 }); failCall(st, ev); }
    else if (!st.hits.length && pos > st.callStart + SLACK) { st.mode = 'idle'; breakCombo(st, ev); }
  }
  return ev;
}
// Which beat of the chant is it (0-3), or -1 outside one.
export function respBeat(st, pos) {
  if (st.mode !== 'resp' && !(st.mode === 'call' && !st.hits.length && st.cmd && pos < st.callStart)) return -1;
  const k = Math.floor(pos) - st.respStart;
  return k >= 0 && k < 4 ? k : -1;
}
