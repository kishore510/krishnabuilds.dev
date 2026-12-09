// The site: the committee's walk-rounds and letters, the rent, and the
// goals for each year with the briefing as it starts. Pure: no DOM.
//
// S.com = { step, due, waived, owed, walks, best, bad, letters }
//   step: 0 clear, 1 a friendly note, 2 a warning letter, 3 a notice to
//   quit, 4 the plot lost. `due` is the absolute week of a re-inspection.
// S.goals = { 'year:id': week done }
import { COMMITTEE, GOALS, HALF, PERENNIALS, PER_ORDER, FAMILIES, WALKROUNDS } from './data.js';
import { bedsOf, bedState } from './plot.js';
import { clampWeek, partOfMonth } from './weather.js';

const r2 = (v) => Math.round(v * 100) / 100;
const pct = (v) => Math.round(v * 100);
export const absOf = (S) => (S.year - 1) * 52 + S.week;
export function newCom() { return { step: 0, due: 0, waived: 0, owed: 0, walks: 0, best: 0, bad: 0, letters: [] }; }
export function siteFields(S) {
  S.com = newCom();
  S.goals = {};
  S.folk = { fired: {}, chat: [], favour: null, bees: 0, owe: {}, half: 0 };
  S.tut = { done: {} };
  S.per = []; S.gh = null; S.half = 0; S.brief = 0;
  return S;
}

// ---------- the walk-round ----------
// The share of the plot cultivated: every bed cell that is dug (or under a
// crop) and free of weeds, plus a little for perennials kept weeded.
export function siteScore(S) {
  const beds = bedsOf(S).map((b) => bedState(S, b));
  const per = (S.per || []).filter((p) => p.weeds < 0.5).length;
  const raw = beds.reduce((a, b) => a + b.good, 0) + Math.min(1.5, per * COMMITTEE.perennial);
  const worst = beds.filter((b) => b.good < 0.3).sort((a, b) => a.good - b.good).map((b) => b.id);
  return { score: Math.min(1, raw / beds.length), beds, per, worst };
}
export const firstWalk = (S) => S.year === 1 && (S.com?.walks || 0) === 0;
export function barFor(S) {
  if (firstWalk(S)) return COMMITTEE.first;
  return COMMITTEE.bar[Math.min(S.year, COMMITTEE.bar.length) - 1];
}
// what a re-inspection asks for: most of the way back to the bar
export const recheckBar = (S) => barFor(S) * COMMITTEE.recheckF;
export const STEP_NAMES = ['clear', 'a friendly note', 'a warning letter', 'a notice to quit', 'plot lost'];
const bedList = (ids) => (ids.length === 1 ? `Bed ${ids[0]} is` : `Beds ${ids.slice(0, 4).join(', ')}${ids.length > 4 ? ' and more' : ''} are`);

