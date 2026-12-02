// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { intervalLabel, predict, runOutLabel } from './predict.ts';
import type { PantryItem } from './types.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-01T12:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY).toISOString();

function item(purchases: string[], aiRestockDays = 9): PantryItem {
  return {
    id: 'x',
    name: 'Bananas',
    quantity: '6 ct',
    category: 'perishable',
    purchases,
    aiRestockDays,
    store: null,
  };
}

test('one purchase falls back to the AI estimate', () => {
  const p = predict(item([daysAgo(0)], 9), NOW);
  assert.equal(p.source, 'estimate');
  assert.equal(p.intervalDays, 9);
  assert.equal(p.daysLeft, 9);
});

test('steady purchases learn the gap between them', () => {
  const p = predict(item([daysAgo(18), daysAgo(12), daysAgo(6), daysAgo(0)], 20), NOW);
  assert.equal(p.source, 'learned');
  assert.equal(p.intervalDays, 6);
  assert.equal(p.basedOn, 4);
  assert.equal(p.daysLeft, 6);
});

test('recent gaps weigh more than old ones', () => {
  // gaps: 10 days, then 4 days -> weighted (10*1 + 4*2) / 3 = 6
  const p = predict(item([daysAgo(14), daysAgo(4), daysAgo(0)]), NOW);
  assert.equal(p.intervalDays, 6);
});

test('purchase order does not matter', () => {
  const a = predict(item([daysAgo(0), daysAgo(12), daysAgo(6)]), NOW);
  const b = predict(item([daysAgo(12), daysAgo(6), daysAgo(0)]), NOW);
  assert.equal(a.intervalDays, b.intervalDays);
});

test('same-day duplicate purchases never give a zero interval', () => {
  const p = predict(item([daysAgo(0), daysAgo(0)]), NOW);
  assert.ok(p.intervalDays >= 1);
});

test('overdue items report negative days left', () => {
  const p = predict(item([daysAgo(10)], 4), NOW);
  assert.equal(p.daysLeft, -6);
  assert.equal(runOutLabel(p), 'Ran out 6 days ago');
});

test('labels read naturally', () => {
  assert.equal(intervalLabel(6), '6 days');
  assert.equal(intervalLabel(21), '3 wks');
  assert.equal(runOutLabel(predict(item([daysAgo(0)], 1), NOW)), 'Runs out tomorrow');
  assert.equal(runOutLabel(predict(item([daysAgo(0)], 10), NOW)), 'Runs out in 10 days');
  assert.equal(runOutLabel(predict(item([daysAgo(0)], 28), NOW)), 'Runs out in 4 wks');
});
