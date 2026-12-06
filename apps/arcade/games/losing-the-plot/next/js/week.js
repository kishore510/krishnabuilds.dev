// Going home: a week passes in a moment. Weather, soil, growth and weeds,
// then a report of what happened for the next visit's card. Pure.
import { CROPS, SOIL, GRID, P } from './data.js';
import { makeWeek, rnd, nextWalkround, clampWeek } from './weather.js';
import { growWeek, heightOf, stageName } from './crops.js';
import { couchWeek, couchNear } from './weeds.js';
import { cultivation, newVisit } from './plot.js';

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function passWeek(S) {
  const fromWeek = S.week, days = makeWeek(S, S.week + 1);
  // ---- the soil, day by day ----
  const soilTs = [];
  let rain = 0;
  for (const d of days) {
    rain += d.rain;
    for (const c of S.cells) {
      if (c.kind !== 'bed' && c.kind !== 'grass') continue;
      const dry = (SOIL.dryBase + SOIL.dryPerDeg * Math.max(0, d.t)) * (c.state === 'turf' || c.kind === 'grass' ? SOIL.turfDry : 1);
      c.moist = Math.max(0, Math.min(1, c.moist + d.rain * SOIL.rainWet - dry));
    }
    const wet = d.rain > 0;
    S.soilT += (d.t - S.soilT) * SOIL.soilLag * (wet ? SOIL.wetLag : 1);
    soilTs.push(Math.round(S.soilT * 10) / 10);
  }
  S.butt = Math.min(1, Math.max(0, S.butt + rain * 0.012 - 0.03));
  // forked soil settles; rain settles it faster
  for (const c of S.cells) if (c.loose > 0) c.loose = Math.max(0, c.loose - (rain > 15 ? 2 : 1));
  // ---- crops ----
  const stages = {}, ups = [], rotted = [], nipped = [], waiting = [];
  for (const p of S.plants) {
    if (p.dead) continue;
    const c = S.cells[p.y * GRID.W + Math.floor(p.x)];
    const ev = growWeek(p, days, soilTs, c, couchNear(S, p.x, p.y), () => rnd(S));
    // legumes in flower feed the soil a little
    if (CROPS[p.crop].family === 'Legumes' && ['flowering', 'pods', 'ready'].includes(p.stage)) c.fert = Math.min(1, c.fert + 0.005);
    else c.fert = Math.max(0, c.fert - 0.002);
    if (ev.rot) rotted.push(p);
    if (ev.nip) nipped.push(p);
    if (ev.up) ups.push(p);
    else if (ev.stage) (stages[ev.stage] = stages[ev.stage] || []).push(p);
    if (!p.dead && ['sown', 'sprout'].includes(p.stage)) waiting.push(p);
  }
  S.plants = S.plants.filter((p) => !p.dead);
  // ---- weeds ----
  const couch = couchWeek(S, S.soilT, S.week + 1);
  // ---- the calendar ----
  S.week++;
  if (S.week > 52) { S.week = 1; S.year++; }
  newVisit(S);
  // ---- the report ----
  const lines = [];
  const beans = S.plants.filter((p) => p.crop === 'bean');
  const tall = beans.length ? Math.max(...beans.map(heightOf)) : 0;
  if (ups.length) lines.push({ tone: 'good', who: 'Broad beans', what: `${ups.length} came up this week` });
  for (const [st, ps] of Object.entries(stages)) {
    const name = stageName(ps[0]).toLowerCase();
    const what = st === 'flowering' ? `first flowers on ${ps.length} plant${ps.length > 1 ? 's' : ''}` : st === 'ready' ? `pods ready to pick on ${ps.length}` : st === 'over' ? `${ps.length} going over: pods blackening` : `${ps.length} now ${name}`;
    lines.push({ tone: st === 'over' ? 'warn' : 'good', who: 'Broad beans', what });
  }
  if (!ups.length && !Object.keys(stages).length && beans.some((p) => p.gdd > 70)) lines.push({ tone: 'good', who: 'Broad beans', what: `growing on, up to ${Math.round(tall)} cm` });
  if (waiting.length && !ups.length) {
    const cold = S.soilT < CROPS.bean.minSoil;
    lines.push({ tone: 'warn', who: 'Seed sown', what: cold ? `${waiting.length} not up yet: the soil is ${S.soilT.toFixed(1)}°C, beans need 5°C` : `${waiting.length} not up yet (beans take 2-3 weeks)` });
  }
  if (rotted.length) lines.push({ tone: 'bad', who: 'Seed sown', what: `${rotted.length} rotted in the cold, wet soil` });
  if (nipped.length) {
    const fd = days.findIndex((d) => d.min <= CROPS.bean.frostNip);
    lines.push({ tone: 'bad', who: `${DAY[(fd + 1) % 7]} frost`, what: `nipped the tops of ${nipped.length} bean${nipped.length > 1 ? 's' : ''}; they will shoot again` });
  }
  if (couch.regrew) lines.push({ tone: 'bad', who: 'Couch grass', what: `new shoots from ${couch.regrew} snapped root${couch.regrew > 1 ? 's' : ''}` });
  if (couch.crept > 0.3) lines.push({ tone: 'bad', who: 'Couch grass', what: `crept ${Math.round(couch.crept * 50)} cm under the beds${couch.branched ? `, into ${couch.branched} new row${couch.branched > 1 ? 's' : ''}` : ''}` });
  else if (S.soilT < 5) lines.push({ tone: 'info', who: 'Couch grass', what: 'sitting still while the soil is cold' });
  const wetDays = days.filter((d) => d.rain).length;
  if (rain > 25) lines.push({ tone: 'info', who: 'Water butt', what: S.butt >= 0.99 ? `full after ${wetDays} days of rain` : `topped up by ${wetDays} wet days` });
  else if (!wetDays) lines.push({ tone: 'warn', who: 'Dry week', what: 'no rain at all; the beds are drying out' });
  const wr = nextWalkround(S.week), cult = cultivation(S);
  const until = (wr - clampWeek(S.week) + 52) % 52;
  const committee = { weeks: until, beds: cult.beds, of: cult.of, need: Math.ceil(cult.of / 3) };
  const report = { from: fromWeek, to: S.week, year: S.year, days, rain, soilT: Math.round(S.soilT * 10) / 10, lines: lines.slice(0, 6), committee };
  S.last = report;
  S.log.push({ week: S.week, year: S.year, lines: report.lines.map((l) => `${l.who}: ${l.what}`) });
  if (S.log.length > 60) S.log.shift();
  return report;
}

export const toneColor = (t) => ({ good: P.good, warn: P.warn, bad: P.bad, info: P.water }[t] || P.ink);
