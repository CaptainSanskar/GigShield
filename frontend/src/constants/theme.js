// GigShield Editorial Theme Tokens
// "Raw Identity, Precision-Engineered" — design deck re-engineered for daily-use app.
//
// Every value here is a multiple of the 4px base unit (spacing, layout),
// a calibrated elevation pair (contact + ambient shadows, never flat/harsh),
// a modular type scale (ratio 1.25), or a spring/cubic-bezier motion curve.
// Hard-coding any value downstream breaks the system.

import { Platform } from 'react-native';
import { COLORS } from './colors.js';

// ─── 4px Spacing Grid ───
export const SPACING = {
  0.5: 2,           // hairline adjustments (optical centering, etc.)
  xs: 4,            // space-1 — icon-to-label gaps
  1: 4,
  sm: 8,            // space-2 — tight internal padding
  2: 8,
  md: 12,           // space-3 — default internal card padding
  3: 12,
  lg: 16,           // space-4 — default gap between stacked elements
  4: 16,
  '5': 20,          // screen horizontal margin (mobile, consistent every screen)
  xl: 20,
  '6': 24,          // section spacing
  '2xl': 24,
  '7': 28,
  '3xl': 32,        // major section breaks
  '4xl': 40,
  '5xl': 48,        // screen-level top/bottom breathing room
  12: 48,
  '6xl': 64,
};

// ─── Corner Radius System ───
// One consistent token per component family. Sharp 0px reserved only for
// full-bleed numerals and photography. Elsewhere a small radius reads refined.
export const RADIUS = {
  none: 0,
  sm: 6,            // tags, small chips, inline buttons, step-number squares
  md: 12,           // cards, input fields, Highlight Bar
  lg: 20,           // modals, bottom sheets
  '2xl': 24,        // legacy alias (some large sheets/match existing LoginScreen auth container)
  '3xl': 28,        // legacy alias
  '4xl': 32,        // legacy alias
  full: 9999,       // pills, circular avatars/icons only where explicitly circular
};

// ─── Modular Type Scale (ratio 1.25) ───
// Condensed-bold ci display/headlines (Delivered via react-native-free system
// family on mobile — titles will use fontWeight/letterSpacing to evoke the
// condensed-bold-caps editorial register without bundling new fonts).
export const TYPOGRAPHY = {
  // Display hero numerals — Bold, condensed, tight tracking (-1%), tabular figures
  display:    { fontSize: 72, lineHeight: 80, fontWeight: '800', letterSpacing: -1.0, fontFeatureSettings: "'tnum'", textTransform: 'none' },
  hero:       { fontSize: 56, lineHeight: 64, fontWeight: '800', letterSpacing: -1.0, fontFeatureSettings: "'tnum'", textTransform: 'none' },
  '5xl':      { fontSize: 48, lineHeight: 56, fontWeight: '700', letterSpacing: -0.5 },
  '4xl':      { fontSize: 36, lineHeight: 44, fontWeight: '700', letterSpacing: -0.4 },

  // H1 / H2 — Bold condensed ALL CAPS tracking 0
  '3xl':      { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: 0.0, textTransform: 'uppercase' },
  '2xl':      { fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: 0.0, textTransform: 'uppercase' },

  // H3 — Semibold, Sentence case (section title)
  xl:         { fontSize: 20, lineHeight: 28, fontWeight: '700', letterSpacing: -0.1 },
  lg:         { fontSize: 18, lineHeight: 24, fontWeight: '600', letterSpacing: -0.1 },

  // Body — 15px, Regular, 1.5 line-height (spec exact)
  base:       { fontSize: 15, lineHeight: 22, fontWeight: '400', letterSpacing: 0.0 },
  md:         { fontSize: 15, lineHeight: 22, fontWeight: '400', letterSpacing: 0.0 },

  // Smaller body / form text
  sm:         { fontSize: 14, lineHeight: 20, fontWeight: '400', letterSpacing: 0.0 },
  xs:         { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: 0.0 },

  // Caption / Metadata — 12px Regular, 60% opacity
  micro:      { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.2 },

  // Label / Eyebrow — 11px Medium, ALL CAPS, tracking +10%
  label:      { fontSize: 11, lineHeight: 14, fontWeight: '500', letterSpacing: 1.1, textTransform: 'uppercase' },
  eyebrow:     { fontSize: 11, lineHeight: 14, fontWeight: '500', letterSpacing: 1.1, textTransform: 'uppercase' },
};

