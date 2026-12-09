/**
 * Stores PanTree can send a restock cart to.
 *
 * What's real today:
 * - Instacart: public Developer Platform. We POST the list and get back a link to a
 *   shopping-list page where the user picks a store and checks out. Export only.
 * - Kroger (and its banners): public Cart API. Adds UPCs to the signed-in shopper's
 *   cart over OAuth. No checkout endpoint, so checkout stays in Kroger's app.
 * - Target, Walmart: no public cart API. These need a retail partnership; in the
 *   demo they're mocked so the flow can be shown end to end.
 *
 * Every connection is mocked in this build. Nothing leaves the phone.
 */
export type RetailerId = 'instacart' | 'kroger' | 'target' | 'walmart';

export type Retailer = {
  id: RetailerId;
  name: string;
  /** Two-letter monogram for the tile (we don't ship store logos). */
  mono: string;
  /** One line under the name on Profile. */
  blurb: string;
  /** Button label once connected. */
  send: string;
};

export const RETAILERS: Retailer[] = [
  {
    id: 'instacart',
    name: 'Instacart',
    mono: 'IC',
    blurb: 'Any store near you. You pick at checkout.',
    send: 'Export to Instacart',
  },
  {
    id: 'kroger',
    name: 'Kroger',
    mono: 'KR',
    blurb: 'Also Ralphs, Fred Meyer, King Soopers and more.',
    send: 'Send to Kroger Cart',
  },
  {
    id: 'target',
    name: 'Target',
    mono: 'TG',
    blurb: 'Pickup, drive up or delivery.',
    send: 'Send to Target Cart',
  },
  {
    id: 'walmart',
    name: 'Walmart',
    mono: 'WM',
    blurb: 'Pickup or delivery.',
    send: 'Send to Walmart Cart',
  },
];

export const retailer = (id: RetailerId) => RETAILERS.find((r) => r.id === id)!;

const KROGER_BANNERS = [
  'kroger',
  'ralphs',
  'fred meyer',
  "fry's",
  'king soopers',
  'harris teeter',
  "smith's",
  'qfc',
  "mariano's",
  'dillons',
];

/** Which retailer a receipt's store name sends to. Anything we can't send to directly goes via Instacart. */
export function retailerFor(store: string): Retailer {
  const s = store.toLowerCase();
  if (KROGER_BANNERS.some((b) => s.includes(b))) return retailer('kroger');
  if (s.includes('target')) return retailer('target');
  if (s.includes('walmart')) return retailer('walmart');
  return retailer('instacart');
}
