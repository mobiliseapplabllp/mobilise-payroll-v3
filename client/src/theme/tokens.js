/**
 * Design Tokens for Mobilise Payroll v4
 * ─────────────────────────────────────
 * Single source of truth for colors, spacing, typography, and shadows.
 * Import this file anywhere you need design values.
 * Backward-compatible: all existing CSS variables in index.css remain valid.
 */

// ── Color Palette ──
export const colors = {
  // Brand
  primary:      '#0F2B46',
  accent:       '#1A6FB5',
  accentHover:  '#155A93',
  accentLight:  '#E8F4FD',
  accentBg:     '#F0F7FF',

  // Semantic
  success:      '#059669',
  successBg:    '#ECFDF5',
  successLight: '#D1FAE5',
  warning:      '#D97706',
  warningBg:    '#FFFBEB',
  warningLight: '#FEF3C7',
  danger:       '#DC2626',
  dangerBg:     '#FEF2F2',
  dangerLight:  '#FEE2E2',
  info:         '#1A6FB5',
  infoBg:       '#E8F4FD',

  // Purple (used for gradients & highlights)
  purple:       '#7C3AED',
  purpleBg:     '#F5F3FF',

  // Neutrals
  bg:           '#F1F5F9',
  card:         '#FFFFFF',
  border:       '#E2E8F0',
  borderLight:  '#F1F5F9',
  sidebar:      '#111111',

  // Text
  text:         '#0F172A',
  textSecondary:'#64748B',
  textMuted:    '#94A3B8',
  textInverse:  '#FFFFFF',

  // Dark mode (reserved, not yet active)
  darkBg:       '#0F172A',
  darkCard:     '#1E293B',
  darkBorder:   '#334155',
  darkText:     '#F1F5F9',
};

// ── Spacing (base: 4px) ──
export const spacing = {
  xxs: 4,
  xs:  8,
  sm:  12,
  md:  16,
  lg:  20,
  xl:  24,
  xxl: 32,
  '3xl': 40,
  '4xl': 48,
};

// ── Typography ──
export const typography = {
  fontFamily: {
    body: "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    heading: "'DM Sans', sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', monospace",
  },
  size: {
    xs:   11,
    sm:   12,
    base: 13.5,
    md:   14,
    lg:   16,
    xl:   18,
    '2xl': 20,
    '3xl': 24,
    '4xl': 28,
    '5xl': 36,
  },
  weight: {
    normal:   400,
    medium:   500,
    semibold: 600,
    bold:     700,
  },
  lineHeight: {
    tight:  1.3,
    normal: 1.6,
    loose:  1.8,
  },
};

// ── Border Radius ──
export const radius = {
  sm:  6,
  md:  10,
  lg:  14,
  xl:  20,
  full: 9999,
};

// ── Shadows ──
export const shadows = {
  xs:  '0 1px 2px rgba(15,23,42,0.04)',
  sm:  '0 1px 3px rgba(15,23,42,0.06), 0 1px 2px rgba(15,23,42,0.04)',
  md:  '0 4px 6px -1px rgba(15,23,42,0.06), 0 2px 4px -2px rgba(15,23,42,0.04)',
  lg:  '0 10px 15px -3px rgba(15,23,42,0.06), 0 4px 6px -4px rgba(15,23,42,0.04)',
  xl:  '0 20px 25px -5px rgba(15,23,42,0.08), 0 8px 10px -6px rgba(15,23,42,0.04)',
  glow:'0 0 0 3px rgba(26,111,181,0.08)',
};

// ── Transitions ──
export const transitions = {
  fast:    'all 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
  default: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  slow:    'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
};

// ── Breakpoints ──
export const breakpoints = {
  sm:  576,
  md:  768,
  lg:  1024,
  xl:  1280,
  xxl: 1440,
};

// ── Z-Index Scale ──
export const zIndex = {
  dropdown: 100,
  sidebar:  200,
  header:   300,
  modal:    400,
  toast:    500,
  tooltip:  600,
};
