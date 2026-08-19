 # Implementation Specification — Evidence Documentation & Support App

  ## 1. Purpose and Scope

  This document defines the requirements for a **fully functional, production-ready application**, not a UI prototype. Every screen, button, and data flow described below must be implemented end-to-end: connected to real storage, real logic, and real state. Nothing may be mocked, stubbed, hardcoded, or left as "coming soon."

  If a requirement cannot be verified by actually using the finished app, it is not done.

  ---

  ## 2. Core User Journey

  The app is one connected ecosystem, not a set of isolated screens. Data flows forward automatically so the user never re-enters the same information twice:

  ```
  Evidence Camera → Evidence Vault → Timeline Generator → Letter Generator → Export / Share
  ```

  Supporting flows — Document Analyzer, Know Your Rights, Platform Support, Emergency Contacts — all read from and write to the same underlying records (using real IDs, not duplicated copies of data).

  ---

  ## 3. Definition of Done (applies to every feature)

  A feature is complete only when all of the following are true:

  - **Storage**: every create/read/update/delete operation is backed by real persistent storage — no in-memory arrays, no fake JSON standing in for a database.
  - **Identity**: every record (document, evidence item, timeline entry, letter, contact) has a stable unique ID that other features can reference directly.
  - **States**: every screen implements loading, empty, error, and success states — not just the "happy path."
  - **Validation**: every input is validated, with a clear message on rejection; nothing fails silently.
  - **Navigation**: every button/menu item goes to a real destination; back navigation always works; there are no dead routes or blank pages.
  - **Traceability**: for every interactive element, you can answer — what function fires, what it calls, what changes in storage, what changes on screen, and what happens on both success and failure.

  Before considering any screen finished, walk through it as an end user and confirm each item above.

  ---

  ## 4. Screen-by-Screen Requirements

  ### 4.1 Document Analyzer
  - Upload and Take Photo both produce a real file that flows into OCR.
  - OCR output triggers an AI analysis request with proper loading, retry, and error handling.
  - "Save to Vault" persists the document and its analysis as a single record with a UUID.
  - "Generate Letter" passes that record's ID forward — never a re-typed copy of its contents.

  ### 4.2 Evidence Vault
  - Capturing, uploading, editing notes, and deleting all write directly to storage — the vault view always reflects the current stored state.
  - Search, filter, and sort operate on real stored fields, not placeholder data.
  - Evidence is encrypted at rest; nothing is sent to the AI service without explicit user consent for that specific action.
  - "Timeline" and "Generate Letter" actions pass the exact IDs of the evidence selected — no silent duplication.

  ### 4.3 Timeline Generator
  - Automatically pulls in evidence from the Vault and orders entries by timestamp.
  - Supports manual entries, edits, reordering, and deletion, with all changes persisted.
  - Never fabricates or infers events that weren't in the source evidence or entered manually.
  - "Save Case" persists the full timeline; "Generate Letter" sends only the timeline data that exists in storage.

  ### 4.4 Letter Generator
  - Supports every letter type defined in the spec, with recipient and platform fields auto-filled from stored data (never invented).
  - AI generation request includes: letter type, timeline, platform, recipient, and any user edits.
  - Output is editable, and supports Copy, PDF export, Share, Save Draft, and Load Draft.
  - "Regenerate" preserves whatever settings the user already chose (letter type, platform, recipient) rather than resetting them.

  ### 4.5 Know Your Rights
  - All categories and cards load real content; no empty or placeholder sections.
  - Search actually filters the content.
  - "Ask AI" opens the chatbot with the selected topic already inserted as the first message.

  ### 4.6 Platform Support
  - Platform selection and tabs are fully wired to real content.
  - Recipient and issue type auto-fill from the platform's stored data — addresses and contacts are never guessed or hallucinated; if data isn't available, the field is left blank with a prompt to fill it in.

  ### 4.7 Evidence Camera
  - Implements a real permission-request flow for camera/mic/location.
  - Captures photo and video with timestamp embedded; embeds GPS when permission is granted, and falls back to timestamp-only when it isn't (never blocks the capture).
  - Preview, Add Note, and Save all work, with autosave, and the Vault reflects the new item immediately after saving.

  ### 4.8 Emergency Contacts
  - Government contacts use working `tel:` links.
  - Personal contacts can be added, edited, deleted, and validated (e.g. valid phone number format) with real persistence.

  ---

  ## 5. Cross-Cutting Requirements

  **Navigation — one function, one page**
  Every distinct function in the app must open on its own dedicated page with its own route, not as an inline panel, tab-switch-in-place, or modal layered on top of another screen. Concretely:

  - Each item in the Vault, Timeline, Letter Generator, Know Your Rights, Platform Support, and Emergency Contacts sections navigates to a separate screen when tapped/clicked — never expands in place or overlays the current screen.
  - Each screen has its own route/URL (or navigation stack entry) so it can be deep-linked to and returned to directly via the back button.
  - The back button from any of these pages returns to the exact screen and scroll position the user came from.
  - Actions that are genuinely transient confirmations (e.g. a delete confirmation, a toast, a "are you sure" prompt) are the only exception and may remain as a modal/dialog — everything else that represents a distinct function gets its own page.
  - No two unrelated functions may be combined onto a single screen behind tabs or accordions as a substitute for separate pages.

  Every menu item resolves to a real page; back button and deep links always work; no dead ends.

  **AI request handling** (applies to every AI call in the app)
  Each request must implement: loading state, cancel option, retry option, timeout handling, and distinct handling for network errors, server errors, rate limits, and invalid/unexpected responses — with a graceful fallback in every case, never a crash.

  **Validation**
  All user input is validated before submission; rejections come with a specific, actionable message.

  **Performance**
  Lazy-load long lists, cache static reference content (e.g. Know Your Rights), compress images before storage, and avoid firing duplicate AI requests or unnecessary re-renders.

  **Security & privacy**
  - Evidence is encrypted at rest.
  - API keys are never exposed client-side.
  - Files are never uploaded to the AI service without an explicit, per-action user consent step.
  - All user input is sanitized before storage or display.

  ---

  ## 6. Acceptance Testing

  Before implementation is considered complete, run the full primary flow start to finish without any manual intervention or fixes:

  ```
  Upload document → Analyze → Save → Open Vault → Select document
  → Generate Timeline → Save Case → Generate Letter → Export PDF → Share
  ```

  Then repeat the same flow substituting each of these input types, and under each of these conditions, confirming the app degrades gracefully rather than breaking:

  **Input types**: camera capture, uploaded images, video, documents, chat screenshots, audio files

  **Conditions**: offline mode, poor connectivity, permission denied, network timeout, large files, corrupted files, empty vault, multiple concurrent cases, editing an existing case, deleting evidence mid-flow, regenerating a letter

  ---

  ## 7. Final Review Checklist

  Before signing off, go through the entire app as an end user:

  - [ ] Every button performs its complete intended function (not just a visual state change)
  - [ ] Every page loads, and correctly handles the loading/empty/error/success states
  - [ ] Every form validates and saves correctly
  - [ ] Every database operation (create/read/update/delete) is real and verified
  - [ ] Every navigation route resolves correctly, including back and deep links
  - [ ] Every function/feature opens as its own separate page (not an inline panel or modal) when selected
  - [ ] Every AI feature handles all failure modes without crashing
  - [ ] Every export and share action produces a real, correct output

  A feature is only finished when it works end-to-end in an actual user workflow — not when the UI renders, and not when the build compiles cleanly.

