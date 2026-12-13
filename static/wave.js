/**
 * Places locations on the rollout wave. Accepted proofs sit inside the reach line, one ring per day of
 * acceptance; proofs to review sit on the line; blocked and silent locations stay outside.
 */
export const WAVE_SIZE = 480;
export const REACH_RADIUS = 172;
const OUTSIDE_RADIUS = 212;
const RINGS = { 1: [112], 2: [84, 136], 3: [64, 104, 144] };

export function waveKind(p) {
  if (p.status === 'verified' || p.status === 'reaudit_passed') return 'done';
  if (p.status === 'reaudit_pending') return 'recheck';
  if (p.status === 'rejected' || p.status === 'reaudit_failed') return 'blocked';
  if (p.status === 'submitted') return p.causeCode ? 'blocked' : 'review';
  return 'silent';
}

const dotRadius = (n) => (n <= 40 ? 9 : n <= 100 ? 6 : n <= 250 ? 4 : 3);

function place(items, radius, r, turn) {
  if (!items.length) return [];
  const perRow = Math.max(1, Math.floor((2 * Math.PI * radius) / (2 * r + 3)));
  const rows = Math.ceil(items.length / perRow);
  const inRow = Math.ceil(items.length / rows);
  return items.map((item, i) => {
    const row = Math.floor(i / inRow);
    const count = Math.min(inRow, items.length - row * inRow);
    const angle = turn + row * 0.2 + (2 * Math.PI * (i % inRow)) / count;
    const d = radius + (row - (rows - 1) / 2) * (2 * r + 2);
    return { ...item, r, x: Math.round((WAVE_SIZE / 2 + d * Math.cos(angle)) * 10) / 10, y: Math.round((WAVE_SIZE / 2 + d * Math.sin(angle)) * 10) / 10 };
  });
}

export function waveLayout(points) {
  const items = points.map((p) => ({ aKey: p.aKey, kind: waveKind(p), day: String(p.verifiedAt || '').slice(0, 10) }));
  const r = dotRadius(items.length);
  const inside = items.filter((i) => i.kind === 'done' || i.kind === 'recheck');
  // The last three days of acceptance; anything earlier joins the first of them.
  const days = [...new Set(inside.map((i) => i.day))].sort().slice(-3);
  const radii = RINGS[days.length] || [];
  const rings = days.map((day, n) => ({ day, radius: radii[n] }));

  const dots = rings.flatMap(({ day, radius }, n) =>
    place(inside.filter((i) => i.day === day || (n === 0 && i.day < day)), radius, r, -1.2 + n * 0.5));
  dots.push(...place(items.filter((i) => i.kind === 'review'), REACH_RADIUS, r, -0.9));
  const outside = [...items.filter((i) => i.kind === 'blocked'), ...items.filter((i) => i.kind === 'silent')];
  dots.push(...place(outside, OUTSIDE_RADIUS, r, 0.5));
  return { rings, dots };
}
