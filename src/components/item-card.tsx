import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, FeGaussianBlur, Filter, Path, Rect } from 'react-native-svg';

import { Clock, TriangleAlert } from 'lucide-react-native';

import { CategoryPicker } from '@/components/category-picker';
import { Card, Pill, T } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { intervalLabel } from '@/lib/predict';
import type { Category, ParsedItem } from '@/lib/types';

/** The ticket stub: a touch warmer than the white card. */
const STUB = '#FAF7EE';
const DASHES = Array.from({ length: 40 }, (_, i) => i);
/** Height of the tear-line row; the notches sit on its centre line. */
const PERF = 20;
const NOTCH_R = 10;
/** Room around the card for the drawn shadow (blur 9 ≈ the 18px card shadow, nudged 6 down). */
const PAD = { x: 20, top: 16, bottom: 30 };

/** Flagged items (unsure read, or a diet conflict) are drawn as tickets. */
export function isTicket(item: ParsedItem, conflicts: string[]) {
  return item.confidence === 'low' || conflicts.length > 0;
}

/**
 * The ticket's own shape: a rounded card with two half-circle bites on the
 * tear line, a tinted stub above it and a soft shadow that follows the bites.
 * Drawn behind the content, so the bites are real holes.
 */
function TicketShape({ tearY }: { tearY: number }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { w, h } = size;
  const x0 = PAD.x;
  const y0 = PAD.top;
  const x1 = w - PAD.x;
  const y1 = h - PAD.bottom;
  const ny = y0 + tearY;
  const r = Radius.lg;
  const n = NOTCH_R;
  const d =
    `M${x0 + r},${y0} H${x1 - r} A${r},${r} 0 0 1 ${x1},${y0 + r} V${ny - n} ` +
    `A${n},${n} 0 0 0 ${x1},${ny + n} V${y1 - r} A${r},${r} 0 0 1 ${x1 - r},${y1} ` +
    `H${x0 + r} A${r},${r} 0 0 1 ${x0},${y1 - r} V${ny + n} A${n},${n} 0 0 0 ${x0},${ny - n} ` +
    `V${y0 + r} A${r},${r} 0 0 1 ${x0 + r},${y0} Z`;

  return (
    <View
      pointerEvents="none"
      style={styles.shapeBox}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {w > 0 && (
        <Svg width={w} height={h}>
          <Defs>
            <ClipPath id="ticket">
              <Path d={d} />
            </ClipPath>
            <Filter id="soft" x="-10%" y="-10%" width="120%" height="130%">
              <FeGaussianBlur stdDeviation={9} />
            </Filter>
          </Defs>
          {/* Soft shadow: the same shape, blurred and nudged down, like the plain cards' shadow. */}
          <Path d={d} fill="#0D0D0D" fillOpacity={0.09} filter="url(#soft)" transform="translate(0 6)" />
          <Path d={d} fill={Colors.card} />
          <Rect x={x0} y={y0} width={x1 - x0} height={tearY} fill={STUB} clipPath="url(#ticket)" />
        </Svg>
      )}
    </View>
  );
}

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
  const ticket = isTicket(item, conflicts);
  const [stubH, setStubH] = useState(0);

  return (
    <Animated.View entering={FadeInDown.duration(320).delay(index * 40)}>
      <Card style={[styles.card, ticket && styles.ticketCard]}>
        {ticket && stubH > 0 && <TicketShape tearY={stubH - PERF / 2} />}
        {ticket && (
          <View style={styles.stub} onLayout={(e) => setStubH(e.nativeEvent.layout.height)}>
            <View style={styles.flags}>
              {review && (
                <View style={styles.flag}>
                  <TriangleAlert size={14} strokeWidth={2} color={Colors.warnInk} />
                  <T style={[styles.flagText, { color: Colors.warnInk }]}>Review needed</T>
                </View>
              )}
              {conflicts.length > 0 && (
                <View style={styles.flag}>
                  <TriangleAlert size={14} strokeWidth={2} color={Colors.dangerInk} />
                  <T style={[styles.flagText, { color: Colors.dangerInk }]}>Conflicts: {conflicts.join(', ')}</T>
                </View>
              )}
            </View>
            <View style={styles.perf} aria-hidden>
              <View style={styles.dashes}>
                {DASHES.map((i) => (
                  <View key={i} style={styles.dash} />
                ))}
              </View>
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
              {/* The clock says "restock", so the pill only needs the time; keeps price on the same line. */}
              <View accessible accessibilityLabel={`Restock in ${intervalLabel(item.restockDays)}`}>
                <Pill tone="outline" icon={Clock} tall>
                  {intervalLabel(item.restockDays)}
                </Pill>
              </View>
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
  // A ticket draws its own background and shadow (TicketShape).
  ticketCard: { backgroundColor: 'transparent', boxShadow: 'none' },
  shapeBox: { position: 'absolute', left: -PAD.x, right: -PAD.x, top: -PAD.top, bottom: -PAD.bottom },
  spacer: { height: 10 },
  stub: { marginHorizontal: -20, marginTop: -20 },
  flags: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
  flag: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  flagText: { fontFamily: Fonts.bold, fontSize: 13, lineHeight: 18 },
  // The tear line: its centre is where the stub meets the white card.
  perf: { height: PERF, justifyContent: 'center' },
  dashes: { flexDirection: 'row', gap: 5, marginHorizontal: 18, overflow: 'hidden' },
  dash: { width: 7, height: 1.5, borderRadius: 1, backgroundColor: 'rgba(13,13,13,0.22)' },
  price: { marginLeft: 'auto', fontFamily: Fonts.extrabold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3, color: Colors.ink, fontVariant: ['tabular-nums'] },
  skeleton: {
    borderRadius: 20,
    backgroundColor: 'rgba(13,13,13,0.03)',
    padding: 16,
    gap: 12,
  },
  bar: { backgroundColor: 'rgba(13,13,13,0.08)', borderRadius: 8 },
});
