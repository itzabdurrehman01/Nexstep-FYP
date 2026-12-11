/**
 * mobile/src/utils/theme.ts
 * Design tokens matching the web app's design language.
 * Use these constants throughout all mobile components for consistency.
 */

export const Colors = {
  // Brand — NexStep green, marigold accent, ink (same palette as the website)
  primary:       '#0f7a58',
  primaryLight:  '#d3efe3',
  primaryHover:  '#0d6349',
  accent:        '#c9861f',   // marigold (was violet)
  gold:          '#e3a03a',
  cyanGlow:      '#3f6f65',   // ink-teal (kept for older imports)
  ink:           '#12201a',
  paper:         '#f6f2ea',
  marigold:      '#e3a03a',
  clay:          '#b9533a',

  // Former glass/glow effects: flat, paper-like surfaces now
  emeraldGlow:   'rgba(15, 122, 88, 0.12)',
  violetGlow:    'rgba(227, 160, 58, 0.14)',
  glassSurface:  '#ffffff',
  glassBorder:   '#e4dccd',
  glassSurfaceDark: '#15201b',
  glassBorderDark:  '#2a3a33',

  // Status
  danger:        '#9c4430',
  warning:       '#a96c15',
  success:       '#0f7a58',
  info:          '#2f5a51',

  // Light mode: warm paper
  bgLight:       '#f6f2ea',
  surfaceLight:  '#ffffff',
  surface2Light: '#efe8db',
  borderLight:   '#e4dccd',
  textLight:     '#12201a',
  mutedLight:    '#5d6a63',

  // Dark mode: deep green-black
  bgDark:        '#0f1714',
  surfaceDark:   '#15201b',
  surface2Dark:  '#1b2822',
  borderDark:    '#2a3a33',
  textDark:      '#f1ece2',
  mutedDark:     '#b3bdb6',
} as const;

/** Display serif for titles (loaded in App.tsx); body text stays the system font. */
export const Fonts = {
  display: 'Fraunces_600SemiBold',
  displayItalic: 'Fraunces_500Medium_Italic',
} as const;

export const Spacing = {
  xs:  4,
  sm:  8,
  md:  12,
  lg:  16,
  xl:  20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
} as const;

export const Radius = {
  sm:  8,
  md:  12,
  lg:  16,
  xl:  20,
  '2xl': 24,
  full: 9999,
} as const;

export const FontSize = {
  xs:   11,
  sm:   13,
  base: 15,
  lg:   17,
  xl:   19,
  '2xl': 22,
  '3xl': 28,
  '4xl': 34,
} as const;

export const FontWeight = {
  normal:    '400' as const,
  medium:    '500' as const,
  semibold:  '600' as const,
  bold:      '700' as const,
  extrabold: '800' as const,
};

/** Get the right color set based on dark/light mode */
export function getColors(dark: boolean) {
  return {
    bg:       dark ? Colors.bgDark       : Colors.bgLight,
    surface:  dark ? Colors.surfaceDark  : Colors.surfaceLight,
    surface2: dark ? Colors.surface2Dark : Colors.surface2Light,
    border:   dark ? Colors.borderDark   : Colors.borderLight,
    text:     dark ? Colors.textDark     : Colors.textLight,
    muted:    dark ? Colors.mutedDark    : Colors.mutedLight,
    // Semantic colors deliberately shift by mode. This keeps labels, badges and
    // controls legible against both the light canvas and the near-black canvas.
    primary:  dark ? '#4cc497' : '#0f7a58',
    onPrimary: dark ? '#06281f' : '#f8fffc',
    accent:   dark ? '#f0b75a' : '#a96c15',
    gold:     dark ? '#f0b75a' : '#a96c15',
    danger:   dark ? '#e0896f' : '#9c4430',
    warning:  dark ? '#f0b75a' : '#a96c15',
    success:  dark ? '#4cc497' : '#0f7a58',
    info:     dark ? '#8aaea5' : '#2f5a51',
    ink:      dark ? '#f1ece2' : '#12201a',
    paper:    dark ? '#0f1714' : '#f6f2ea',
  };
}
