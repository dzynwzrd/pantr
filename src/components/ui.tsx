import type { ComponentType, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from "react-native";
import Animated from "react-native-reanimated";

import {
  Caps,
  Colors,
  Fonts,
  Radius,
  Shadow,
  ShadowCta,
} from "@/constants/theme";

type Variant = "title" | "heading" | "body" | "label" | "small" | "section";

/** Any Lucide icon. One stroke weight everywhere keeps them consistent. */
export type IconType = ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;
export const STROKE = 1.75;

// Type styles from the design system. Fraunces for display, Manrope for the rest.
const textStyles = StyleSheet.create({
  title: {
    fontFamily: Fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.7,
    color: Colors.ink,
  },
  heading: {
    fontFamily: Fonts.displaySemi,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
    color: Colors.ink,
  },
  body: {
    fontFamily: Fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: Colors.ink,
  },
  label: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    lineHeight: 22,
    color: Colors.ink,
  },
  small: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.inkMuted,
  },
  section: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.inkMuted,
    ...Caps,
  },
});

export function T({
  variant = "body",
  style,
  ...rest
}: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[textStyles[variant], style]} />;
}

export function Button({
  title,
  onPress,
  kind = "primary",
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
  kind?: "primary" | "secondary" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const primary = kind === "primary";
  // Primary + danger is the filled red button, used to confirm a destructive step.
  const ink = primary
    ? danger
      ? Colors.onDanger
      : Colors.onPrimary
    : danger
      ? Colors.danger
      : Colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        primary && styles.btnPrimary,
        // Red is emphasis enough: the danger button stays flat.
        primary && !danger && styles.btnLift,
        primary && danger && { backgroundColor: Colors.danger },
        kind === "secondary" && styles.btnSecondary,
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={ink} />
      ) : (
        <View style={styles.btnInner}>
          {Icon && <Icon size={20} strokeWidth={STROKE} color={ink} />}
          <Text style={[styles.btnText, { color: ink }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export type PillTone =
  "neutral" | "outline" | "lime" | "info" | "success" | "warn" | "danger";

const PILL_TONES: Record<PillTone, { bg: string; ink: string }> = {
  neutral: { bg: Colors.fill, ink: Colors.ink },
  /** No fill, a thin soft stroke: quiet info that sits beside a control. */
  outline: { bg: "transparent", ink: Colors.ink },
  /** Calm facts from PanTree itself, e.g. Restock in 6 days. */
  lime: { bg: Colors.lime, ink: Colors.onLime },
  info: { bg: Colors.infoBg, ink: Colors.infoInk },
  success: { bg: Colors.successBg, ink: Colors.successInk },
  warn: { bg: Colors.warnBg, ink: Colors.warnInk },
  danger: { bg: Colors.dangerBg, ink: Colors.dangerInk },
};

/** Status tag. Lime for calm facts; warn and danger keep their colours for anything urgent. */
export function Pill({
  children,
  tone = "neutral",
  icon: Icon,
  tall,
}: {
  children: ReactNode;
  tone?: PillTone;
  icon?: IconType;
  /** 36px tall, to line up with the category dropdown. */
  tall?: boolean;
}) {
  const t = PILL_TONES[tone];
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: t.bg },
        tone === "outline" && styles.pillOutline,
        tall && { height: 36, paddingHorizontal: 12 },
      ]}
    >
      {Icon && <Icon size={14} strokeWidth={2} color={t.ink} />}
      <Text style={[styles.pillText, { color: t.ink }]}>{children}</Text>
    </View>
  );
}

/**
 * Two- or three-way segmented control. Options are all caps.
 * `dot` marks the selected option with the lime dot: use it for screen-level
 * switches (In-store / Digital), not inside cards.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  dot,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  dot?: boolean;
}) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ checked: active }}
            onPress={() => onChange(o.value)}
            style={[styles.segItem, active && styles.segItemOn]}
          >
            {active && dot && <View style={styles.segDot} />}
            <Text
              style={[
                styles.segText,
                { color: active ? Colors.onLime : Colors.inkMuted },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  toggleTrack: { width: 46, height: 28, borderRadius: 14, padding: 3, justifyContent: "center" },
  toggleKnob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    boxShadow: "0 1px 3px rgba(13,13,13,0.25)",
  },
  btn: {
    borderRadius: Radius.pill,
    paddingVertical: 15,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 56,
  },
  btnPrimary: { backgroundColor: Colors.primary },
  btnLift: { boxShadow: ShadowCta },
  btnSecondary: { borderWidth: 1.5, borderColor: Colors.borderStrong },
  btnInner: { flexDirection: "row", alignItems: "center", gap: 8 },
  btnText: { fontFamily: Fonts.bold, fontSize: 16, lineHeight: 20 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: Radius.pill,
    alignSelf: "flex-start",
  },
  pillOutline: { borderWidth: 1, borderColor: Colors.border },
  pillText: { fontFamily: Fonts.bold, fontSize: 12, lineHeight: 16 },
  seg: {
    flexDirection: "row",
    padding: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
  },
  segItem: {
    flex: 1,
    flexDirection: "row",
    gap: 8,
    minHeight: 36,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  segItemOn: { backgroundColor: Colors.lime },
  segDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.onLime,
  },
  segText: { fontFamily: Fonts.bold, fontSize: 13, lineHeight: 18, ...Caps },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    boxShadow: Shadow,
    padding: 16,
    gap: 10,
  },
});

/** On/off switch: black track with a lime knob when on, white knob when off. The knob slides and the colors blend. */
export function Toggle({
  value,
  onValueChange,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
    >
      <Animated.View
        style={[
          styles.toggleTrack,
          {
            backgroundColor: value ? Colors.primary : "rgba(13,13,13,0.15)",
            transitionProperty: "backgroundColor",
            transitionDuration: 240,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.toggleKnob,
            {
              backgroundColor: value ? Colors.lime : "#FFFFFF",
              transform: [{ translateX: value ? 18 : 0 }],
              transitionProperty: ["backgroundColor", "transform"],
              transitionDuration: 240,
              transitionTimingFunction: "ease-out",
            },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}
