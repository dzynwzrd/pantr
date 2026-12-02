import type { ParseResult } from './types';

/**
 * A canned result for the "Try a sample receipt" button, so the demo works
 * with no API key or no internet. Matches the receipt in the critique deck.
 */
export const SAMPLE_RECEIPT: ParseResult = {
  store: "Trader Joe's",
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
  'Organic Bananas': [18, 12, 6],
  'Greek Yogurt': [16, 8],
};
