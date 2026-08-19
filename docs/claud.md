# GigShield - Design System & Development Guide

## Overview
GigShield is a premium legal aid application for gig workers. The UI/UX follows the "Trust & Authority" design style with a dark premium theme, orange accent color, and professional typography.

**Design Value Target:** $50B Quality Application

---

## Design System

### Color Palette
| Token | Value | Usage |
|-------|-------|-------|
| Primary | `#F97316` | Buttons, links, FABs, active states |
| Primary Dark | `#EA580C` | Pressed states, gradients |
| Surface | `#0F172A` | Main background |
| Surface Light | `#1E293B` | Cards, elevated surfaces |
| Surface Lighter | `#334155` | Borders, dividers |
| Text Primary | `#F8FAFC` | Headings, primary text |
| Text Secondary | `#94A3B8` | Descriptions, labels |
| Text Muted | `#64748B` | Placeholders, hints |
| Danger | `#EF4444` | Delete, errors |
| Success | `#10B981` | Online, confirmations |
| Info | `#3B82F6` | Links, secondary actions |
| Glass BG | `rgba(255,255,255,0.06)` | Glass morphism surfaces |
| Glass Border | `rgba(255,255,255,0.12)` | Glass morphism borders |

### Typography
| Element | Font | Size | Weight |
|---------|------|------|--------|
| Hero/Display | EB Garamond | 40-48px | 700-800 |
| H1 | EB Garamond | 30px | 700 |
| H2 | EB Garamond | 24px | 600-700 |
| H3 | Lato | 20px | 600-700 |
| Body | Lato | 16px | 400 |
| Body Small | Lato | 14px | 400 |
| Caption | Lato | 12px | 400-500 |
| Label | Lato | 14px | 500-600 |

### Spacing Scale
| Token | Value |
|-------|-------|
| xs | 4px |
| sm | 8px |
| md | 12px |
| lg | 16px |
| xl | 20px |
| 2xl | 24px |
| 3xl | 32px |
| 4xl | 40px |
| 5xl | 48px |

### Border Radius
| Token | Value | Usage |
|-------|-------|-------|
| sm | 6px | Small elements |
| md | 10px | Inputs, chips |
| lg | 14px | Cards, buttons |
| xl | 18px | Modals, sheets |
| 2xl | 24px | Bottom sheets |
| full | 9999px | Avatars, pills |

### Shadows
| Token | Usage |
|-------|-------|
| sm | Subtle elevation |
| md | Cards, buttons |
| lg | Modals, overlays |
| glow-orange | Primary action glow |
| glass | Glass morphism effect |

---

## Component Patterns

### Glass Card
```
Background: rgba(255,255,255,0.06)
Border: 1px solid rgba(255,255,255,0.12)
Border Radius: 14px
Backdrop Filter: blur(12px)
Shadow: 0 8px 32px rgba(0,0,0,0.3)
```

### Gradient Button
```
Background: linear-gradient(135deg, #F97316, #EA580C)
Border Radius: 12px
Padding: 14px 24px
Shadow: 0 0 16px rgba(249,115,22,0.4)
Press: Scale 0.97 + Haptic
```

### Premium Header
```
Background: rgba(15,23,42,0.85)
Backdrop Filter: blur(20px)
Border Bottom: 1px solid rgba(255,255,255,0.08)
Height: 56px + Safe Area
```

### Chat Bubble (User)
```
Background: #F97316
Border Radius: 18px 18px 4px 18px
Padding: 12px 16px
Shadow: 0 2px 8px rgba(249,115,22,0.3)
```

### Chat Bubble (AI)
```
Background: #1E293B
Border: 1px solid rgba(249,115,22,0.2)
Border Radius: 18px 18px 18px 4px
Padding: 12px 16px
```

---

## Animation Guidelines

### Timing
| Type | Duration | Easing |
|------|----------|--------|
| Micro-interaction | 150-250ms | ease-out |
| Page transition | 300-350ms | spring |
| Modal open | 300ms | spring |
| Modal close | 200ms | ease-in |
| Stagger delay | 50ms per item | - |

### Haptic Feedback
| Action | Type |
|--------|------|
| Button press | Light |
| Success | Notification success |
| Error | Notification error |
| Long press | Heavy |
| Toggle | Selection |

### Spring Physics
```javascript
// Default
{ damping: 15, stiffness: 150 }

// Gentle
{ damping: 20, stiffness: 120 }

// Bouncy
{ damping: 12, stiffness: 200 }

// Smooth
{ damping: 25, stiffness: 100 }
```

---

## UX Rules (UI/UX Pro Max)

### Critical
1. Touch targets minimum 44x44pt
2. Contrast ratio 4.5:1 minimum
3. Visible focus states
4. Screen reader labels on all interactive elements
5. Reduced motion support

### High Priority
6. Loading states for async operations >300ms
7. Error messages near the problem
8. Consistent navigation patterns
9. Safe area compliance
10. No horizontal scroll on mobile

### Medium Priority
11. Skeleton loading for lists
12. Empty states with CTA
13. Progressive disclosure
14. Undo support for destructive actions
15. Form validation on blur

---

## File Structure
```
src/
├── components/
│   ├── ui/           # Shared UI components
│   │   ├── GlassCard.jsx
│   │   ├── GradientButton.jsx
│   │   ├── ShimmerButton.jsx
│   │   ├── PremiumHeader.jsx
│   │   ├── ShimmerLoading.jsx
│   │   ├── Avatar.jsx
│   │   ├── Badge.jsx
│   │   ├── Chip.jsx
│   │   ├── FloatingActionButton.jsx
│   │   ├── EmptyState.jsx
│   │   ├── PremiumBottomSheet.jsx
│   │   └── DisclaimerBanner.jsx
│   ├── ChatComposer.js
│   ├── ChatHeader.js
│   ├── ChatMessage.js
│   ├── LoginForm.js
│   ├── MenuModal.js
│   └── ...
├── screens/          # Screen components
├── constants/
│   ├── theme.js      # Design tokens
│   └── colors.js     # Color palette
├── animations/
│   └── useAnimations.js
├── services/
├── storage/
└── utils/
```

---

## Technology Stack
- **Framework:** React Native + Expo SDK 57
- **Styling:** NativeWind (Tailwind CSS) + StyleSheet
- **Animation:** react-native-reanimated + Animated API
- **Haptics:** expo-haptics
- **Blur:** expo-blur
- **Icons:** react-native-svg (SVG paths, no emoji)
- **Navigation:** @react-navigation/native-stack v7

---

## Pre-Delivery Checklist

### Visual Quality
- [ ] No emojis used as icons (SVG only)
- [ ] Consistent icon family and style
- [ ] Pressed-state visuals don't shift layout
- [ ] Semantic theme tokens used consistently

### Interaction
- [ ] All tappable elements have pressed feedback
- [ ] Touch targets >= 44x44pt
- [ ] Micro-interaction timing 150-300ms
- [ ] Disabled states are visually clear
- [ ] Screen reader focus order matches visual

### Layout
- [ ] Safe areas respected
- [ ] Scroll content not hidden behind fixed bars
- [ ] 8pt spacing rhythm maintained
- [ ] Verified on 375px, 428px, 768px

### Accessibility
- [ ] All images/icons have accessibility labels
- [ ] Form fields have labels and hints
- [ ] Color not the only indicator
- [ ] Reduced motion supported
