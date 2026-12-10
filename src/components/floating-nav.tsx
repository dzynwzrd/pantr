import { router, usePathname } from 'expo-router';
import { type TabTriggerSlotProps } from 'expo-router/ui';
import { Camera, ClipboardList, House, Image as ImageIcon, ScanLine, ShoppingCart, Sparkles, UserRound, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Fonts, ShadowFab, ShadowFloat } from '@/constants/theme';
import { useStore } from '@/lib/store';

type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const ICON = { size: 23, strokeWidth: 1.75 };
const BAR_HEIGHT = 60;

const BTN_W = 52;
const GAP = 4;
const PAD = 8;
const EASE = Easing.out(Easing.cubic);

/** One icon button in the floating bar. TabTrigger passes `isFocused` in. */
export function NavButton({
  icon: Icon,
  label,
  isFocused,
  ref,
  onPressIn,
  onPressOut,
  ...props
}: TabTriggerSlotProps & { icon: IconType; label: string }) {
  const press = useSharedValue(1);
  const pop = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    // Skip the first render so the active icon doesn't bounce on launch.
    if (first.current) {
      first.current = false;
      return;
    }
    if (isFocused)
      pop.set(withSequence(withTiming(1.14, { duration: 140, easing: EASE }), withTiming(1, { duration: 220, easing: EASE })));
  }, [isFocused, pop]);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.get() * pop.get() }] }));
  return (
    <Pressable
      ref={ref as never}
      {...props}
      onPressIn={(e) => {
        press.set(withTiming(0.86, { duration: 90 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.set(withTiming(1, { duration: 180, easing: EASE }));
        onPressOut?.(e);
      }}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={styles.navBtn}>
      <Animated.View style={iconStyle}>
        <Icon {...ICON} color={isFocused ? Colors.ink : Colors.inkMuted} />
      </Animated.View>
      {isFocused && <Animated.View entering={ZoomIn.duration(220).delay(80)} style={styles.dot} />}
    </Pressable>
  );
}

/** Index of the tab for a path, so the indicator and screens know where we are. */
export function useTabIndex() {
  const path = usePathname();
  const i = NAV_TABS.findIndex((t) => t.href === path);
  return i < 0 ? 0 : i;
}

/**
 * The grey pill behind the active icon. It glides between tabs, the leading
 * edge a touch ahead of the trailing one so it stretches slightly as it goes.
 */
export function NavIndicator() {
  const index = useTabIndex();
  const x = (i: number) => PAD + i * (BTN_W + GAP);
  const left = useSharedValue(x(index));
  const right = useSharedValue(x(index) + BTN_W);
  const prev = useRef(index);
  useEffect(() => {
    if (prev.current === index) return;
    const forward = index > prev.current;
    prev.current = index;
    const fast = { duration: 240, easing: EASE };
    const slow = { duration: 380, easing: EASE };
    left.set(withTiming(x(index), forward ? slow : fast));
    right.set(withTiming(x(index) + BTN_W, forward ? fast : slow));
  }, [index, left, right]);
  const style = useAnimatedStyle(() => ({ left: left.get(), width: right.get() - left.get() }));
  return <Animated.View pointerEvents="none" style={[styles.indicator, style]} />;
}

/**
 * Pinterest-style floating pill of icon tabs, bottom left.
 * Note: expo-router's <Tabs> finds its <TabList> among its direct children,
 * so this renders the list itself rather than wrapping it in another component.
 */
export function useFloatingNavStyle() {
  const insets = useSafeAreaInsets();
  return [styles.bar, { bottom: 16 + insets.bottom }];
}

export const NAV_TABS = [
  { name: 'index', href: '/', icon: House, label: 'Home' },
  { name: 'cart', href: '/cart', icon: ShoppingCart, label: 'Cart' },
  { name: 'profile', href: '/profile', icon: UserRound, label: 'Account' },
] as const;

const ACTIONS: { key: 'camera' | 'upload' | 'list' | 'sample'; label: string; icon: IconType }[] = [
  { key: 'camera', label: 'Scan receipt', icon: Camera },
  { key: 'upload', label: 'Upload screenshot', icon: ImageIcon },
  { key: 'list', label: 'Paste a list', icon: ClipboardList },
  { key: 'sample', label: 'Try a sample', icon: Sparkles },
];

/** The main action: a round scan button, bottom right, with a small menu. */
export function ScanFab() {
  const insets = useSafeAreaInsets();
  const { scanBusy } = useStore();
  const [open, setOpen] = useState(false);
  if (scanBusy) return null;

  const go = (action: (typeof ACTIONS)[number]['key']) => {
    setOpen(false);
    router.navigate({ pathname: '/', params: { action } });
  };

  return (
    <>
      {open && (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={StyleSheet.absoluteFill}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close menu" />
        </Animated.View>
      )}
      {open && (
        <Animated.View
          entering={FadeInDown.duration(180)}
          exiting={FadeOutDown.duration(150)}
          style={[styles.menu, { bottom: 16 + insets.bottom + BAR_HEIGHT + 12 }]}>
          {ACTIONS.map(({ key, label, icon: Icon }) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              onPress={() => go(key)}
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: Colors.fill }]}>
              <Icon size={20} strokeWidth={1.75} color={Colors.ink} />
              <Text style={styles.menuText}>{label}</Text>
            </Pressable>
          ))}
        </Animated.View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={open ? 'Close scan menu' : 'Scan a receipt'}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => [styles.fab, { bottom: 16 + insets.bottom }, pressed && { transform: [{ scale: 0.96 }] }]}>
        {open ? (
          <X size={26} strokeWidth={1.75} color={Colors.onPrimary} />
        ) : (
          <ScanLine size={26} strokeWidth={1.75} color={Colors.onPrimary} />
        )}
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 20,
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: PAD,
    borderRadius: 999,
    backgroundColor: 'rgba(251,251,248,0.96)',
    boxShadow: ShadowFloat,
  },
  navBtn: {
    width: BTN_W,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: {
    position: 'absolute',
    top: (BAR_HEIGHT - 44) / 2,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.fill,
  },
  dot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.lime,
    boxShadow: `0 0 0 1px ${Colors.ink}`,
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: BAR_HEIGHT,
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: ShadowFab,
  },
  backdrop: { flex: 1, backgroundColor: Colors.scrim },
  menu: {
    position: 'absolute',
    right: 20,
    minWidth: 220,
    padding: 6,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    boxShadow: ShadowFloat,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
  },
  menuText: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.ink },
});
