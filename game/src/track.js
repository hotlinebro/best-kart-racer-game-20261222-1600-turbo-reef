// Turbo Reef Grand Prix — the circuit: a closed spline loop around a lagoon
// island, a dirt shortcut across the lighthouse hairpin, item-box rows and
// boost pads. Pure geometry, no DOM, so the race logic and the tests share it.

export const WORLD = { w: 2800, h: 2000 };
export const ROAD_HALF = 80;          // half the asphalt width, world units
export const LAPS = 3;

// Control points of the racing loop, clockwise from the start straight.
const CONTROL = [
  [650, 1620], [1150, 1620], [1650, 1580], [2050, 1400],
  [2280, 1080], [2130, 770], [2360, 470], [2040, 290],
  [1600, 390], [1240, 255], [900, 425], [610, 295],
  [370, 530], [525, 830], [345, 1130], [475, 1430],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = [];
  const n = CONTROL.length;
  const per = 60;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  const samples = [];
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % pts.length];
    const seg = Math.hypot(nx - x, ny - y);
    samples.push({ x, y, s: length, seg, tx: (nx - x) / (seg || 1), ty: (ny - y) / (seg || 1) });
    length += seg;
  }
  return { samples, length };
}

const built = buildSamples();
export const SAMPLES = built.samples;
export const TRACK_LENGTH = built.length;

// The dirt shortcut: a chord cutting the lighthouse hairpin (control points
// 5..7). Shorter than the asphalt it skips, but dirt caps your top speed.
const SHORTCUT_A = [2130, 770], SHORTCUT_B = [2040, 290];
export const SHORTCUT = (() => {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const bend = Math.sin(t * Math.PI) * -90; // bow toward the lagoon
    pts.push([
      SHORTCUT_A[0] + (SHORTCUT_B[0] - SHORTCUT_A[0]) * t + bend,
      SHORTCUT_A[1] + (SHORTCUT_B[1] - SHORTCUT_A[1]) * t,
    ]);
  }
  return pts;
})();
export const SHORTCUT_HALF = 52;

export function pointAt(s, lateral = 0) {
  const L = TRACK_LENGTH;
  const wrapped = ((s % L) + L) % L;
  // binary search the sample at or before s
  let lo = 0, hi = SAMPLES.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SAMPLES[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = SAMPLES[lo], b = SAMPLES[(lo + 1) % SAMPLES.length];
  const t = a.seg > 0 ? Math.min(1, (wrapped - a.s) / a.seg) : 0;
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  return { x: x - a.ty * lateral, y: y + a.tx * lateral, tx: a.tx, ty: a.ty, angle: Math.atan2(a.ty, a.tx) };
}

// Nearest point on the loop: arc position s, signed lateral offset, distance.
export function nearestOnTrack(x, y) {
  let best = null, bestD2 = Infinity;
  for (let i = 0; i < SAMPLES.length; i++) {
    const p = SAMPLES[i];
    const dx = x - p.x, dy = y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = p; }
  }
  const dx = x - best.x, dy = y - best.y;
  const along = dx * best.tx + dy * best.ty;
  const lateral = -dx * best.ty + dy * best.tx;
  return { s: best.s + along, lateral, dist: Math.sqrt(bestD2), tx: best.tx, ty: best.ty };
}

export function distToShortcut(x, y) {
  let best = Infinity;
  for (const [px, py] of SHORTCUT) {
    const d = Math.hypot(x - px, y - py);
    if (d < best) best = d;
  }
  return best;
}

// Surface under a kart: 'road' | 'dirt' (shortcut) | 'off' (grass/sand).
export function surfaceAt(x, y, trackDist) {
  if (trackDist <= ROAD_HALF) return 'road';
  if (distToShortcut(x, y) <= SHORTCUT_HALF) return 'dirt';
  return 'off';
}

// Item boxes: five rows of three around the lap, so a race always has a
// comeback within reach. Positions are arc fractions of the lap.
export const ITEM_ROWS = [0.07, 0.27, 0.47, 0.67, 0.87];
export function itemBoxSpots() {
  const spots = [];
  for (const f of ITEM_ROWS) {
    for (const lat of [-46, 0, 46]) {
      const p = pointAt(f * TRACK_LENGTH, lat);
      spots.push({ x: p.x, y: p.y, s: f * TRACK_LENGTH });
    }
  }
  return spots;
}

// Boost pads on the racing line, chevron pads that fire a short turbo.
export const BOOST_PADS = [0.17, 0.57, 0.78].map((f) => {
  const p = pointAt(f * TRACK_LENGTH, 0);
  return { x: p.x, y: p.y, s: f * TRACK_LENGTH, angle: p.angle };
});

// Curvature ahead of an arc position, for AI braking and drift hints.
export function curvatureAhead(s, look = 260) {
  const a = pointAt(s), b = pointAt(s + look);
  let d = Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx);
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// Deterministic PRNG so races, decor and tests reproduce from a seed.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
