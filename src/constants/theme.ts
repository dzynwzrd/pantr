import { Platform } from 'react-native';

// PanTree design tokens — matches the critique deck: toned whites, clean borders,
// varied opacities, one green accent, amber for warnings.

export const Colors = {
  bg: '#F3F2EE',
  surface: '#FBFBF8',
  card: '#FFFFFF',
  ink: '#17181B',
  inkSoft: 'rgba(23,24,27,0.68)',
  inkMuted: 'rgba(23,24,27,0.6)',
  border: 'rgba(23,24,27,0.12)',
  borderStrong: 'rgba(23,24,27,0.22)',
  fill: 'rgba(23,24,27,0.06)',
  accent: '#2F6B4F',
  accentSoft: 'rgba(47,107,79,0.08)',
  onDark: '#F3F2EE',
  warnBg: '#F7E6C4',
  warnInk: '#7A4A00',
  warnBorder: '#D9A441',
} as const;

export const Fonts = {
  regular: 'Epilogue_400Regular',
  medium: 'Epilogue_500Medium',
  semibold: 'Epilogue_600SemiBold',
  bold: 'Epilogue_700Bold',
  extrabold: 'Epilogue_800ExtraBold',
} as const;

/** Soft card shadow, used instead of borders. */
export const Shadow = '0 6px 18px rgba(23,24,27,0.07)';

export const Radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

/** On web the tab bar sits at the top, so screens need room under it. */
export const TOP_INSET = Platform.OS === 'web' ? 76 : 0;
