// A headless driver for Safari Rescue's rescue missions (mission.js), used
// by the bot and the tests: `autopilot(m)` returns the stick and buttons a
// steady player would use this step; `idle` does nothing at all.
import { WINCH, TRACK, freshness, inRange } from '../games/safari-rescue/js/mission.js';

const toward = (j, x, y, k = 1) => { const dx = x - j.x, dy = y - j.y, d = Math.hypot(dx, dy) || 1; return { x: (dx / d) * k, y: (dy / d) * k, d }; };
export const idle = () => ({ x: 0, y: 0, act: false, press: false });

export function autopilot(m) {
  const j = m.jeep;
  if (m.type === 'fire') {
    const live = m.beasts.filter((a) => !a.safe && !a.lost);
    const frozen = live.find((a) => a.frozen);
    if (frozen) {
      const t = toward(j, frozen.x - 60, frozen.y, 1);
      return t.d < 30 ? idle() : { x: t.x, y: t.y, act: false, press: false };
    }
    const moving = live.filter((a) => !a.frozen);
    if (!moving.length) return idle();
    const cx = moving.reduce((s, a) => s + a.x, 0) / moving.length, cy = moving.reduce((s, a) => s + a.y, 0) / moving.length;
    const gx = m.thorn.x + 60, gy = (m.thorn.gap[0] + m.thorn.gap[1]) / 2;
    // like a sheepdog: gather a straggler back to the group, else drive the group
    const far = moving.reduce((b, a) => (Math.hypot(a.x - cx, a.y - cy) > Math.hypot(b.x - cx, b.y - cy) ? a : b), moving[0]);
    const spread = Math.hypot(far.x - cx, far.y - cy);
    const [ox, oy, tx, ty] = spread > 110 ? [far.x, far.y, cx, cy] : [cx, cy, gx, gy];
    const dx = tx - ox, dy = ty - oy, dd = Math.hypot(dx, dy) || 1, ux = dx / dd, uy = dy / dd;
    const back = spread > 110 ? 90 : 150;
    const bx = ox - ux * back, by = oy - uy * back;
    const rel = (j.x - ox) * ux + (j.y - oy) * uy; // > 0: we are on the wrong side
    if (rel > -40) {
      const px = -uy, py = ux, side = (j.x - ox) * px + (j.y - oy) * py >= 0 ? 1 : -1;
      const t = toward(j, ox + px * side * 200 - ux * 100, oy + py * side * 200 - uy * 100, 1);
      return { x: t.x, y: t.y, act: false, press: false };
    }
    const t = toward(j, bx, by, 1);
    if (t.d > 40) return { x: t.x, y: t.y, act: false, press: false };
    return { x: ux * 0.45, y: uy * 0.45, act: false, press: false };
  }
  if (m.type === 'mud') {
    if (m.stage === 'drive') { const t = toward(j, m.ring.x, m.ring.y, 1); return t.d < 14 ? idle() : { x: t.x * Math.min(1, t.d / 80), y: t.y * Math.min(1, t.d / 80), act: false, press: false }; }
    const w = m.winch, calm = !(w.warn > 0 || w.surge > 0);
    return { x: 0, y: 0, act: calm && w.T < WINCH.green[1] - 0.12, press: false };
  }
  // track: follow the freshest sign ahead, then stop in range and dart
  const a = m.animal;
  if (!a.hidden) {
    const d = Math.hypot(j.x - a.x, j.y - a.y), mid = (TRACK.range[0] + TRACK.range[1]) / 2;
    if (inRange(m) && j.speed < 20) return { x: 0, y: 0, act: false, press: m.actCd <= 0 && !a.sedated && !m.flying.some((f) => !f.done) };
    if (Math.abs(d - mid) < 50) return idle();
    const t = toward(j, a.x, a.y, d > mid ? 0.7 : -0.7);
    return { x: t.x, y: t.y, act: false, press: false };
  }
  const next = m.signs.find((s) => !s.reached && freshness(m, s) > 0);
  if (!next) { const e = m.path[m.path.length - 1]; const t = toward(j, e.x, e.y); return { x: t.x, y: t.y, act: false, press: false }; }
  const t = toward(j, next.x, next.y, 0.9);
  if (t.d < 40) next.reached = true;
  return { x: t.x, y: t.y, act: false, press: false };
}
