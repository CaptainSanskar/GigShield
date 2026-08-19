# Build Specification: Legal Advisory Features for Gig Worker App

## Context (read this first)

You are adding features to an **existing app** that already has:
- A working AI chatbot (legal Q&A assistant)
- A top-right **menu** that is currently empty

Your job is to build **8 features** into that menu, and make them **work together as one connected system**, not as 8 separate disconnected screens. The core value of this app is: a gig worker collects evidence → the app organizes it into a timeline → the app turns that timeline into a ready-to-send legal letter. Every feature below should be built with that pipeline in mind.

The users are gig workers (delivery/rideshare drivers) in India, many with low tech literacy, on low-end Android phones, sometimes on weak internet. Design and build accordingly: simple UI, large tap targets, offline-tolerant where possible, minimal typing required.

---

## Menu Structure

Add these 8 items to the top-right menu, in this order:

1. 📄 Document Analyzer
2. 📂 Evidence Vault
3. 📅 Timeline
4. ✍️ Letter Generator
5. 📚 Know Your Rights
6. 🏢 Platform Support (Swiggy / Zomato)
7. 📹 Evidence Camera
8. ☎️ Emergency Contacts

---

## Feature 1: Document Analyzer

**Purpose:** User uploads or photographs a document (contract, suspension notice, termination email, payment dispute notice) and gets a plain-language explanation.

**User flow:**
1. User taps "Document Analyzer" → chooses "Upload file" or "Take photo"
2. If photo: run OCR to extract text
3. Send extracted/uploaded text to the AI with a fixed system prompt (see below)
4. Display result in 3 clearly labeled sections:
   - **What this document says** (plain-language summary, 3-5 bullet points)
   - **What to watch out for** (flagged risky/important clauses — e.g., arbitration clause, short deadlines, liability waivers)
   - **What you can do next** (suggested actions, e.g., "You can appeal this within 7 days")
5. Button: **"Save to Evidence Vault"** — saves the original file + the AI's analysis together as one record
6. Button: **"Generate Letter from this"** — jumps to Feature 4 pre-filled with context from this document

**AI system prompt to use for analysis:**
```
You are explaining a legal/work document to a gig worker who is not a lawyer.
Use simple, short sentences. Avoid legal jargon; if you must use a legal term, define it in parentheses.
Structure your output into exactly 3 sections: "What this says", "What to watch out for", "What you can do next".
Do not give definitive legal advice or predict outcomes. End every response with:
"This is general information, not legal advice. For serious matters, contact a lawyer or the Legal Aid Referral list in this app."
```

**Data to store per document:**
```json
{
  "id": "uuid",
  "type": "contract | notice | termination | payment_dispute | other",
  "original_file_url": "string",
  "extracted_text": "string",
  "ai_summary": "string",
  "flagged_clauses": ["string"],
  "suggested_actions": ["string"],
  "uploaded_at": "timestamp",
  "linked_platform": "swiggy | zomato | other | null"
}
```

**Edge cases to handle:**
- OCR fails / blurry photo → tell user to retake, don't send garbage text to the AI
- Document in regional language → still attempt OCR + analysis, note language in output
- Very long document → chunk it, summarize in parts, then combine

---

## Feature 2: Evidence Vault

**Purpose:** Central storage for everything that could matter in a dispute — photos, videos, chat screenshots, documents, audio.

**User flow:**
1. "Evidence Vault" opens a grid/list view of all saved items, newest first
2. Filters: by type (photo/video/doc/chat/audio), by date, by linked case/dispute
3. Each item shows: thumbnail, date/time, GPS location (if available), a short user-added note
4. Tap an item → full view + edit note + "Add to Timeline" + "Delete"
5. Multi-select mode: select several items → "Generate Timeline" or "Generate Letter" from the selection

**Data model:**
```json
{
  "id": "uuid",
  "type": "photo | video | document | chat_screenshot | audio",
  "file_url": "string",
  "captured_at": "timestamp",
  "gps_location": { "lat": "float", "lng": "float" } ,
  "note": "string (user-added, optional)",
  "linked_case_id": "uuid | null",
  "source": "camera | upload"
}
```

