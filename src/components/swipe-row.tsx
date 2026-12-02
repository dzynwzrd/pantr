import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Swipeable, {
  SwipeDirection,
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Fonts } from '@/constants/theme';

type Action = { label: string; color: string; onAction: () => void };

/** The teaching nudge runs once per app session, on whichever row asks first. */
let peekDone = false;

/**
 * A row you can swipe. Swiping left reveals `left` (e.g. Skip), swiping right
 * reveals `right` (e.g. Add). Swiping past the threshold triggers it.
 * `peek` nudges the row once to show that it swipes.
 */
export function SwipeRow({
  children,
  left,
  right,
  peek,
  rounded,
}: {
  children: ReactNode;
  /** Clip the action panels to a rounded card shape. */
  rounded?: boolean;
  /** Action when the user swipes left. */
  left?: Action;
  /** Action when the user swipes right. */
  right?: Action;
  peek?: boolean;
}) {
  const ref = useRef<SwipeableMethods>(null);
  /** True while the teaching nudge runs, so it never counts as a real swipe. */
  const peeking = useRef(false);

  useEffect(() => {
    if (!peek || !left || peekDone) return;
    peekDone = true;
    const open = setTimeout(() => {
      peeking.current = true;
      ref.current?.openRight();
    }, 700);
    const close = setTimeout(() => {
      ref.current?.close();
      setTimeout(() => (peeking.current = false), 400);
    }, 1500);
    return () => {
      clearTimeout(open);
      clearTimeout(close);
    };
  }, [peek, left]);

  return (
    <Swipeable
      ref={ref}
      friction={1.6}
      containerStyle={rounded ? styles.rounded : undefined}
      leftThreshold={90}
      rightThreshold={90}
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
      <Text style={styles.label}>{action.label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { width: 160, justifyContent: 'center', paddingHorizontal: 20 },
  rounded: { borderRadius: 20, overflow: 'hidden' },
  label: { color: '#FBFBF8', fontFamily: Fonts.semibold, fontSize: 15, letterSpacing: -0.2 },
});
