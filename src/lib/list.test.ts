// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseList, SAMPLE_LIST, splitList } from './list.ts';
import type { PantryItem } from './types.ts';

const item = (id: string, name: string): PantryItem => ({
  id,
  name,
  quantity: '1',
  category: 'perishable',
  purchases: ['2026-12-01T12:00:00Z'],
  aiRestockDays: 7,
});
const PANTRY = [
  item('a', 'Organic Bananas'),
  item('b', 'Greek Yogurt'),
  item('c', 'Paper Towels'),
  item('d', 'Trail Mix'),
];

test('splits lines and commas, keeps commas inside parentheses, drops bullets', () => {
  assert.deepEqual(splitList('- eggs, milk (oat, cold)\n• bread\n[ ] foil'), [
    'eggs',
    'milk (oat, cold)',
    'bread',
    'foil',
  ]);
});

test('the sample note sorts into every group', () => {
  const r = parseList(SAMPLE_LIST, PANTRY, ['Nut allergy'], new Set(['c']));
  assert.deepEqual(
    r.matched.map((m) => m.item.name),
    ['Organic Bananas', 'Greek Yogurt'],
  );
  assert.deepEqual(r.already, ['Paper Towels']);
  assert.deepEqual(
    r.fresh.map((f) => f.name),
    ['Oat Milk', 'Eggs'],
  );
  assert.deepEqual(
    r.unsure.map((u) => [u.line, u.reason]),
    [
      ['stuff for tacos', 'vague'],
      ['almond butter', 'conflict'],
    ],
  );
  assert.deepEqual(r.skipped, ['call mom', 'pick up dry cleaning']);
});

test('no conflict when the preference is off', () => {
  const r = parseList('almond butter', PANTRY, [], new Set());
  assert.equal(r.fresh[0].name, 'Almond Butter');
});