**Non-negotiable requirement:** Files must be stored **encrypted at rest**, and never uploaded to the AI/analysis pipeline without an explicit user action (privacy — this vault often contains sensitive personal evidence).

---

## Feature 3: AI Timeline Generator

**Purpose:** Take a set of evidence items (from the Vault) and auto-arrange them into a chronological "what happened" story that can be read by a human or attached to a letter.

**User flow:**
1. User selects evidence items in the Vault (or opens "Timeline" and picks "Create new timeline")
2. AI orders items by timestamp, and writes one short neutral sentence per item describing what it shows, based on the note + file metadata + (if a document) its AI summary
3. Output is an editable list: `[Date/Time] — [Auto-generated description]` with each item's thumbnail
4. User can reorder, edit descriptions, delete items, or add a manual entry
5. Save as a named "Case" (e.g., "Swiggy account suspension — June 2026")
6. Button: **"Generate Letter from this Timeline"**

**AI prompt to use:**
```
You are organizing evidence into a factual timeline for a workplace dispute.
Given a list of evidence items with timestamps and notes, write ONE neutral, factual sentence per item describing what happened.
Do not speculate, exaggerate, or add opinions. Stick to what is stated in the note/metadata.
Order strictly by timestamp.
```

**Data model:**
```json
{
  "case_id": "uuid",
  "case_name": "string",
  "linked_platform": "swiggy | zomato | other",
  "timeline_entries": [
    {
      "evidence_id": "uuid",
      "timestamp": "datetime",
      "auto_description": "string",
      "user_edited": "boolean"
    }
  ]
}
```

---

## Feature 4: Complaint & Legal Letter Generator

**Purpose:** Generate a ready-to-send complaint, appeal, or legal notice, using the Timeline/Evidence as supporting facts.

