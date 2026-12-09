import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Clock, TriangleAlert } from 'lucide-react-native';

import { CategoryPicker } from '@/components/category-picker';
import { Card, Pill, T } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { intervalLabel } from '@/lib/predict';
import type { Category, ParsedItem } from '@/lib/types';

/** The ticket stub: a touch warmer than the white card. */
const STUB = '#FAF7EE';
const DASHES = Array.from({ length: 40 }, (_, i) => i);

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
        {(review || conflicts.length > 0) && (
          // A tinted stub, torn off by a dashed line with notches: the card reads like a ticket.
          <View style={styles.stub}>
            <View style={styles.stubPills}>
              {review && (
                // The stub already says "look at this"; the icon is enough.
                <View style={styles.reviewBadge} accessibilityRole="image" accessibilityLabel="Review needed">
                  <TriangleAlert size={15} strokeWidth={2} color={Colors.warnInk} />
                </View>
              )}
              {conflicts.length > 0 && (
                <Pill tone="danger" icon={TriangleAlert}>
                  Conflicts: {conflicts.join(', ')}
                </Pill>
              )}
            </View>
            <View style={styles.perf} aria-hidden>
              <View style={styles.perfTint} />
              <View style={[styles.notch, { left: -10 }]} />
              <View style={styles.dashes}>
                {DASHES.map((i) => (
                  <View key={i} style={styles.dash} />
                ))}
              </View>
              <View style={[styles.notch, { right: -10 }]} />
            </View>
          </View>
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
              <Pill tone="outline" icon={Clock} tall>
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
  name: { flex: 1, fontFamily: Fonts.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  // Roomy cards: the name on top, then the chips with a bold price anchoring the bottom right.
  card: { padding: 20, gap: 14 },
  spacer: { height: 10 },
  reviewBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.warnBg, alignItems: 'center', justifyContent: 'center' },
  stub: {
    marginHorizontal: -20,
    marginTop: -20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  stubPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: STUB,
  },
  // The tear line sits exactly where the tinted stub meets the white card.
  perf: { height: 20, justifyContent: 'center' },
  perfTint: { position: 'absolute', top: 0, left: 0, right: 0, height: 10, backgroundColor: STUB },
  dashes: { flexDirection: 'row', gap: 5, marginHorizontal: 16, overflow: 'hidden' },
  dash: { width: 7, height: 1.5, borderRadius: 1, backgroundColor: 'rgba(13,13,13,0.22)' },
  // Half-circle bites at each end of the tear line, in the screen colour.
  notch: { position: 'absolute', top: 0, width: 20, height: 20, borderRadius: 10, backgroundColor: Colors.bg, zIndex: 1 },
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
