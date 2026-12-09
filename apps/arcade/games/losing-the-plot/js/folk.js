// The people on the site: Ada (plot 13), Tomasz (plot 15), Gwen the
// secretary and Ravi the beekeeper. Each week away may bring one of them by
// with a tip, a gift, a swap or a favour to ask; what they say waits in
// S.folk.chat for the next visit. Pure: no DOM.
//
// A chat line: { id, who, text, acts?: [[act, label], ...] }.
import { CROPS, PRODUCE, HALF, TRAY } from './data.js';
import { clampWeek } from './weather.js';
import { spend, takeHalf } from './plot.js';
import { pantry } from './kitchen.js';
import { trayMax } from './build.js';
import { stageAt } from './crops.js';

const r2 = (v) => Math.round(v * 100) / 100;
export const FAVOUR = { visits: 2, day: 25, energy: 12, coins: 10 };

function say(S, id, who, text, acts) {
  S.folk.chat = [...S.folk.chat.filter((c) => c.id !== id), { id, who, text, ...(acts ? { acts } : {}) }].slice(-6);
}
const fired = (S, id, yearly) => S.folk.fired[yearly ? `${id}:${S.year}` : id];
const fire = (S, id, yearly) => { S.folk.fired[yearly ? `${id}:${S.year}` : id] = 1; };

// What Ada would swap for, and what she gives: two of your plenty for a
// packet of a crop missing from your tin.
export function adaSwap(S) {
  const have = pantry(S).filter((r) => r.basket + r.larder - r.rot >= 2).sort((a, b) => b.basket + b.larder - a.basket - a.larder)[0];
  const want = ['parsnip', 'onion', 'bean', 'pea', 'beet', 'carrot', 'lettuce', 'kale'].find((c) => !(S.inv[c] > 0));
  return have && want ? { give: have.p, get: want } : null;
}

// The week's visitors. `ev`: what the week did ({ dryStart, frostKill, walk }).
// Called once the calendar has moved on (S.week is the coming visit's).
export function folkWeek(S, ev = {}) {
  const f = S.folk, wk = clampWeek(S.week), y = S.year;
  const once = (id, cond, who, text, acts) => { if (!fired(S, id) && cond) { fire(S, id); say(S, id, who, text, acts); return true; } return false; };
  const yearly = (id, cond, who, text, acts) => { if (!fired(S, id, true) && cond) { fire(S, id, true); say(S, id, who, text, acts); return true; } return false; };
  // a favour running: Tomasz away camping
  if (f.favour) {
    f.favour.left--;
    if (f.favour.left <= 0) {
      const ok = f.favour.done >= FAVOUR.visits;
      if (ok) { S.coins = r2(S.coins + FAVOUR.coins); f.owe.tomasz = (f.owe.tomasz || 0) + 1; }
      say(S, 'tomasz_back', 'tomasz', ok ? `Back! My courgettes are still alive, thanks to you. Here, £${FAVOUR.coins} for the water, and I owe you some plants next spring.` : 'Back from camping. My poor courgettes are a bit crispy. Never mind, it was a lot to ask!');
      f.favour = null;
    } else say(S, 'tomasz_water', 'tomasz', 'Tomasz is still away: his plot needs a can or two.', [['water', `Water plot 15 (${FAVOUR.day} min)`], ['later', 'Not today']]);
  }
  if (y === 1) {
    once('tomasz_hi', wk >= 9, 'tomasz', 'Tomasz, plot 15! I sowed all my carrots and courgettes last week. Ada says it is far too early. We will see!');
    once('ada_sets', wk >= 10 && wk <= 14, 'ada', 'I bought more onion sets than I can use. Want some? Push them in with the tips just showing, and net them, or the birds pull them out.', [['yes', 'Yes please'], ['no', 'No thanks']]);
    once('gwen_hi', wk === 12, 'gwen', 'Gwen, the site secretary. I walk round four times a year with my clipboard; next Saturday is the first. It is your first spring, so a start is all I ask: a few beds forked over and something growing.');
    once('tomasz_carrots', wk >= 16, 'tomasz', 'My carrots never came up! Ada says the soil was too cold in March. Lesson learned: wait for it to warm up.');
    once('ada_perennials', wk >= 44, 'ada', 'Now is the time for rhubarb and fruit bushes, while they are dormant. The far end of your plot is made for them: tap it in the plan.');
  }
  yearly('ada_frost', wk === 19, 'ada', 'Nothing tender out until the end of May, mind: runner beans and courgettes. The last frost always catches someone.');
  if (ev.frostKill) yearly('tomasz_frost', true, 'tomasz', 'Frost got my courgettes! I put them out too early again. Ada is never going to let me forget it.');
  once('ada_mulch', !!ev.dryStart, 'ada', 'A dry spell coming, by the look of it. Here: two barrows of my leaf mould. Mulch your rows after a good soak and the wet stays in.') && (S.mulch = Math.min(20, S.mulch + 2));
  // Ravi and his bees, from midsummer
  if (wk >= 24 && wk <= 30) {
    if (S.wild?.flowers) yearly('ravi_bees', true, 'ravi', 'My bees have found your flower strip! They will be working your beans and courgettes too: you will see more set. Here, a jar of this summer\'s honey.') && (f.bees = y);
    else once('ravi_hi', true, 'ravi', 'Ravi, by the top hedge: the beehives. If you ever sow a flower strip, my bees will thank you, and so will your beans and courgettes.');
  }
  // Tomasz goes camping in the summer holidays and asks a favour
  if (!f.favour) yearly('tomasz_holiday', wk >= 30 && wk <= 32, 'tomasz', 'We are off camping for a fortnight. Could you water my plot on your next two visits? I will make it worth your while.', [['yes', 'Of course'], ['no', 'Sorry, I can\'t']]);
  // and pays it back the spring after
  if (f.owe.tomasz && y > 1 && wk >= 18 && wk <= 21 && S.trays.length < trayMax(S) && !fired(S, 'tomasz_trays', true)) {
    fire(S, 'tomasz_trays', true); f.owe.tomasz--;
    S.trays.push({ id: S.nextId++, crop: 'courgette', n: 4, gdd: stageAt('courgette', 'young') + 5, week: S.week, v: 7 });
    say(S, 'tomasz_trays', 'tomasz', 'As promised: I raised too many courgettes. Four for you, in a tray in your shed. After the frosts, mind!');
  }
  // Ada's autumn swap
  if (wk >= 34 && wk <= 40 && !fired(S, 'ada_swap', true)) {
    const sw = adaSwap(S);
    if (sw) { fire(S, 'ada_swap', true); f.swap = sw; say(S, 'ada_swap', 'ada', `Swap you? Two of your ${PRODUCE[sw.give].name.toLowerCase()} for a packet of my ${CROPS[sw.get].name.toLowerCase()} seed. Saved it myself.`, [['yes', 'Deal'], ['no', 'Not this time']]); }
  }
  // the half plot next door: Gwen offers it once you have shown you can cope
  if (!S.half && y >= HALF.offer && ev.walk && ['nod', 'cleared'].includes(ev.walk.kind) && !fired(S, 'gwen_half', true) && (f.half || 0) < 3) {
    fire(S, 'gwen_half', true); f.half = (f.half || 0) + 1;
    say(S, 'gwen_half', 'gwen', `The half plot below yours has come free: three beds, a bit overgrown. You are keeping 14 so nicely, would you like it? Rent goes up £${HALF.rent} a year.`, [['yes', 'Take it on'], ['no', 'Not yet']]);
  }
  if (y >= 3) once('ada_gh', true, 'ada', 'Year three! Time you had a greenhouse. Tomatoes off your own plot: there is nothing like them. They come up second-hand at the trading hut.');
  // Gwen brings any letter herself
  if (ev.walk && ev.walk.kind !== 'nod') say(S, 'gwen_letter', 'gwen', ev.walk.text);
  return f.chat;
}

