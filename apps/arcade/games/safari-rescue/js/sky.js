// The sky over the park: the clock, the season, each day's weather, and
// what they do (heat for the animals, light, shadows, rain, cloud, wind).
// Pure: everything follows from the sim time and the park's seed.
import { DAY_SECONDS, SEASON_DAYS, START_TOD, SEASONS } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash(n) { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

// Weather kinds per season, with how likely each is.
export const WEATHER = {
  clear:  { name: 'Clear',        heat: 1.0,  cloud: 0.05, rain: 0,   wind: 0.3 },
  hot:    { name: 'Scorching',    heat: 1.18, cloud: 0,    rain: 0,   wind: 0.15, shimmer: true },
  windy:  { name: 'Dusty wind',   heat: 0.9,  cloud: 0.15, rain: 0,   wind: 1 },
  cloudy: { name: 'Overcast',     heat: 0.7,  cloud: 0.6,  rain: 0,   wind: 0.5 },
  showers:{ name: 'Showers',      heat: 0.75, cloud: 0.55, rain: 0.5, wind: 0.5 },
  storm:  { name: 'Thunderstorm', heat: 0.8,  cloud: 0.85, rain: 1,   wind: 0.9 },
};
const ODDS = {
  dry: [['clear', 4], ['hot', 3], ['windy', 2], ['cloudy', 1]],
  wet: [['showers', 4], ['storm', 2], ['cloudy', 2], ['clear', 2]],
};

export function clock(time) {
  const c = time / DAY_SECONDS + START_TOD;
  const day = Math.floor(c) + 1, tod = c - Math.floor(c);
  const season = Math.floor((day - 1) / SEASON_DAYS);
  return { day, tod, season, wet: season % 2 === 1, dayOfSeason: ((day - 1) % SEASON_DAYS) + 1 };
}

export function weatherFor(seed, day, wet) {
  const list = ODDS[wet ? 'wet' : 'dry'];
  const total = list.reduce((s, [, w]) => s + w, 0);
  let r = hash(seed * 7919 + day * 104729) * total;
  for (const [k, w] of list) { r -= w; if (r < 0) return k; }
  return list[0][0];
}

// Everything the sim and the drawing need at time t.
export function skyAt(time, seed = 1) {
  const c = clock(time);
  const kind = weatherFor(seed, c.day, c.wet), W = WEATHER[kind];
  const tod = c.tod;
  // the sun is up from 6am to 6pm (tod 0.25..0.75)
  const sunAng = clamp((tod - 0.25) / 0.5, 0, 1) * Math.PI;
  const up = tod > 0.25 && tod < 0.75 ? Math.sin(sunAng) : 0;
  const night = 1 - smooth(0.2, 0.29, tod) + smooth(0.71, 0.8, tod);
  // rain comes in the afternoon on wet days (storms build, then break), a
  // morning shower otherwise
  let rain = 0;
  if (W.rain) {
    const start = kind === 'storm' ? 0.56 : 0.36 + hash(seed + c.day * 31) * 0.3, len = kind === 'storm' ? 0.16 : 0.1;
    rain = W.rain * smooth(start, start + 0.02, tod) * (1 - smooth(start + len, start + len + 0.03, tod));
  }
  const cloud = clamp(W.cloud * (W.rain ? 0.6 + rain * 0.6 : 1), 0, 1);
  const heat = clamp(Math.pow(up, 1.3) * W.heat * (c.wet ? 0.78 : 1) * (1 - cloud * 0.45) * (1 - rain * 0.6), 0, 1.2);
  // shadows fall away from the sun: west in the morning, east in the evening
  const sun = { x: -Math.cos(sunAng), len: 5 + 13 * (1 - up), alpha: (0.24 * (1 - cloud * 0.6)) * (1 - night) + 0.06 * night };
  // the light over everything (multiplied in): warm at dawn and dusk, blue at night
  const dusk = Math.max(smooth(0.2, 0.26, tod) * (1 - smooth(0.27, 0.33, tod)), smooth(0.67, 0.73, tod) * (1 - smooth(0.74, 0.8, tod)));
  const light = mixRgb(mixRgb([255, 255, 255], [255, 196, 150], dusk * 0.9), [92, 104, 168], night);
  const grey = cloud * 0.22 + rain * 0.12;
  const tint = mixRgb(light, [light[0] * 0.8, light[1] * 0.83, light[2] * 0.9], clamp(grey / 0.3, 0, 1));
  // the wet season greens the grass up over its first days
  const green = c.season === 0 ? 0 : c.wet ? smooth(0, 3, c.dayOfSeason - 1 + tod) : 1 - smooth(0, 4, c.dayOfSeason - 1 + tod);
  // the season's events (phase 5): the dry season's drought deepens over
  // its middle days (hardest the first year); a migration passes in the wet
  const D = SEASONS.drought, M = SEASONS.migration, ds = c.dayOfSeason - 1 + tod;
  const drought = c.wet ? 0 : smooth(D.from - 1, D.to - 1, ds) * D.peak[c.season === 0 ? 0 : 1];
  const migration = c.wet && c.dayOfSeason >= M.from && c.dayOfSeason <= M.to;
  return {
    ...c, kind, name: W.name, drought, migration, heat, night, rain, cloud, wind: W.wind, shimmer: !!W.shimmer && up > 0.6,
    sun, light: tint.map(Math.round), dusk, green: clamp(green, 0, 1), up,
    seasonName: c.wet ? 'Wet season' : 'Dry season',
    hour: (tod * 24),
  };
}

function mixRgb(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

export function timeLabel(sky) {
  const h = Math.floor(sky.hour), m = Math.floor((sky.hour - h) * 60 / 15) * 15;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
