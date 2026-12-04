// The sanctuary's books: prices, the day's and the season's ledger, the
// bills paid when the park closes each evening, loans, reviews and the star
// rating. The balance itself is park.money (building spends it directly).
// Pure: no DOM.
import { TOOLS, ECON, TICKET, SHOP, STAFF, VISITORS, HOURS, NEEDS, RESCUE, isFenceCode } from './data.js';
import { moodScore } from './animals.js';

// ledger lines, in the order the Money tab lists them
export const LINES = {
  tickets: 'Tickets', kiosk: 'Kiosk sales', donations: 'Donations', grants: 'Grants',
  build: 'Building', land: 'Land', stock: 'Kiosk stock', wages: 'Wages', care: 'Animal care', feed: 'Feed', upkeep: 'Upkeep', repair: 'Repairs', rescue: 'Rescues', transfer: 'Transfers', interest: 'Loan interest', loan: 'Loans',
};
export const INCOME = ['tickets', 'kiosk', 'donations', 'grants'];
const blank = () => Object.fromEntries(Object.keys(LINES).map((k) => [k, 0]));

export function makeEcon() {
  return {
    ticket: TICKET.price, prices: { snack: SHOP.snack.price, drink: SHOP.drink.price },
    day: blank(), season: blank(), seasons: [], // seasons: the last four closed, newest first
    loans: 0, rep: 0, fame: 0, reviews: [3, 3, 3, 4, 3, 3, 2, 4, 3, 3], log: [],
    dayNo: 1, seasonNo: 0, closed: 0, visitorsToday: 0, turnedToday: 0, visitorsTotal: 0, lastDay: null,
  };
}

// money in or out on a line (park.money changes)
export function book(econ, park, line, amount) { park.money += amount; note(econ, line, amount); }
// record what has already been paid (building spends park.money itself)
export function note(econ, line, amount) { econ.day[line] = (econ.day[line] || 0) + amount; econ.season[line] = (econ.season[line] || 0) + amount; }
export const net = (lines) => Object.entries(lines).reduce((s, [k, v]) => (k === 'loan' ? s : s + v), 0);

// ---------- the star rating ----------
export function stars(econ) {
  const r = econ.reviews;
  const avg = r.length ? r.reduce((s, v) => s + v, 0) / r.length : 3;
  return Math.max(1, Math.min(5, avg + econ.rep + (econ.fame || 0)));
}
// rescues and releases lift the rating (fame), and it fades a little each evening
export function addFame(econ, k) { econ.fame = Math.max(-0.3, Math.min(RESCUE.fame.max, (econ.fame || 0) + k)); }
export function review(econ, starsGiven, text, name) {
  econ.reviews.push(starsGiven);
  if (econ.reviews.length > ECON.reviews) econ.reviews.shift();
  if (text) { econ.log.unshift({ stars: starsGiven, text, name }); if (econ.log.length > 12) econ.log.pop(); }
}
// what visitors think a ticket is worth
export const fairTicket = (econ) => Math.round(VISITORS.fair[0] + VISITORS.fair[1] * stars(econ));

// ---------- costs that run every day ----------
export function upkeepOf(park) {
  let total = 0;
  for (let i = 0; i < park.build.length; i++) {
    const b = park.build[i];
    if (b === 1) total += TOOLS.path.cost; else if (isFenceCode(b)) total += b === 2 ? TOOLS.fence.cost : b === 5 ? TOOLS.strong.cost : TOOLS.tall.cost;
  }
  for (const o of park.objects.values()) total += TOOLS[o.kind]?.cost || 0;
  return Math.round(total * ECON.upkeep);
}
// food and care a day; patients in the vet hut (`ward`) are fed and cared for too
export const careOf = (zoo, ward = []) => [...zoo.animals, ...ward].reduce((s, a) => s + (ECON.care[a.species] || 0) * (a.calf ? 0.5 : 1), 0);
export const wagesOf = (crew) => crew.list.reduce((s, p) => s + STAFF[p.kind].wage, 0);
export const interestOf = (econ) => Math.round((econ.loans * ECON.loan.size * ECON.loan.rate) / 12);
export function dailyCosts(park, zoo, crew, econ, ward = []) {
  return { wages: wagesOf(crew), care: Math.round(careOf(zoo, ward)), upkeep: upkeepOf(park), interest: interestOf(econ) };
}

// ---------- loans ----------
export function takeLoan(econ, park) {
  if (econ.loans >= ECON.loan.max) return { ok: false, why: `No more than ${ECON.loan.max} loans` };
  econ.loans++; book(econ, park, 'loan', ECON.loan.size);
  return { ok: true };
}
export function repayLoan(econ, park) {
  if (!econ.loans) return { ok: false, why: 'No loan to repay' };
  if (park.money < ECON.loan.size) return { ok: false, why: 'Not enough money' };
  econ.loans--; book(econ, park, 'loan', -ECON.loan.size);
  return { ok: true };
}