// Answer a chat line. Returns { ok, text? } (text: what they say back).
export function answer(S, id, act) {
  const f = S.folk, line = f.chat.find((c) => c.id === id);
  if (!line) return { ok: false };
  const done = () => { f.chat = f.chat.filter((c) => c !== line); };
  if (!line.acts) { done(); return { ok: true }; }
  if (act === 'no' || act === 'later') { done(); return { ok: true, text: act === 'later' ? '' : 'No bother.' }; }
  if (id === 'ada_sets') { S.inv.onion = (S.inv.onion || 0) + 25; done(); return { ok: true, text: '25 onion sets in your seed tin.' }; }
  if (id === 'tomasz_holiday') { f.favour = { left: FAVOUR.visits + 1, done: 0 }; done(); return { ok: true, text: 'Brilliant! The key to my water butt is under the brick.' }; }
  if (id === 'tomasz_water') {
    if (S.visit.day < FAVOUR.day * 0.5 || S.visit.energy < FAVOUR.energy * 0.5) return { ok: false, text: 'Too tired today.' };
    spend(S, { day: FAVOUR.day, energy: FAVOUR.energy }); f.favour.done++; done();
    return { ok: true, text: 'Plot 15 watered.' };
  }
  if (id === 'ada_swap') {
    const sw = f.swap;
    let need = 2;
    for (const list of [S.basket, S.larder]) for (const l of list) { if (l.p !== sw.give || need <= 0) continue; const n = Math.min(need, l.n); l.n = r2(l.n - n); need = r2(need - n); }
    S.basket = S.basket.filter((l) => l.n > 0.009); S.larder = S.larder.filter((l) => l.n > 0.009);
    if (need > 0) { done(); return { ok: false, text: 'You have eaten them already! Another time.' }; }
    S.inv[sw.get] = (S.inv[sw.get] || 0) + CROPS[sw.get].packet; f.swap = null; done();
    return { ok: true, text: `A packet of Ada's ${CROPS[sw.get].name.toLowerCase()} seed in your tin.` };
  }
  if (id === 'gwen_half') { takeHalf(S); done(); return { ok: true, text: 'The half plot is yours: beds 11, 12 and 13, below plot 14.' }; }
  done();
  return { ok: true };
}
export function hello(S) {
  say(S, 'ada_hi', 'ada', 'Morning! You will be the new one on 14. I am Ada, plot 13. I forked bed 1 and put a row of broad beans in for you in November, to get you going. The rest is couch grass, I am afraid. Shout if you need me.');
  S.folk.fired.ada_hi = 1;
}
void TRAY;
