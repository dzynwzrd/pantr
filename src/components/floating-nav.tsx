import { router } from 'expo-router';
import { type TabTriggerSlotProps } from 'expo-router/ui';
import { Camera, House, Image as ImageIcon, ScanLine, ShoppingCart, Sparkles, UserRound, X } from 'lucide-react-native';
import { useState, type ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Fonts } from '@/constants/theme';
import { useStore } from '@/lib/store';

type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const ICON = { size: 23, strokeWidth: 1.75 };
const BAR_HEIGHT = 60;

/** One icon button in the floating bar. TabTrigger passes `isFocused` in. */
export function NavButton({
  icon: Icon,
  label,
  isFocused,
  ref,
  ...props
}: TabTriggerSlotProps & { icon: IconType; label: string }) {
    return (
      <Pressable
        ref={ref as never}
        {...props}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: isFocused }}
        style={[styles.navBtn, isFocused && styles.navBtnActive]}>
        <Icon {...ICON} color={isFocused ? Colors.ink : 'rgba(23,24,27,0.45)'} />
        {isFocused && <View style={styles.dot} />}
      </Pressable>
    );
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

const ACTIONS: { key: 'camera' | 'upload' | 'sample'; label: string; icon: IconType }[] = [
  { key: 'camera', label: 'Scan receipt', icon: Camera },
  { key: 'upload', label: 'Upload screenshot', icon: ImageIcon },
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
          <X size={26} strokeWidth={1.75} color={Colors.onDark} />
        ) : (
          <ScanLine size={26} strokeWidth={1.75} color={Colors.onDark} />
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
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(251,251,248,0.96)',
    boxShadow: '0 10px 30px rgba(23,24,27,0.14)',
  },
  navBtn: {
    width: 52,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnActive: { backgroundColor: 'rgba(23,24,27,0.06)' },
  dot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.accent,
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: BAR_HEIGHT,
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 10px 30px rgba(23,24,27,0.25)',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(23,24,27,0.18)' },
  menu: {
    position: 'absolute',
    right: 20,
    minWidth: 220,
    padding: 6,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    boxShadow: '0 12px 36px rgba(23,24,27,0.18)',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
  },
  menuText: { fontFamily: Fonts.medium, fontSize: 16, color: Colors.ink, letterSpacing: -0.3 },
});
