// The garden behind the menus: a plot playing itself, quietly, under a tint.
import { V, hexA } from './gfx.js';
import { PLOTS, HELPER_ORDER, FIELD_W, FIELD_H, SEASONS } from './data.js';
import * as R from './rules.js';
import { S, drawScene, layout } from './world.js';
import { weatherStep } from './scenery.js';

let demo = null, k = 0, acc = 0;
function newDemo() {
  const plot = PLOTS[k++ % PLOTS.length];
  demo = R.newGame({ plot: plot.id, seed: 7 + k, unlocked: HELPER_ORDER });
  demo.compost = 9999;
  demo.spots.forEach((s, i) => { if (i % 2 === 0) { R.place(demo, i, HELPER_ORDER[(i / 2) % HELPER_ORDER.length]); if (i % 4 === 0) R.upgrade(demo, i); } });
  demo.compost = 0;
}
export function drawMenu(dt) {
  if (!demo || demo.over || demo.t > 70) newDemo();
  V.t += dt; acc += dt;
  while (acc >= 1 / 60) { if (demo.phase === 'prep') R.callWave(demo); R.step(demo); demo.events.length = 0; acc -= 1 / 60; }
  weatherStep(dt, SEASONS[demo.plot.season], FIELD_W, FIELD_H, demo.plot.rain);
  const keep = S.G, keepSel = S.sel; S.G = demo; S.sel = null; layout();
  drawScene({ menu: true });
  S.G = keep; S.sel = keepSel;
  const c = V.ctx, g = c.createLinearGradient(0, 0, 0, V.H);
  g.addColorStop(0, hexA('#1e3a14', 0.55)); g.addColorStop(0.5, hexA('#1e3a14', 0.25)); g.addColorStop(1, hexA('#1e3a14', 0.6));
  c.fillStyle = g; c.fillRect(0, 0, 360, V.H);
}
