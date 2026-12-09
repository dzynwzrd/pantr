import type { ImageSourcePropType } from 'react-native';

import type { RetailerId } from './retailers';

/**
 * Official store logos, from each brand's own brand kit (see assets/retailers/README.md).
 * React Native needs static requires, so uncomment a line once its file is in place.
 */
export const RETAILER_LOGOS: Partial<Record<RetailerId, ImageSourcePropType>> = {
  // instacart: require('../../assets/retailers/instacart.png'),
  // kroger: require('../../assets/retailers/kroger.png'),
  // walmart: require('../../assets/retailers/walmart.png'),
};
