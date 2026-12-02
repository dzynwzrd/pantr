import { Carrot, Package, SprayCan } from 'lucide-react-native';

import type { IconType } from '@/components/ui';
import type { Category } from '@/lib/types';

export const CATEGORY_ICONS: Record<Category, IconType> = {
  perishable: Carrot,
  pantry: Package,
  household: SprayCan,
};
