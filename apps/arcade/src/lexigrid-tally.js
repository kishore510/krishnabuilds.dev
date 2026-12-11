// Lexigrid: how everyone did on each day's word. One Durable Object (named
// TALLY_NAME) keeps a count per day: how many printed it, and how many took
// 1-6 tries or lost. Nothing about who played is kept.
//
//   POST /api/lexigrid/tally  { day, g: [guesses] } -> that day's tally
//   GET  /api/lexigrid/tally/<day>                  -> that day's tally
//
// A result is only counted if it is a real finished sheet: the day is today
// somewhere in the world (the server's UTC day, plus or minus one), every
// guess is a different word from the game's list, and the sheet ends on the
// answer or after six rows. Each IP may send PER_IP_PER_DAY results a UTC
// day (a household shares one); IPs are hashed with a salt made fresh
// each day and thrown away with that day's hashes, as Wildcard's limiter does.
//
// The checks are pure so Node can test them (scripts/lexigrid-tally.test.mjs).

import { answerFor, isWord, LETTERS, ROWS } from '../games/lexigrid/js/rules.js';
import { hashIp, dayOf } from './wildcard-limiter.js';

export const TALLY_NAME = 'global';
export const PER_IP_PER_DAY = 4;
const EPOCH = Date.UTC(2024, 0, 1), DAY = 864e5;

// The game's day number for the UTC date of `now` (players' own dates are
// at most a day either side of it).
export const serverDay = (now) => Math.floor((now - EPOCH) / DAY) + 1;

export const empty = () => ({ players: 0, dist: Array(ROWS).fill(0), lost: 0 });

// { ok: true, day, tries } with tries 1-6 (0 for a lost sheet), or
// { ok: false, error }.
export function check(body, now) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'body' };
  const day = body.day, g = body.g, today = serverDay(now);
  if (!Number.isInteger(day) || day < today - 1 || day > today + 1) return { ok: false, error: 'day' };
  if (!Array.isArray(g) || g.length < 1 || g.length > ROWS) return { ok: false, error: 'sheet' };
  const seen = new Set();
  for (const w of g) {
    if (typeof w !== 'string' || w.length !== LETTERS || !/^[a-z]+$/.test(w) || !isWord(w) || seen.has(w)) return { ok: false, error: 'sheet' };
    seen.add(w);
  }
  const answer = answerFor(day), at = g.indexOf(answer);
  if (at === g.length - 1) return { ok: true, day, tries: g.length };
  if (at === -1 && g.length === ROWS) return { ok: true, day, tries: 0 };
  return { ok: false, error: 'sheet' };
}

export function add(t, tries) {
  t.players++;
  if (tries) t.dist[tries - 1]++; else t.lost++;
  return t;
}

// The Worker calls fetch('https://tally/add?day=N') with the sheet as the
// body and the IP in `x-ip`, or fetch('https://tally/day?day=N').
export class LexigridTally {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.rec = null; // { day (UTC), salt, ips: { hash: count } }
    ctx.blockConcurrencyWhile(async () => { this.rec = (await ctx.storage.get('ips')) || null; });
  }

  async read(day) { return (await this.ctx.storage.get('t' + day)) || empty(); }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/day') {
      const day = Number(url.searchParams.get('day'));
      return Response.json(await this.read(day));
    }
    let body = null;
    try { body = await request.json(); } catch (e) { /* refused below */ }
    return Response.json(await this.add(body, request.headers.get('x-ip') || 'unknown', Date.now()));
  }

  async add(body, ip, now) {
    const c = check(body, now);
    if (!c.ok) return { error: c.error };
    const utc = dayOf(now);
    if (!this.rec || this.rec.day !== utc) this.rec = { day: utc, salt: newSalt(), ips: {} };
    const rec = this.rec, hash = await hashIp(rec.salt, String(ip));
    // Past midnight while hashing: the old day's record is gone, so the
    // send is counted on a fresh one.
    if (this.rec !== rec) return this.add(body, ip, now);
    const t = await this.read(c.day);
    if ((rec.ips[hash] || 0) >= PER_IP_PER_DAY) return { tally: t, counted: false };
    rec.ips[hash] = (rec.ips[hash] || 0) + 1;
    add(t, c.tries);
    this.ctx.storage.put('t' + c.day, t);
    this.ctx.storage.put('ips', rec);
    return { tally: t, counted: true };
  }
}

function newSalt() {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
