# GigApp (Gig Shield) — Mid-Development Comprehensive Audit Report

**Audit Date:** July 5, 2026
**Application:** GigApp (Gig Shield) — React Native / Expo (SDK 57)
**Stage:** ~50% development
**Total Source Files:** 44 | **Screens:** 11 | **Components:** 17 | **Services:** 3 | **Utilities:** 3

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Issue Inventory](#2-issue-inventory)
3. [Future Risks](#3-future-risks)
4. [Inconsistencies](#4-inconsistencies)
5. [Missing Validations & Edge Cases](#5-missing-validations--edge-cases)
6. [Disconnected / Unfinished Features](#6-disconnected--unfinished-features)
7. [Architecture Conflicts](#7-architecture-conflicts)
8. [Recommendations](#8-recommendations)
9. [Final Scores](#9-final-scores)
10. [Top 20 Issues Before Continuing](#10-top-20-issues-before-continuing)
11. [Top 10 Future Blockers](#11-top-10-future-blockers)

---

## 1. Executive Summary

GigApp is a React Native (Expo) mobile app for Indian gig workers, providing legal AI chat, evidence management, timeline generation, letter drafting, and emergency contacts. The backend is Supabase (PostgreSQL + Auth + Storage). AI features use OpenRouter (Nvidia Nemotron Nano 12B).

**Strengths:** The app has a coherent feature set, clean Supabase RLS policies, a centralized API layer, and thoughtful UX patterns like the camping-themed login scene. The database schema is well-structured.

**Critical Concerns:** Two exposed API keys (one hardcoded in source, one in an HTML file), broken Google OAuth flow, zero accessibility support, no tests, no TypeScript, and a stale-closure race condition in the chat that silently corrupts conversation history. These must be resolved before building further.

---

## 2. Issue Inventory

### 2.1 CRITICAL Issues (3)

---

#### Issue C1: Exposed OpenRouter API Key in .env

- **Severity:** Critical
- **Category:** Security
- **Location:** `.env:1` and `src/config/api.js:11-12`
- **Description:** The file `.env` contains a live OpenRouter API key (`sk-or-v1-0f21240888...`). The `EXPO_PUBLIC_` prefix means Expo bakes this into the client-side bundle. Additionally, `api.js` comments explicitly state a key was previously committed to source history.
- **Why it matters:** Anyone with access to the bundle or git history can use this key, incurring costs or abuse.
- **Steps to reproduce:** View the `.env` file, or run `expo export --platform web` and search the JS bundle for `sk-or-v1`.
- **Recommended fix:** Rotate the key immediately. Move API key to a server-side proxy. Use `EXPO_PUBLIC_` prefix only for non-secret values.
- **Impact if ignored:** Financial loss, API abuse, key revocation breaking the app.
- **Priority:** P0 — Immediate

---

#### Issue C2: Second OpenRouter API Key Hardcoded in preview-chat.html

- **Severity:** Critical
- **Category:** Security
- **Location:** `preview-chat.html:338`
- **Description:** A different OpenRouter API key (`sk-or-v1-cd9bdce9f8...`) is hardcoded in a standalone HTML preview file. This file is NOT in `.gitignore`.
- **Why it matters:** Anyone who downloads or views the source of this file gets the key.
- **Steps to reproduce:** Open `preview-chat.html` in any text editor, line 338.
- **Recommended fix:** Remove the key, add `preview-chat.html` to `.gitignore`, rotate this key too.
- **Impact if ignored:** Key exposure, potential financial abuse.
- **Priority:** P0 — Immediate

---

#### Issue C3: Supabase URL and Anon Key Hardcoded in Source

- **Severity:** Critical (conditional on RLS misconfiguration)
- **Category:** Security
- **Location:** `src/config/supabase.js:4-5`
- **Description:** The full Supabase project URL and JWT anon key are hardcoded in JavaScript source. The JWT reveals the project ref (`allkuqzucanjieqwwdbu`) and is set to expire in 2036.
- **Why it matters:** While Supabase anon keys are designed for client-side use (protected by RLS), publishing the full URL + key + database schema together gives attackers a complete map. If any RLS policy is misconfigured, data is fully exposed.
- **Steps to reproduce:** Read `src/config/supabase.js`.
- **Recommended fix:** Move to `app.json` extras or environment variables. Ensure RLS policies are audited regularly.
- **Impact if ignored:** If RLS is misconfigured, any user can read/modify any data.
- **Priority:** P0 — Immediate (verify RLS policies)

---

### 2.2 HIGH Issues (16)

---

#### Issue H1: Broken Google OAuth Flow

- **Severity:** High
- **Category:** Authentication / Feature
- **Location:** `src/services/auth.js:29-38` and `src/components/LoginForm.js:66-75`
- **Description:** `signInWithGoogle()` calls Supabase OAuth with `skipBrowserRedirect: true` and returns a URL, but the URL is **never opened**. `LoginForm.js` receives `{ success: true, url }` and immediately calls `onAuth()` without redirecting the user to the OAuth consent screen. Google sign-in is completely non-functional.
- **Why it matters:** Google login is a primary authentication method shown on the login screen. Users tapping it get no response.
- **Steps to reproduce:** Tap "Sign in with Google" on the login screen.
- **Recommended fix:** Remove `skipBrowserRedirect: true` or use `Linking.openURL(url)` to open the OAuth URL in a browser, then handle the deep link callback.
- **Impact if ignored:** Users cannot sign in with Google; broken first impression.
- **Priority:** P0

---

#### Issue H2: Stale Closure Race Condition in Chat

- **Severity:** High
- **Category:** Reliability / Data Integrity
- **Location:** `src/screens/ChatScreen.js:57-61`
- **Description:** `handleSend` reads `conversationHistory` from the closure (line 61), but `setConversationHistory` (line 58) hasn't flushed yet. The API call sends a conversation history that is **one message behind**, causing the AI to lose the latest user message context. Rapid successive messages compound the problem.
- **Why it matters:** The AI gives contextually wrong answers because it doesn't see the most recent user message in the history array.
- **Steps to reproduce:** Send two messages quickly; the AI response to the second message won't reference the first.
- **Recommended fix:** Use functional state updates (`setConversationHistory(prev => ...)`) and read the latest state via a ref, or use `useReducer`.
- **Impact if ignored:** AI chat quality degrades; users get irrelevant responses.
- **Priority:** P0

---

#### Issue H3: Zero Accessibility Props Across Entire App

- **Severity:** High
- **Category:** UI/UX / Compliance
- **Location:** All 44 source files
- **Description:** A search for `accessibilityLabel`, `accessibilityRole`, `accessibilityHint`, and `accessible=` returned **zero results**. Every button, input, image, and interactive element is completely inaccessible to screen readers (TalkBack/VoiceOver).
- **Why it matters:** Violates WCAG 2.1 AA. Excludes visually impaired users. May violate accessibility laws in some jurisdictions.
- **Steps to reproduce:** Enable TalkBack/VoiceOver and attempt to navigate the app.
- **Recommended fix:** Add `accessibilityLabel` and `accessibilityRole` to all interactive elements. Add `accessibilityViewIsModal` to modals.
- **Impact if ignored:** Legal liability, excluded user base, poor app store reviews.
- **Priority:** P1

---

#### Issue H4: 6 Screens Missing KeyboardAvoidingView

- **Severity:** High
- **Category:** UI/UX
- **Location:** ChatScreen, EvidenceDetailScreen, EvidenceCameraScreen, TimelineScreen, LetterGeneratorScreen, EmergencyContactsScreen
- **Description:** These screens have `TextInput` components but no `KeyboardAvoidingView`. On iOS, the keyboard covers input fields.
- **Why it matters:** Users cannot see what they type. Critical for chat input and letter editing.
- **Steps to reproduce:** Open any of these screens and tap a text input; the keyboard covers the field.
- **Recommended fix:** Wrap each screen's content in `KeyboardAvoidingView` with `behavior="padding"` on iOS.
- **Impact if ignored:** Core features (chat, letter editing, note editing) are partially unusable on iOS.
- **Priority:** P1

---

#### Issue H5: No Timeout on API Fetch Calls

- **Severity:** High
- **Category:** Reliability
- **Location:** `src/config/api.js:44-48`
- **Description:** The `fetch` call to OpenRouter has no `AbortController` timeout. If the API hangs, the user waits indefinitely with a typing indicator.
- **Why it matters:** All AI-powered screens (Chat, Timeline, Letter, Document Analyzer) depend on this call. A slow API response freezes the UI.
- **Steps to reproduce:** Throttle network to slow 3G, send a chat message.
- **Recommended fix:** Add `AbortController` with a 30-second timeout.
- **Impact if ignored:** App appears frozen on slow networks.
- **Priority:** P1

---

#### Issue H6: No Lazy Loading for Screens

- **Severity:** High
- **Category:** Performance
- **Location:** `App.js:8-18, 70-80`
- **Description:** All 11 screens are eagerly imported at the top of `App.js`. The entire app's JS bundle is loaded at startup, even though the user only sees LoginScreen first.
- **Why it matters:** Increases initial load time, especially on low-end devices. Wastes memory for screens not yet visited.
- **Steps to reproduce:** Build for production and measure bundle size and time-to-interactive.
- **Recommended fix:** Use `React.lazy()` or React Navigation's `lazy` prop with `unmountOnBlur`.
- **Impact if ignored:** Slow startup, high memory usage on low-end devices.
- **Priority:** P1

---

#### Issue H7: Missing React.memo on ChatMessage

- **Severity:** High
- **Category:** Performance
- **Location:** `src/components/ChatMessage.js:25`
- **Description:** `ChatMessage` is rendered in a growing list. Without `React.memo`, every new message causes ALL previously rendered messages to re-render.
- **Why it matters:** Conversation performance degrades linearly with message count. Long conversations become sluggish.
- **Steps to reproduce:** Send 50+ messages and observe increasing lag.
- **Recommended fix:** Wrap with `React.memo`.
- **Impact if ignored:** Chat becomes unusable for long conversations.
- **Priority:** P1

---

#### Issue H8: Missing try-catch in DocumentAnalyzerScreen

- **Severity:** High
- **Category:** Reliability
- **Location:** `src/screens/DocumentAnalyzerScreen.js:17-28, 42-63`
- **Description:** `pickImage` (line 17) has no try-catch; permission denial crashes. `runAnalysis` (line 42) has no try-catch; if `chatComplete` throws, `setLoading(false)` is never reached, leaving UI stuck in "Analyzing..." forever.
- **Why it matters:** Camera permission denial or network failure freezes the screen.
- **Steps to reproduce:** Deny camera permission when prompted, or disconnect network during analysis.
- **Recommended fix:** Wrap both functions in try-catch-finally with proper loading state reset.
- **Impact if ignored:** Screen freezes on errors; users must force-close the app.
- **Priority:** P1

---

#### Issue H9: HTML Injection in PDF Generation

- **Severity:** High
- **Category:** Security
- **Location:** `src/utils/pdf.js:18-19`
- **Description:** `filename` and `htmlContent` are interpolated directly into HTML via `${}` template literals with only `\n` → `<br/>` replacement. No HTML entity escaping.
- **Why it matters:** If user-supplied text contains `<script>` tags or HTML, it's injected into the PDF WebView context. While `expo-print` may sandbox this, it's an unsafe pattern.
- **Steps to reproduce:** Create a letter with `<img src=x onerror=alert(1)>` in the facts field, generate PDF.
- **Recommended fix:** Escape HTML entities in both `filename` and `htmlContent` before interpolation.
- **Impact if ignored:** Potential code execution in WebView context.
- **Priority:** P1

---

#### Issue H10: No Error Boundary Per Screen

- **Severity:** High
- **Category:** Reliability
- **Location:** `App.js:59`
- **Description:** A single `ErrorBoundary` wraps the entire app. If any screen throws during render, the entire app crashes to the error boundary fallback. No navigation is possible.
- **Why it matters:** A bug in one screen takes down the entire app.
- **Steps to reproduce:** Trigger a render error in any screen.
- **Recommended fix:** Wrap each screen in its own `ErrorBoundary`.
- **Impact if ignored:** Any screen bug crashes the whole app.
- **Priority:** P1

---

#### Issue H11: 7 Dead/Unused Components

- **Severity:** High
- **Category:** Code Quality / Maintainability
- **Location:** `src/components/Buttons.js`, `Campsite.js`, `Mountains.js`, `Moon.js`, `Forest.js`, `Clouds.js`, `Stars.js`
- **Description:** These 7 components are defined but never imported anywhere in the app. They appear to be remnants of a previous login scene that was replaced by the video background.
- **Why it matters:** Increases bundle size (tree-shaking won't remove them in React Native), confuses developers, suggests incomplete cleanup.
- **Steps to reproduce:** `grep -r "import.*Buttons" src/` returns no results.
- **Recommended fix:** Delete these files.
- **Impact if ignored:** Dead code bloat, developer confusion.
- **Priority:** P1

---

#### Issue H12: "Quick Access" Button Does Nothing

- **Severity:** High
- **Category:** Feature / UX
- **Location:** `src/components/Logo.js:8-10` and `src/screens/LoginScreen.js:40`
- **Description:** `Logo` component renders a "Quick Access" `TouchableOpacity` that calls `onQuickAccess()`. `LoginScreen` renders `<Logo />` without passing `onQuickAccess`. Tapping the button calls `undefined()`, causing a runtime error.
- **Why it matters:** Users see a prominent button that crashes the app when tapped.
- **Steps to reproduce:** Tap "Quick Access" on the login screen.
- **Recommended fix:** Either implement the quick access feature or remove the button.
- **Impact if ignored:** Runtime crash on login screen.
- **Priority:** P1

---

#### Issue H13: Video Mode in Camera is Non-Functional Stub

- **Severity:** High
- **Category:** Feature / UX
- **Location:** `src/screens/EvidenceCameraScreen.js:167-171`
- **Description:** A "Video" mode button is rendered in the capture bar, and `mode` state toggles, but `capture()` always calls `takePictureAsync`. The saved item type is set to `'video'` when mode is video, but it's actually a photo.
- **Why it matters:** Users expect video recording but get a photo with a wrong type label. Data corruption in the evidence vault.
- **Steps to reproduce:** Switch to Video mode, capture, check vault — it's a photo labeled as video.
- **Recommended fix:** Either implement video recording or remove the video mode button.
- **Impact if ignored:** Misleading UI, data integrity issues.
- **Priority:** P1

---

#### Issue H14: Encryption Module is Fake and Unused

- **Severity:** High
- **Category:** Security / Code Quality
- **Location:** `src/storage/encryption.js`
- **Description:** The `encryptData` function uses XOR encoding with base64 — this is not encryption. The module is never imported or used anywhere in the app. Features.md promises "encrypted at rest" evidence, but this module provides no real protection.
- **Why it matters:** If a developer enables this thinking it encrypts data, they'd have a false sense of security.
- **Steps to reproduce:** Read `encryption.js` — XOR is trivially reversible.
- **Recommended fix:** Remove the module entirely, or replace with `expo-crypto` AES encryption if encryption is needed.
- **Impact if ignored:** False security assurance.
- **Priority:** P1

---

#### Issue H15: database.js getItem/updateItem/deleteItem Lack user_id Filter

- **Severity:** High
- **Category:** Security / Data Integrity
- **Location:** `src/storage/database.js:46-76`
- **Description:** `getItem`, `updateItem`, and `deleteItem` do not filter by `user_id`. They rely entirely on Supabase RLS. While RLS should protect this, the `addItem` and `getItems` functions DO filter by `user_id` — an inconsistent pattern that makes the security boundary unclear.
- **Why it matters:** If RLS policies are ever modified or removed, any user could access any item by ID.
- **Steps to reproduce:** Compare `getItems` (filters by user_id) with `getItem` (does not).
- **Recommended fix:** Add `.eq('user_id', userId)` to `getItem`, `updateItem`, and `deleteItem` as defense-in-depth.
- **Impact if ignored:** RLS misconfiguration exposes all user data.
- **Priority:** P1

---

#### Issue H16: No Auth Guard After Sign-Out

- **Severity:** High
- **Category:** Security / Navigation
- **Location:** `App.js:64` and `src/components/MenuModal.js:178`
- **Description:** After sign-out via the menu, `signOut()` is called but the app does not navigate to Login. The `onAuthStateChange` listener in App.js should handle this, but there's a timing gap where the user remains on the authenticated screen. Additionally, `MenuModal` calls `navigation.navigate(key)` without checking auth state.
- **Why it matters:** After sign-out, the user may briefly remain on an authenticated screen and see data loading errors.
- **Steps to reproduce:** Sign out from the menu; observe brief stay on the current screen.
- **Recommended fix:** Navigate to Login immediately on sign-out, or add an auth guard listener.
- **Impact if ignored:** Brief data exposure after sign-out.
- **Priority:** P1

---

### 2.3 MEDIUM Issues (26)

---

#### Issue M1: Missing Pull-to-Refresh on All Data Screens

- **Category:** UX / Reliability
- **Location:** EvidenceVaultScreen, TimelineScreen, EmergencyContactsScreen
- **Description:** No screen implements pull-to-refresh. Users must navigate away and back to see updated data.
- **Recommended fix:** Add `refreshControl` with `onRefresh` to all data-loading `ScrollView`/`FlatList` components.

---

#### Issue M2: Missing Empty State for Search Results

- **Category:** UX
- **Location:** `src/screens/KnowYourRightsScreen.js`
- **Description:** When search returns no results, the screen shows a blank area with no feedback.
- **Recommended fix:** Show "No results found" message when `filtered.length === 0`.

---

#### Issue M3: No Retry Button for Failed Chat Messages

- **Category:** UX / Reliability
- **Location:** `src/screens/ChatScreen.js:74-80`
- **Description:** API errors are displayed as AI chat bubbles with no retry mechanism. The user can only type a new message.
- **Recommended fix:** Add a "Retry" button below error messages.

---

#### Issue M4: EmergencyContacts Error State Never Rendered

- **Category:** Code Quality / UX
- **Location:** `src/screens/EmergencyContactsScreen.js:26,38`
- **Description:** `contactsError` state is set on line 38 but never displayed in JSX. Dead state variable.
- **Recommended fix:** Render the error state in the UI, or remove the dead code.

---

#### Issue M5: DocumentAnalyzer Errors Displayed as Results

- **Category:** UX
- **Location:** `src/screens/DocumentAnalyzerScreen.js:57-62`
- **Description:** When analysis fails, `setResult(result.error)` stores the error string in the same state variable as successful results. Errors look like valid analysis output.
- **Recommended fix:** Use separate `error` and `result` state variables.

---

#### Issue M6: LetterGenerator Wizard Has No Back Button

- **Category:** UX
- **Location:** `src/screens/LetterGeneratorScreen.js`
- **Description:** The 3-step wizard has no way to go back to step 1 after selecting a letter type. Users must restart the entire flow.
- **Recommended fix:** Add a back button or step indicator with tap-to-navigate.

---

#### Issue M7: No Loading Indicator in EvidenceVaultScreen

- **Category:** UX
- **Location:** `src/screens/EvidenceVaultScreen.js:191`
- **Description:** Loading state shows text "Loading..." without a spinner. Same for EvidenceDetailScreen.
- **Recommended fix:** Use `ActivityIndicator` for loading states.

---

#### Issue M8: No Loading Indicator in EmergencyContactsScreen

- **Category:** UX
- **Location:** `src/screens/EmergencyContactsScreen.js`
- **Description:** `loadUserContacts` runs on mount with no visual loading indicator.
- **Recommended fix:** Add a loading state with `ActivityIndicator`.

---

#### Issue M9: ~7 Recurring Hardcoded Colors Not in Constants

- **Category:** Code Quality / Maintainability
- **Location:** Multiple screens
- **Description:** At least 7 semantic colors (`#1A1A1E`, `#222228`, `#EF4444`, `#3B82F6`, `#10B981`, `#8B5CF6`, `#666`) appear repeatedly but are not in `COLORS` constants.
- **Recommended fix:** Add these to `src/constants/colors.js` and replace all hardcoded instances.

---

#### Issue M10: Inline Styles in 12+ Locations

- **Category:** Code Quality
- **Location:** TimelineScreen, EvidenceDetailScreen, EvidenceCameraScreen, ChatMessage, Stars, CampingScene, Campfire, LoginForm
- **Description:** Inline `style={{}}` objects are used in JSX, creating new references each render.
- **Recommended fix:** Move to `StyleSheet.create()`.

---

#### Issue M11: Memory Leaks from Uncleaned setTimeout in ChatScreen

- **Category:** Performance / Memory
- **Location:** `src/screens/ChatScreen.js:34,40`
- **Description:** Two `setTimeout` calls are not cleaned up in `useEffect`. If the component unmounts before timeout fires, it tries to update state on an unmounted component.
- **Recommended fix:** Store timeout IDs and clear them in the `useEffect` cleanup.

---

#### Issue M12: Memory Leaks from Uncleaned Animations

- **Category:** Performance / Memory
- **Location:** `src/components/MenuModal.js:181`, `src/components/Campfire.js:38`
- **Description:** MenuModal animations are not stopped on cleanup. Campfire Ember animations continue in-flight after unmount.
- **Recommended fix:** Return cleanup functions from `useEffect` that stop all animations.

---

#### Issue M13: Video Player Not Paused on LoginScreen Unmount

- **Category:** Performance / Memory
- **Location:** `src/components/CampingScene.js:35-52`
- **Description:** The background video continues playing when navigating away from LoginScreen. No `player.pause()` in cleanup.
- **Recommended fix:** Pause the video in a `useEffect` cleanup function.

---

#### Issue M14: Inline Functions in ChatScreen JSX

- **Category:** Performance
- **Location:** `src/screens/ChatScreen.js:89,104`
- **Description:** Inline arrow functions for `onBack`, `onMenu`, and in `.map()` create new references each render, causing unnecessary child re-renders.
- **Recommended fix:** Wrap in `useCallback`.

---

#### Issue M15: EvidenceVaultScreen renderItem Recreated Every Render

- **Category:** Performance
- **Location:** `src/screens/EvidenceVaultScreen.js:83-123`
- **Description:** `renderItem` is defined inside the component body, so FlatList re-renders all visible items on every state change.
- **Recommended fix:** Extract and memoize with `React.memo`.

---

#### Issue M16: Expensive Search Filter Not Memoized

- **Category:** Performance
- **Location:** `src/screens/KnowYourRightsScreen.js:13-25`
- **Description:** The full `RIGHTS_CONTENT.filter()` runs on every keystroke and render. Should be `useMemo`.
- **Recommended fix:** Wrap in `useMemo([searchQuery, lang])`.

---

#### Issue M17: Missing Debounce on Search Input

- **Category:** Performance
- **Location:** `src/screens/KnowYourRightsScreen.js:66`
- **Description:** Every keystroke triggers a full re-render and filter computation. No debounce.
- **Recommended fix:** Add 300ms debounce on `searchQuery`.

---

#### Issue M18: Images Loaded Without Size Constraints

- **Category:** Performance / Memory
- **Location:** `src/screens/EvidenceVaultScreen.js:102`, `src/screens/EvidenceDetailScreen.js:98`
- **Description:** `<Image source={{ uri }}>` without `resizeWidth`/`resizeHeight` decodes at full resolution.
- **Recommended fix:** Use `expo-image-manipulator` to resize before display, or set explicit dimensions.

---

#### Issue M19: Dimensions.get('window') Stale on Rotation

- **Category:** Performance / Responsiveness
- **Location:** ChatScreen, LoginScreen, EvidenceVaultScreen, CampingScene, MenuModal
- **Description:** `Dimensions.get('window')` is called at module level and becomes stale on rotation or split-screen.
- **Recommended fix:** Use `useWindowDimensions()` hook instead.

---

#### Issue M20: Missing Null Check on route.params in EvidenceDetailScreen

- **Category:** Reliability
- **Location:** `src/screens/EvidenceDetailScreen.js:10`
- **Description:** `const { evidenceId } = route.params;` — if `route.params` is undefined, this throws.
- **Recommended fix:** Use `route.params?.evidenceId` with a fallback.

---

#### Issue M21: Missing Null Check on photo.uri in Camera Capture

- **Category:** Reliability
- **Location:** `src/screens/EvidenceCameraScreen.js:55-56`
- **Description:** `photo.uri` is accessed without checking if `photo` is null after `takePictureAsync`.
- **Recommended fix:** Add null check before accessing `photo.uri`.

---

#### Issue M22: Missing Null Deep Check on gps_location

- **Category:** Reliability
- **Location:** `src/screens/EvidenceDetailScreen.js:113`
- **Description:** `item.gps_location.lat.toFixed(4)` will throw if `lat` or `lng` is null even when `gps_location` is truthy.
- **Recommended fix:** Add optional chaining: `item.gps_location?.lat?.toFixed(4)`.

---

#### Issue M23: Linking.openURL Not Caught

- **Category:** Reliability
- **Location:** `src/screens/EmergencyContactsScreen.js:43`
- **Description:** `Linking.openURL()` returns a Promise that is not caught. Fails silently on unsupported platforms.
- **Recommended fix:** Wrap in try-catch.

---

#### Issue M24: No Offline-Specific Error Messages in Screens

- **Category:** UX / Reliability
- **Location:** ChatScreen, TimelineScreen, LetterGeneratorScreen
- **Description:** `chatComplete` returns an `offline` flag, but no screen checks it to show offline-specific messages.
- **Recommended fix:** Check `result.offline` and display appropriate messaging.

---

#### Issue M25: signUp Profile Insert Not Error-Handled

- **Category:** Reliability
- **Location:** `src/services/auth.js:11-16`
- **Description:** After `signUp` succeeds, the profile insert (line 12) has no error handling. If it fails, the user has an account but no profile.
- **Recommended fix:** Wrap the profile insert in try-catch; if it fails, attempt cleanup.

---

#### Issue M26: Unused Imports

- **Category:** Code Quality
- **Location:** `KnowYourRightsScreen.js:3` (FlatList), `Mountains.js:4` (Path), `Clouds.js:6` (useFloatingy)
- **Description:** Three unused imports across the codebase.
- **Recommended fix:** Remove unused imports.

---

### 2.4 LOW Issues (43)

---

| # | Issue | Location |
|---|-------|----------|
| L1 | `ScrollView` + `.map()` instead of `FlatList` for contacts/rights lists | EmergencyContactsScreen, KnowYourRightsScreen |
| L2 | `key={i}` (array index) used as React key in message list | ChatScreen.js:105 |
| L3 | `Dimensions.get('window')` used in App.js phone frame | App.js |
| L4 | `SafeAreaView` from `react-native` instead of `react-native-safe-area-context` | App.js:61 |
| L5 | `ChatHeader` "Online" status is hardcoded | ChatHeader.js:43 |
| L6 | `OfflineBanner` sits inside SafeAreaView but above navigator | App.js:62 |
| L7 | `ChatComposer` hardcoded `paddingBottom: 30` instead of safe area insets | ChatComposer.js:71 |
| L8 | `MenuModal` hardcoded `paddingTop: 52` instead of safe area insets | MenuModal.js:312 |
| L9 | `COLLECTIONS.DOCUMENTS` and `COLLECTIONS.CASES` defined but never referenced | database.js:6,9 |
| L10 | `Buttons.js` `AuthButton` has empty `onPress={() => {}}` handlers | Buttons.js:43-44 |
| L11 | `Logo` `subtitle` style defined but never used | Logo.js:46 |
| L12 | `.catch(() => {})` silently swallows video play errors | CampingScene.js:51 |
| L13 | `EvidenceCameraScreen` spacer hack `<View style={{ width: 60 }} />` | EvidenceCameraScreen.js:176 |
| L14 | `database.js` `getItem`/`updateItem` use `.single()` which throws on zero results | database.js:47-66 |
| L15 | `useAnimations.js` hooks have `[]` dependency arrays — don't react to parameter changes | useAnimations.js |
| L16 | `useFocusEffect` in EvidenceVaultScreen has empty deps but `loadItems` is recreated each render | EvidenceVaultScreen.js:41 |
| L17 | `EvidenceCameraScreen` GPS `useEffect` async function not cleaned up on unmount | EvidenceCameraScreen.js:35 |
| L18 | `App.js` `getSession()` promise not guarded against unmount | App.js:30 |
| L19 | No `.eslintrc` or linting configuration | Project root |
| L20 | No `.prettierrc` or formatting configuration | Project root |
| L21 | No `jest.config.js` or test infrastructure | Project root |
| L22 | No TypeScript (no type safety) | Project-wide |
| L23 | `package.json` has `serve` and `uuid` as production dependencies (appear unused) | package.json |
| L24 | `package.json` has no `devDependencies` section | package.json |
| L25 | `app.json` missing `scheme` for deep linking | app.json |
| L26 | `app.json` missing `permissions` block for camera/location | app.json |
| L27 | `app.json` missing `splash` screen configuration | app.json |
| L28 | `app.json` missing `extra` block for environment variables | app.json |
| L29 | `app.json` only lists `expo-video` as plugin; missing others | app.json |
| L30 | No `.env.example` file documenting required environment variables | Project root |
| L31 | `preview-chat.html` and `preview.html` not in `.gitignore` | .gitignore |
| L32 | `supabase-schema.sql` not in `.gitignore` (exposes full DB schema) | .gitignore |
| L33 | `dist/` folder (production build) exists on disk alongside source | dist/ |
| L34 | Root-level image/video files are development artifacts | Root directory |
| L35 | `package.json` backup files exist | Root directory |
| L36 | `expo-log.txt` exists in root (build log artifact) | Root directory |
| L37 | `src/services/storage.js` uses `atob()`/`btoa()` which may not be available in all RN environments | storage.js |
| L38 | `src/services/storage.js` filename generation uses `Date.now() + Math.random()` — predictable | storage.js:32 |
| L39 | `src/services/storage.js` `getPublicUrl()` called for private evidence files | storage.js:50-52 |
| L40 | `src/utils/pdf.js` `sharePDF` has no error handling for `Print.printToFileAsync` failure | pdf.js:25 |
| L41 | `src/utils/sanitize.js` `sanitizeNote` does NOT encode HTML entities (inconsistent with `sanitizeInput`) | sanitize.js |
| L42 | `src/utils/sanitize.js` email regex is basic — accepts some invalid formats | sanitize.js |
| L43 | `src/components/ErrorBoundary.js` logs to `console.error` in production | ErrorBoundary.js:16 |

---

## 3. Future Risks

### 3.1 Architectural Weaknesses

- **No state management library:** All state is local `useState`. As features grow (offline queue, multi-device sync, real-time updates), local state will become unmanageable. Consider Zustand or Jotai.
- **No navigation typing:** Without TypeScript, route params are untyped. Adding new screens with params increases the risk of runtime errors from misspelled param names.
- **Flat data model:** The `database.js` abstraction uses collection names as strings. No schema validation, no migration system, no type-safe queries.

### 3.2 Scalability Bottlenecks

- **Conversation history grows unboundedly:** `ChatScreen` keeps all messages in state. Long conversations will cause memory issues and large API payloads (token limits).
- **No pagination:** `getItems` fetches ALL items for a user. With hundreds of evidence items, this becomes slow.
- **Client-side filtering:** `getItemsByFilter` loads all items then filters in JS. Should use Supabase server-side filtering.
- **No image CDN/caching:** Evidence images are loaded from Supabase Storage on every view with no caching layer.

### 3.3 Maintainability Concerns

- **No tests:** Zero test files. No testing framework configured. Any future refactor risks regressions.
- **No linting:** No ESLint config. Code style inconsistencies will accumulate.
- **No TypeScript:** No type safety. Large-scale refactoring becomes error-prone.
- **Hardcoded magic numbers:** Screen dimensions, animation values, colors scattered across files.

### 3.4 Security Risks

- **API key in client bundle:** Moving to a server proxy is essential before any public release.
- **No rate limiting:** No client-side or server-side rate limiting on API calls or auth attempts.
- **No password strength validation:** Users can set single-character passwords.
- **RLS dependency:** All security hinges on Supabase RLS. No defense-in-depth at the application layer for most operations.

### 3.5 Performance Bottlenecks

- **No code splitting:** All 11 screens load eagerly.
- **No image optimization:** Full-resolution images loaded for thumbnails.
- **No caching:** No HTTP caching headers, no local cache for API responses.
- **No connection pooling:** Each Supabase call creates a new connection.

---

## 4. Inconsistencies

| # | Inconsistency | Location |
|---|--------------|----------|
| 1 | `addItem`/`getItems` filter by `user_id`; `getItem`/`updateItem`/`deleteItem` do not | database.js |
| 2 | `sanitizeInput` encodes HTML entities; `sanitizeNote` does not | sanitize.js |
| 3 | Loading states use `ActivityIndicator` on some screens, text-only "Loading..." on others | Multiple screens |
| 4 | Error states show retry buttons on some screens, not others | Multiple screens |
| 5 | `SafeAreaView` from `react-native` used at root; `react-native-safe-area-context` is in dependencies but unused | App.js |
| 6 | Background color hardcoded as `#111116` in App.js but `COLORS.background` exists | App.js |
| 7 | Some screens use `ScrollView` + `.map()`, others use `FlatList` | Multiple screens |
| 8 | EvidenceVaultScreen grid uses `FlatList`; other lists use `ScrollView` | Multiple screens |
| 9 | `OfflineBanner` component exists; individual screens don't use offline detection | Multiple screens |
| 10 | `COLLECTIONS.DOCUMENTS` defined but Supabase schema has no `documents` table | database.js vs schema |

---

## 5. Missing Validations & Edge Cases

| # | Missing Validation | Location |
|---|-------------------|----------|
| 1 | No password strength validation on sign-up | auth.js:4 |
| 2 | No email format validation before API call on sign-up | auth.js:4 |
| 3 | Phone number not validated before `signInWithPhone` | LoginForm.js:90 |
| 4 | OTP not length-validated before `verifyOtp` | LoginForm.js:106 |
| 5 | Chat message sent with only `.trim()` — no sanitization | ChatScreen.js:47,51 |
| 6 | Evidence camera note not sanitized before save | EvidenceCameraScreen.js:81 |
| 7 | Timeline case name not sanitized | TimelineScreen.js:162 |
| 8 | Document analyzer AI result saved without sanitization | DocumentAnalyzerScreen.js:82 |
| 9 | Letter generator can save empty drafts | LetterGeneratorScreen.js:135 |
| 10 | No file type validation on upload | storage.js |
| 11 | No file size limit on upload | storage.js |
| 12 | No input length validation on chat messages | ChatScreen.js |
| 13 | No validation that evidence GPS coordinates are valid numbers | EvidenceDetailScreen.js:113 |
| 14 | `title` in PDF not sanitized against HTML injection | pdf.js:18 |
| 15 | `htmlContent` in PDF not sanitized against HTML injection | pdf.js:19 |

---

## 6. Disconnected / Unfinished Features

| # | Feature | Status | Evidence |
|---|---------|--------|----------|
| 1 | Google OAuth | Broken — URL returned but never opened | auth.js:34, LoginForm.js:75 |
| 2 | Video recording | Stub — mode toggle exists but capture is always photo | EvidenceCameraScreen.js:167-171 |
| 3 | Evidence encryption | Module exists but unused, uses fake XOR "encryption" | encryption.js (never imported) |
| 4 | "Quick Access" button | Rendered but handler never passed | Logo.js:8, LoginScreen.js:40 |
| 5 | `PaperclipIcon` / `MicIcon` | Defined in ChatComposer but never rendered | ChatComposer.js:4-32 |
| 6 | `contactsError` state | Set but never displayed | EmergencyContactsScreen.js:26,38 |
| 7 | `COLLECTIONS.DOCUMENTS` / `COLLECTIONS.CASES` | Defined but no corresponding Supabase tables or usage | database.js:6,9 |
| 8 | Offline detection in screens | `OfflineBanner` works globally, but screens don't use `result.offline` | Multiple screens |
| 9 | Retry for chat messages | No retry mechanism exists | ChatScreen.js |
| 10 | Pull-to-refresh | Not implemented on any screen | Multiple screens |

---

## 7. Architecture Conflicts

| # | Conflict | Impact |
|---|---------|--------|
| 1 | `react-native-safe-area-context` is a dependency but `SafeAreaView` from `react-native` is used instead | Known Android issues; may cause content to overlap status bar |
| 2 | `uuid` and `react-native-uuid` are both in dependencies; `expo-crypto` also provides `randomUUID()` | Three UUID implementations; only `expo-crypto` is used |
| 3 | `serve` is a production dependency but is a CLI tool for serving static files | Should be a devDependency or removed |
| 4 | `react-dom` and `react-native-web` are in dependencies (web support) but `app.json` doesn't configure web properly | Web build works but is not the primary target |
| 5 | Features.md promises multilingual support; only EN/HI implemented in 2 screens | Incomplete feature |
| 6 | Features.md promises offline mode; only an offline banner exists | No offline data access or queuing |
| 7 | `database.js` defines `DOCUMENTS` and `CASES` collections; Supabase schema has no corresponding tables | Schema-code mismatch |

---

## 8. Recommendations

### Immediate (Before Continuing Development)

1. **Rotate both API keys** and remove the hardcoded key from `preview-chat.html`
2. **Fix the stale closure** in ChatScreen `handleSend` — this silently corrupts AI context
3. **Fix or remove Google OAuth** — currently broken
4. **Fix the Quick Access button** crash — remove it or implement it
5. **Add `KeyboardAvoidingView`** to all screens with text inputs
6. **Delete the 7 dead components** (Buttons, Campsite, Mountains, Moon, Forest, Clouds, Stars)

### Short-Term (Before Beta)

7. **Add accessibility props** to all interactive elements
8. **Add per-screen ErrorBoundary** wrapping
9. **Add `AbortController` timeout** to API calls
10. **Implement lazy loading** for screens
11. **Add pull-to-refresh** to data screens
12. **Standardize loading/error/empty states** across all screens
13. **Add ESLint** with `eslint-config-react-app`
14. **Add `.env.example`** documenting required variables

### Medium-Term (Before Production)

15. **Migrate to TypeScript** — start with services and config
16. **Add Jest testing** — at minimum, unit tests for auth, database, sanitize, pdf utilities
17. **Move API key to server-side proxy** or at minimum use Expo `extra` config
18. **Implement real encryption** if evidence-at-rest encryption is required
19. **Add pagination** to `getItems` for scalability
20. **Implement conversation history truncation** to manage token limits

---

## 9. Final Scores

| Category | Score (0-100) | Notes |
|----------|--------------|-------|
| **Overall Application Health** | **42** | Functional prototype with critical security and reliability gaps |
| **Architecture** | **55** | Clean separation of concerns, but no state management library, no TypeScript, no tests |
| **UI/UX** | **48** | Consistent visual design, but zero accessibility, missing keyboard avoidance, broken features |
| **Performance** | **50** | Works for small data, but no memoization, no lazy loading, no pagination |
| **Security** | **25** | Two exposed API keys, fake encryption, no rate limiting, no input sanitization in key areas |
| **Reliability** | **38** | Many missing try-catches, race conditions, no per-screen error boundaries |
| **Code Quality** | **52** | Clean naming, consistent style, but dead code, no linting, no TypeScript |
| **Scalability** | **40** | Works for demo, but unbounded state, no pagination, no caching |
| **Maintainability** | **45** | 44 well-organized files, but no tests, no types, hardcoded values scattered |
| **Production Readiness** | **20** | Not ready for any public use in current state |

---

## 10. Top 20 Issues Before Continuing Development

| # | Issue | Severity | Category |
|---|-------|----------|----------|
| 1 | Exposed OpenRouter API key in .env and source history | Critical | Security |
| 2 | Second API key hardcoded in preview-chat.html | Critical | Security |
| 3 | Supabase credentials hardcoded in source | Critical | Security |
| 4 | Broken Google OAuth flow | High | Auth |
| 5 | Stale closure race condition in ChatScreen | High | Reliability |
| 6 | Quick Access button causes runtime crash | High | Crash |
| 7 | Zero accessibility props | High | Accessibility |
| 8 | 6 screens missing KeyboardAvoidingView | High | UX |
| 9 | No API timeout — infinite hang possible | High | Reliability |
| 10 | No lazy loading — full bundle at startup | High | Performance |
| 11 | Missing React.memo on ChatMessage | High | Performance |
| 12 | Missing try-catch in DocumentAnalyzerScreen | High | Reliability |
| 13 | HTML injection in PDF generation | High | Security |
| 14 | Single error boundary for entire app | High | Reliability |
| 15 | 7 dead components bloating bundle | High | Code Quality |
| 16 | Video mode stub corrupts evidence type labels | High | Data Integrity |
| 17 | Fake encryption module (XOR) | High | Security |
| 18 | database.js getItem/updateItem lack user_id filter | High | Security |
| 19 | No auth guard after sign-out | High | Security |
| 20 | No tests, no linting, no TypeScript | High | Maintainability |

---

## 11. Top 10 Future Blockers

| # | Blocker | Why It Blocks Future Work |
|---|---------|--------------------------|
| 1 | **No TypeScript** | Every new feature adds untyped code; refactoring becomes exponentially harder |
| 2 | **No tests** | Any refactor risks regressions; no confidence in changes |
| 3 | **API key in client bundle** | Cannot release publicly without a server proxy |
| 4 | **No state management library** | As features grow (offline, sync, notifications), local state becomes unmanageable |
| 5 | **Unbounded conversation history** | Will hit API token limits and cause memory issues |
| 6 | **No pagination** | Evidence vault will slow to a crawl with 100+ items |
| 7 | **No offline data access** | Users in areas with poor connectivity cannot access previously loaded data |
| 8 | **No deep linking** | Cannot share links to specific screens/evidence; breaks notifications |
| 9 | **Inconsistent error handling patterns** | Each screen handles errors differently; adding new screens means reinventing the wheel |
| 10 | **No CI/CD** | No automated testing, linting, or build verification before deployment |

---

*End of audit report. 88 total issues identified across 44 source files.*