**User flow:**
1. User picks a letter type: Account Suspension Appeal / Payment Dispute / Termination Complaint / Labour Department Complaint / Custom
2. User picks which Case/Timeline to base it on (optional — can also be generated standalone with manual input)
3. AI drafts the letter using: letter type + timeline facts + platform-specific info (Feature 6) if applicable
4. Output shown in an editable text box, with:
   - Recipient field (auto-filled if platform-specific, e.g., Swiggy's grievance email)
   - Editable body
   - **"Regenerate"**, **"Copy"**, **"Download as PDF"**, **"Share via WhatsApp/Email"** buttons
5. Persistent disclaimer above the letter: *"AI-generated draft. Review before sending. Not a substitute for legal advice."*

**AI prompt to use:**
```
Draft a formal [letter_type] on behalf of a gig worker, addressed to [platform/recipient].
Use these facts only, in this order, do not invent additional facts: [timeline entries / user input].
Tone: firm, factual, respectful. No threats. No legal claims you cannot support from the facts given.
Keep it under 300 words. End with a clear requested action/resolution and a response deadline of 7 days.
```

**Data model:**
```json
{
  "id": "uuid",
  "letter_type": "appeal | payment_dispute | termination | labour_complaint | custom",
  "linked_case_id": "uuid | null",
  "recipient": "string",
  "generated_text": "string",
  "edited_text": "string",
  "status": "draft | sent",
  "created_at": "timestamp"
}
```

---

## Feature 5: Know Your Rights Library

**Purpose:** Static/semi-static reference content, browsable without needing to chat with the AI.

**User flow:**
1. Category list: e.g., "Account Deactivation," "Payment & Wages," "Insurance & Accidents," "Working Hours," "How to File a Complaint"
2. Each category → 3-5 short cards, each with: plain-language explanation (100-150 words max), and "Ask AI to explain more" button that opens the chatbot pre-loaded with that topic
3. Search bar at top

**Content requirement:** This is **not** AI-generated on the fly — pre-write and legally review this content once, store it as static structured content (CMS-style), so it's accurate and consistent. Structure:
```json
{
  "category": "string",
  "title": "string",
  "body": "string (plain language, 100-150 words)",
  "last_reviewed_date": "date",
  "source_law": "string (e.g., Code on Social Security 2020)"
}
```

---

## Feature 6: Platform-Specific Support (Swiggy + Zomato only, for now)

**Purpose:** Concrete, actionable info specific to these two platforms, not generic advice.

**Content needed per platform:**
- Grievance redressal process & contact (email/portal link)
- Typical suspension/deactivation reasons and how to appeal each
- Payment dispute process
- Insurance claim process (if platform provides it)
- Known response timelines

**User flow:**
1. User picks Swiggy or Zomato
2. Sees tabbed sections: "Deactivation," "Payments," "Insurance," "How to Escalate"
3. Every section has a **"Generate Letter for this"** button → jumps to Feature 4 with platform + issue type pre-filled

**Data model:** same structure as Feature 5, tagged by `platform: swiggy | zomato`.

**Important:** This content must be manually researched and kept current — do not let the AI invent grievance email addresses or timelines. Mark each entry with `last_verified_date`.

---

## Feature 7: Evidence Camera

**Purpose:** In-app camera that stamps every capture with timestamp + GPS, and saves directly to the Evidence Vault (Feature 2) — not the phone's general gallery.

**User flow:**
1. Big single button: "Capture Evidence" (photo/video toggle)
2. On capture: overlay timestamp + GPS coordinates (if permission granted) burned into the image/video metadata AND visibly stamped on the image itself
3. Immediately prompt: "Add a short note about what this shows" (optional but encouraged, one-line text field)
4. Auto-saves to Evidence Vault with `source: camera`

**Requirement:** If GPS permission is denied, still allow capture — just timestamp only, and show a small warning icon on that item ("no location data").

---

## Feature 8: Emergency Contacts Page

**Purpose:** Simple static directory, one-tap calling. Not a tracking or monitoring system — just a fast-access contact list.

**Content (pre-populated, editable by user):**
- Police (100 / 112)
- Ambulance (108)
- Labour Department helpline (state-specific if possible)
- Legal Aid helpline (NALSA / state legal services authority)
- Platform support numbers (Swiggy, Zomato)
- 2-3 user-added personal contacts (name + number)

**UI:** Large tappable cards, each with icon + name + number, tap-to-call directly (`tel:` link). No login, no setup required to view government/legal numbers — only the personal contacts section needs user input.

---

## How the Features Connect (build this wiring, it's the core value)

```
Evidence Camera ──┐
Document Analyzer ─┼──> Evidence Vault ──> Timeline Generator ──> Letter Generator
Manual uploads ────┘                                                     │
                                                                          ▼
                                                            Platform-Specific info
                                                            (pre-fills recipient +
                                                             relevant facts)
```

Every "Save," "Add to Timeline," and "Generate Letter" button should carry the record's ID forward so the user never has to re-enter or re-explain what already exists elsewhere in the app.

---

## Non-Negotiable Requirements (apply across all features)

1. **Disclaimer:** Every AI-generated legal output (chatbot, Document Analyzer, Letter Generator) must display: *"This is general legal information, not legal advice. For serious matters, consult a lawyer."* — not buried in settings, visible on the output screen itself.
2. **Data privacy:** Evidence Vault files are encrypted at rest. Nothing in the Vault is sent to any AI/analysis service without an explicit user action per item.
3. **Multilingual (text only for now):** English + Hindi minimum for all static content (Know Your Rights, Platform Support, Emergency Contacts) and AI outputs. Do not build voice input/output yet — text only.
4. **No invented facts:** AI prompts for the Letter Generator and Timeline must be explicitly instructed not to invent facts, dates, or legal claims beyond what the user provided — this is a legal-risk control, not just a quality preference.
5. **Offline tolerance:** Evidence Camera and Evidence Vault viewing should work with no internet connection; only AI analysis/generation features require connectivity, and should clearly show "waiting for connection" rather than failing silently.

---

## Suggested Build Order

1. Evidence Vault (data layer — everything else depends on it)
2. Evidence Camera (feeds the Vault)
3. Document Analyzer (feeds the Vault)
4. Timeline Generator (reads from the Vault)
5. Letter Generator (reads from Timeline)
6. Know Your Rights Library (static content, independent)
7. Platform-Specific Support (static content, feeds Letter Generator)
8. Emergency Contacts (static, independent, quick win)fi