export const FONT_WEIGHT = {
  light: '300',
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
  black: '900',
};

export const FONT_FAMILIES = {
  // Two-family system — Space Grotesk for headings/display, Inter for body/UI.
  // On web, the family is referenced by CSS name (loaded via global.css @import).
  // On native, the expo-google-fonts module name is used (loaded in App.js via useFonts).
  heading:    Platform.OS === 'web' ? '"Space Grotesk"' : 'SpaceGrotesk_700Bold',
  headingMed: Platform.OS === 'web' ? '"Space Grotesk"' : 'SpaceGrotesk_500Medium',
  body:       Platform.OS === 'web' ? 'Inter'           : 'Inter_400Regular',
  bodyMedium: Platform.OS === 'web' ? 'Inter'           : 'Inter_500Medium',
  bodySemi:   Platform.OS === 'web' ? 'Inter'           : 'Inter_600SemiBold',
  // Keep mono inside the two-family rule — no third typeface anywhere.
  mono:       Platform.OS === 'web' ? 'Inter'           : 'Inter_400Regular',
};

// ─── Elevation & Shadow System ───
// Biggest lever for "expensive vs cheap". Never flat single shadow.
// Each level = a tight dark contact shadow + soft diffuse ambient shadow.
// 'accent.glow' (rgba(246,59,5,0.25), 24px blur) is reserved only for the
// press/focus state of the primary CTA — never used decoratively.
// Build shadow specs on local consts first to avoid TDZ with legacy aliases.
const ELEV0 = {
  shadowColor: 'transparent',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0,
  shadowRadius: 0,
  elevation: 0,
};
const ELEV1 = {
  shadowColor: COLORS.black,
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.40,
  shadowRadius: 2,
  elevation: 1,
};
const ELEV1_AMBIENT = {
  shadowColor: COLORS.black,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.24,
  shadowRadius: 8,
  elevation: 2,
};
const ELEV2 = {
  shadowColor: COLORS.black,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.45,
  shadowRadius: 4,
  elevation: 4,
};
const ELEV2_AMBIENT = {
  shadowColor: COLORS.black,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.32,
  shadowRadius: 24,
  elevation: 6,
};
const ELEV3 = {
  shadowColor: COLORS.black,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.50,
  shadowRadius: 8,
  elevation: 8,
};
const ELEV3_AMBIENT = {
  shadowColor: COLORS.black,
  shadowOffset: { width: 0, height: 16 },
  shadowOpacity: 0.40,
  shadowRadius: 48,
  elevation: 12,
};

export const SHADOWS = {
  // elevation-0: base surfaces, flat cards in a list — no lift
  none:      ELEV0,
  '0':       ELEV0,

  // elevation-1: resting cards that need slight lift
  '1':              ELEV1,
  '1-ambient':      ELEV1_AMBIENT,

  // elevation-2: FABs, active/selected cards
  '2':              ELEV2,
  '2-ambient':      ELEV2_AMBIENT,

  // elevation-3: modals, bottom sheets, popovers
  '3':              ELEV3,
  '3-ambient':      ELEV3_AMBIENT,

  // Backward-compatible aliases — map the old names onto the elevated layered system.
  xs:        { ...ELEV1,         shadowOpacity: 0.16, shadowRadius: 2 },
  sm:        { ...ELEV1,         shadowOpacity: 0.32 },
  md:        { ...ELEV1_AMBIENT },
  lg:        { ...ELEV2_AMBIENT },
  xl:        { ...ELEV3_AMBIENT },
  '2xl':     { ...ELEV3_AMBIENT, shadowRadius: 56 },

  // Accent shadows — colored glow reserved for press/focus on primary CTA + active states.
  // Per spec §2 the .glowAccent (25% accent, 24px blur) is the ONLY allowed glow effect.
  glowAccent: {
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 6,
  },
  // Legacy glow aliases — kept because existing components reference these names.
  glowOrange: {
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 24,
    elevation: 6,
  },
  glowOrangeSubtle: {
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.20,
    shadowRadius: 12,
    elevation: 4,
  },
  glowSuccess: {
    shadowColor: COLORS.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 5,
  },
  glowGreen: {
    shadowColor: COLORS.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 5,
  },
  glowRed: {
    shadowColor: COLORS.danger,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 16,
    elevation: 5,
  },
  glowPurple: {
    shadowColor: COLORS.lavender,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 5,
  },
  glowBlue: {
    shadowColor: COLORS.blue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
  },
};

