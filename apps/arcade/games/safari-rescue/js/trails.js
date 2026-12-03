// The trail network that visitors and staff walk: which tiles are trail,
// where each visitor building is reached from, distance fields to the gate
// and to each kind of building, and a walker that moves a person from tile
// to tile. Rebuilt whenever the park changes. Pure: no DOM.
import { TILE, B, isTrailCode, TOOLS } from './data.js';
import { idx, inMap, START, center } from './grid.js';

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// the network for the park as it is now (cached on the park by revision)
export function trailNet(park) {
  if (park._net && park._net.rev === park.rev) return park._net;
  const { w, h } = park, n = w * h;
  const ok = new Uint8Array(n), tiles = [];
  for (let i = 0; i < n; i++) if (isTrailCode(park.build[i])) { ok[i] = park.build[i] === B.DECK ? 2 : 1; tiles.push(i); }
  const g = START.gate, gate = idx(park, g.x, g.y);
  // where each building is used from: the trail tile beside it nearest its middle
  const access = new Map(), byKind = {};
  for (const o of park.objects.values()) {
    const t = TOOLS[o.kind];
    if (!t || !(t.trail || t.fixed)) continue;
    (byKind[o.kind] ||= []).push(o.id);
    if (o.kind === 'deck') { access.set(o.id, { tile: idx(park, o.x, o.y), tiles: [idx(park, o.x, o.y), idx(park, o.x + 1, o.y)] }); continue; }
    const mx = o.x + o.w / 2, my = o.y + o.h / 2;
    let best = -1, bd = 1e9;
    for (let y = o.y - 1; y <= o.y + o.h; y++) for (let x = o.x - 1; x <= o.x + o.w; x++) {
      if (!inMap(park, x, y) || (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h)) continue;
      if ((x < o.x || x >= o.x + o.w) && (y < o.y || y >= o.y + o.h)) continue; // no corners
      const i = idx(park, x, y);
      if (!ok[i]) continue;
      const d = Math.hypot(x + 0.5 - mx, y + 0.5 - my);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) access.set(o.id, { tile: best, tiles: [best] });
  }
  park._net = { rev: park.rev, w, h, ok, tiles, gate: ok[gate] ? gate : -1, access, byKind, fields: new Map(), views: new Map() };
  return park._net;
}

// Distance (in tiles, along the trail) to the nearest source; -1 where unreachable.
function bfs(net, sources) {
  const { w, h, ok } = net, dist = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h);
  let head = 0, tail = 0;
  for (const s of sources) if (s >= 0 && ok[s] && dist[s] < 0) { dist[s] = 0; q[tail++] = s; }
  while (head < tail) {
    const i = q[head++], x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (!ok[j] || dist[j] >= 0) continue;
      dist[j] = dist[i] + 1; q[tail++] = j;
    }
  }
  return dist;
}
// 'gate', a building kind ('kiosk', 'toilets', 'bench', 'deck'...), or 'tile:<i>'
export function field(net, key) {
  let f = net.fields.get(key);
  if (f) return f;
  let src;
  if (key === 'gate') src = [net.gate];
  else if (key.startsWith('tile:')) src = [+key.slice(5)];
  else src = (net.byKind[key] || []).flatMap((id) => net.access.get(id)?.tiles || []);
  f = bfs(net, src);
  if (net.fields.size > 40) for (const k of net.fields.keys()) if (k.startsWith('tile:')) { net.fields.delete(k); break; }
  net.fields.set(key, f);
  return f;
}
export const neighbours = (net, i) => {
  const x = i % net.w, y = (i / net.w) | 0, out = [];
  for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < net.w && ny < net.h && net.ok[ny * net.w + nx]) out.push(ny * net.w + nx); }
  return out;
};
// the next tile down a field from i (ties broken by r), or -1 if there is none
export function downhill(net, f, i, r) {
  if (f[i] <= 0) return -1;
  const opts = neighbours(net, i).filter((j) => f[j] >= 0 && f[j] < f[i]);
  return opts.length ? opts[(r() * opts.length) | 0] : -1;
}
// the trail tile nearest a world point (straight-line), for leaving the trail
export function nearestTrail(net, wx, wy) {
  let best = -1, bd = 1e18;
  for (const i of net.tiles) {
    if (net.ok[i] === 2) continue;
    const c = center(i % net.w, (i / net.w) | 0), d = (c.x - wx) ** 2 + (c.y - wy) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
export const tileCentre = (net, i) => center(i % net.w, (i / net.w) | 0);

// Move a person towards the middle of tile `p.tn` (on their lane), or
// towards `p.goal` off the trail. Returns true on arrival.
export function stepWalk(p, dt, speed, net) {
  let tx, ty;
  if (p.goal) { tx = p.goal.x; ty = p.goal.y; }
  else {
    if (p.tn < 0) return true;
    const c = tileCentre(net, p.tn);
    // keep to a lane either side of the trail's middle line
    tx = c.x + p.lane * 0.6; ty = c.y + p.lane * 0.45;
  }
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  const step = speed * dt;
  if (Math.abs(dx) > 1.5) p.face = dx > 0 ? 1 : -1;
  if (d <= step) { p.x = tx; p.y = ty; p.speed = speed; return true; }
  p.x += (dx / d) * step; p.y += (dy / d) * step; p.speed = speed;
  p.gait = ((p.gait || 0) + step / 14) % 1;
  return false;
}
export const tileAt = (net, x, y) => { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return tx >= 0 && ty >= 0 && tx < net.w && ty < net.h ? ty * net.w + tx : -1; };