// Gwen walks round (kind 'walk'), or comes back to re-inspect ('recheck').
// Called with the plot as the visit left it. Returns the letter.
export function walkRound(S, kind = 'walk') {
  const c = S.com, { score, worst } = siteScore(S), bar = kind === 'recheck' ? recheckBar(S) : barFor(S), first = firstWalk(S);
  const pass = score >= bar - COMMITTEE.slack, was = c.step, wk = clampWeek(S.week);
  let res;
  if (kind === 'walk') {
    c.walks++;
    c.best = Math.max(c.best, score);
    if (pass) { c.step = Math.max(0, c.step - 1); res = was ? 'cleared' : 'nod'; }
    else if (c.step === 0) { c.step = 1; res = 'note'; c.bad++; }
    else { c.step = 2; c.due = absOf(S) + COMMITTEE.recheck; res = 'warning'; c.bad++; }
  } else if (pass) { c.step = 1; c.due = 0; res = 'withdrawn'; c.best = Math.max(c.best, score); }
  else if (c.step === 2) { c.step = 3; c.due = absOf(S) + COMMITTEE.recheck; res = 'notice'; c.bad++; }
  else { c.step = 4; c.due = 0; res = 'lost'; c.bad++; }
  const dueWk = clampWeek(wk + COMMITTEE.recheck), next = WALKROUNDS.find((w) => w > wk) || WALKROUNDS[0];
  const P = pct(score), B = pct(bar), bad = worst.length ? ` ${bedList(worst)} mostly weeds.` : '';
  const text = {
    nod: first ? `Walked round plot 14. ${P}% of it is worked already: a good start for your first spring. Keep at it.`
      : score >= 0.85 ? `A lovely plot: ${P}% of it worked and clean. I wish they were all like this.` : `Walked round plot 14: ${P}% worked (we ask for ${B}%). Nicely kept. Carry on.`,
    cleared: `Much better: ${P}% of plot 14 is worked now. I have taken ${STEP_NAMES[was]} off your file.`,
    note: `A friendly note. Only ${P}% of plot 14 is worked, and the site asks for ${B}%${S.year === 1 ? ' in a first year' : ''}.${bad} Fork them over and get something growing before the next walk-round in week ${next}.`,
    warning: `I am afraid this is a warning letter. Still only ${P}% of plot 14 is worked; we ask for ${B}%.${bad} I will walk round again in ${COMMITTEE.recheck} weeks, in week ${dueWk}, and will want to see at least ${pct(barFor(S) * COMMITTEE.recheckF)}%.`,
    withdrawn: `Re-inspection: ${P}% worked now. That will do, and thank you. The ${was === 3 ? 'notice' : 'warning'} is withdrawn, though a note stays on file until the next walk-round.`,
    notice: `Notice to quit. I am sorry to send it. Only ${P}% is worked; we ask for ${B}%.${bad} If that is put right by week ${dueWk}, the notice is withdrawn. If not, plot 14 goes to the next name on the waiting list.`,
    lost: `Plot 14 has gone to the next name on the waiting list: only ${P}% of it was worked. I am sorry. You would be welcome to try again.`,
  }[res];
  const letter = { kind: res, year: S.year, week: wk, score: r2(score), bar: r2(bar), step: c.step, worst, text };
  c.letters = [...c.letters, letter].slice(-12);
  return letter;
}
// Should Gwen come this week? (the visit of `fromWeek` has just ended)
export function walkDue(S) {
  const c = S.com;
  if (!c || c.step >= 4) return null;
  if (c.due && absOf(S) >= c.due) return 'recheck';
  if (WALKROUNDS.includes(clampWeek(S.week)) && !c.due) return 'walk';
  return null;
}
// the committee line on the week card
export function committeeLine(S, untilWeeks) {
  const c = S.com, { score } = siteScore(S), bar = c.step >= 2 && c.due ? recheckBar(S) : barFor(S), P = pct(score), B = pct(bar);
  if (c.step >= 2 && c.due) {
    const left = c.due - absOf(S);
    return { head: `${c.step === 3 ? 'Notice to quit' : 'Warning letter'}: re-inspection ${left <= 0 ? 'this week' : `in ${left} week${left > 1 ? 's' : ''}`}`, sub: `${P}% worked; Gwen asks for ${B}%`, tone: P >= B ? 'good' : 'bad' };
  }
  const when = untilWeeks === 0 ? 'this week' : `in ${untilWeeks} week${untilWeeks > 1 ? 's' : ''}`;
  return { head: `Committee walk-round ${when}`, sub: `${P}% of the plot worked: ${P >= B ? 'Gwen will nod' : `she asks for ${B}%`}${c.step === 1 ? ' · a note on file' : ''}`, tone: P >= B ? 'good' : 'warn' };
}