// ─── Gradients ───
// Note: the editorial spec avoids gradients as decoration. The few allowed
// gradients are: hero card elevation, primary CTA press-state glow,
// and parchment callouts.
export const GRADIENTS = {
  // Primary CTA — solid accent; press state adds the .glow (rgba accent, 25%)
  primary:        [COLORS.accent, COLORS.accent],
  primaryDark:    [COLORS.accent, COLORS.accentDark || COLORS.orangeDark],
  primarySubtle:  [COLORS.accentGlow, 'rgba(246, 59, 5, 0.06)'],

  // Hero — accent at low opacity (most hero cards use bg.surface-2 w/ hairline border
  // per spec §2.1 "Default to bg.surface"). Reserved for marketing/empty-state moments.
  hero:              [COLORS.accent, COLORS.accentDark || COLORS.orangeDark],
  heroLight:         [COLORS.accent, COLORS.orangeLight || COLORS.accent],
  heroSubtle:        [COLORS.accentMuted, 'rgba(246, 59, 5, 0.04)'],

  // Surfaces — calm dark surface ramps. NEVER a gradient as decoration in-card;
  // these exist for the iPhone loader/background (full-bleed dark canvas).
  surface:           [COLORS.bgSurface, COLORS.bgSurface2],
  surfaceLight:      [COLORS.bgSurface2, COLORS.bgSurface],
  surfaceDark:       [COLORS.bgBase, COLORS.bgSurface2],

  // Parchment gradients — for the rationed callout moments (Stat Block, Comparison Table,
  // Step Flow "expanded" state). Same shadow scale, reduced opacity (×0.8).
  parchment:          [COLORS.gradientParchmentStart, COLORS.gradientParchmentEnd],
  parchmentHero:      [COLORS.bgParchment, COLORS.gradientParchmentEnd],

  // Glass — frosted dark glass (used by KnowYourRights inline glass pattern).
  glass:              [COLORS.glassBg, 'rgba(20, 20, 20, 0.55)'],
  glassBorder:        [COLORS.glassBorder, 'rgba(250, 250, 248, 0.04)'],

  // Dark section gradients (legacy, for nav / summary cards).
  darkSection:        [COLORS.bgBase, COLORS.bgSurface],
  darkSectionLight:   [COLORS.bgSurface, COLORS.bgSurface2],

  // Dark overlay backdrop
  darkOverlay:        [COLORS.overlay, COLORS.overlayLight],

  // Semantic gradients (kept narrow: success = resolved, danger = destructive-action)
  success:            [COLORS.success, COLORS.successDark || COLORS.greenDark],
  danger:             [COLORS.danger, COLORS.redDark],
  info:               [COLORS.blue, COLORS.blueDark],
  warning:            [COLORS.warning, COLORS.yellow],

  // Backward-compatible aliases for legacy gradient reads
  primaryFull:         [COLORS.accent, COLORS.accent, COLORS.accent],
  cardOrange:          [COLORS.orangeMuted, 'rgba(246, 59, 5, 0.04)'],
  cardSky:             [COLORS.skyMuted, 'rgba(125, 211, 252, 0.04)'],
  cardRose:            [COLORS.roseMuted, 'rgba(249, 168, 212, 0.04)'],
  cardPeach:           [COLORS.peachMuted, 'rgba(253, 186, 116, 0.04)'],
  cardGreen:           [COLORS.greenMuted, 'rgba(62, 143, 82, 0.04)'],
  cardPurple:          [COLORS.lavenderMuted, 'rgba(181, 139, 245, 0.04)'],
  cardYellow:          [COLORS.yellowMuted, 'rgba(242, 163, 58, 0.04)'],

  // App.js loader / background canvas
  base:                 [COLORS.bgBase, COLORS.bgSurface],
  baseDark:             [COLORS.backgroundDark, COLORS.bgBase, COLORS.bgSurface],
};