I'll start by exploring the existing GigApp project to understand what's already in place before planning this implementation.

● Explore(Explore GigApp project structure)
Backgrounded agent (↓ to manage · ctrl+o to expand)

Let me also look directly at the project root while that agent runs, so I can corroborate the key facts myself.

  Searched for 2 patterns

This is an existing React Native / Expo project with substantial scaffolding already in place. I can see many of the spec's screens already exist as files. Let me read the key manifest and source files directly to understand exactly what's built vs. mocked, while the Explore agent finishes its pass.

  Read 5 files

The README is candid about the project's real state. There's an existing Expo/React Native app with 8 features built, but with known gaps. Now I need to reconcile the actual code against the spec the user just gave me. Let me read the core storage, API, and a few screen files to see what's actually wired vs. mocked.

Let me wait for the Explore agent and simultaneously read the storage layer and a couple of key screens.

  Searched for 1 pattern, read 4 files

Now I have a clear picture of the file landscape. Two things stand out immediately:

1. encryption.js is fake — it "encrypts" by computing a SHA-256 hash and returning the original plaintext alongside it. That's not encryption; it's a fingerprint that exposes the data. This is a critical spec violation (Features.md line 101, and the new spec §4.2/§5 Security).
2. There's a Supabase config + auth service — so there may already be a remote DB layer intended, alongside the AsyncStorage database.js.

