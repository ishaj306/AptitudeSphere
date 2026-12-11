# STEP-BY-STEP DEPLOYMENT & USER ACTIONS MANUAL
**Project:** Online Dynamic Assessment & Basic Proctoring System  
**Target:** Google Apps Script Web App & Google Sheets  

---

## 📌 USER ACTION CHECKLIST OVERVIEW

As the system administrator, here are the exact steps you need to perform in your Google account to deploy and run your online assessment:

1. [ ] **Step 1:** Create Google Sheet & Apps Script files
2. [ ] **Step 2:** Run `setupGoogleSheets` & authorize permissions
3. [ ] **Step 3:** Set the admin key & enable the Drive API service
4. [ ] **Step 4:** Deploy Web App & copy the Student + Admin URLs
5. [ ] **Step 5:** Perform a quick Smoke Test in Incognito mode
6. [ ] **Step 6:** Clean up test data before the real exam
7. [ ] **Step 7:** Execute the Test-Day Runbook

---

## STEP 1: CREATE GOOGLE SHEET & COPY SCRIPT FILES

### 1.1 Create the Google Sheet
1. Open your web browser and go to: **[https://sheets.new](https://sheets.new)**
2. In the top left corner, click on "Untitled spreadsheet" and rename it to:  
   `Online Quiz System`

### 1.2 Open Google Apps Script Editor
1. In the top menu bar of your Google Sheet, click **Extensions** $\rightarrow$ **Apps Script**.
2. A new browser tab will open. In the top left, click "Untitled project" and rename it to:  
   `Online Quiz System Backend`

### 1.3 Copy Code Files
On the left sidebar under **Files**:
1. Select the default `Code.gs` file. Delete any sample code inside it and paste the complete code from [`Code.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Code.gs).
2. Click the `+` icon next to **Files** $\rightarrow$ select **Script** and create each of the following `.gs` files, pasting their respective code:
   - `Quiz.gs` $\rightarrow$ Paste from [`Quiz.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Quiz.gs)
   - `Sessions.gs` $\rightarrow$ Paste from [`Sessions.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Sessions.gs)
   - `Admin.gs` $\rightarrow$ Paste from [`Admin.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Admin.gs)
   - `Questions.gs` $\rightarrow$ Paste from [`Questions.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Questions.gs)
   - `Students.gs` $\rightarrow$ Paste from [`Students.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Students.gs)
   - `Database.gs` $\rightarrow$ Paste from [`Database.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Database.gs)
   - `Results.gs` $\rightarrow$ Paste from [`Results.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Results.gs)
   - `Config.gs` $\rightarrow$ Paste from [`Config.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Config.gs)
   - `Utils.gs` $\rightarrow$ Paste from [`Utils.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Utils.gs)
   - `Auth.gs` $\rightarrow$ Paste from [`Auth.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Auth.gs) **(admin authentication)**
   - `Excel.gs` $\rightarrow$ Paste from [`Excel.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Excel.gs) **(Excel import/export)**
   - `SeedData.gs` $\rightarrow$ Paste from [`SeedData.gs`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/SeedData.gs)
3. Click the `+` icon next to **Files** $\rightarrow$ select **HTML** and create **two** HTML files:
   - `Index` (the student test page) $\rightarrow$ Paste from [`Index.html`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Index.html)
   - `Admin` (the separate admin portal) $\rightarrow$ Paste from [`Admin.html`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/Admin.html)
4. Open the manifest: click the gear ⚙️ **Project Settings** $\rightarrow$ tick **"Show appsscript.json manifest file in editor"**, then open `appsscript.json` and replace its contents with [`appsscript.json`](file:///c:/Users/ishaj/OneDrive/Desktop/notes/apptitude/appsscript.json) (this declares the Drive service + OAuth scopes needed for Excel).
5. Click the **Save All** button (floppy disk icon / `Ctrl + S`).

---

## STEP 2: RUN INITIAL SETUP & AUTHORIZE PERMISSIONS

1. At the top of the Apps Script Editor toolbar, find the function dropdown next to **Debug**.
2. Click the dropdown and select: **`setupGoogleSheets`**
3. Click the **Run** button.
4. An **Authorization required** window will pop up. Click **Review permissions**.
5. Click on your Google Account name.
6. A screen titled **"Google hasn't verified this app"** will appear:
   - *Why this appears:* This is a standard Google safety prompt for custom Apps Script projects created in personal accounts.
   - *What to click:* Click **Advanced** in the bottom left, then click **Go to Online Quiz System Backend (unsafe)**.
7. On the permissions screen, click **Allow**.
8. Look at the **Execution log** panel at the bottom of Apps Script. You will see:  
   `INFO: setupGoogleSheets completed successfully`.
9. Switch back to your Google Sheet tab. You will see 5 tabs created automatically: `Questions`, `Students`, `Settings`, `Test Sessions`, and `Responses` populated with initial data!

---

## STEP 3: SET THE ADMIN KEY & ENABLE THE DRIVE API SERVICE

### 3.1 Set your private admin key
The admin portal is a **separate page** and is protected by an admin key that never reaches the student page.

1. In the Apps Script Editor, click the gear ⚙️ **Project Settings** (left sidebar).
2. Scroll to **Script Properties** $\rightarrow$ click **Add script property**.
3. Property name: `ADMIN_KEY` — Value: *(choose a strong secret, e.g. `Falcon-2026-Admin`)*.
4. Click **Save script properties**. Keep this key private — anyone with it can view all results and change settings.

> If you skip this, the admin portal stays **locked**: every admin call is rejected until `ADMIN_KEY` is set. There is no built-in default key.

### 3.2 Enable the advanced Drive API (needed for Excel import/export)
1. In the Editor left sidebar, next to **Services**, click the **`+`** (Add a service).
2. In the list, select **Drive API** $\rightarrow$ leave the identifier as `Drive` $\rightarrow$ click **Add**.
3. **Save All** (`Ctrl + S`). (The first Excel import/export will ask for one extra Drive permission — click **Allow**.)

---

## STEP 4: DEPLOY THE WEB APP (CLICK-BY-CLICK)

1. In the upper right corner of the Apps Script Editor, click the blue **Deploy** button $\rightarrow$ select **New deployment**.
2. Next to "Select type", click the gear icon (⚙️) and select **Web app**.
3. Fill in the deployment options:
   - **Description:** `Classroom Assessment v2.0`
   - **Execute as:** `Me (your Google account)` *(Crucial: This enables the script to write student results to your spreadsheet without requiring students to have edit access).*
   - **Who has access:** `Anyone` (or *Anyone within your organization* if using school Google accounts).
4. Click **Deploy**.
5. Copy the generated **Web App URL** (e.g. `https://script.google.com/macros/s/AKfycb.../exec`). This is your **Student URL** — share it with candidates.
6. Your **Admin URL** is the same URL with `?page=admin` added to the end:
   `https://script.google.com/macros/s/AKfycb.../exec?page=admin`
   Bookmark this privately and **never share it with students.** Opening it prompts for the admin key from Step 3.1.

---

## STEP 5: SMOKE TEST IN INCOGNITO MODE

1. Open a new **Incognito / Private Window** in your web browser.
2. Paste your **Student URL** into the address bar and press **Enter**.
3. Verify the following:
   - The student screen loads (no "Admin Dashboard" button is visible — students can no longer reach admin).
   - The student dropdown loads candidates (e.g., *Aarav Sharma*).
   - Select a candidate and click **Start Assessment**.
   - Answer 2-3 questions, switch tabs once to test the warning modal, and click **Submit Test**.
   - On the completion screen, confirm the **Answer Review** (with correct answers) appears and **Download Result Summary (PDF)** produces a PDF.
   - Switch back to your Google Sheet $\rightarrow$ check **`Responses`** tab to verify your test row was recorded!
4. In a normal window, open your **Admin URL**, enter the admin key, and confirm the dashboard loads. Try **Excel Import/Export $\rightarrow$ Export Results to Excel**.

---

## STEP 6: PRE-EXAM DATA CLEANUP

Before starting the real exam with students:
1. Open your Google Sheet **`Online Quiz System`**.
2. Click on the **`Responses`** tab. Delete the test row(s) you created during testing (do **NOT** delete Row 1 headers!).
3. Click on the **`Test Sessions`** tab. Delete the test session row(s) created during testing (do **NOT** delete Row 1 headers!).
4. Do **NOT** delete any rows in `Questions`, `Students`, or `Settings` tabs.

---

## STEP 7: TEST-DAY ADMINISTRATOR RUNBOOK

### 📋 Before the Exam (15 Minutes Prior):
- [ ] Open Google Sheet **`Online Quiz System`**.
- [ ] Confirm active student list in `Students` tab *(or bulk-load one via Admin $\rightarrow$ Excel Import/Export $\rightarrow$ Import Students)*.
- [ ] Confirm $\ge 20$ active questions in `Questions` tab *(or import via Admin $\rightarrow$ Import Questions)*.
- [ ] Open your private **Admin URL** (`.../exec?page=admin`), sign in with your admin key, and verify system metrics read cleanly.
- [ ] Display the **Student URL** or its QR code on the classroom projector screen. **Do not display the Admin URL.**

### 📋 During the Exam:
- [ ] Instruct students to select their name from the candidate dropdown.
- [ ] Remind students that leaving or switching the browser tab registers violation warnings (up to 3 maximum before auto-submission).
- [ ] Keep the **Admin URL** dashboard open on your screen to watch live test completion counts and warning counts.

### 📋 After the Exam:
- [ ] On the Admin portal $\rightarrow$ **Results Log**.
- [ ] Click **`Export Excel (.xlsx)`** (or **CSV**) to download the results workbook for official grading records.
- [ ] Each candidate has already received their **PDF result summary** (with correct answers) on their own screen after submitting.
- [ ] Save the Google Sheet file as your backup record.

---

## 🔍 TROUBLESHOOTING CHECKLIST

| Symptom | Cause | Quick Fix |
|---|---|---|
| *"Access Denied"* screen | Deployment permission set too strictly | Re-deploy: Click **Deploy $\rightarrow$ Manage deployments**, edit settings to **Who has access: Anyone**. |
| Student dropdown is empty | `Active` flag set to `FALSE` | Open `Students` tab in Google Sheets; ensure `Active` column contains `TRUE`. |
| Test won't start | Less than 20 active questions available | Open `Questions` tab in Google Sheets; ensure at least 20 rows have `Active = TRUE`. |
| Connection error during submit | Student experienced temporary Wi-Fi drop | Tell student to click the red **"Retry Submission Now"** banner button. Answers remain safe in memory. |
| *"Incorrect admin key"* on Admin URL | Wrong key, or `ADMIN_KEY` not set | Re-check the `ADMIN_KEY` value in **Project Settings $\rightarrow$ Script Properties** (Step 3.1). |
| Excel import/export fails with *"Drive API is not enabled"* | Advanced Drive service missing | Add it via **Services $\rightarrow$ + $\rightarrow$ Drive API** (Step 3.2), Save, and re-authorize when prompted. |
| PDF button does nothing / "library failed to load" | Student device blocked the jsPDF CDN | Ensure the exam network allows `cdnjs.cloudflare.com`; results are still saved server-side regardless. |
| Students can still see an Admin button | Old `Index.html` deployed | Re-paste the new `Index.html`, add `Admin.html`, and create a **new deployment** version. |

---

*Your assessment system is fully configured, hardened, and ready for deployment.*
