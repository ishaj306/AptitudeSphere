# PRD: Dynamic Online Assessment & Basic Proctoring System

## 1. Overview

**Project name:** Dynamic Online Assessment & Basic Proctoring System
**Type:** Lightweight web-based quiz platform with anti-switch monitoring
**Target scale:** ~60 students, classroom/college deployment
**Cost target:** ₹0 (Google Workspace / free-tier tooling)

### Problem statement
Conduct a timed, randomized 20-question quiz (drawn from a 100-question bank) for a fixed student list, with basic tab-switch monitoring, auto-submission on violations or timeout, automatic scoring, and centralized result logging — without building a full backend, auth system, or database.

### Non-goals
- Not a secure, exam-grade proctoring system. Cannot detect calls, WhatsApp notifications, second devices, or screen photography with certainty.
- No custom authentication system (student selection via dropdown + session ID is sufficient for this scale).
- No general-purpose LMS features (no question editing UI, no multi-course support in v1).

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Google Apps Script (Web App via `doGet()`) |
| Database | Google Sheets |
| Authentication | Student dropdown + generated session ID |
| Deployment | Apps Script Web App |
| Randomization | Server-side (Apps Script), never trust the browser |
| Timer | JavaScript countdown + server timestamps |
| Monitoring | Page Visibility API (`visibilitychange`, `blur`, `focus`) |
| Results | Google Sheets |
| Responsive design | CSS Media Queries (mobile + laptop) |

**Explicitly avoided:** React, Next.js, Node backend, external database, Firebase/Supabase auth. Overengineering for a 60-user classroom tool is a stated anti-goal.

---

## 3. Data Model (Google Sheets)

Spreadsheet: **Online Quiz System**, with four tabs.

### 3.1 `Questions`
| Column | Notes |
|---|---|
| ID | e.g. Q001–Q100 |
| Category | e.g. Networking, Cybersecurity, OS, General Computing |
| Difficulty | Easy / Medium / Hard |
| Question | Question text |
| Option A–D | Answer choices |
| Correct Answer | Never sent to the client |

### 3.2 `Students`
| Column | Notes |
|---|---|
| Student ID | Unique |
| Student Name | Displayed in dropdown |
| Class | e.g. TYBSc CS |
| Active | TRUE/FALSE — controls dropdown visibility |

### 3.3 `Responses`
| Column | Notes |
|---|---|
| Timestamp | Submission time |
| Student ID / Name | |
| Score / Total / Percentage | |
| Start Time / End Time | |
| Warnings | Count of visibility violations (0–3) |
| Status | `Submitted` or `Auto Submitted` |
| Session ID | Ties attempt to a unique session |

### 3.4 `Settings`
| Setting | Default |
|---|---|
| Total Questions | 20 |
| Question Bank | 100 |
| Test Duration (minutes) | 20 |
| Max Warnings | 3 |
| Marks Per Question | 1 |
| Negative Marking | 0 |

Changing test parameters (e.g. 20 → 25 questions) should require only a Settings edit, not a code change.

---

## 4. Core Functional Requirements

### 4.1 Question generation
- System reads all questions from `Questions` sheet.
- Server-side (Apps Script) randomly selects 20 of 100 **per student/session**.
- Stretch goal (recommended): balanced generation by Category and/or Difficulty (e.g. 5 Easy / 10 Medium / 5 Hard, or evenly across categories) rather than pure random.
- Only question text + options are sent to the browser. **Correct answers are never sent to the client.**

### 4.2 Student selection
- Dropdown populated dynamically from `Students` sheet (filtered on `Active = TRUE`).
- No free-text name entry.

### 4.3 Session management
- On "Start Test," generate a unique session ID (e.g. `SESSION-8F72K9`).
- Session record stores: Student ID, Start Time, Selected Questions, Warnings, Submission Status.
- Prevents: duplicate test starts, duplicate submissions, and issues from page refresh.