// ---------- the rent, due at the end of the year ----------
export const rentDue = (S) => COMMITTEE.rent + (S.half ? HALF.rent : 0);
export function payRent(S) {
  const c = S.com, due = rentDue(S);
  let letter;
  if (S.coins >= due) { S.coins = r2(S.coins - due); letter = { kind: 'rent', text: `Rent for the year: £${due} paid. Thank you.` }; }
  else if (!c.waived) { c.waived = S.year; letter = { kind: 'rent', text: `Rent for the year is £${due}. I know it has been a lean year, so the committee waives it this once. Next year it will be due.` }; }
  else { const paid = Math.floor(S.coins * 100) / 100; S.coins = r2(S.coins - paid); c.owed = r2(due - paid); letter = { kind: 'rent', text: `Rent for the year is £${due}. You paid £${paid.toFixed(2)}; the other £${c.owed.toFixed(2)} comes out of the honesty box as it fills.` }; }
  letter.year = S.year; letter.week = 52;
  c.letters = [...c.letters, letter].slice(-12);
  return letter;
}
// rent still owed comes out of the honesty box: half of what is in hand
// each week, so there is always something left for seed
export function settleOwed(S) {
  const c = S.com;
  if (!c?.owed || S.coins <= 0) return 0;
  const n = r2(Math.min(c.owed, S.coins * 0.5));
  S.coins = r2(S.coins - n); c.owed = r2(c.owed - n);
  return n;
}

// ---------- goals by year ----------
export const goalsFor = (year) => GOALS[Math.min(year, 4)];
const familiesThisYear = (S) => FAMILIES.slice(0, 5).filter((f) => Object.values(S.hist || {}).some((h) => h[f] === S.year));
const has = (S, p) => (S.yr?.picked?.[p] || 0) > 0;
const kinds = (S) => new Set((S.per || []).map((p) => p.kind));
const CHECK = {
  third: (S) => S.com.best >= 1 / 3,
  firstPick: (S) => Object.values(S.yr?.picked || {}).some((n) => n > 0),
  meals30: (S) => S.yr.meals >= 30,
  swap10: (S) => S.yr.coins >= 10,
  whole: (S) => S.com.best >= 0.75,
  families: (S) => familiesThisYear(S).length >= 5,
  perennial: (S) => (S.per || []).length > 0,
  meals60: (S) => S.yr.meals >= 60,
  greenhouse: (S) => !!S.built?.greenhouse,
  tomato: (S) => has(S, 'tomato'),
  fruit: (S) => has(S, 'rhubarb') || has(S, 'currants'),
  allPer: (S) => PER_ORDER.every((k) => kinds(S).has(k)),
  nods: (S, end) => end && S.com.bad === 0 && S.com.walks >= 4,
  asparagus: (S) => has(S, 'asparagus'),
  apples: (S) => has(S, 'apple'),
  meals80: (S) => S.yr.meals >= 80,
};
export const goalKey = (year, id) => `${year}:${id}`;
// Tick off any goal met; returns the newly met ones. `end`: the year is closing.
export function checkGoals(S, end = false) {
  const g = goalsFor(S.year), met = [];
  for (const [id, text] of g.goals) {
    const k = goalKey(S.year, id);
    if (S.goals[k]) continue;
    if (CHECK[id](S, end)) { S.goals[k] = clampWeek(S.week); met.push({ id, text }); }
  }
  return met;
}
export function goalList(S, year = S.year) {
  const g = goalsFor(year);
  return { year, title: g.title, goals: g.goals.map(([id, text]) => ({ id, text, done: S.goals[goalKey(year, id)] || 0 })) };
}
export function familiesNote(S) { return familiesThisYear(S); }
// The briefing as a year starts: this year's goals, last year's tally.
export function briefing(S) {
  const now = goalList(S), last = S.year > 1 ? goalList(S, S.year - 1) : null;
  const done = last ? last.goals.filter((g) => g.done).length : 0;
  const lines = {
    1: 'Plot 14 has been empty two years: couch grass, dandelions and bindweed. Clear a bed at a time, sow in season, and keep Gwen happy at her walk-rounds in weeks 13, 26, 39 and 52.',
    2: 'Year two. The beds you cleared remember last year: rotate the families round them. Gwen wants nearly half the plot worked at every walk-round now.',
    3: 'Year three: the plot should be in full swing. Gwen asks for more than half of it worked. Time for things that take years: perennials, and a greenhouse.',
  };
  return { ...now, last: last ? { done, of: last.goals.length, title: last.title } : null, text: lines[Math.min(S.year, 3)] || `Year ${S.year}. More than half worked at every walk-round, and the plot keeps getting better.`, rent: rentDue(S), step: S.com.step };
}
export const weekWords = (week) => partOfMonth(week);
void PERENNIALS;
