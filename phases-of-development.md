# Development Phases — Online Assessment & Basic Proctoring System

Build order matters here: data layer first, then read path, then generation logic, then UI, then time-based and behavior-based automation, then polish last. Do not start with UI.

---

## Phase 1 — Google Sheet Foundation
**Goal:** Data layer exists and is populated before any code is written.

- [ ] Create spreadsheet: `Online Quiz System`
- [ ] Create 4 tabs: `Questions`, `Students`, `Responses`, `Settings`
- [ ] Populate `Questions` with 100 rows (ID, Category, Difficulty, Question, Option A–D, Correct Answer)
- [ ] Populate `Students` with 60 rows (Student ID, Name, Class, Active)
- [ ] Populate `Settings` with defaults (Total Questions: 20, Question Bank: 100, Duration: 20, Max Warnings: 3, Marks/Question: 1, Negative Marking: 0)
- [ ] Set sharing/permissions so the Apps Script project (bound or standalone) can access the sheet

**Exit criteria:** Sheet is fully populated and structurally correct; no code exists yet.

---

## Phase 2 — Apps Script ↔ Sheets Connection
**Goal:** Prove the backend can read the sheet before building anything on top of it.

- [ ] Create Apps Script project, add `Code.gs`
- [ ] Implement a basic `doGet()` that serves a placeholder `index.html`
- [ ] Write a test function that reads all 100 rows from `Questions` and logs them
- [ ] Confirm read access works without manual auth prompts blocking the flow

**Exit criteria:** Apps Script can reliably read the full `Questions` sheet into memory.

---

## Phase 3 — Random Question Generator
**Goal:** Server-side, session-specific test generation.

- [ ] Implement shuffle + slice logic: 100 questions → 20 selected
- [ ] Move this logic server-side only (never trust client-side selection)
- [ ] (Stretch) Implement balanced selection by Category or Difficulty instead of pure random
- [ ] Verify: multiple test generations produce different question sets
- [ ] Verify: correct answers are never included in the payload sent to the client

**Exit criteria:** Calling the generator twice returns two different 20-question sets; no answer key is exposed.

---

## Phase 4 — Student Selection
**Goal:** Identity selection without building auth.

- [ ] Implement `getStudents()` in `Database.gs`, filtered to `Active = TRUE`
- [ ] Wire dropdown on the Welcome screen to this data
- [ ] Confirm selecting a student captures Student ID correctly for later steps

**Exit criteria:** Dropdown shows only active students and passes the correct ID forward.

---

## Phase 5 — Core Quiz UI
**Goal:** Functional (not pretty) end-to-end question flow.

- [ ] Build Welcome screen: dropdown, test metadata, rules, Start button
- [ ] Build Quiz screen: question text, 4 options, Next/Previous (or navigator)
- [ ] Wire "Start Test" → generate session ID → call question generator → render first question
- [ ] Implement answer state tracking (in-memory, per session)
- [ ] Implement basic Submit action (no timer/violations yet)

**Exit criteria:** A student can select their name, answer 20 questions, and submit — end to end, ugly UI is fine.

---

## Phase 6 — Timer
**Goal:** Time-boxed attempts.

- [ ] Add countdown UI (default from `Settings.Test Duration`)
- [ ] Start timer on test start; persist start time server-side (not just client-side) for integrity
- [ ] On reaching 00:00 → trigger automatic submission + evaluation, no user action required

**Exit criteria:** Leaving a test running past the duration auto-submits without user interaction.

---

## Phase 7 — Anti-Switch / Visibility Monitoring
**Goal:** Basic tab-switch detection and warning escalation.

- [ ] Add listeners: `visibilitychange`, `blur`, `focus`
- [ ] Implement warning counter (0 → 3)
- [ ] Warning 1 → dismissible modal ("Warning 1/3")
- [ ] Warning 2 → dismissible modal ("Warning 2/3")
- [ ] Warning 3 → non-dismissible auto-submit ("Test Auto-Submitted")
- [ ] Copy check: language says "may count as a violation," not a guarantee — especially relevant on mobile

**Exit criteria:** Switching tabs/apps 3 times triggers auto-submit and records `Warnings = 3`, `Status = Auto Submitted`.

---

## Phase 8 — Submission Payload & Server-Side Scoring
**Goal:** Trustworthy evaluation.

- [ ] Define submission payload: Student ID, Session ID, Answers, Warning count, Start/End time
- [ ] Implement `submitQuiz()` and `calculateScore()` in `Quiz.gs` — scoring happens server-side against the sheet's answer key, never client-side
- [ ] Implement `preventDuplicateSubmission()` in `Validation.gs` keyed on Session ID

**Exit criteria:** Submitting twice with the same session is rejected or ignored on the second attempt; score is computed only on the server.

---

## Phase 9 — Results Verification
**Goal:** Confirm the full pipeline writes correct data.

- [ ] Implement `saveResponse()` writing to `Responses`: Timestamp, Student ID/Name, Score, Total, Percentage, Start/End Time, Warnings, Status, Session ID
- [ ] Run test attempts covering: normal submit, timer auto-submit, 3-violation auto-submit, refresh mid-test
- [ ] Confirm no duplicate or malformed rows appear under any of the above

**Exit criteria:** `Responses` sheet is accurate and complete across all termination paths (manual submit, timeout, violations, refresh).

---

## Phase 10 — Responsive UI Polish
**Goal:** Make it presentable — last, on purpose.

- [ ] Apply CSS media queries for mobile / laptop / desktop layouts
- [ ] Polish Welcome, Quiz, and Warning screens visually
- [ ] Test on at least one real mobile browser and one desktop browser
- [ ] Final pass on copy (rules text, warning modals, submission confirmation)

**Exit criteria:** System is usable and legible on both a phone and a laptop without layout breakage.

---

## Sequencing Notes
- Phases 1–4 are pure data/plumbing — no UI should be built before Phase 5.
- Phases 6 and 7 can be developed in parallel once Phase 5 is stable, but both must land before Phase 8 is meaningfully testable.
- Phase 10 is intentionally last — do not let visual polish creep into earlier phases.
