// Design tokens for Nest Mind
// Single source of truth — import this everywhere instead of hard-coding values

export const Colors = {
  // Brand
  primary: '#6366F1',        // Indigo-500
  primaryDark: '#4F46E5',    // Indigo-600
  primaryLight: '#A5B4FC',   // Indigo-300
  secondary: '#EC4899',      // Pink-500

  // Neutrals
  background: '#0F172A',     // Slate-900
  surface: '#1E293B',        // Slate-800
  surfaceElevated: '#334155',// Slate-700
  border: '#334155',         // Slate-700
  borderLight: '#475569',    // Slate-600

  // Text
  textPrimary: '#F1F5F9',    // Slate-100
  textSecondary: '#94A3B8',  // Slate-400
  textMuted: '#64748B',      // Slate-500
  textInverse: '#0F172A',    // Dark text on light backgrounds

  // Semantic
  success: '#22C55E',        // Green-500
  warning: '#F59E0B',        // Amber-500
  error: '#EF4444',          // Red-500
  info: '#3B82F6',           // Blue-500

  // Compatibility scores
  scoreHigh: '#22C55E',
  scoreMid: '#F59E0B',
  scoreLow: '#EF4444',

  // UI
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
  overlay: 'rgba(0,0,0,0.6)',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

export const Radii = {
  sm: 6,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const FontSizes = {
  xs: 11,
  sm: 13,
  base: 15,
  md: 17,
  lg: 20,
  xl: 24,
  xxl: 30,
  xxxl: 36,
  display: 48,
} as const;

export const FontWeights = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
} as const;
