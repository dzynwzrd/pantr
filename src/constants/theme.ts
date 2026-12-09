// PanTree design tokens. Source of truth: the PanTree Design System
// (Mono Lime palette, Fraunces + Manrope). Change a value there, then here.
// Light theme only for now; the system also defines a dark theme.

export const Colors = {
  bg: '#F2F2F0',
  surface: '#FAFAF8',
  card: '#FFFFFF',
  ink: '#0D0D0D',
  inkSoft: '#3A3A3A',
  inkMuted: '#5C5C5C',
  border: 'rgba(13,13,13,0.12)',
  borderStrong: 'rgba(13,13,13,0.24)',
  fill: 'rgba(13,13,13,0.06)',

  /** The action colour: buttons, scan button, selected states. Mono Lime's action is black. */
  primary: '#0D0D0D',
  onPrimary: '#F2F2F0',
  /** Brand highlight, never a status: the big number, Keep swipe, active dots. Fill only. */
  lime: '#E4FF6B',
  onLime: '#1F2400',
  /** Lime-family text on light grounds (rare). */
  limeInk: '#4F6B00',
  /** The one big card per screen (Next trip). */
  hero: '#0D0D0D',
  onHero: '#F2F2F0',
  /** Destructive actions: delete, remove. */
  danger: '#C9372A',
  onDanger: '#FFFFFF',

  // Semantic status pills: colour carries the urgency.
  infoBg: '#E3ECFF',
  infoInk: '#1F3F8F',
  successBg: '#DDF2E3',
  successInk: '#1D5A33',
  warnBg: '#FFE7B3',
  warnInk: '#6B4200',
  dangerBg: '#FDE2DE',
  dangerInk: '#9A2318',

  scrim: 'rgba(13,13,13,0.18)',

  // Older names, kept so nothing breaks: accent = the action colour, onDark = text on it.
  accent: '#0D0D0D',
  onDark: '#F2F2F0',
} as const;

export const Fonts = {
  /** Primary typeface, display sizes only (20px and up). */
  display: 'Fraunces_700Bold',
  displaySemi: 'Fraunces_600SemiBold',
  /** Secondary typeface: everything you read or tap. */
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

/** All-caps label style: section labels, eyebrows, segmented options, swipe labels. */
export const Caps = { textTransform: 'uppercase', letterSpacing: 0.8 } as const;

/** Card shadow, used instead of borders. */
export const Shadow = '0 6px 18px rgba(13,13,13,0.07)';
/** The one open card in a list. */
export const ShadowRaised = '0 10px 18px rgba(13,13,13,0.16)';
/** Floating nav and scan menu. */
export const ShadowFloat = '0 10px 30px rgba(13,13,13,0.14)';
/** The scan button. */
export const ShadowFab = '0 10px 30px rgba(13,13,13,0.25)';
// Primary CTA: a soft lift under the black button.
export const ShadowCta = '0 8px 20px rgba(13,13,13,0.18)';

export const Radius = { sm: 8, md: 14, lg: 20, xl: 24, pill: 999 } as const;
