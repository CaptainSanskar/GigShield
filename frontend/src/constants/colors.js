// GigShield Editorial Color System — "Raw Identity, Precision-Engineered"
// Source of truth: NewDesginUi..md (deck-derived editorial identity, re-engineered for daily-use app)
//
// Design contract:
// - Single primary accent (burnt orange-red). Covers under 5% of any screen.
// - One narrow-use secondary hue (semantic.success) — resolved/positive states only.
// - Near-black shell (off-black, not pure #000) + off-white text (not pure #FFF).
// - bg.parchment reserved for high-signal callouts (Stat Blocks, elevated steps,
//   comparison cards) — never a default surface.
//
// Dark mode is the default; light mode is the alternate palette (kept for parity).

// ═══════════════════════════════════════════════════════════════════
// DARK MODE — the app's native, intended surface (per spec).
// ═══════════════════════════════════════════════════════════════════

export const COLORS = {
  // — Base shells (never pure black/white for premium feel) —
  black: '#000000',
  bgBase: '#0A0A0A',             // near-black w/ faintest warmth — primary canvas
  bgSurface: '#141414',          // cards, sheets, elevated panels
  bgSurface2: '#1C1C1C',         // nested/secondary surfaces
  bgParchment: '#F1E4CC',        // rationed warm cream — callout spotlight only

  // Backward-compatible aliases (existing screens read these as the default canvas)
  background: '#0A0A0A',
  backgroundDark: '#050505',
  backgroundLight: '#141414',
  surface: '#141414',
  surfaceLight: '#1C1C1C',
  surfaceLighter: '#242424',
  surfaceDark: '#050505',
  surfaceCard: '#141414',
  surfaceElevated: '#1C1C1C',
  darkSection: '#0A0A0A',
  darkSectionLight: '#141414',
  darkSectionLighter: '#1C1C1C',
  parchment: '#F1E4CC',

  // — Text — off-white, never pure #FFF
  white: '#FAFAF8',              // alias of textPrimary for legacy "white" reads
  textPrimary: '#FAFAF8',
  textSecondary: 'rgba(250, 250, 248, 0.60)',
  textMuted: 'rgba(250, 250, 248, 0.35)',
  textDisabled: 'rgba(250, 250, 248, 0.25)',
  textInverse: '#0A0A0A',
  textDark: '#0A0A0A',
  textOnDark: '#FAFAF8',
  textOnParchment: '#171310',
  textOnAccent: '#FAFAF8',
  textOnSuccess: '#FAFAF8',

  // — Borders: hairlines off-white at low alpha —
  border: 'rgba(250, 250, 248, 0.08)',
  borderLight: 'rgba(250, 250, 248, 0.05)',
  borderMuted: 'rgba(250, 250, 248, 0.04)',
  borderStrong: 'rgba(250, 250, 248, 0.14)',
  borderFocus: '#F63B05',
  borderHairline: 'rgba(250, 250, 248, 0.08)',
  borderHairlineStrong: 'rgba(250, 250, 248, 0.14)',
  borderDark: 'rgba(250, 250, 248, 0.12)',

  // — Primary accent: burnt orange-red — scarce, earned signal —
  accent: '#F63B05',
  accentGlow: 'rgba(246, 59, 5, 0.25)',
  accentMuted: 'rgba(246, 59, 5, 0.12)',
  accentBorder: 'rgba(246, 59, 5, 0.20)',
  // Legacy aliases (mapped to accent)
  orange: '#F63B05',
  orangeDark: '#C72F04',
  orangeLight: '#FF5A2A',
  orangeMuted: 'rgba(246, 59, 5, 0.12)',
  orangeGlow: 'rgba(246, 59, 5, 0.25)',

  // Semantic success — narrow-use positive/resolved signal, never decorative
  success: '#3E8F52',
  successMuted: 'rgba(62, 143, 82, 0.15)',
  green: '#3E8F52',
  greenDark: '#2D6E3E',
  greenMuted: 'rgba(62, 143, 82, 0.15)',

  // Semantic colors — used sparingly, only as semantic feedback, never decorative
  danger: '#E5484D',
  dangerMuted: 'rgba(229, 72, 77, 0.15)',
  red: '#E5484D',
  redDark: '#B9333A',
  redMuted: 'rgba(229, 72, 77, 0.15)',
  redBorderSoft: 'rgba(229, 72, 77, 0.20)',

  warning: '#F2A33A',
  warningMuted: 'rgba(242, 163, 58, 0.15)',
  yellow: '#F2A33A',
  yellowMuted: 'rgba(242, 163, 58, 0.15)',

  info: '#5A8AE6',
  infoMuted: 'rgba(90, 138, 230, 0.15)',
  blue: '#5A8AE6',
  blueDark: '#3F70CC',
  blueMuted: 'rgba(90, 138, 230, 0.15)',

  // Accent variants — reserved for per-item menu/quick-action icon badges ONLY.
  // Each is a small ~24px circular badge. CTAs, borders, dividers never use these.
  // Kept narrow per spec §2 "one primary accent" — these are identity marks, not fills.
  lavender: '#B58BF5',
  lavenderDark: '#9968E3',
  lavenderLight: '#C9A8F8',
  lavenderMuted: 'rgba(181, 139, 245, 0.15)',
  purple: '#B58BF5',
  purpleDark: '#9968E3',
  purpleMuted: 'rgba(181, 139, 245, 0.15)',
  sky: '#7DD3FC',
  skyDark: '#38BDF8',
  skyMuted: 'rgba(125, 211, 252, 0.15)',
  cyan: '#5FD3E6',
  cyanMuted: 'rgba(95, 211, 230, 0.15)',
  rose: '#F9A8D4',
  roseDark: '#F472B6',
  roseMuted: 'rgba(249, 168, 212, 0.15)',
  peach: '#FDBA74',
  peachDark: '#FB923C',
  peachMuted: 'rgba(253, 186, 116, 0.15)',
  pink: '#F472B6',
  pinkMuted: 'rgba(244, 114, 182, 0.15)',

  // Brand colors for Platform Support (Swiggy/Zomato) — used on logo dots only,
  // never as a primary CTA. Kept as single source of truth so they aren't scattered.
  brandSwiggy: '#FC8019',
  brandZomato: '#E23744',

  // — Glass / pattern — keep working for legacy KnowYourRights glass reads,
  // re-tuned to look like deliberate frosted-dark, not generic blue glass.
  glassBg: 'rgba(20, 20, 20, 0.72)',
  glassBgHover: 'rgba(28, 28, 28, 0.82)',
  glassBorder: 'rgba(250, 250, 248, 0.08)',
  glassBorderHover: 'rgba(250, 250, 248, 0.14)',
  glassShadow: 'rgba(0, 0, 0, 0.32)',
  glassDarkBg: 'rgba(10, 10, 10, 0.85)',
  glassDarkBorder: 'rgba(250, 250, 248, 0.06)',

  // — Chat — user bubble = accent, AI bubble = surface —
  chatBg: '#0A0A0A',
  chatBgMid: '#141414',
  chatBgLight: '#1C1C1C',
  chatCard: '#141414',
  aiBubble: '#141414',
  aiBubbleBorder: 'rgba(250, 250, 248, 0.08)',
  userBubble: '#F63B05',
  userBubbleDark: '#C72F04',

  // — Overlay & shadows —
  overlay: 'rgba(0, 0, 0, 0.70)',
  overlayLight: 'rgba(0, 0, 0, 0.45)',
  overlayDark: 'rgba(0, 0, 0, 0.85)',
  overlayBlur: 'rgba(10, 10, 10, 0.92)',

  // Decorative — CampingScene orbs (faint, scarce — muted warm tones on dark)
  fireOrange: '#F63B05',
  fireYellow: '#F2A33A',
  fireRed: '#E5484D',
  fireGlow: 'rgba(246, 59, 5, 0.18)',
  logBrown: '#3A2010',
  moonGlow: 'rgba(250, 250, 248, 0.10)',

  // Gradient stops (used by LinearGradient arrays across the app)
  gradientStart: '#F63B05',
  gradientMid: '#E03806',
  gradientEnd: '#C72F04',
  gradientSurfaceStart: '#1C1C1C',
  gradientSurfaceEnd: '#141414',
  gradientParchmentStart: '#F1E4CC',
  gradientParchmentEnd: '#E8D9B8',
  gradientBaseStart: '#0A0A0A',
  gradientBaseEnd: '#141414',

  // Deprecated aliases (kept for any consumer I missed)
  placeholder: 'rgba(250, 250, 248, 0.35)',
  placeholderFocused: 'rgba(250, 250, 248, 0.60)',
  grayText: 'rgba(250, 250, 248, 0.35)',
  gray: 'rgba(250, 250, 248, 0.60)',
};

