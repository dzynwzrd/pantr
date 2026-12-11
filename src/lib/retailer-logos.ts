import type { ImageSourcePropType } from 'react-native';

import type { RetailerId } from './retailers';

/**
 * Official store logos, from each brand's own brand kit (see assets/retailers/README.md).
 * React Native needs static requires, so uncomment a line once its file is in place.
 */
export const RETAILER_LOGOS: Partial<Record<RetailerId, ImageSourcePropType>> = {
  instacart: require('../../assets/retailers/instacart.png'),
  kroger: require('../../assets/retailers/kroger.png'),
  walmart: require('../../assets/retailers/walmart.png'),
  walgreens: require('../../assets/retailers/walgreens.png'),
};

/** Logos that are already a full app-icon square fill the tile edge to edge. */
export const LOGO_FILLS_TILE: Partial<Record<RetailerId, boolean>> = { walmart: true };

/** Wordmarks are too small to read at icon size, so the cart header keeps its store icon for these. */
export const LOGO_IS_WORDMARK: Partial<Record<RetailerId, boolean>> = { kroger: true };