I need to understand the storage layer and the navigation/App wiring to know what's real vs. mocked. Let me read those, plus the App entry and the two screens central to the cross-cutting navigation requirement (Vault and Detail, since the spec demands every item navigates to its own page — not an inline modal). The Explore agent should be reporting back soon too.

  Searched for 1 pattern, read 4 files

Now the architecture is clear. There are two contradicting storage layers:
- src/services/storage.js → Supabase Postgres + Supabase Storage (requires auth, needs network, URLs are public — directly violates "encrypted at rest / never uploaded without consent")
- src/storage/database.js → there's also a local database.js (AsyncStorage); I haven't read it yet, but the encryption one is fake.

Let me read App.js (navigation wiring — critical for the cross-cutting "every function its own page" requirement), database.js, and a few key screens (Vault, EvidenceDetail, DocumentAnalyzer) to see how storage is actually called and whether items navigate to pages or expand in place.

  Read 2 files

App.js is solid: a native-stack navigator with 11 routes, including dedicated EvidenceDetail — so item-tap navigation is already routed to its own page. Good baseline.

Navigation, storage, and API wiring are roughly understood. My Explore agent should have a full report soon; let me give it a moment and check on it, then read the two most spec-critical screens (Vault + EvidenceDetail) and the Document Analyzer to confirm whether storage calls actually point to the real Supabase layer or the fake-encrypted local layer, and whether the "Generate Letter / Save to Vault" buttons pass real IDs.

  Read 1 file

Important finding: EvidenceVaultScreen imports from ../storage/database (the local AsyncStorage layer), NOT from ../services/storage (Supabase). And it passes real item.ids forward via navigation.navigate('EvidenceDetail', { evidenceId: item.id }) and navigation.navigate('Timeline', { evidenceIds: selectedIds }). So the local DB is the one actually in use, and ID-forwarding is real.

But the encryption module is fake, and I haven't confirmed what database.js actually does (the Read returned "unchanged since last Read" — but I never actually read its contents, only that I considered it). Let me read it properly, plus the Document Analyzer and EvidenceDetail screens which are central to the spec's traceability and "pass the ID forward" requirements.

  Read 1 file

Critical correction to my earlier assumption: src/storage/database.js is not a local AsyncStorage layer — it's a second copy of the Supabase CRUD (byte-for-byte identical to src/services/storage.js's addItem/getItems logic). So both storage layers are Supabase, both require auth, and on errors they swallow the error and return []/null/false silently — which directly violates the spec's "nothing fails silently" and "empty/error states" requirements.

This is enough to understand the storage architecture. Let me check on my Explore agent now — it's been running a while — and then read the Document Analyzer and EvidenceDetail screens.

  Read 1 file

Now I have concrete evidence of the spec violations, and they match the README's self-reported "Known Issues" exactly. I've now confirmed enough to enumerate the gap-to-spec precisely. Let me check on my Explore agent and read the remaining two spec-critical screens (EvidenceDetail + an AI screen like Letter/Timeline) to finalize the gap list, but I should be efficient — I have a strong picture already.

Let me see if the Explore agent has returned, and grab the last two key screens in parallel.

  Read 1 file

I now have a deep, confirmed picture of the architecture and where it falls short of the spec. Key confirmations from EvidenceDetail:
- Real getItem/updateItem/deleteItem against Supabase by ID — good (but errors are swallowed; loadItem shows "Loading..." forever if the fetch silently fails → violates error-state requirement).
- Note editing works and persists.
- ID-forwarding to Timeline/LetterGenerator is real.
- No per-action consent before AI use; no error UI beyond a stuck "Loading...".

My Explore agent is still running but I have enough from direct reads. Let me launch the Plan agent to design the implementation against this gap analysis, giving it the full context I've gathered. I'll specify the scope tightly: this is hardening/finishing an existing app to meet a strict "production-ready, no mocks, no silent failures" spec — not building from scratch.

✻ Churned for 2m 27s

● Agent "Explore GigApp project structure" finished · 2m 8s

The Explore agent confirmed and extended my findings. One critical discovery I hadn't seen: MenuModal.js:240 references handlePress which is never defined — so the menu crashes on every tap and you can't actually reach the 8 features from the chat. That's the No. 1 blocker. Plus a supabase-schema.sql exists, public storage buckets, the Swiggy email typo is not actually fixed, and there's no app.json permissions/scheme.

I now have a thorough, evidence-backed gap analysis. Before I design the plan, I need to settle a few decisions that materially change the implementation and are genuinely the user's call. Let me ask the user.

