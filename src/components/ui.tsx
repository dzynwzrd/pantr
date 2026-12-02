import type { ComponentType, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';

import { Colors, Fonts, Radius, Shadow } from '@/constants/theme';

type Variant = 'title' | 'heading' | 'body' | 'label' | 'small';

/** Any Lucide icon. One stroke weight everywhere keeps them consistent. */
export type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
export const STROKE = 1.75;

const textStyles = StyleSheet.create({
  title: { fontFamily: Fonts.extrabold, fontSize: 34, letterSpacing: -1.4, color: Colors.ink },
  heading: { fontFamily: Fonts.bold, fontSize: 20, letterSpacing: -0.6, color: Colors.ink },
  body: { fontFamily: Fonts.regular, fontSize: 16, letterSpacing: -0.3, color: Colors.ink, lineHeight: 22 },
  label: { fontFamily: Fonts.semibold, fontSize: 16, letterSpacing: -0.3, color: Colors.ink },
  small: { fontFamily: Fonts.regular, fontSize: 14, letterSpacing: -0.2, color: Colors.inkMuted },
});

export function T({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[textStyles[variant], style]} />;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  loading,
  disabled,
  style,
  icon: Icon,
  danger,
}: {
  icon?: IconType;
  /** Red text and icon, for destructive actions. */
  danger?: boolean;
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const primary = kind === 'primary';
  const ink = primary ? Colors.onDark : danger ? Colors.danger : Colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        primary && styles.btnPrimary,
        kind === 'secondary' && styles.btnSecondary,
        kind === 'ghost' && styles.btnGhost,
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={primary ? Colors.onDark : Colors.ink} />
      ) : (
        <View style={styles.btnInner}>
          {Icon && <Icon size={20} strokeWidth={STROKE} color={ink} />}
          <Text style={[styles.btnText, { color: ink }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Pill({
  children,
  tone = 'outline',
  icon,
}: {
  children: ReactNode;
  tone?: 'outline' | 'fill' | 'warn' | 'accent';
  icon?: ReactNode;
}) {
  const toneStyle = {
    outline: { borderWidth: 1, borderColor: Colors.borderStrong },
    fill: { backgroundColor: Colors.fill },
    warn: { backgroundColor: Colors.warnBg },
    accent: { borderWidth: 1, borderColor: 'rgba(47,107,79,0.4)' },
  }[tone];
  const color = tone === 'warn' ? Colors.warnInk : tone === 'accent' ? Colors.accent : Colors.ink;
  return (
    <View style={[styles.pill, toneStyle]}>
      {icon}
      <Text style={[styles.pillText, { color }, tone === 'warn' && { fontFamily: Fonts.semibold }]}>
        {children}
      </Text>
    </View>
  );
}

/** Two- or three-way segmented control, used for tag corrections and mode toggles. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  activeColor = Colors.ink,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  activeColor?: string;
}) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => onChange(o.value)}
            style={[styles.segItem, active && { backgroundColor: activeColor }]}>
            <Text
              style={[
                styles.segText,
                active ? { color: Colors.onDark, fontFamily: Fonts.semibold } : { color: Colors.inkMuted },
              ]}>
              {active ? '✓ ' : ''}
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: Radius.pill,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  btnPrimary: { backgroundColor: Colors.ink },
  btnSecondary: { borderWidth: 1, borderColor: 'rgba(23,24,27,0.4)' },
  btnGhost: {},
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnText: { fontFamily: Fonts.semibold, fontSize: 17, letterSpacing: -0.3 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  pillText: { fontFamily: Fonts.regular, fontSize: 13, letterSpacing: -0.2 },
  seg: {
    flexDirection: 'row',
    padding: 3,
    gap: 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.fill,
  },
  segItem: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    alignItems: 'center',
  },
  segText: { fontFamily: Fonts.regular, fontSize: 14, letterSpacing: -0.2 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    boxShadow: Shadow,
    padding: 16,
    gap: 10,
  },
});