// ═══════════════════════════════════════════════════════════════════
// LIGHT MODE — dark has always been the design language but, for parity,
// provide a paper/parchment-led light variant. Light is optional support,
// not the engineered primary surface.
// ═══════════════════════════════════════════════════════════════════

export const LIGHT_COLORS = {
  ...COLORS,

  black: '#000000',
  bgBase: '#FAFAF8',
  background: '#FAFAF8',
  backgroundDark: '#F0EDE8',
  backgroundLight: '#FFFFFF',
  bgSurface: '#FFFFFF',
  bgSurface2: '#F5F2EE',
  bgParchment: '#F1E4CC',
  surface: '#FFFFFF',
  surfaceLight: '#F5F2EE',
  surfaceLighter: '#EDE9E3',
  surfaceDark: '#F0EDE8',
  surfaceCard: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  darkSection: '#0A0A0A',
  darkSectionLight: '#141414',
  darkSectionLighter: '#1C1C1C',
  parchment: '#F1E4CC',

  white: '#FAFAF8',
  textPrimary: '#0A0A0A',
  textSecondary: 'rgba(10, 10, 10, 0.60)',
  textMuted: 'rgba(10, 10, 10, 0.38)',
  textDisabled: 'rgba(10, 10, 10, 0.28)',
  textInverse: '#FAFAF8',
  textDark: '#0A0A0A',
  textOnDark: '#FAFAF8',
  textOnParchment: '#171310',
  textOnAccent: '#FAFAF8',
  textOnSuccess: '#FAFAF8',

  border: 'rgba(10, 10, 10, 0.10)',
  borderLight: 'rgba(10, 10, 10, 0.06)',
  borderMuted: 'rgba(10, 10, 10, 0.04)',
  borderStrong: 'rgba(10, 10, 10, 0.18)',
  borderFocus: '#F63B05',
  borderHairline: 'rgba(10, 10, 10, 0.10)',
  borderHairlineStrong: 'rgba(10, 10, 10, 0.18)',
  borderDark: 'rgba(10, 10, 10, 0.14)',

  accent: '#F63B05',
  accentGlow: 'rgba(246, 59, 5, 0.28)',
  accentMuted: 'rgba(246, 59, 5, 0.14)',
  accentBorder: 'rgba(246, 59, 5, 0.24)',

  orange: '#F63B05',
  orangeDark: '#C72F04',
  orangeLight: '#FF5A2A',
  orangeMuted: 'rgba(246, 59, 5, 0.14)',
  orangeGlow: 'rgba(246, 59, 5, 0.28)',

  success: '#2D6E3E',
  successMuted: 'rgba(45, 110, 62, 0.15)',
  green: '#2D6E3E',
  greenDark: '#1F5A2C',
  greenMuted: 'rgba(45, 110, 62, 0.15)',

  danger: '#B9333A',
  dangerMuted: 'rgba(185, 51, 58, 0.12)',
  red: '#B9333A',
  redDark: '#8A2530',
  redMuted: 'rgba(185, 51, 58, 0.12)',
  redBorderSoft: 'rgba(185, 51, 58, 0.22)',

  warning: '#B07208',
  warningMuted: 'rgba(176, 114, 8, 0.12)',
  yellow: '#B07208',
  yellowMuted: 'rgba(176, 114, 8, 0.12)',

  info: '#3F70CC',
  infoMuted: 'rgba(63, 112, 204, 0.12)',
  blue: '#3F70CC',
  blueDark: '#2D55A8',
  blueMuted: 'rgba(63, 112, 204, 0.12)',

  lavender: '#7C3AED',
  lavenderDark: '#6D28D9',
  lavenderLight: '#A78BFA',
  lavenderMuted: 'rgba(124, 58, 237, 0.12)',
  purple: '#7C3AED',
  purpleDark: '#6D28D9',
  purpleMuted: 'rgba(124, 58, 237, 0.12)',
  sky: '#38BDF8',
  skyDark: '#0EA5E9',
  skyMuted: 'rgba(56, 189, 248, 0.12)',
  cyan: '#0891B2',
  cyanMuted: 'rgba(8, 145, 178, 0.12)',
  rose: '#EC4899',
  roseDark: '#DB2777',
  roseMuted: 'rgba(236, 72, 153, 0.12)',
  peach: '#EA580C',
  peachDark: '#C2410C',
  peachMuted: 'rgba(234, 88, 12, 0.12)',
  pink: '#EC4899',
  pinkMuted: 'rgba(236, 72, 153, 0.12)',

  brandSwiggy: '#FC8019',
  brandZomato: '#E23744',

  glassBg: 'rgba(255, 255, 255, 0.72)',
  glassBgHover: 'rgba(255, 255, 255, 0.85)',
  glassBorder: 'rgba(10, 10, 10, 0.08)',
  glassBorderHover: 'rgba(10, 10, 10, 0.14)',
  glassShadow: 'rgba(10, 10, 10, 0.08)',
  glassDarkBg: 'rgba(255, 255, 255, 0.85)',
  glassDarkBorder: 'rgba(10, 10, 10, 0.06)',

  chatBg: '#FAFAF8',
  chatBgMid: '#FFFFFF',
  chatBgLight: '#F5F2EE',
  chatCard: '#FFFFFF',
  aiBubble: '#FFFFFF',
  aiBubbleBorder: 'rgba(10, 10, 10, 0.10)',
  userBubble: '#F63B05',
  userBubbleDark: '#C72F04',

  overlay: 'rgba(10, 10, 10, 0.55)',
  overlayLight: 'rgba(10, 10, 10, 0.30)',
  overlayDark: 'rgba(10, 10, 10, 0.78)',
  overlayBlur: 'rgba(250, 250, 248, 0.92)',

  fireOrange: '#F63B05',
  fireYellow: '#F2A33A',
  fireRed: '#E5484D',
  fireGlow: 'rgba(246, 59, 5, 0.22)',
  logBrown: '#3A2010',
  moonGlow: 'rgba(10, 10, 10, 0.10)',

  gradientStart: '#F63B05',
  gradientMid: '#E03806',
  gradientEnd: '#C72F04',
  gradientSurfaceStart: '#FFFFFF',
  gradientSurfaceEnd: '#F5F2EE',
  gradientParchmentStart: '#F1E4CC',
  gradientParchmentEnd: '#E8D9B8',
  gradientBaseStart: '#FAFAF8',
  gradientBaseEnd: '#F0EDE8',

  placeholder: 'rgba(10, 10, 10, 0.38)',
  placeholderFocused: 'rgba(10, 10, 10, 0.60)',
  grayText: 'rgba(10, 10, 10, 0.38)',
  gray: 'rgba(10, 10, 10, 0.60)',
};

// ═══════════════════════════════════════════════════════════════════
// THEME RESOLVER
// ═══════════════════════════════════════════════════════════════════

export function getColors(theme) {
  return theme === 'light' ? LIGHT_COLORS : COLORS;
}

// Backward compatibility: `import { COLORS } from '../constants/colors'`
// continues to return the dark palette (the engineered primary surface).
export default COLORS;
