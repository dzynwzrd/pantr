import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { CATEGORY_ICONS } from '@/components/category-icons';
import { STROKE } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { CATEGORY_LABEL, type Category } from '@/lib/types';

const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

/**
 * The category the AI picked, as a small chip. Tapping it opens the other
 * options right below, so it's only something you touch when the AI got it wrong.
 * Renders the chip and, when open, the menu: put it where both can sit in a column.
 */
export function CategoryPicker({
  value,
  onChange,
  trailing,
}: {
  value: Category;
  onChange: (c: Category) => void;
  /** Anything that sits on the same line as the chip (restock pill, price). */
  trailing?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const Icon = CATEGORY_ICONS[value];

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Category: ${CATEGORY_LABEL[value]}. Change`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((o) => !o)}
          hitSlop={6}
          style={({ pressed }) => [styles.chip, open && styles.chipOpen, pressed && { opacity: 0.7 }]}>
          <Icon size={14} strokeWidth={STROKE} color={open ? Colors.onPrimary : Colors.ink} />
          <Text style={[styles.chipText, open && { color: Colors.onPrimary }]}>{CATEGORY_LABEL[value]}</Text>
          <ChevronDown
            size={14}
            strokeWidth={2}
            color={open ? Colors.onPrimary : Colors.inkMuted}
            style={open ? { transform: [{ rotate: '180deg' }] } : undefined}
          />
        </Pressable>
        {trailing}
      </View>

      {open && (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={styles.menu}>
          {CATEGORIES.map((c) => {
            const OptIcon = CATEGORY_ICONS[c];
            const on = c === value;
            return (
              <Pressable
                key={c}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  setOpen(false);
                  if (!on) onChange(c);
                }}
                style={({ pressed }) => [styles.option, pressed && { backgroundColor: Colors.fill }]}>
                <OptIcon size={18} strokeWidth={STROKE} color={Colors.ink} />
                <Text style={[styles.optionText, on && { fontFamily: Fonts.bold }]}>{CATEGORY_LABEL[c]}</Text>
                {on && <Check size={18} strokeWidth={2} color={Colors.ink} />}
              </Pressable>
            );
          })}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
  },
  chipOpen: { backgroundColor: Colors.primary },
  chipText: { fontFamily: Fonts.bold, fontSize: 12, lineHeight: 16, color: Colors.ink },
  menu: {
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    boxShadow: '0 0 0 1px rgba(13,13,13,0.08)',
    padding: 4,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 10,
  },
  optionText: { flex: 1, fontFamily: Fonts.medium, fontSize: 15, color: Colors.ink },
});
