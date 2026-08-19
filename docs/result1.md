# GigApp UI/UX Design Review

> **Rubric:** Apple Design Awards / Awwwards / Stripe-tier standard
> **Calibration:** 1–3 = default/unstyled, 4–5 = generic, 6–7 = professional with rough edges, 8 = excellent, 9–10 = category-defining

---

## Screen: LoginScreen

**What I see:** Full-bleed animated background (gradient + floating orbs + grid lines), dual orange glow orbs, spring-animated logo with orange glow blur behind it, glass card (BlurView) for auth form, terms of service text, staggered entrance animation.

**Scores:**
- Visual hierarchy & layout: 7/10 — Logo is clear focal point, auth form well-separated, but glow orbs feel slightly excessive; the "Your Legal Shield" tagline is strong
- Color system: 7/10 — Dark palette with orange accent is consistent, but rgba(15,23,42,0.7) inline (not from COLORS tokens) and COLORS.orangeDark + '1A' string concatenation are fragile
- Typography: 7/10 — Clear hierarchy (24px tagline, 15px subtitle, 11px terms), but no custom font families visible (system font)
- Spacing & consistency: 6/10 — paddingTop:80 is arbitrary; the spacer flex:1 is clever but the authSection paddingBottom:40 feels disconnected from the grid
- Motion & micro-interaction: 7/10 — Spring logo + sequential fade/slide is polished, but LoginForm buttons are the only interactive feedback
- Content quality & realism: 7/10 — "Your Legal Shield" and "AI-powered protection for gig workers" are solid; terms text is generic
- Accessibility: 5/10 — LoginForm has labels but the LoginScreen itself has zero accessibilityLabel/accessibilityHint on the logo, tagline, or background elements
- Information architecture & flow: 7/10 — Clear single-purpose screen, but no loading state visible during auth
- Brand distinctiveness: 7/10 — The CampingScene + glow orbs + glass card combo is distinctive; "GigShield" branding is clear

**Weighted overall: 6.8/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The glow orbs feel over-designed compared to Stripe's restrained glass effects. The system font and lack of custom typography weaken brand identity. The accessibility gaps on the hero screen are unacceptable for a $50B-tier product.

**Top 3 fixes:**
1. Add accessibility labels to logo, tagline, and background elements
2. Use a custom font (EB Garamond for headings, Lato for body) — currently all system font
3. Remove or tone down the dual glow orbs; they compete with the logo for attention

---

## Screen: ChatScreen

**What I see:** Gradient background with decorative orange glow strips (right side skewed -15deg, left circle), ChatHeader with avatar + online status + hamburger menu, message list with AI/user bubbles, empty state with emoji icon in orange circle + suggestion chips, fixed bottom composer.

