export type Category = 'perishable' | 'pantry' | 'household';

export const CATEGORY_LABEL: Record<Category, string> = {
  perishable: 'Perishable',
  pantry: 'Pantry',
  household: 'Household',
};

/** One line item the AI read off a receipt. */
export type ParsedItem = {
  name: string;
  /** Exactly as printed on the receipt, e.g. "UNEXP CHED". */
  rawText: string;
  /** Human-readable amount, e.g. "6 ct", "32 oz". */
  quantity: string;
  category: Category;
  /** The model's first guess at how many days until this runs out. */
  restockDays: number;
  confidence: 'high' | 'low';
  price?: number;
  /** Dietary preferences this item conflicts with, e.g. ["Nut allergy"]. */
  conflicts?: string[];
};

export type ParseResult = {
  store: string | null;
  items: ParsedItem[];
};

/** An item in the pantry, with its purchase history. */
export type PantryItem = {
  id: string;
  name: string;
  quantity: string;
  category: Category;
  /** ISO dates of each purchase, oldest first. */
  purchases: string[];
  /** The AI's estimate, used until there are 2+ purchases to learn from. */
  aiRestockDays: number;
  store: string | null;
  price?: number;
  conflicts?: string[];
  /** Set when the user corrected the category, so a re-scan doesn't undo it. */
  userCorrected?: boolean;
  /**
   * The user's override for the next haul, set by swiping: "added" pulls it in
   * early, "skipped" leaves it out this time. Cleared when the item is bought again.
   */
  haul?: 'added' | 'skipped';
};
