import { test } from 'node:test';
import assert from 'node:assert';
import { computeExposure, isHQCause, CAUSE_CODES } from '../src/campaign.js';
import { daysBetween } from '../src/store.js';

test('экспозиция: подтверждённая точка = 0', () => {
  const c = { deadline: '2026-12-01', upliftLow: 100, upliftHigh: 200 };
  assert.deepEqual(computeExposure(c, { status: 'verified' }), { days: 0, low: 0, high: 0 });
});
test('экспозиция: дни просрочки × эффект, диапазон от–до', () => {
  const c = { deadline: '2026-12-01', upliftLow: 100, upliftHigh: 200 };
  assert.deepEqual(computeExposure(c, { status: 'assigned' }, new Date('2026-12-04T12:00:00Z')), { days: 3, low: 300, high: 600 });
});
test('экспозиция: без просрочки отрицательных дней нет', () => {
  const c = { deadline: '2026-12-10', upliftLow: 100, upliftHigh: 200 };
  assert.deepEqual(computeExposure(c, { status: 'assigned' }, new Date('2026-12-04T12:00:00Z')), { days: 0, low: 0, high: 0 });
});
test('причины: маршрутизация ЦО vs точка', () => {
  assert.equal(isHQCause('pos_not_updated'), true);
  assert.equal(isHQCause('no_materials'), true);
  assert.equal(isHQCause('store_overload'), false);
  assert.equal(isHQCause('unknown_code'), false);
});
test('все коды причин имеют подпись', () => {
  for (const [, v] of Object.entries(CAUSE_CODES)) assert.ok(v.label.length > 3);
});
test('daysBetween: граничные случаи', () => {
  assert.equal(daysBetween('2026-12-01T00:00:00Z', new Date('2026-12-02T00:00:00Z')), 1);
  assert.equal(daysBetween('2026-12-02T00:00:00Z', new Date('2026-12-01T00:00:00Z')), 0);
});
