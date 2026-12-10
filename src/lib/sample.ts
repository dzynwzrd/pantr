import type { SavingsEntry } from './haul';
import type { ParseResult } from './types';

/**
 * A canned result for the "Try a sample receipt" button, so the demo works
 * with no API key or no internet. Matches the receipt in the critique deck.
 */
export const SAMPLE_RECEIPT: ParseResult = {
  store: 'Kroger',
  items: [
    {
      name: 'Organic Bananas',
      rawText: 'ORG BANANAS',
      quantity: '6 ct',
      category: 'perishable',
      restockDays: 6,
      confidence: 'high',
      price: 1.29,
    },
    {
      name: 'Greek Yogurt',
      rawText: 'GREEK YOG',
      quantity: '32 oz',
      category: 'perishable',
      restockDays: 9,
      confidence: 'high',
      price: 5.49,
    },
    {
      name: 'Unexpected Cheddar',
      rawText: 'UNEXP CHED',
      quantity: '7 oz',
      category: 'perishable',
      restockDays: 14,
      confidence: 'low',
      price: 4.29,
    },
    {
      name: 'Paper Towels',
      rawText: 'PAPER TWL',
      quantity: '6 roll',
      category: 'household',
      restockDays: 21,
      confidence: 'high',
      price: 3.99,
    },
    {
      name: 'Dish Soap',
      rawText: 'DISH SOAP',
      quantity: '1',
      category: 'perishable', // deliberately wrong, to demo the correction toggle
      restockDays: 10,
      confidence: 'high',
      price: 2.99,
    },
    {
      name: 'Trail Mix',
      rawText: 'TRAIL MIX SWT SAV',
      quantity: '16 oz',
      category: 'pantry',
      restockDays: 12,
      confidence: 'high',
      price: 5.99,
      conflicts: ['Nut allergy'],
    },
  ],
};

/** Days ago each sample item was previously bought, so predictions look learned. */
export const SAMPLE_HISTORY: Record<string, number[]> = {
  // Gaps of 7, 7, 4, 4 days: bananas are going faster lately, which Home points out.
  'Organic Bananas': [22, 15, 8, 4],
  'Greek Yogurt': [16, 8],
};

const ago = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

/** Savings from earlier in the month, so the savings card isn't empty in the demo. */
export function sampleSavings(): SavingsEntry[] {
  return [
    { at: ago(8), kind: 'store', amount: 3.6, label: 'Eggs at Kroger', detail: 'Instead of Target, 3 times' },
    {
      at: ago(7),
      kind: 'waste',
      amount: 3.49,
      label: 'Spinach, used in time',
      detail: 'You cooked it before it turned',
    },
    { at: ago(5), kind: 'store', amount: 6.1, label: 'Paper towels at Walmart', detail: 'Bulk pack, same brand' },
    {
      at: ago(4),
      kind: 'waste',
      amount: 5.29,
      label: 'Skipped extra yogurt',
      detail: 'You still had a tub, so we left it off',
    },
    { at: ago(2), kind: 'store', amount: 4.8, label: 'Bananas at Kroger', detail: 'Instead of Target, 4 times' },
  ];
}
