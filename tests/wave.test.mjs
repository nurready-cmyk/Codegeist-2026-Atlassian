import { test } from 'node:test';
import assert from 'node:assert';
import { waveLayout, REACH_RADIUS, WAVE_SIZE } from '../static/wave.js';

const distance = (d) => Math.hypot(d.x - WAVE_SIZE / 2, d.y - WAVE_SIZE / 2);

test('wave: accepted inside the reach line, blocked and silent outside, every location drawn once', () => {
  const points = [
    { aKey: 'a', status: 'verified', verifiedAt: '2026-12-01T10:00:00Z' },
    { aKey: 'b', status: 'reaudit_passed', verifiedAt: '2026-12-02T10:00:00Z' },
    { aKey: 'c', status: 'submitted' },
    { aKey: 'd', status: 'submitted', causeCode: 'pos_not_updated' },
    { aKey: 'e', status: 'assigned' },
  ];
  const { rings, dots } = waveLayout(points);
  assert.deepEqual(rings.map((r) => r.day), ['2026-12-01', '2026-12-02']);
  assert.equal(dots.length, points.length);
  const by = Object.fromEntries(dots.map((d) => [d.aKey, d]));
  assert.ok(distance(by.a) < distance(by.b) && distance(by.b) < REACH_RADIUS);
  assert.equal(Math.round(distance(by.c)), REACH_RADIUS);
  assert.ok(distance(by.d) > REACH_RADIUS && distance(by.e) > REACH_RADIUS);
  assert.deepEqual([by.c.kind, by.d.kind, by.e.kind], ['review', 'blocked', 'silent']);
});

test('wave: a large network stays inside the picture and keeps old days', () => {
  const points = Array.from({ length: 600 }, (_, i) => ({
    aKey: `p${i}`, status: i % 2 ? 'verified' : 'assigned', verifiedAt: `2026-12-0${(i % 9) + 1}T00:00:00Z`,
  }));
  const { rings, dots } = waveLayout(points);
  assert.equal(rings.length, 3);
  assert.equal(dots.length, 600);
  assert.ok(dots.every((d) => d.x - d.r >= 0 && d.x + d.r <= WAVE_SIZE && d.y - d.r >= 0 && d.y + d.r <= WAVE_SIZE));
});
