# Online Dynamic Assessment & Basic Proctoring System

A lightweight, zero-cost, web-based assessment platform designed to conduct timed, randomized 20-question quizzes for ~60 classroom students using Google Apps Script and Google Sheets. Includes a built-in Teacher Admin Management & Analytics Dashboard.

---

## 1. Project Purpose & Features
The platform delivers classroom-scale online assessments without requiring complex server infrastructure, external databases, or paid authentication services.

### Core Features:
- **100-Question Dynamic Bank:** Shuffles question pool server-side (Fisher-Yates) and delivers a randomized 20-question test per candidate.
- **Dynamic Student Dropdown:** Populates active student roster dynamically from Google Sheets (`Active == TRUE`).
- **Unique Test Sessions:** Generates cryptographically unique Session IDs (e.g., `SESSION-8F72K9`) to track test state and prevent duplicate attempts.
- **Server-Side Answer Evaluation:** Scores answers against the Google Sheets answer key strictly on the backend. Correct answers are **never** transmitted to the browser.
- **Dual-Layer Countdown Timer:** Visible `MM:SS` timer with low-time color warnings (Normal, Low, Critical). Auto-submits on `00:00`.
- **Test Integrity & Visibility Monitoring:** Page Visibility API (`visibilitychange`) tracks tab switching with 2000ms debouncing and single-event guards.
- **3-Warning Escalation:** Triggers dismissible Warning Modals (1/3 and 2/3) and auto-submits on the 3rd violation (`MAX_VIOLATIONS`).
- **Teacher Admin Dashboard:** Displays real-time summary cards, detailed results table with Search/Filters/Sorting, and 1-click **`[ Export Results CSV ]`** report generation.

---

## 2. Technology Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (Single-Page Architecture with Lucide Icons).
- **Backend Engine:** Google Apps Script (V8 Runtime Web App).
- **Database / Data Store:** Google Sheets (`Questions`, `Students`, `Test Sessions`, `Responses`, `Settings`).
- **Deployment Target:** Google Apps Script Web App.
- **Cost Target:** ₹0 (Free-tier Google Workspace / Gmail account).

---

## 3. Architecture & Data Flow
```
Student / Admin Browser (HTML5 / CSS3 / Vanilla JS)
         │
         ▼ Async API Calls (google.script.run)
Google Apps Script Engine (Code.gs, Quiz.gs, Admin.gs, Sessions.gs, Database.gs)
         │
         ▼ SpreadsheetApp I/O
Google Sheets Workbook ("Online Quiz System")
```

---

## 4. Google Sheets Database Schema

Workbook Name: **`Online Quiz System`**

### Tab 1: `Questions` (100 Questions)
| Column | Data Type | Description |
|---|---|---|
| `ID` | Text | Unique Question ID (e.g. `Q001` to `Q100`). |
| `Category` | Text | Domain category (e.g., Networking, OS, Cybersecurity). |
| `Difficulty` | Text | Difficulty tier (`Easy`, `Medium`, `Hard`). |
| `Question` | Text | Question prompt text. |
| `Option A`–`D` | Text | Multiple choice answer options. |
| `Correct Answer` | Text | Ground truth key (e.g., `Option A`). *Kept strictly server-side.* |
| `Active` | Text/Boolean | `TRUE`/`FALSE` active toggle. |

### Tab 2: `Students` (60 Roster Students)
| Column | Data Type | Description |
|---|---|---|
| `Student ID` | Text | Unique identifier (e.g., `STU001`). |
| `Student Name` | Text | Candidate display name. |
| `Class` | Text | Class section (e.g. `TYBSc CS`). |
| `Active` | Text/Boolean | `TRUE`/`FALSE` roster visibility toggle. |

### Tab 3: `Settings`
| Setting Name | Value | Default | Description |
|---|---|---|---|
| `Total Questions` | `20` | `20` | Questions randomly selected per test. |
| `Question Bank` | `100` | `100` | Expected total questions in bank. |
| `Test Duration (minutes)` | `20` | `20` | Quiz time limit in minutes. |
| `Max Warnings` | `3` | `3` | Violation limit before auto-submission. |
| `Marks Per Question` | `1` | `1` | Marks awarded per correct answer. |
| `Negative Marking` | `0` | `0` | Deduction per wrong answer. |

### Tab 4: `Test Sessions`
Session audit log: `Session ID`, `Student ID`, `Start Time`, `Selected Question IDs`, `Status`, `Warning Count`, `Submission Reason`, `End Time`, `Score`, `Percentage`.

### Tab 5: `Responses`
Evaluation audit log: `Timestamp`, `Student ID`, `Student Name`, `Score`, `Total`, `Percentage`, `Start Time`, `End Time`, `Warnings`, `Status`, `Session ID`.

---

## 5. One-Click Setup Instructions

