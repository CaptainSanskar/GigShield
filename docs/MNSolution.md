# GigApp (Gig Shield) — Complete Fix Guide & AI Prompts

This document mirrors every issue found in the audit (`MNProblem.md`) and gives you two things for each one:
- **Solution** — what to actually do
- **Fix Prompt** — a ready-to-paste prompt for an AI coding assistant (Claude Code or similar) that references the exact file/line so it can implement the fix directly in your repo

Issue IDs match the audit: **C** = Critical, **H** = High, **M** = Medium, **L** = Low, **V** = Missing Validations, **A** = Architecture Conflicts.

---

## Table of Contents
1. [Critical Issues (C1–C3)](#1-critical-issues)
2. [High Priority Issues (H1–H16)](#2-high-priority-issues)
3. [Medium Priority Issues (M1–M26)](#3-medium-priority-issues)
4. [Low Priority Issues (L1–L43)](#4-low-priority-issues)
5. [Missing Validations & Edge Cases (V1–V15)](#5-missing-validations--edge-cases)
6. [Architecture Conflicts (A1–A7)](#6-architecture-conflicts)
7. [Disconnected/Unfinished Features — Cross-Reference](#7-disconnectedunfinished-features)
8. [Batch Prompts (fix multiple issues in one pass)](#8-batch-prompts)

---

## 1. Critical Issues

### 🔴 C1: Exposed OpenRouter API Key in `.env`
**Solution:** Rotate the key immediately at openrouter.ai (treat the old one as burned). Stop shipping the real key to the client at all — put it behind a tiny server-side proxy (Supabase Edge Function or similar) and have the app call your own endpoint instead of OpenRouter directly. Only non-secret values should ever use the `EXPO_PUBLIC_` prefix.

**Fix Prompt:**
```
Rotate the OpenRouter API key at openrouter.ai immediately — the current key in .env
is compromised. Then refactor src/config/api.js so the client never holds a real
OpenRouter key. Create a Supabase Edge Function called "chat-proxy" that accepts the
chat payload, attaches the real OpenRouter key from a server-side secret, calls
OpenRouter, and returns the response. Update api.js to call this new proxy endpoint
instead of OpenRouter directly. Remove the OpenRouter key from .env and replace it
with just the proxy's URL (which is safe to expose).
```

### 🔴 C2: Second API Key Hardcoded in `preview-chat.html`
**Solution:** Rotate this key too. Delete the file if it's just a leftover dev tool, or strip the key out and add the file to `.gitignore`.

**Fix Prompt:**
```
Rotate the second OpenRouter API key (hardcoded in preview-chat.html line 338) at
openrouter.ai — it's exposed and compromised. If preview-chat.html is just a local
dev preview tool, delete it from the repo entirely and add preview-chat.html and
preview.html to .gitignore. If it needs to stay, remove the hardcoded key and make
it call the same server-side chat-proxy used elsewhere in the app.
```

### 🔴 C3: Supabase URL and Anon Key Hardcoded in Source
**Solution:** Move both values into environment config (Expo's `extra` block or `EXPO_PUBLIC_` vars — this is fine for the anon key *only if* RLS is airtight). Then audit every RLS policy to confirm it's actually enforced.

**Fix Prompt:**
```
Move the Supabase URL and anon key out of src/config/supabase.js into environment
variables loaded via app.json's "extra" field (or EXPO_PUBLIC_SUPABASE_URL /
EXPO_PUBLIC_SUPABASE_ANON_KEY). Then go through every Supabase table's Row Level
Security policies one by one and confirm each restricts access to
"auth.uid() = user_id" or equivalent. Write a short checklist confirming a logged-in
user cannot read, update, or delete another user's rows in any table.
```

---

## 2. High Priority Issues

### 🟠 H1: Broken Google OAuth Flow
**Fix Prompt:**
```
In src/services/auth.js, fix signInWithGoogle(): either remove
"skipBrowserRedirect: true" from the Supabase OAuth call, or keep it and explicitly
call Linking.openURL(url) with the returned URL inside src/components/LoginForm.js
before calling onAuth(). Add a deep-link handler (using the app's "scheme" from
app.json) that listens for the OAuth callback and completes the session exchange.
Do not call onAuth() until the redirect and callback have both completed successfully.
```

### 🟠 H2: Stale Closure Race Condition in Chat
**Fix Prompt:**
```
In src/screens/ChatScreen.js, fix handleSend (around lines 57-61). Replace direct
reads of the "conversationHistory" closure variable with a functional state update:
setConversationHistory(prev => [...prev, newMessage]). Build the API payload from a
useRef that's updated in that same functional updater, so the request sent to the AI
always includes the message that was just typed. Consider migrating this state to
useReducer to eliminate closure staleness for good.
```

### 🟠 H3: Zero Accessibility Props Across the App
**Fix Prompt:**
```
Add accessibilityLabel and accessibilityRole ("button", "text", "image", "header")
to every TouchableOpacity, Pressable, TextInput, and Image across src/. Add
accessibilityHint to controls whose action isn't obvious from the label alone. Add
accessibilityViewIsModal to MenuModal and any other modal. Start with LoginScreen,
ChatScreen, and EvidenceCameraScreen since they're used most, then work through the
rest of the 44 files.
```

### 🟠 H4: 6 Screens Missing KeyboardAvoidingView
**Fix Prompt:**
```
Wrap the JSX returned by ChatScreen, EvidenceDetailScreen, EvidenceCameraScreen,
TimelineScreen, LetterGeneratorScreen, and EmergencyContactsScreen in
<KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
style={{ flex: 1 }}> so the keyboard no longer covers text inputs on iOS.
```

### 🟠 H5: No Timeout on API Fetch Calls
**Fix Prompt:**
```
In src/config/api.js (lines 44-48), add an AbortController with a 30-second timeout
around the fetch call to OpenRouter/the proxy. Clear the timeout on success. On
abort, return a clear "request timed out" error the UI can display instead of
hanging indefinitely on slow networks.
```

### 🟠 H6: No Lazy Loading for Screens
**Fix Prompt:**
```
In App.js (lines 8-18 and 70-80), replace static imports of all 11 screens with
React.lazy(() => import('./src/screens/XScreen')) and wrap each screen's render in
<Suspense fallback={<LoadingScreen/>}>. If using React Navigation, alternatively set
lazy: true and unmountOnBlur: true in the navigator config for screens not needed at
startup.
```

### 🟠 H7: Missing React.memo on ChatMessage
**Fix Prompt:**
```
Wrap the default export of src/components/ChatMessage.js (line 25) in React.memo.
Make sure any callbacks or object props passed to it from ChatScreen are memoized
with useCallback/useMemo so React.memo actually prevents re-renders as the message
list grows.
```

### 🟠 H8: Missing try-catch in DocumentAnalyzerScreen
**Fix Prompt:**
```
In src/screens/DocumentAnalyzerScreen.js, wrap pickImage (line 17) in a try-catch so
a denied camera/media permission shows a friendly error instead of crashing. Wrap
runAnalysis (line 42) in try-catch-finally, ensuring setLoading(false) always runs
in the finally block even if chatComplete throws, so the screen never gets stuck on
"Analyzing...".
```

### 🟠 H9: HTML Injection in PDF Generation
**Fix Prompt:**
```
In src/utils/pdf.js (lines 18-19), write an escapeHtml() helper that converts
&, <, >, ", ' to their HTML entities, and apply it to both "filename" and
"htmlContent" before they're interpolated into the template literal that becomes
the PDF's HTML source — so user-entered text (like a letter's facts field) can
never inject tags or scripts into the generated PDF.
```

### 🟠 H10: No Error Boundary Per Screen
**Fix Prompt:**
```
In App.js (line 59), replace the single app-wide ErrorBoundary with one
ErrorBoundary per screen (wrap each screen component individually, or apply it in
the navigator's screenOptions), so a crash in one screen shows a fallback for that
screen only while navigation and every other screen keep working.
```

### 🟠 H11: 7 Dead/Unused Components
**Fix Prompt:**
```
Run: grep -r "Buttons\|Campsite\|Mountains\|Moon\|Forest\|Clouds\|Stars" src/
--include=*.js -l
Confirm src/components/Buttons.js, Campsite.js, Mountains.js, Moon.js, Forest.js,
Clouds.js, and Stars.js are never imported anywhere, then delete all seven files.
```

### 🟠 H12: "Quick Access" Button Does Nothing (Crashes)
**Fix Prompt:**
```
In src/components/Logo.js (lines 8-10) and src/screens/LoginScreen.js (line 40):
either implement a real onQuickAccess handler and pass it as
<Logo onQuickAccess={handleQuickAccess} /> in LoginScreen, or remove the "Quick
Access" button and its onPress handler from Logo.js entirely if the feature isn't
planned yet.
```

### 🟠 H13: Video Mode in Camera is a Non-Functional Stub
**Fix Prompt:**
```
In src/screens/EvidenceCameraScreen.js (lines 167-171), either implement real video
capture using recordAsync()/stopRecording() from expo-camera when mode === 'video',
or remove the Video mode toggle button entirely — so the app never saves a photo
mislabeled as a video in the evidence vault.
```

### 🟠 H14: Encryption Module is Fake and Unused
**Fix Prompt:**
```
Delete src/storage/encryption.js — its XOR-based encryptData provides no real
security and is unused anyway. If evidence-at-rest encryption is genuinely required
for this app's legal/compliance use case, implement real AES-GCM encryption using
expo-crypto (or a vetted RN crypto library) and wire it into the actual
upload/download path in storage.js.
```

### 🟠 H15: `getItem`/`updateItem`/`deleteItem` Lack `user_id` Filter
**Fix Prompt:**
```
In src/storage/database.js (lines 46-76), add .eq('user_id', userId) to the
getItem, updateItem, and deleteItem Supabase queries — matching the pattern already
used in addItem and getItems — so the application layer enforces the same ownership
check as RLS, as defense-in-depth.
```

### 🟠 H16: No Auth Guard After Sign-Out
**Fix Prompt:**
```
In App.js (line 64), make the onAuthStateChange listener immediately reset the
navigation stack to the Login screen the moment SIGNED_OUT fires, before any other
screen can render stale data. In src/components/MenuModal.js (line 178), check that
the user is still authenticated before calling navigation.navigate(key).
```

---

## 3. Medium Priority Issues

### 🟡 M1: Missing Pull-to-Refresh
**Prompt:**
```
Add refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh}/>}
to the ScrollView/FlatList in EvidenceVaultScreen, TimelineScreen, and
EmergencyContactsScreen, wiring onRefresh to re-run each screen's existing
data-loading function.
```

### 🟡 M2: Missing Empty State for Search Results
**Prompt:**
```
In src/screens/KnowYourRightsScreen.js, render a "No results found" message when
filtered.length === 0.
```

### 🟡 M3: No Retry Button for Failed Chat Messages
**Prompt:**
```
In src/screens/ChatScreen.js (lines 74-80), when an API error is shown as a chat
bubble, add a small "Retry" button on that bubble that re-sends the last failed
user message using the existing handleSend logic.
```

### 🟡 M4: EmergencyContacts Error State Never Rendered
**Prompt:**
```
In src/screens/EmergencyContactsScreen.js, render the contactsError state (set at
line 38) as a visible error message in the JSX, or remove the dead state if it's
not needed.
```

### 🟡 M5: DocumentAnalyzer Errors Displayed as Results
**Prompt:**
```
In src/screens/DocumentAnalyzerScreen.js (lines 57-62), split the "result" state
into separate "result" and "error" states. Change setResult(result.error) to
setError(result.error), and render errors distinctly (e.g. red banner) instead of
as valid AI output.
```

### 🟡 M6: Letter Generator Wizard Has No Back Button
**Prompt:**
```
In src/screens/LetterGeneratorScreen.js, add a "Back" button or tappable step
indicator so users can return to a previous step of the 3-step wizard without
restarting.
```

### 🟡 M7: No Loading Spinner in EvidenceVaultScreen
**Prompt:**
```
In EvidenceVaultScreen.js (line 191) and EvidenceDetailScreen.js, replace the plain
"Loading..." text with <ActivityIndicator size="large" color={COLORS.primary} />.
```

### 🟡 M8: No Loading Indicator in EmergencyContactsScreen
**Prompt:**
```
In EmergencyContactsScreen.js, add a loading state toggled around
loadUserContacts() and render an ActivityIndicator while it's true.
```

### 🟡 M9: ~7 Recurring Hardcoded Colors Not in Constants
**Prompt:**
```
Add #1A1A1E, #222228, #EF4444, #3B82F6, #10B981, #8B5CF6, #666 to
src/constants/colors.js with semantic names (danger, info, success, accent,
textMuted, etc.), then replace all hardcoded occurrences across the codebase with
COLORS.xxx references.
```

### 🟡 M10: Inline Styles in 12+ Locations
**Prompt:**
```
In TimelineScreen, EvidenceDetailScreen, EvidenceCameraScreen, ChatMessage, Stars,
CampingScene, Campfire, and LoginForm, move every inline style={{...}} object into
that file's StyleSheet.create({...}) block.
```

### 🟡 M11: Memory Leaks from Uncleaned setTimeout in ChatScreen
**Prompt:**
```
In src/screens/ChatScreen.js (lines 34, 40), store each setTimeout's return value
and clear both in the surrounding useEffect's cleanup function, so no state update
fires after unmount.
```

### 🟡 M12: Memory Leaks from Uncleaned Animations
**Prompt:**
```
In MenuModal.js (line 181) and Campfire.js (line 38), return a cleanup function
from each useEffect that calls .stop() on the relevant Animated value(s) so
animations don't keep running after unmount.
```

### 🟡 M13: Video Player Not Paused on LoginScreen Unmount
**Prompt:**
```
In src/components/CampingScene.js (lines 35-52), add a useEffect cleanup that calls
player.pause() when the component unmounts, so the background video stops when the
user navigates away from LoginScreen.
```

### 🟡 M14: Inline Functions in ChatScreen JSX
**Prompt:**
```
In ChatScreen.js (lines 89, 104), wrap onBack, onMenu, and the function used inside
.map() in useCallback with correct dependency arrays.
```

### 🟡 M15: EvidenceVaultScreen renderItem Recreated Every Render
**Prompt:**
```
In EvidenceVaultScreen.js (lines 83-123), extract renderItem into its own
React.memo-wrapped component, or wrap it in useCallback, so FlatList doesn't
re-render all visible items on every state change.
```

### 🟡 M16: Expensive Search Filter Not Memoized
**Prompt:**
```
In KnowYourRightsScreen.js (lines 13-25), wrap RIGHTS_CONTENT.filter(...) in
useMemo with [searchQuery, lang] as dependencies.
```

### 🟡 M17: Missing Debounce on Search Input
**Prompt:**
```
In KnowYourRightsScreen.js (line 66), debounce searchQuery updates by ~300ms before
they trigger the filter computation.
```

### 🟡 M18: Images Loaded Without Size Constraints
**Prompt:**
```
In EvidenceVaultScreen.js (line 102) and EvidenceDetailScreen.js (line 98), use
expo-image-manipulator to resize images before display, or set explicit
resizeWidth/resizeHeight so full-resolution decoding doesn't happen for thumbnails.
```

### 🟡 M19: Dimensions.get('window') Stale on Rotation
**Prompt:**
```
Replace module-level Dimensions.get('window') calls in ChatScreen, LoginScreen,
EvidenceVaultScreen, CampingScene, and MenuModal with the useWindowDimensions()
hook.
```

### 🟡 M20: Missing Null Check on route.params
**Prompt:**
```
In EvidenceDetailScreen.js (line 10), change
"const { evidenceId } = route.params;" to
"const { evidenceId } = route.params ?? {};" and handle the case where evidenceId
is undefined.
```

### 🟡 M21: Missing Null Check on photo.uri in Camera Capture
**Prompt:**
```
In EvidenceCameraScreen.js (lines 55-56), add "if (!photo?.uri) { return; }"
(with a user-facing error) immediately after takePictureAsync().
```

### 🟡 M22: Missing Null Deep Check on gps_location
**Prompt:**
```
In EvidenceDetailScreen.js (line 113), change
item.gps_location.lat.toFixed(4) to
item.gps_location?.lat?.toFixed(4) ?? 'N/A' (same for lng).
```

### 🟡 M23: Linking.openURL Not Caught
**Prompt:**
```
In EmergencyContactsScreen.js (line 43), wrap Linking.openURL(...) in a try-catch
(or .catch()) and show an alert/toast if it fails.
```

### 🟡 M24: No Offline-Specific Error Messages in Screens
**Prompt:**
```
In ChatScreen, TimelineScreen, and LetterGeneratorScreen, check the "offline" flag
already returned by chatComplete and show "You're offline — this response is
unavailable" instead of a generic error when it's true.
```

### 🟡 M25: signUp Profile Insert Not Error-Handled
**Prompt:**
```
In src/services/auth.js (lines 11-16), wrap the profile insert that follows
signUp() in a try-catch. If it fails, retry once or clean up the just-created auth
user so the app never ends up with an auth account that has no profile row.
```

### 🟡 M26: Unused Imports
**Prompt:**
```
Remove the unused FlatList import in KnowYourRightsScreen.js (line 3), the unused
Path import in Mountains.js (line 4), and the unused useFloatingy import in
Clouds.js (line 6).
```

---

## 4. Low Priority Issues

| # | Issue | Fix Prompt |
|---|-------|------------|
| L1 | ScrollView+`.map()` instead of FlatList | Replace ScrollView+`.map()` with FlatList in EmergencyContactsScreen and KnowYourRightsScreen for virtualization. |
| L2 | `key={i}` used as React key | In ChatScreen.js:105, use each message's unique `id` (not array index) as the list key. |
| L3 | `Dimensions.get('window')` in App.js | Replace with `useWindowDimensions()` in App.js's phone frame. |
| L4 | Wrong SafeAreaView import | In App.js:61, import SafeAreaView from `react-native-safe-area-context`, not `react-native`. |
| L5 | Hardcoded "Online" status | In ChatHeader.js:43, derive online/offline from real connectivity state. |
| L6 | OfflineBanner placement | In App.js:62, verify/adjust OfflineBanner's position relative to SafeAreaView and the navigator. |
| L7 | ChatComposer hardcoded padding | In ChatComposer.js:71, replace `paddingBottom: 30` with `useSafeAreaInsets().bottom`. |
| L8 | MenuModal hardcoded padding | In MenuModal.js:312, replace `paddingTop: 52` with `useSafeAreaInsets().top`. |
| L9 | Unused `COLLECTIONS.DOCUMENTS`/`CASES` | Remove from database.js:6,9, or create the matching Supabase tables if planned (see A7). |
| L10 | Empty `onPress` handlers | In Buttons.js:43-44, remove empty handlers or delete the file (see H11). |
| L11 | Unused `subtitle` style | Remove the unused style in Logo.js:46. |
| L12 | Swallowed video errors | In CampingScene.js:51, replace `.catch(() => {})` with a catch that logs the error and falls back gracefully. |
| L13 | Spacer hack | In EvidenceCameraScreen.js:176, replace the `<View style={{width:60}}/>` hack with proper flex layout. |
| L14 | `.single()` throws on zero rows | In database.js:47-66, use `.maybeSingle()` instead of `.single()`. |
| L15 | `useAnimations` empty deps | Fix dependency arrays in useAnimations.js so hooks react to changing parameters. |
| L16 | `useFocusEffect` unstable deps | In EvidenceVaultScreen.js:41, wrap `loadItems` in `useCallback` for a stable dependency. |
| L17 | GPS `useEffect` not cleaned up | In EvidenceCameraScreen.js:35, add a cancellation flag so it doesn't set state after unmount. |
| L18 | `getSession()` unmount guard | In App.js:30, guard the promise resolution with an `isMounted` ref. |
| L19 | No `.eslintrc` | Add ESLint config (`eslint-config-react-app` or `@react-native-community/eslint-config`) and fix resulting errors. |
| L20 | No `.prettierrc` | Add a Prettier config and run it once across the codebase. |
| L21 | No Jest config | Add `jest-expo` + `jest.config.js`, start with a test for `sanitize.js`. |
| L22 | No TypeScript | Plan a migration starting with `src/services` and `src/config` (project-level task, see Recommendation #15). |
| L23 | Unused `serve`/`uuid` deps | Move `serve` to devDependencies (or remove); drop `uuid`/`react-native-uuid`, keep `expo-crypto`'s `randomUUID()`. |
| L24 | No `devDependencies` section | Split dev-only tooling into `devDependencies` in package.json. |
| L25 | Missing `scheme` in app.json | Add a `scheme` (e.g. `"gigapp"`) — required for the OAuth deep-link fix in H1. |
| L26 | Missing `permissions` block | Add camera/location usage descriptions (iOS `NS...UsageDescription`, Android permissions) to app.json. |
| L27 | Missing splash config | Add a splash screen configuration to app.json. |
| L28 | Missing `extra` block | Add an `extra` block to app.json for non-secret env values (see C1/C3). |
| L29 | Incomplete `plugins` array | Add `expo-camera`, `expo-location`, `expo-image-manipulator`, etc. alongside `expo-video`. |
| L30 | No `.env.example` | Create one listing every required env var name (no real values). |
| L31 | Preview HTML not gitignored | Add `preview-chat.html` and `preview.html` to `.gitignore` (see C2). |
| L32 | `supabase-schema.sql` not gitignored | Add it to `.gitignore`, or move it somewhere clearly internal-only. |
| L33 | `dist/` folder committed | Add `dist/` to `.gitignore` and remove it from version control. |
| L34 | Root-level dev artifacts | Delete or move stray root-level images/videos; add patterns to `.gitignore`. |
| L35 | package.json backup files | Delete leftover backup files from the repo root. |
| L36 | `expo-log.txt` in root | Delete it; add `*.log` to `.gitignore`. |
| L37 | `atob`/`btoa` compatibility risk | In storage.js, use a React-Native-safe base64 utility instead. |
| L38 | Predictable filenames | In storage.js:32, generate filenames with `expo-crypto`'s `randomUUID()`. |
| L39 | `getPublicUrl()` for private files | In storage.js:50-52, use `createSignedUrl()` instead for private evidence files. |
| L40 | `sharePDF` no error handling | In pdf.js:25, wrap `Print.printToFileAsync` in try-catch and show a user-facing error on failure. |
| L41 | `sanitizeNote` inconsistent | In sanitize.js, make it HTML-encode the same way `sanitizeInput` does (see H9). |
| L42 | Basic email regex | In sanitize.js, replace with a more robust email validation pattern. |
| L43 | `ErrorBoundary` logs in production | In ErrorBoundary.js:16, gate `console.error` behind `__DEV__`, or send errors to a real crash-reporting service. |

---

## 5. Missing Validations & Edge Cases

| # | Missing Validation | Fix Prompt |
|---|--------------------|------------|
| V1 | No password strength check | In auth.js:4, add a minimum-strength check (8+ chars, at least one number) before `signUp`, with inline feedback. |
| V2 | No email format validation | In auth.js:4, validate email format client-side before calling the sign-up API. |
| V3 | Phone number not validated | In LoginForm.js:90, validate phone format/country code before `signInWithPhone`. |
| V4 | OTP not length-validated | In LoginForm.js:106, validate OTP length/digits before `verifyOtp`. |
| V5 | Chat message not sanitized | In ChatScreen.js:47,51, run outgoing messages through `sanitizeInput`, not just `.trim()`. |
| V6 | Camera note not sanitized | In EvidenceCameraScreen.js:81, sanitize the note text before saving. |
| V7 | Timeline case name not sanitized | In TimelineScreen.js:162, sanitize the case name before saving. |
| V8 | Document analyzer result not sanitized | In DocumentAnalyzerScreen.js:82, sanitize the AI-generated text before saving/displaying it. |
| V9 | Letter generator saves empty drafts | In LetterGeneratorScreen.js:135, require non-empty required fields before saving a draft. |
| V10 | No file type validation on upload | In storage.js, validate MIME type/extension against an allow-list before upload. |
| V11 | No file size limit on upload | In storage.js, check file size against a max (e.g. 10MB) before uploading. |
| V12 | No input length validation on chat | In ChatScreen.js, cap message length (e.g. 4000 chars) with a visible counter. |
| V13 | GPS coordinates not validated as numbers | In EvidenceDetailScreen.js:113, validate lat/lng are finite numbers in valid ranges before use, falling back to "Location unavailable". |
| V14 | PDF `title` not sanitized | Apply the `escapeHtml()` fix from H9 to `title`/filename in pdf.js:18. |
| V15 | PDF `htmlContent` not sanitized | Apply the `escapeHtml()` fix from H9 to `htmlContent` in pdf.js:19. |

---

## 6. Architecture Conflicts

| # | Conflict | Fix Prompt |
|---|----------|------------|
| A1 | Wrong SafeAreaView import used | Standardize on `react-native-safe-area-context`'s SafeAreaView everywhere (see L4). |
| A2 | 3 UUID implementations (`uuid`, `react-native-uuid`, `expo-crypto`) | Remove `uuid` and `react-native-uuid`; standardize on `expo-crypto`'s `randomUUID()` (see L23, L38). |
| A3 | `serve` listed as a production dependency | Move to devDependencies or remove entirely (see L23). |
| A4 | `react-dom`/`react-native-web` present but web isn't configured | Either properly configure app.json for web, or remove these dependencies if web isn't a real target. |
| A5 | Features.md promises multilingual support; only EN/HI in 2 screens | Update Features.md to match reality, or implement full i18n (e.g. i18next) across all screens if it's a committed feature. |
| A6 | Features.md promises offline mode; only a banner exists | Update Features.md to match reality, or implement real offline data access/queuing if it's a committed feature. |
| A7 | `DOCUMENTS`/`CASES` collections defined but no matching tables | Remove from database.js, or create the corresponding Supabase tables + RLS policies if planned (see L9). |

---

## 7. Disconnected/Unfinished Features

Most of these map directly onto issues already covered above — use the referenced prompt. Two are new and listed with their own prompt.

| # | Feature | Status | Covered By |
|---|---------|--------|------------|
| 1 | Google OAuth | Broken | **H1** |
| 2 | Video recording | Fake stub | **H13** |
| 3 | Evidence encryption | Fake, unused | **H14** |
| 4 | "Quick Access" button | Crashes | **H12** |
| 5 | `PaperclipIcon`/`MicIcon` | Defined, never rendered | **NEW — see prompt below** |
| 6 | `contactsError` state | Set, never shown | **M4** |
| 7 | `COLLECTIONS.DOCUMENTS`/`CASES` | No matching tables | **A7 / L9** |
| 8 | Offline detection in screens | Not wired up | **M24** |
| 9 | Retry for chat messages | Doesn't exist | **M3** |
| 10 | Pull-to-refresh | Not implemented | **M1** |

**New — Fix Prompt for #5 (Paperclip/Mic icons):**
```
In src/components/ChatComposer.js (lines 4-32), either wire up the PaperclipIcon
(file/photo attachment) and MicIcon (voice input) to real handlers, or remove them
from the UI entirely if these features aren't planned yet — so users don't tap
icons that do nothing.
```

---

## 8. Batch Prompts

Use these if you want an AI coding assistant to work through a whole priority tier in one session.

**Batch 1 — Critical security fixes (do this first, before anything else):**
```
Fix all 3 critical security issues in this codebase:
1. Rotate and move the OpenRouter API key in .env behind a server-side proxy
   (Supabase Edge Function) instead of shipping it to the client (src/config/api.js).
2. Rotate and remove the second OpenRouter key hardcoded in preview-chat.html:338;
   add the file to .gitignore.
3. Move the Supabase URL and anon key out of src/config/supabase.js into app.json's
   "extra" config, and audit every table's RLS policy to confirm it filters by
   auth.uid() = user_id.
Do not proceed to any other work until these are done and verified.
```

**Batch 2 — High-priority reliability & UX fixes:**
```
Work through these 16 high-priority issues in GigApp, one at a time, and confirm
each is fixed before moving to the next:
1. Fix broken Google OAuth in src/services/auth.js and LoginForm.js — the returned
   URL is never opened.
2. Fix the stale-closure race condition in ChatScreen.js's handleSend (lines 57-61)
   using functional state updates.
3. Add accessibilityLabel/accessibilityRole to all interactive elements across src/.
4. Add KeyboardAvoidingView to ChatScreen, EvidenceDetailScreen,
   EvidenceCameraScreen, TimelineScreen, LetterGeneratorScreen,
   EmergencyContactsScreen.
5. Add a 30-second AbortController timeout to the API fetch in src/config/api.js.
6. Add React.lazy()/Suspense or navigator lazy-loading for all 11 screens in App.js.
7. Wrap ChatMessage.js in React.memo.
8. Add try-catch-finally to pickImage and runAnalysis in DocumentAnalyzerScreen.js.
9. Escape HTML entities for filename and htmlContent in src/utils/pdf.js before
   interpolating them.
10. Replace the single app-wide ErrorBoundary in App.js with one per screen.
11. Delete the 7 dead components: Buttons.js, Campsite.js, Mountains.js, Moon.js,
    Forest.js, Clouds.js, Stars.js.
12. Fix or remove the crashing "Quick Access" button in Logo.js/LoginScreen.js.
13. Fix or remove the fake "Video" capture mode in EvidenceCameraScreen.js.
14. Delete the fake XOR "encryption" module at src/storage/encryption.js.
15. Add .eq('user_id', userId) to getItem/updateItem/deleteItem in database.js.
16. Fix the auth guard so the app navigates to Login immediately on sign-out.
```

**Batch 3 — Codebase cleanup (Low-priority + dead code + tooling):**
```
Clean up the following in GigApp:
- Delete dead/unused files, imports, and empty handlers (see L9-L11, L26, M26).
- Standardize on react-native-safe-area-context's SafeAreaView everywhere (L4, A1).
- Standardize on expo-crypto's randomUUID(); remove the uuid and react-native-uuid
  packages (A2, L23, L38).
- Add .eslintrc, .prettierrc, and jest.config.js with a first test for sanitize.js
  (L19-L21).
- Add .env.example, and gitignore preview-chat.html, preview.html,
  supabase-schema.sql, dist/, and any stray root-level dev artifacts (L30-L36).
- Fix database.js's .single() calls to .maybeSingle() to avoid throwing on zero
  results (L14).
- Make sanitizeNote HTML-encode consistently with sanitizeInput (L41).
Confirm the app still builds and runs after each change.
```

---

*This guide covers all 88 issues plus the 7 architecture conflicts and 10 disconnected features from the original audit — nothing omitted.*