**Scores:**
- Visual hierarchy & layout: 7/10 — Empty state is centered and clear, messages list scrolls properly, composer is fixed at bottom
- Color system: 7/10 — Consistent COLORS tokens, but rgba(249, 115, 22, 0.04) and rgba(249, 115, 22, 0.06) are inline (not from colors.js)
- Typography: 6/10 — Empty title is 20px (good), but suggestion chips are generic text with no visual distinction
- Spacing & consistency: 6/10 — The glow strips are decorative but feel like noise; paddingTop:16 on messages is tight
- Motion & micro-interaction: 6/10 — Fade-in on mount is good, but suggestion chips have no onPress handler (they're static Views, not Pressable)
- Content quality & realism: 6/10 — Suggestion chips ("My rights as a worker", "Report workplace issue", "Legal letter draft") are decent but the emoji ⚖️ feels unprofessional for a legal app
- Accessibility: 6/10 — ChatMessage has accessibilityLabel, but suggestion chips have no accessibilityHint
- Information architecture & flow: 7/10 — Preloaded message flow from KnowYourRights is smart; typing indicator is good
- Brand distinctiveness: 6/10 — The glow strips are unique but the overall chat layout is standard

**Weighted overall: 6.3/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The suggestion chips being non-interactive is a UX dead end. The emoji ⚖️ feels cheap. Stripe's chat interfaces are more restrained and functional.

**Top 3 fixes:**
1. Make suggestion chips interactive (onPress → handleSend)
2. Replace emoji with Ionicons or custom SVG icon
3. Move inline rgba values to COLORS tokens

---

## Screen: EvidenceVaultScreen

**What I see:** Gradient background, custom header with back button + title + count badge, filter row with horizontal chips (All, Photos, Videos, Documents, Chat Screenshots, Audio), 3-column grid with thumbnails/placeholder icons, GPS badges, multi-select mode with action bar, FAB with gradient, bottom sheet for add options.

**Scores:**
- Visual hierarchy & layout: 7/10 — Grid is well-structured, FAB is prominent, filter chips are clear. But the header paddingTop:52 is hardcoded (not safe-area aware)
- Color system: 7/10 — COLORS tokens used consistently, but rgba(249,115,22,0.3) and rgba(16,185,129,0.3) are inline in gpsBadge/checkbox styles
- Typography: 6/10 — Title is 18px, filter text is 12px, date text is 10px — the scale works but the date text is very small
- Spacing & consistency: 6/10 — COLS=3, GAP=8 is solid, but the grid item borderRadius:12 is inconsistent with sheet borderRadius:24
- Motion & micro-interaction: 7/10 — Staggered grid entrance, FAB press scale, filter press with haptic — good
- Content quality & realism: 6/10 — "No evidence yet" + "Capture or upload evidence to get started" is clear, but the DATABASE_SETUP_REQUIRED error state uses emoji 🔧 which feels unprofessional
- Accessibility: 8/10 — Excellent: accessibilityLabel, accessibilityHint, accessibilityRole, accessibilityState on filter chips and grid items
- Information architecture & flow: 7/10 — Multi-select → Generate Timeline/Letter flow is clear; web vs native sheet handling is smart
- Brand distinctiveness: 6/10 — The grid layout is standard; the FAB gradient is the most distinctive element

**Weighted overall: 6.7/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The hardcoded paddingTop:52 is a safety hazard. The DATABASE_SETUP_REQUIRED error state with emoji feels like a developer debugging screen, not a production UI.

**Top 3 fixes:**
1. Replace hardcoded paddingTop:52 with safe area inset
2. Replace emoji in error states with Ionicons
3. Move inline rgba values to COLORS tokens

---

## Screen: TimelineScreen

**What I see:** Gradient background, header with back button + title, saved cases section with glass cards, "Create New Timeline" section with emoji icon + gradient button, loading state with orange spinner, timeline view with editable entries (orange dots + glass cards), save/generate letter actions, disclaimer at bottom.

**Scores:**
- Visual hierarchy & layout: 6/10 — The dual-mode (cases list vs timeline editor) is confusing; the 📅 emoji in the new section feels out of place
- Color system: 7/10 — COLORS tokens used well, but shadowColor: '#000' is hardcoded in caseCard and entryCard
- Typography: 6/10 — Section title 16px, entry time 11px (orange), entry desc 13px — functional but no heading font
- Spacing & consistency: 6/10 — The entryDot is 12px with a glow shadow — nice touch, but the timeline list has no vertical line connecting dots
- Motion & micro-interaction: 7/10 — Staggered cases + entries, LayoutAnimation transitions, haptic on button press
- Content quality & realism: 6/10 — "e.g., Swiggy suspension - June 2026" placeholder is realistic; "Save as Case" is clear
- Accessibility: 7/10 — Back button, case cards, and action buttons all have labels/hints
- Information architecture & flow: 5/10 — The flow from EvidenceVault → Timeline is unclear; the screen tries to be both a case list and a timeline editor
- Brand distinctiveness: 5/10 — The emoji 📅 and the basic timeline layout feel generic

**Weighted overall: 6.0/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The dual-purpose layout (cases + editor) creates confusion. The 📅 emoji is unprofessional. The timeline view lacks visual connection between dots.

**Top 3 fixes:**
1. Replace 📅 emoji with Ionicons calendar outline
2. Add a vertical line connecting timeline dots for visual continuity
3. Separate the "saved cases" and "create new" flows into distinct sections with clear visual hierarchy

---

## Screen: KnowYourRightsScreen

**What I see:** Gradient background, header with back button + title + EN/HI language toggle, search input, accordion-style category cards (expand/collapse with LayoutAnimation), "Ask AI" gradient buttons, DisclaimerBanner at bottom.

**Scores:**
- Visual hierarchy & layout: 7/10 — Search → categories → items is clear; the EN/HI toggle is well-placed
- Color system: 7/10 — COLORS tokens consistent, but shadowColor: '#000' hardcoded in categoryCard
- Typography: 6/10 — Category name 16px, item title 14px, body 13px, source 10px — functional but the 10px source text is very small
- Spacing & consistency: 6/10 — The categoryCard borderRadius:16 matches other cards, but the itemCard uses surfaceLighter (different from glassBg used elsewhere)
- Motion & micro-interaction: 7/10 — LayoutAnimation expand/collapse, staggered entrance, haptic on expand — good
- Content quality & realism: 7/10 — Hindi translations are a real feature; "Ask AI" button that navigates to Chat is smart
- Accessibility: 7/10 — Category headers have expanded state, search has role="search"
- Information architecture & flow: 7/10 — The "Ask AI" → Chat with preloaded message is excellent UX
- Brand distinctiveness: 6/10 — The language toggle and legal content are distinctive, but the accordion pattern is standard

**Weighted overall: 6.6/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The 10px source text fails accessibility. The mixed card styles (glassBg vs surfaceLighter) break visual consistency.

**Top 3 fixes:**
1. Increase source_law font size to at least 11px
2. Unify card styles (use glassBg consistently)
3. Move shadowColor: '#000' to a COLORS token

---

## Screen: LetterGeneratorScreen

**What I see:** Gradient background, header with back button + title, 3-step wizard (select type → details → generated letter), glass cards for letter types, gradient generate button, editable letter textarea, action row (Regenerate, Copy, Download PDF, Save Draft) with colored gradient buttons, DisclaimerBanner.

**Scores:**
- Visual hierarchy & layout: 7/10 — The 3-step wizard is clear; the "← Edit Details" back navigation is smart
- Color system: 8/10 — Orange, green, blue, purple gradient buttons for different actions — excellent color coding
- Typography: 6/10 — Section title 16px, type label 15px, action text 13px — functional but no heading font
- Spacing & consistency: 6/10 — The actionRow gap:12 is consistent, but the generateBtn marginVertical:20 feels arbitrary
- Motion & micro-interaction: 7/10 — LayoutAnimation step transitions, haptic on type select — good
- Content quality & realism: 7/10 — Letter types (Appeal, Payment Dispute, Termination, Labour Complaint, Custom) are realistic; recipient auto-fill by platform is smart
- Accessibility: 7/10 — All buttons have labels/hints; the wizard steps are clear
- Information architecture & flow: 8/10 — The flow from EvidenceVault → LetterGenerator with prefilled data is excellent; the "← Edit Details" back nav is a great UX pattern
- Brand distinctiveness: 7/10 — The 4-color action buttons (orange/green/blue/purple) are distinctive and meaningful

**Weighted overall: 6.9/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** Close but not quite. The wizard flow is solid, but the typography needs a heading font. The action buttons are the strongest visual element.

**Top 3 fixes:**
1. Add custom heading font (EB Garamond) for section titles
2. Replace the plain text "← Edit Details" with a styled back button
3. Add loading skeleton for the letter generation step

---

## Screen: PlatformSupportScreen

**What I see:** Gradient background, header with back button + title + EN/HI toggle, platform picker (Swiggy/Zomato) with colored dots and gradient overlays, tab row for sections, info cards with "last verified" dates, "Generate Letter" gradient button, DisclaimerBanner.

**Scores:**
- Visual hierarchy & layout: 7/10 — Platform picker → tabs → content is clear; the colored dots are a nice touch
- Color system: 7/10 — Platform-specific colors (Swiggy orange, Zomato red) are used well; opacity: 0.15 on platformCardGradient is consistent
- Typography: 6/10 — Platform name 18px, tab text 12px, card title 15px, body 13px, lastVerified 11px — functional but the 11px is small
- Spacing & consistency: 6/10 — The tabRow gap:8 is tight; the platformCard padding:20 is generous
- Motion & micro-interaction: 7/10 — LayoutAnimation tab transitions, haptic on platform select — good
- Content quality & realism: 7/10 — "Last verified: {date}" adds credibility; the platform-specific sections are realistic
- Accessibility: 7/10 — Tabs have selected state, platform cards have hints
- Information architecture & flow: 7/10 — Platform → section → Generate Letter flow is clear
- Brand distinctiveness: 7/10 — The platform-specific branding (colored dots, gradient overlays) is distinctive

**Weighted overall: 6.7/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The 11px lastVerified text fails accessibility. The tab layout feels cramped.

**Top 3 fixes:**
1. Increase lastVerified font size to 12px
2. Add more spacing between tabs (gap: 12 instead of 8)
3. Add a visual indicator for the active tab (underline or pill shape instead of just gradient background)

---

## Screen: EmergencyContactsScreen

**What I see:** Gradient background, header with back button + title, categorized contact sections (Emergency Services, Legal & Labour, Platform Support), contact cards with Ionicons + name + number + "Call" badge, personal contacts section with "+ Add" button, animated add form (slide-in), DisclaimerBanner.

**Scores:**
- Visual hierarchy & layout: 7/10 — Categories are clear; the personal contacts section is well-separated
- Color system: 7/10 — COLORS tokens consistent, but rgba(249,115,22,0.3) and rgba(16,185,129,0.3) are inline
- Typography: 6/10 — Section title 16px, contact name 14px, number 13px, alt number 11px — functional
- Spacing & consistency: 6/10 — The contactCard borderRadius:16 matches other cards; the addForm borderRadius:16 is consistent
- Motion & micro-interaction: 7/10 — Staggered contacts, spring-animated form slide-in, haptic on call — good
- Content quality & realism: 7/10 — Real contact categories (government, legal, platform); the personal contacts feature is practical
- Accessibility: 8/10 — Excellent: call hints, remove hints, add form hints, contact labels with name + number
- Information architecture & flow: 7/10 — The call action is clear; the add/remove personal contacts flow is intuitive
- Brand distinctiveness: 6/10 — The contact cards are standard; the "Call" badge is a nice touch

**Weighted overall: 6.8/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The inline rgba values break the design system. The alt number 11px is too small.

**Top 3 fixes:**
1. Move inline rgba values to COLORS tokens
2. Increase alt_number font size to 12px
3. Add a visual separator between emergency and personal contacts sections

---

## Screen: DocumentAnalyzerScreen

**What I see:** Gradient background, header with back button + title, pick section with emoji icon + "Take Photo" / "Upload File" buttons, image preview with "Change Image" link, analyze button, result section with glass card, save/generate letter actions, disclaimer.

**Scores:**
- Visual hierarchy & layout: 6/10 — The pick → analyze → result flow is clear, but the emoji 📄 feels unprofessional
- Color system: 6/10 — COLORS tokens used, but the disclaimer is inline `<View>` with manual styling instead of DisclaimerBanner component
- Typography: 6/10 — Pick title 18px, desc 13px, result title 16px, result text 14px — functional
- Spacing & consistency: 5/10 — The disclaimer uses inline styles instead of the shared DisclaimerBanner component; the preview height:300 is hardcoded
- Motion & micro-interaction: 4/10 — No animation hooks used; the screen is static (no entrance animation, no loading skeleton)
- Content quality & realism: 6/10 — "Upload a photo or take a picture of your contract, notice, or any legal document" is descriptive
- Accessibility: 6/10 — Buttons have labels/hints, but the header uses TouchableOpacity instead of PressableScale (no haptic)
- Information architecture & flow: 6/10 — The flow is clear, but there's no back button in the header (uses TouchableOpacity without PressableScale)
- Brand distinctiveness: 5/10 — The emoji and basic layout feel generic

**Weighted overall: 5.5/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The emoji, lack of animations, inconsistent component usage (TouchableOpacity vs PressableScale), and inline disclaimer are all issues.

**Top 3 fixes:**
1. Replace emoji with Ionicons document icon
2. Add entrance animation (useFadeIn or useSlideUp)
3. Replace inline disclaimer with DisclaimerBanner component; use PressableScale for header buttons

---

## Screen: EvidenceCameraScreen

**What I see:** Full-screen camera view, close button (X) with overlay, timestamp badge, capture bar with orange ring button, preview mode with slide-up note section, permission request screen with staggered animation.

**Scores:**
- Visual hierarchy & layout: 7/10 — The camera UI is standard and clear; the capture button is prominent
- Color system: 6/10 — COLORS.black is used intentionally for camera background (good comment explaining why), but the preview noteSection uses surfaceLight (not gradient)
- Typography: 5/10 — The timestamp text is 12px, GPS text is 10px — too small for a camera screen where users are likely outdoors
- Spacing & consistency: 6/10 — The capture bar paddingVertical:20 is generous; the preview actions gap:12 is tight
- Motion & micro-interaction: 7/10 — Staggered permission entrance, spring preview slide-in, capture button scale — good
- Content quality & realism: 6/10 — "Add a note about what this shows..." is helpful; the GPS coordinates add credibility
- Accessibility: 7/10 — All buttons have labels/hints; the camera permission screen is well-labeled
- Information architecture & flow: 7/10 — The camera → preview → save flow is intuitive; the "Back" and "Retake" buttons are clear
- Brand distinctiveness: 6/10 — The orange capture button with glow is distinctive; the rest is standard camera UI

**Weighted overall: 6.2/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The 10px GPS text fails accessibility. The preview noteSection lacks the glass morphism treatment used elsewhere.

**Top 3 fixes:**
1. Increase GPS text font size to 12px
2. Apply glass morphism styling to the preview noteSection
3. Add a gradient overlay to the capture bar for visual consistency

---

## Screen: EvidenceDetailScreen

**What I see:** Gradient background, header with back button + title + delete button, evidence image with borderRadius:16, info card with type/captured/GPS/source rows, note card with edit/save, action buttons (Add to Timeline, Generate Letter), disclaimer.

**Scores:**
- Visual hierarchy & layout: 7/10 — The image → info → notes → actions flow is clear
- Color system: 7/10 — COLORS tokens consistent, but rgba(239,68,68,0.3) is inline in deleteBtn
- Typography: 6/10 — Title 18px, label 13px, value 13px, note title 16px — functional
- Spacing & consistency: 6/10 — The image borderRadius:16 with marginHorizontal:16 is consistent; the infoCard padding:16 matches
- Motion & micro-interaction: 6/10 — Fade-in animation on load is good, but no haptic on action buttons (uses TouchableOpacity not PressableScale)
- Content quality & realism: 6/10 — The info rows are factual; "No note added" is clear
- Accessibility: 6/10 — Header buttons have labels, but the action buttons use TouchableOpacity (no PressableScale haptic)
- Information architecture & flow: 7/10 — The edit note → save flow is intuitive; the action buttons lead to Timeline/LetterGenerator
- Brand distinctiveness: 5/10 — The layout is standard detail screen; nothing distinctive

**Weighted overall: 6.1/10**

**Would this survive next to Uber/Airbnb/Cash App/Linear/Stripe?** No. The TouchableOpacity usage instead of PressableScale breaks the haptic pattern. The inline rgba in deleteBtn is inconsistent.

**Top 3 fixes:**
1. Replace TouchableOpacity with PressableScale for haptic feedback on all interactive elements
2. Move inline rgba to COLORS token
3. Add a subtle entrance animation for the info card

---

## Overall App Score: 6.4/10

### What's stopping it from being 8+:

1. **Inconsistent component usage** — Some screens use `PressableScale` (haptic), others use `TouchableOpacity` (no haptic). DocumentAnalyzer and EvidenceDetail are the worst offenders.

2. **Emoji usage** — 📄, 📅, 🔧, ⚖️ appear across multiple screens. These feel unprofessional for a legal app. Replace with Ionicons throughout.

3. **Inline colors** — `rgba(249,115,22,0.3)`, `rgba(16,185,129,0.3)`, `shadowColor: '#000'` appear in ~6 screens. These break the COLORS token system.

4. **No custom typography** — All text is system font. The `fontFamily.heading` and `fontFamily.body` defined in tailwind.config.js are never used in screens.

5. **Hardcoded safe area values** — `paddingTop: 52` appears in every screen header instead of using `useSafeAreaInsets()`.

6. **Shared components unused** — `ScreenHeader`, `DisclaimerBanner` (partially used), `GlassCard`, `GradientButton` exist in `components/ui/` but screens define their own inline headers and cards.

7. **Accessibility gaps** — LoginScreen has zero accessibility labels. Suggestion chips in ChatScreen are non-interactive. Some font sizes (10px, 11px) fail WCAG AA.

8. **Missing animations** — DocumentAnalyzer and EvidenceDetail have no entrance animations. EvidenceVault's DATABASE_SETUP_REQUIRED error state uses emoji.

---

## Screen-by-Screen Score Summary

| Screen | Score |
|---|---|
| LoginScreen | 6.8 |
| ChatScreen | 6.3 |
| EvidenceVaultScreen | 6.7 |
| TimelineScreen | 6.0 |
| KnowYourRightsScreen | 6.6 |
| LetterGeneratorScreen | 6.9 |
| PlatformSupportScreen | 6.7 |
| EmergencyContactsScreen | 6.8 |
| DocumentAnalyzerScreen | 5.5 |
| EvidenceCameraScreen | 6.2 |
| EvidenceDetailScreen | 6.1 |
| **Overall** | **6.4** |