1. Create a new Google Sheet named **`Online Quiz System`**.
2. Click **Extensions $\rightarrow$ Apps Script**.
3. Copy all project files (`Code.gs`, `Auth.gs`, `Quiz.gs`, `Admin.gs`, `Sessions.gs`, `Database.gs`, `Students.gs`, `Questions.gs`, `Results.gs`, `Config.gs`, `Utils.gs`, `Excel.gs`, `SeedData.gs`, `Index.html`, `Admin.html`, `appsscript.json`) into the editor. (`package.json` and `tests/` are for local testing only. Don't copy them.)
4. In the Apps Script toolbar, select function **`setupGoogleSheets`** and click **Run**.
5. Grant permissions when prompted. The script automatically populates 100 technical questions, 60 students, default settings, and headers across all 5 tabs.
6. In **Project Settings → Script Properties**, add `ADMIN_KEY` with a strong secret. The admin portal (`?page=admin`) stays locked until it is set; there is no default key. See `DEPLOYMENT_AND_USER_ACTIONS.md` for details.

> **Security note:** Apps Script lets any visitor call every top-level server function whose name does *not* end in `_`. Only the web-app endpoints (`doGet`, `startTest`, `api*`) and `setupGoogleSheets` are public; every internal helper ends in `_`. Keep that convention when adding code. `npm test` checks it.

---

## 6. How to Manage Data (Administrator Guide)

### 6.1 How to Add / Modify Questions (P10.1)
1. Open the `Questions` sheet tab.
2. Add a new row: `ID` (e.g., `Q101`), `Category`, `Difficulty`, `Question text`, `Option A–D`, `Correct Answer` (e.g., `Option B`), and `Active = TRUE`.
3. Save the sheet. The backend reads questions dynamically; **no code changes are required**.

### 6.2 How to Add / Modify Students (P10.2)
1. Open the `Students` sheet tab.
2. Add a new row: `Student ID` (e.g., `STU061`), `Student Name`, `Class`, `Active = TRUE`.
3. Save the sheet. The student dropdown list updates automatically from Google Sheets.

### 6.3 How to Change Test Settings (P10.3)
- **Via Admin Dashboard:** Go to **📊 Admin Dashboard $\rightarrow$ ⚙️ System Settings**, adjust parameters, and click **Save Configuration**.
- **Via Spreadsheet:** Edit values directly in the `Settings` tab.

---

## 7. Result & Submission Status Interpretation (P10.4)

| Submission Reason | Status Label | Trigger Condition |
|---|---|---|
| `NORMAL` | `Submitted` | Candidate voluntarily clicked "Submit Test" before time or violation limits. |
| `TIME_EXPIRED` | `Auto Submitted` | Countdown timer reached `00:00` or server start-time elapsed limit exceeded. |
| `MAX_VIOLATIONS` | `Auto Submitted` | Candidate triggered 3 browser visibility violations (`visibilitychange`). |

---

## 8. Proctoring Scope & Limitations (P10.5)

> [!IMPORTANT]
> **Basic Test Integrity Monitoring Disclaimer:**
> This system implements browser-level visibility monitoring (`document.visibilityState === "hidden"`). It is designed to deter tab-switching on the test device. It **cannot** detect external physical devices, operating system screenshots, background applications, or phone calls on separate phones.

---

## 9. Admin Quick Start & Workflow (P10.6 & P10.7)

### Before the Test:
1. Verify `Questions` tab has $\ge 20$ active rows.
2. Verify `Students` tab contains active candidate list.
3. Open deployed Web App URL and click **📊 Admin Dashboard** to verify parameters.
4. Share Web App URL / QR code with candidates.

### After the Test:
1. Open Admin Dashboard $\rightarrow$ **📝 Results Log**.
2. Review scores, completion percentage, recorded warnings, and auto-submissions.
3. Click **`[ 📥 Export Results CSV ]`** to download `quiz-results-YYYY-MM-DD.csv` for grading records.

---

## 10. Web App Deployment Instructions

1. In Apps Script Editor, click **Deploy $\rightarrow$ New deployment**.
2. Select type **Web app**.
3. Set **Execute as:** `Me (your account)`.
4. Set **Who has access:** `Anyone` (or *Anyone within organization*).
5. Click **Deploy**, copy Web App URL, and distribute.

---

## 11. Running the Tests (local, optional)

The server code can be tested without deploying. A small harness (`tests/harness.js`) loads every `.gs` file into Node with in-memory fakes of the Google services it uses (Sheets, Properties, Cache, Lock).

```bash
npm test   # Node 20+, no dependencies to install
```

The tests cover the public function surface, admin-key enforcement, and the start → submit → scoring flow, including duplicate-submission and tab-switch auto-submit handling. CI runs them on every push and pull request.

---

## 12. Final System Acceptance Matrix (P10.9)

### IMPLEMENTED:
- [x] Dynamic 100-question bank & 20-question randomized tests (Fisher-Yates).
- [x] Fixed 60-student roster dropdown.
- [x] Unique Session ID generation & server start timestamp tracking.
- [x] Server-side score evaluation & answer key protection.
- [x] Dual-layer countdown timer with visual color warnings.
- [x] HTML5 Page Visibility API listener with 2000ms debouncing.
- [x] 3-warning escalation modals & instant auto-submit on limit.
- [x] Duplicate submission protection via `LockService`.
- [x] Session state restoration on accidental refresh (`sessionStorage`).
- [x] Non-destructive submission failure retry banner.
- [x] Complete Admin Dashboard with live metrics, search, sorting, filtering, and CSV export.
- [x] Professional, restrained academic UI with Lucide icons (Zero emojis).

### NOT IMPLEMENTED / OUT OF SCOPE (BY DESIGN):
- [ ] Operating system screen recording / webcam proctoring.
- [ ] Custom password auth system (unnecessary for 60-user classroom tool).
- [ ] Heavy frameworks (React/Node.js/SQL) to preserve ₹0 free-tier budget.

---

*System implementation and documentation are 100% complete and ready for live classroom deployment.*
