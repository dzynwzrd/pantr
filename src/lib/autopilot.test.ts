// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { autoStatus, nextSend, whenLabel, type Autopilot } from './autopilot.ts';
import type { Haul } from './haul.ts';

// Tuesday 15 Dec 2026, 3pm local.
const tue = new Date(2026, 11, 15, 15, 0);

test('nextSend finds the next send day at 9am', () => {
  const thu = nextSend(4, tue);
  assert.equal(thu.getDay(), 4);
  assert.equal(thu.getDate(), 17);
  assert.equal(thu.getHours(), 9);
  // Same weekday but already past 9am: a week later.
  assert.equal(nextSend(2, tue).getDate(), 22);
  // Same weekday before 9am: today.
  assert.equal(nextSend(2, new Date(2026, 11, 15, 8, 0)).getDate(), 15);
});

test('whenLabel reads like a person would say it', () => {
  assert.equal(whenLabel(new Date(2026, 11, 16, 9), tue), 'tomorrow at 9am');
  assert.equal(whenLabel(new Date(2026, 11, 17, 9), tue), 'Thursday at 9am');
  assert.equal(whenLabel(new Date(2026, 11, 22, 9), tue), 'next Tuesday at 9am');
});

test('autoStatus asks first when outside the rules', () => {
  const auto: Autopilot = { on: true, day: 4, cap: 60 };
  const haul = { total: 24, retailer: { id: 'kroger' } } as Haul;
  assert.equal(autoStatus(auto, haul, ['kroger']), 'scheduled');
  assert.equal(autoStatus(auto, { ...haul, total: 75 }, ['kroger']), 'overCap');
  assert.equal(autoStatus(auto, haul, []), 'needsStore');
  assert.equal(autoStatus({ ...auto, on: false }, haul, ['kroger']), 'off');
  assert.equal(autoStatus(auto, null, ['kroger']), 'off');
});
