import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Clock, TriangleAlert } from 'lucide-react-native';

import { CategoryPicker } from '@/components/category-picker';
import { Card, Pill, T } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { intervalLabel } from '@/lib/predict';
import type { Category, ParsedItem } from '@/lib/types';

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
      <Card style={styles.card}>
        {review && (
          <Pill tone="warn" icon={TriangleAlert}>
            Review needed
          </Pill>
        )}
        {conflicts.length > 0 && (
          <Pill tone="danger" icon={TriangleAlert}>
            Conflicts: {conflicts.join(', ')}
          </Pill>
        )}
        <View style={{ gap: 4 }}>
          <View style={styles.row}>
            <T variant="label" style={styles.name}>
              {item.name}
              {review ? '?' : ''}
            </T>
            <T variant="small">{item.quantity}</T>
          </View>
          {review && <T variant="small">Read as “{item.rawText}”</T>}
        </View>
        <View style={styles.spacer} />
        {/* The AI's category is a chip: only opened when it got it wrong. */}
        <CategoryPicker
          value={item.category}
          onChange={onCategory}
          trailing={
            <>
              <Pill tone="neutral" icon={Clock}>
                Restock in {intervalLabel(item.restockDays)}
              </Pill>
              {item.price != null && <T style={styles.price}>${item.price.toFixed(2)}</T>}
            </>
          }
        />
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
  name: { flex: 1, fontFamily: Fonts.displaySemi, fontSize: 24, lineHeight: 29, letterSpacing: -0.3 },
  // Roomy cards: the name on top, then the chips with a bold price anchoring the bottom right.
  card: { padding: 20, gap: 14 },
  spacer: { height: 10 },
  price: { marginLeft: 'auto', fontFamily: Fonts.extrabold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3, color: Colors.ink, fontVariant: ['tabular-nums'] },
  // Warm tint instead of a border, so flagged cards still stand out.
  skeleton: {
    borderRadius: 20,
    backgroundColor: 'rgba(13,13,13,0.03)',
    padding: 16,
    gap: 12,
  },
  bar: { backgroundColor: 'rgba(13,13,13,0.08)', borderRadius: 8 },
});
