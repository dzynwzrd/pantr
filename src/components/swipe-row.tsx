import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import type { PanGestureActiveEvent } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { STROKE, type IconType } from '@/components/ui';
import { Caps, Colors, Fonts, Radius, Shadow, ShadowRaised } from '@/constants/theme';

/** `ink` is the label and icon colour on the panel (defaults to white, for danger). */
type Action = { label: string; color: string; onAction: () => void; icon?: IconType; ink?: string };

/**
 * How far a card can slide, both ways, and how far the teaching peek goes.
 * A fixed number (not measured), so the card never travels far enough to lose
 * its rounded shape, whatever the screen size or scale.
 */
const PANEL_WIDTH = 88;
/** Past this, letting go triggers the action. */
const THRESHOLD = PANEL_WIDTH * 0.7;
const SLIDE = { duration: 220 };

/** Each teaching nudge (by key) runs once per app session. */
const peeked = new Set<string>();

/**
 * A row you can swipe. Swiping left reveals `left` (e.g. Delete), swiping right
 * reveals `right` (e.g. Keep). Sliding past the threshold and letting go triggers it.
 * `peek` (a key) slides the row open a little, once per session, to show
 * what's underneath: first the swipe-right action, then the swipe-left one.
 */
export function SwipeRow({
  children,
  left,
  right,
  peek,
  peekDelay = 700,
  rounded,
  bare,
  raised,
  dimmed,
}: {
  /**
   * The child draws its own shape and shadow (e.g. a ticket with cut-outs):
   * no white backing, no box shadow, no clipping, so the cut-outs stay see-through.
   */
  bare?: boolean;
  /** Step back, e.g. while another card is open. */
  dimmed?: boolean;
  /** Lift the card: a stronger shadow, e.g. while it's open. */
  raised?: boolean;
  children: ReactNode;
  /** Clip the action panels to a rounded card shape. */
  rounded?: boolean;
  /** Action when the user swipes left. */
  left?: Action;
  /** Action when the user swipes right. */
  right?: Action;
  peek?: string;
  /** Wait before peeking, e.g. until cards finish landing. */
  peekDelay?: number;
}) {
  const x = useSharedValue(0);
  const hasLeft = !!left;
  const hasRight = !!right;

  useEffect(() => {
    if (!peek || peeked.has(peek) || (!hasLeft && !hasRight)) return;
    peeked.add(peek);
    const steps = [];
    if (hasRight) steps.push(withTiming(PANEL_WIDTH, SLIDE), withDelay(650, withTiming(0, SLIDE)));
    if (hasLeft) {
      steps.push(withDelay(hasRight ? 350 : 0, withTiming(-PANEL_WIDTH, SLIDE)), withDelay(650, withTiming(0, SLIDE)));
    }
    x.set(withDelay(peekDelay, withSequence(...steps)));
  }, [peek, peekDelay, hasLeft, hasRight, x]);

  const onRight = right?.onAction;
  const onLeft = left?.onAction;
  const pan = usePanGesture(
    useMemo(
      () => ({
        activeOffsetX: [-12, 12] as [number, number],
        failOffsetY: [-14, 14] as [number, number],
        onUpdate: (e: PanGestureActiveEvent) => {
          'worklet';
          const min = hasLeft ? -PANEL_WIDTH : 0;
          const max = hasRight ? PANEL_WIDTH : 0;
          x.set(Math.min(max, Math.max(min, e.translationX / 1.4)));
        },
        onDeactivate: () => {
          'worklet';
          const v = x.get();
          if (v >= THRESHOLD && onRight) scheduleOnRN(onRight);
          else if (v <= -THRESHOLD && onLeft) scheduleOnRN(onLeft);
          x.set(withTiming(0, SLIDE));
        },
      }),
      [hasLeft, hasRight, onLeft, onRight, x]
    )
  );

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const row = (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <View style={[styles.container, rounded && styles.rounded, bare && styles.bare]}>
        {right && <Panel action={right} side="left" x={x} rounded={bare} />}
        {left && <Panel action={left} side="right" x={x} rounded={bare} />}
        <Animated.View style={rowStyle}>{children}</Animated.View>
      </View>
    </GestureDetector>
  );
  // The shadow sits outside the clipped area so it isn't cut off.
  if (!rounded) return row;
  return (
    <View style={[bare ? styles.bareWrap : styles.shadow, raised && styles.raised, dimmed && { opacity: 0.45 }]}>{row}</View>
  );
}

/** The coloured action behind the card, on the edge the card slides away from. */
function Panel({
  action,
  side,
  x,
  rounded,
}: {
  action: Action;
  side: 'left' | 'right';
  x: SharedValue<number>;
  rounded?: boolean;
}) {
  // Only visible while the card is slid toward this side, so no colour shows at rest.
  const style = useAnimatedStyle(() => ({
    opacity: side === 'left' ? (x.value > 0.5 ? 1 : 0) : x.value < -0.5 ? 1 : 0,
  }));
  return (
    <Animated.View
      style={[
        styles.panel,
        side === 'left' ? { left: 0, alignItems: 'flex-start' } : { right: 0, alignItems: 'flex-end' },
        { backgroundColor: action.color },
        rounded && { borderRadius: Radius.lg },
        style,
      ]}>
      <View style={styles.panelInner}>
        {action.icon && <action.icon size={22} strokeWidth={STROKE} color={action.ink ?? Colors.onDanger} />}
        <Text style={[styles.label, { color: action.ink ?? Colors.onDanger }]}>{action.label}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  rounded: { borderRadius: 20 },
  bare: { overflow: 'visible' },
  bareWrap: { borderRadius: Radius.lg },
  // Panels span the whole row so the colour fills the gap behind the card, edge to edge.
  panel: { position: 'absolute', top: 0, bottom: 0, width: '100%', justifyContent: 'center' },
  panelInner: { width: PANEL_WIDTH, alignItems: 'center', gap: 4 },
  shadow: { borderRadius: Radius.lg, backgroundColor: Colors.card, boxShadow: Shadow },
  raised: { boxShadow: ShadowRaised, transform: [{ scale: 1.02 }], zIndex: 2 },
  label: { fontFamily: Fonts.bold, fontSize: 13, lineHeight: 16, textAlign: 'center', ...Caps },
});