// ---------- the clock ----------
// Call every step. Pays the evening's bills once a day, drifts reputation
// towards how well the animals are kept, and closes the season's books.
// Returns { day } after an evening's bills and { season } at a season's end.
export function stepEcon(park, zoo, crew, econ, sky, ward = []) {
  const out = {};
  if (sky.day !== econ.dayNo) {
    // a new morning: start the day's ledger afresh
    econ.lastDay = { no: econ.dayNo, lines: econ.day, visitors: econ.visitorsToday, turned: econ.turnedToday };
    econ.day = blank(); econ.dayNo = sky.day; econ.visitorsToday = 0; econ.turnedToday = 0;
    if (sky.season !== econ.seasonNo) {
      out.season = { no: econ.seasonNo, wet: econ.seasonNo % 2 === 1, lines: econ.season, net: net(econ.season) };
      econ.seasons.unshift(out.season); if (econ.seasons.length > 4) econ.seasons.pop();
      econ.season = blank(); econ.seasonNo = sky.season;
    }
  }
  if (sky.tod >= HOURS.close && econ.closed !== sky.day) {
    econ.closed = sky.day;
    const c = dailyCosts(park, zoo, crew, econ, ward);
    for (const [k, v] of Object.entries(c)) if (v) book(econ, park, k, -v);
    // reputation follows how the animals are kept
    const as = zoo.animals;
    const welfare = as.length ? as.reduce((s, a) => s + moodScore(a), 0) / as.length : 0.6;
    const sick = as.filter((a) => a.health < NEEDS.sick).length;
    const P = ECON.rep, target = Math.max(P.lo, Math.min(P.hi, (welfare - 0.6) * P.slope - sick * P.sick));
    econ.rep += (target - econ.rep) * 0.35;
    econ.fame = (econ.fame || 0) * RESCUE.fame.decay;
    out.day = { no: sky.day, lines: { ...econ.day }, net: net(econ.day), visitors: econ.visitorsToday };
  }
  return out;
}

// ---------- saving ----------
const cleanLines = (l) => Object.fromEntries(Object.keys(LINES).map((k) => [k, Number.isFinite(l?.[k]) ? Math.round(l[k]) : 0]));
export function econToSave(econ) {
  return {
    ticket: econ.ticket, prices: { ...econ.prices }, day: cleanLines(econ.day), season: cleanLines(econ.season),
    seasons: econ.seasons.map((s) => ({ no: s.no, wet: s.wet, lines: cleanLines(s.lines), net: Math.round(s.net) })),
    loans: econ.loans, rep: +econ.rep.toFixed(3), fame: +(econ.fame || 0).toFixed(3), reviews: econ.reviews.slice(), log: econ.log.slice(0, 12),
    dayNo: econ.dayNo, seasonNo: econ.seasonNo, closed: econ.closed, visitorsToday: econ.visitorsToday, turnedToday: econ.turnedToday, visitorsTotal: econ.visitorsTotal,
  };
}
export function econFromSave(s) {
  const e = makeEcon();
  if (!s || typeof s !== 'object') return e;
  const n = (v, d, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
  e.ticket = Math.round(n(s.ticket, TICKET.price, TICKET.min, TICKET.max));
  for (const k of Object.keys(SHOP)) e.prices[k] = Math.round(n(s.prices?.[k], SHOP[k].price, SHOP[k].min, SHOP[k].max));
  e.day = cleanLines(s.day); e.season = cleanLines(s.season);
  e.seasons = Array.isArray(s.seasons) ? s.seasons.slice(0, 4).map((x) => ({ no: n(x?.no, 0, 0, 1e6), wet: !!x?.wet, lines: cleanLines(x?.lines), net: n(x?.net, 0, -1e9, 1e9) })) : [];
  e.loans = Math.round(n(s.loans, 0, 0, ECON.loan.max));
  e.rep = n(s.rep, 0, ECON.rep.lo, ECON.rep.hi);
  e.fame = n(s.fame, 0, -0.3, RESCUE.fame.max);
  if (Array.isArray(s.reviews) && s.reviews.length) e.reviews = s.reviews.filter((v) => Number.isInteger(v) && v >= 1 && v <= 5).slice(-ECON.reviews);
  if (!e.reviews.length) e.reviews = makeEcon().reviews;
  e.log = Array.isArray(s.log) ? s.log.filter((x) => x && typeof x.text === 'string').slice(0, 12).map((x) => ({ stars: n(x.stars, 3, 1, 5), text: x.text.slice(0, 80), name: String(x.name || '').slice(0, 20) })) : [];
  for (const k of ['dayNo', 'seasonNo', 'closed', 'visitorsToday', 'turnedToday', 'visitorsTotal']) e[k] = Math.round(n(s[k], e[k], 0, 1e9));
  if (!e.dayNo) e.dayNo = 1;
  return e;
}
export const transferFee = (sp) => ECON.transfer[sp] || 0;