// ─── Motion & Micro-interactions ───
// User-caused motion: spring physics (never linear).
// System-caused motion: crisp cubic-bezier.
export const ANIMATIONS = {
  duration: {
    fast:        120,    // ms — toast out, button scale return
    normal:      240,    // ms — toast in, SectionHeader fade
    slow:        300,    // ms — backdrop fade
    slower:      400,    // ms — stat-block number reveal (count-up)
    slowest:     600,
    entrance:    280,    // screen push cubic-bezier
    exit:        180,    // faster than entrance
    stepFlow:    260,    // expanding step
    statCount:  480,     // Stat Block count-up (per spec 400–600ms)
  },

  // Spring curves — direct user touches (taps, drags, swipes)
  spring: {
    buttonPress:    { damping: 28, stiffness: 400, mass: 1 },     // ~180ms settle
    tabSwitch:      { damping: 24, stiffness: 300, mass: 1 },     // ~220ms, 2–3% overshoot
    modalOpen:      { damping: 26, stiffness: 260, mass: 1 },     // ~300ms settle
    stepFlow:       { damping: 26, stiffness: 280, mass: 1 },     // ~260ms settle
    gentle:         { damping: 20, stiffness: 120, mass: 1 },
    bouncy:         { damping: 12, stiffness: 200, mass: 1 },
    smooth:         { damping: 25, stiffness: 100, mass: 1 },
    default:        { damping: 15, stiffness: 150, mass: 1 },
  },

  // Cubic-bezier easing — system-caused motion
  easing: {
    screenPush:      [0.32, 0.72, 0, 1],         // 280ms
    toastIn:         [0.16, 1, 0.3, 1],           // 240ms — ease-out-expo
    toastOut:        [0.7, 0, 0.84, 0],           // 180ms out
    statReveal:      [0.16, 1, 0.3, 1],           // 480ms count up
    standard:        [0.25, 0.1, 0.25, 1],
  },

  stagger: {
    item: 50,
    list: 30,
    statBlock: 80,    // Staggers 3–4 stat columns (Stat Block)
    stepFlow: 100,    // Staggers Step Flow bullets
  },
};

// ─── Z-index ladder ───
export const Z_INDEX = {
  base:      0,
  card:      10,
  header:    20,
  overlay:   30,
  modal:     40,
  toast:     50,
  tooltip:   60,
  nav:       100,
};

// ─── Layout ───
// Screen horizontal margin is 20px on mobile — consistent every screen, per spec.
export const LAYOUT = {
  screenPaddingHorizontal: 20,
  screenPaddingVertical: 16,
  cardPadding:           12,       // space-3 (default internal card padding)
  cardPaddingLg:         16,       // space-4
  cardPaddingXl:         24,       // space-6
  sectionGap:            24,       // space-6
  sectionGapLg:          32,       // space-3xl
  itemGap:               12,       // space-3
  headerHeight:          56,
  tabBarHeight:          72,
  bottomSheetHandle:     40,
  hairline:              1,        // border.hairline @ 8% alpha
};

export default {
  SPACING, RADIUS, TYPOGRAPHY, FONT_WEIGHT, FONT_FAMILIES,
  SHADOWS, GRADIENTS, ANIMATIONS, Z_INDEX, LAYOUT,
};
