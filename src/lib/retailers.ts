/**
 * Stores PanTree can send a restock cart to.
 *
 * What's real today:
 * - Instacart: public Developer Platform. We POST the list and get back a link to a
 *   shopping-list page where the user picks a store and checks out. Export only.
 * - Kroger (and its banners): public Cart API. Adds UPCs to the signed-in shopper's
 *   cart over OAuth. No checkout endpoint, so checkout stays in Kroger's app.
 * - Walmart: no public cart API. It needs a retail partnership; in the demo it's
 *   mocked so the flow can be shown end to end.
 * - Walgreens (and Duane Reade): public Add to Cart API. We add products and get back
 *   a transfer URL that drops the shopper into checkout on walgreens.com. Launched in
 *   beta in 2017, so confirm a key can still be issued before relying on it.
 *
 * Every connection is mocked in this build. Nothing leaves the phone.
 */
export type RetailerId = 'instacart' | 'kroger' | 'walmart' | 'walgreens';

export type Retailer = {
  id: RetailerId;
  name: string;
  /** Two-letter monogram for the tile (we don't ship store logos). */
  mono: string;
  /** One line under the name on Profile. */
  blurb: string;
  /** Button label once connected. */
  send: string;
  /** Where "Open <store>" goes after sending. */
  cartUrl: string;
};

export const RETAILERS: Retailer[] = [
  {
    id: 'instacart',
    name: 'Instacart',
    mono: 'IC',
    blurb: 'Any store near you. You pick at checkout.',
    send: 'Export to Instacart',
    cartUrl: 'https://www.instacart.com/store',
  },
  {
    id: 'kroger',
    name: 'Kroger',
    mono: 'KR',
    blurb: 'Also Ralphs, Fred Meyer, King Soopers and more.',
    send: 'Send to Kroger Cart',
    cartUrl: 'https://www.kroger.com/cart',
  },
  {
    id: 'walmart',
    name: 'Walmart',
    mono: 'WM',
    blurb: 'Pickup or delivery.',
    send: 'Send to Walmart Cart',
    cartUrl: 'https://www.walmart.com/cart',
  },
  {
    id: 'walgreens',
    name: 'Walgreens',
    mono: 'WG',
    blurb: 'Also Duane Reade.',
    send: 'Send to Walgreens Cart',
    cartUrl: 'https://www.walgreens.com',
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
  if (s.includes('walmart')) return retailer('walmart');
  if (s.includes('walgreens') || s.includes('duane reade')) return retailer('walgreens');
  return retailer('instacart');
}
