import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Card, Pill, Segmented, T } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { intervalLabel } from '@/lib/predict';
import { CATEGORY_LABEL, type Category, type ParsedItem } from '@/lib/types';

const CATEGORY_OPTIONS = (Object.keys(CATEGORY_LABEL) as Category[]).map((value) => ({
  value,
  label: CATEGORY_LABEL[value],
}));

/** One parsed receipt line: name, amount, correctable tag, restock estimate, flags. */
export function ItemCard({
  item,
  index,
  conflicts,
  onCategory,
}: {
  item: ParsedItem;
  index: number;
  conflicts: string[];
  onCategory: (c: Category) => void;
}) {
  const review = item.confidence === 'low';
  return (
    <Animated.View entering={FadeInDown.duration(320).delay(index * 40)}>
      <Card style={[review && styles.review, conflicts.length > 0 && styles.conflict]}>
        {review && <Pill tone="warn">⚠ Review needed</Pill>}
        {conflicts.length > 0 && <Pill tone="warn">⚠ Conflicts: {conflicts.join(', ')}</Pill>}
        <View style={styles.row}>
          <T variant="label" style={styles.name}>
            {item.name}
            {review ? '?' : ''}
          </T>
          <T variant="small">{item.quantity}</T>
        </View>
        {review && <T variant="small">Read as “{item.rawText}”</T>}
        <Segmented
          options={CATEGORY_OPTIONS}
          value={item.category}
          onChange={onCategory}
          activeColor={Colors.accent}
        />
        <View style={styles.row}>
          <Pill tone="fill">Restock in {intervalLabel(item.restockDays)}</Pill>
          {item.price != null && <T variant="small">${item.price.toFixed(2)}</T>}
        </View>
      </Card>
    </Animated.View>
  );
}

/** Placeholder card shown while the AI is still reading. */
export function SkeletonCard({ dim }: { dim?: boolean }) {
  return (
    <View style={[styles.skeleton, dim && { opacity: 0.5 }]}>
      <View style={[styles.bar, { width: '55%', height: 18 }]} />
      <View style={[styles.bar, { width: '100%', height: 30, borderRadius: 999 }]} />
      <View style={[styles.bar, { width: '40%', height: 22, borderRadius: 999 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { flex: 1 },
  review: { borderColor: Colors.warnBorder, backgroundColor: '#FFFDF7' },
  conflict: { borderColor: Colors.warnBorder },
  skeleton: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(23,24,27,0.06)',
    backgroundColor: 'rgba(23,24,27,0.03)',
    padding: 16,
    gap: 12,
  },
  bar: { backgroundColor: 'rgba(23,24,27,0.08)', borderRadius: 8 },
});