### 4.4 Timer
- Countdown timer (default 20:00) displayed during the quiz.
- On reaching 00:00 → automatic submission, evaluation, and save — regardless of user action.

### 4.5 Anti-switch / visibility monitoring
- Detect via `visibilitychange`, `blur`, `focus` events — **not** call/notification detection (technically infeasible in-browser).
- Violation flow:
  - 1st violation → "Warning 1/3" modal, user must acknowledge to continue.
  - 2nd violation → "Warning 2/3" modal.
  - 3rd violation → automatic submission ("Test auto-submitted"), `Warnings = 3`, `Status = Auto Submitted`.
- Mobile caveat: detection reliability varies by OS/browser. UI copy must say "leaving the test screen **may** count as a violation," not guarantee detection of calls/notifications.

### 4.6 Submission & scoring
- Browser submits: Student ID, Session ID, Answers, Warning count, Start/End time.
- Apps Script validates against `Questions` sheet server-side and calculates score.
- Result row appended to `Responses` sheet.

### 4.7 Duplicate submission prevention
- Session ID + status flag used to reject a second submission for the same session.

---

## 5. Screens

### Screen 1 — Welcome / Start
- Title, student dropdown, test metadata (duration, question count, total marks).
- Rules/warning box (no window-leaving, 3-violation auto-submit policy).
- "Start Test" button.

### Screen 2 — Quiz
- Header: timer, question counter (e.g. "Question 7 of 20").
- Question text + 4 options (single-select).
- Question navigator (desktop) or Previous/Next controls (mobile).
- Responsive layout: distinct desktop and mobile treatments.

### Screen 3 — Warning / Auto-submit modals
- Warning 1/3, Warning 2/3 (dismissible, informational).
- Warning 3/3 → non-dismissible auto-submit confirmation screen.

---

## 6. Apps Script Project Structure

```
Google Apps Script Project
├── Code.gs         → doGet(), page routing
├── Quiz.gs         → getQuestions(), generateQuiz(), submitQuiz(), calculateScore()
├── Database.gs     → getStudents(), saveResponse(), getResults()
├── Validation.gs   → validateStudent(), validateSession(), preventDuplicateSubmission()
└── index.html      → HTML + CSS + JS (can stay bundled for v1 speed)
```

---

## 7. Build Phases (Recommended Order)

Do **not** start with UI polish. Build the engine first.

| Phase | Deliverable |
|---|---|
| 1 | Create Google Sheet with 4 tabs; populate 100 questions + 60 students |
| 2 | Apps Script ↔ Sheets connection proven (read questions) |
| 3 | Random 20-of-100 generator; verify variability per load |
| 4 | Student dropdown wired to `Students` sheet |
| 5 | Quiz UI: start → question → options → next → submit |
| 6 | Countdown timer + auto-submit on expiry |
| 7 | Visibility/blur/focus listeners + warning counter |
| 8 | Submission payload (student ID, session ID, answers, warnings, timestamps) |
| 9 | Verify `Responses` sheet correctness end-to-end |
| 10 | Responsive UI polish (mobile/laptop/desktop) |

---

## 8. Constraints & Known Limitations

- **No guaranteed cheating prevention.** A technically capable student could inspect/manipulate client-side JS, use a second device, or photograph the screen. Positioning should be "basic anti-switch monitoring," not "secure proctoring."
- **Mobile visibility detection is inconsistent** across OS/browser combinations; product copy must not overclaim.
- Correct answers must never be transmitted to the client at any point (including in dev tools / network tab).

---

## 9. Success Criteria

- All 60 students can complete a 20-question test on laptop or mobile without errors.
- Each student receives a distinct (or balanced-random) 20-question subset.
- Timer-based and violation-based auto-submission both work reliably on desktop; violation detection is best-effort on mobile.
- `Responses` sheet accurately reflects score, timing, warnings, and status for every attempt, with no duplicate rows per session.
- Total build cost: ₹0.
