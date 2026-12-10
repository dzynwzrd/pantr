import { Droplet, Leaf, MilkOff, Nut, WheatOff } from 'lucide-react-native';

import type { IconType } from '@/components/ui';

/** Icon for each dietary preference, shared by onboarding and Account. */
export const PREF_ICONS: Record<string, IconType> = {
  'Nut allergy': Nut,
  'Gluten-free': WheatOff,
  'Dairy-free': MilkOff,
  Vegetarian: Leaf,
  'Low sodium': Droplet,
};
