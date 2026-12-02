import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Swipeable, {
  SwipeDirection,
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { STROKE, type IconType } from '@/components/ui';
import { Fonts, Shadow } from '@/constants/theme';

type Action = { label: string; color: string; onAction: () => void; icon?: IconType };

/**
 * How far a card slides to reveal its action (and how far the teaching peek goes).
 * Kept short so the card never travels far enough to lose its rounded shape.
 */
const PANEL_WIDTH = 96;

/** Each teaching nudge (by key) runs once per app session. */
const peeked = new Set<string>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A row you can swipe. Swiping left reveals `left` (e.g. Skip), swiping right
 * reveals `right` (e.g. Add). Swiping past the threshold triggers it.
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
}: {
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
  const ref = useRef<SwipeableMethods>(null);
  /** True while the teaching nudge runs, so it never counts as a real swipe. */
  const peeking = useRef(false);

  const hasLeft = !!left;
  const hasRight = !!right;
  useEffect(() => {
    if (!peek || peeked.has(peek) || (!hasLeft && !hasRight)) return;
    peeked.add(peek);
    let cancelled = false;
    (async () => {
      await wait(peekDelay);
      peeking.current = true;
      if (hasRight && !cancelled) {
        ref.current?.openLeft(); // slide right: shows the swipe-right action
        await wait(750);
        ref.current?.close();
        await wait(450);
      }
      if (hasLeft && !cancelled) {
        ref.current?.openRight(); // slide left: shows the swipe-left action
        await wait(750);
        ref.current?.close();
        await wait(450);
      }
      peeking.current = false;
    })();
    return () => {
      cancelled = true;
    };
  }, [peek, peekDelay, hasLeft, hasRight]);

  const row = (
    <Swipeable
      ref={ref}
      friction={1.6}
      containerStyle={rounded ? styles.rounded : undefined}
      leftThreshold={PANEL_WIDTH * 0.66}
      rightThreshold={PANEL_WIDTH * 0.66}
      overshootLeft={false}
      overshootRight={false}
      // Swiping right reveals the panel on the left edge, and vice versa.
      renderLeftActions={right ? (progress) => <Panel action={right} align="left" progress={progress} /> : undefined}
      renderRightActions={left ? (progress) => <Panel action={left} align="right" progress={progress} /> : undefined}
      onSwipeableWillOpen={(direction) => {
        if (peeking.current) return;
        // `direction` is the way the row moved: RIGHT = the user swiped right.
        if (direction === SwipeDirection.RIGHT) right?.onAction();
        else left?.onAction();
        ref.current?.close();
      }}>
      {children}
    </Swipeable>
  );
  // The shadow sits outside the clipped swipe area so it isn't cut off.
  return rounded ? <View style={styles.shadow}>{row}</View> : row;
}

function Panel({
  action,
  align,
  progress,
}: {
  action: Action;
  align: 'left' | 'right';
  progress: SharedValue<number>;
}) {
  // Hidden while the row is at rest, so no colour peeks out around rounded corners.
  const visible = useAnimatedStyle(() => ({ opacity: progress.value > 0.01 ? 1 : 0 }));
  return (
    <Animated.View
      style={[
        styles.panel,
        { backgroundColor: action.color },
        align === 'left' ? { alignItems: 'flex-start' } : { alignItems: 'flex-end' },
        visible,
      ]}>
      <View style={styles.panelInner}>
        {action.icon && <action.icon size={22} strokeWidth={STROKE} color="#FBFBF8" />}
        <Text style={styles.label}>{action.label}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { width: PANEL_WIDTH, justifyContent: 'center', paddingHorizontal: 12 },
  rounded: { borderRadius: 20, overflow: 'hidden' },
  panelInner: { width: PANEL_WIDTH - 24, alignItems: 'center', gap: 4 },
  shadow: { borderRadius: 20, backgroundColor: '#FFFFFF', boxShadow: Shadow },
  label: { color: '#FBFBF8', fontFamily: Fonts.semibold, fontSize: 13, letterSpacing: -0.2, textAlign: 'center' },
});