● User answered Claude's questions:
· The app currently stores all data in Supabase (Postgres + Storage), requires login, and exposes evidence files via public bucket URLs (no real encryption at rest). The spec demands encrypted-at-rest storage, offline tolerance, and that evidence never leaves the device without explicit per-action consent. Which direction should I take? → Offline-first, sync optional
· This is hardening an existing app against a strict no-mocks spec, not building from scratch. The README itself lists what's not done (encryption, OCR, GPS burn-in, Hindi, offline, error states, the menu crash). Which scope should the plan commit to? → Plan everything, build in phases
· The OpenRouter key and Supabase anon key are hardcoded in source. Since this isn't a git repo, I can add an .env and move reads to Expo env vars, but I can't rotate the exposed OpenRouter key — only you can. How should the plan handle secrets? → Require ENV, no fallback

Clear directives: offline-first with optional sync, plan everything / build in phases, require env with no fallback. Let me read the remaining screens I haven't yet read (Letter Generator, Timeline, Evidence Camera, Know Your Rights, Platform Support, Emergency Contacts, MenuModal) plus the data files, so my plan accurately references what exists and what to change. I'll batch these reads.

  Read 4 files

I've now confirmed the menu crash directly: MenuModal.js:241 calls onPress={() => handlePress(item.key)} but handlePress is never defined in the component — it only destructures { visible, onClose, navigation, currentScreen }. Every menu tap throws ReferenceError. This is what expo-log.txt captures.

I have a complete, evidence-backed picture. I now have enough to design the implementation. Let me launch a single Plan agent to translate my gap analysis + the user's three decisions into a concrete, phased implementation plan I can refine into the final plan file.

✻ Cooked for 6m 47s

❯ continue (go with plan)

I have all the context I need from my exploration. Rather than spawn another agent, I'll synthesize the plan directly — I've already read every relevant file and have the full gap analysis. Let me write the final plan to the plan file, then start executing Phase 1.

First, the plan file.

✻ Crunched for 2m 25s

❯ done (go ahed with plan)

I'll write the plan file first, then begin executing Phase 1 (the critical fixes that unblock everything).
Interrupted · What should Claude do instead?

❯ hi

Hi! Where would you like to pick up? We're mid-way through planning the GigApp hardening work. I'd finished exploring the codebase and gathered your three decisions (offline-first / plan everything in phases / env vars with no fallback). The next step is for me to write the final plan file and start on Phase 1 fixes.

Want me to:
- Write the plan and proceed with Phase 1 (menu crash fix, navigation dead-ends, silent storage failures, env-var secrets, real encryption), or
- Show you the gap summary first so you can review before I write anything, or
- Something else?

✻ Cogitated for 4s

❯ go with this plan (# Implementation Specification — Evidence Documentation & Support App

  ## 1. Purpose and Scope

  This document defines the requirements for a **fully functional, production-ready application**, not a UI prototype. Every screen, button, and data flow described below must be implemented end-to-end: connected to real storage, real logic, and real state. Nothing may be mocked, stubbed, hardcoded, or left as "coming soon."

  If a requirement cannot be verified by actually using the finished app, it is not done.

  ---

  ## 2. Core User Journey

  The app is one connected ecosystem, not a set of isolated screens. Data flows forward automatically so the user never re-enters the same information twice:

  ```
  Evidence Camera → Evidence Vault → Timeline Generator → Letter Generator → Export / Share
  ```

  Supporting flows — Document Analyzer, Know Your Rights, Platform Support, Emergency Contacts — all read from and write to the same underlying records (using real IDs, not duplicated copies of data).

  ---

  ## 3. Definition of Done (applies to every feature)

  A feature is complete only when all of the following are true:

  - **Storage**: every create/read/update/delete operation is backed by real persistent storage — no in-memory arrays, no fake JSON standing in for a database.
  - **Identity**: every record (document, evidence item, timeline entry, letter, contact) has a stable unique ID that other features can reference directly.
  - **States**: every screen implements loading, empty, error, and success states — not just the "happy path."
  - **Validation**: every input is validated, with a clear message on rejection; nothing fails silently.
  - **Navigation**: every button/menu item goes to a real destination; back navigation always works; there are no dead routes or blank pages.
  - **Traceability**: for every interactive element, you can answer — what function fires, what it calls, what changes in storage, what changes on screen, and what happens on both success and failure.

  Before considering any screen finished, walk through it as an end user and confirm each item above.
can yi
  ---

─────────────────────────────────────────────────