"""Functional test cases TS01..TS06 (Loan). Plain ASCII only."""
from .common import C, ID, STD, PW

P = "Fresh database: npm run db:reset; API :4000, UI :5173. "
SEED = "Seed app numbers: APP-2026-000001..000010 = A1..A10 (README section 4)."

# ---------------------------------------------------------------- TS01 Sign-in, session, role access (F01)
C("TS01-TC001", "Sign-in", "Valid user ID and password open the home page of the role", "Positive", "Tinggi",
  [P + "User sales.01 is active"],
  ["Open http://localhost:5173", "Enter User ID sales.01 and the demo password", "Click \"Sign in\""],
  "Page /leads opens; top bar shows \"Sari Sales\" and role \"Sales Officer\"; menu shows Leads, New application, Search, Simulation only",
  "sales.01 / " + PW, "F01 B01 B03 S01", "Sales Officer")
C("TS01-TC002", "Sign-in", "Wrong password, unknown user and inactive user show the same message", "Negative", "Tinggi",
  [P + "useradmin has set letter.off2 to inactive before this case (restore afterwards)"],
  ["Sign in as sales.01 with a wrong password", "Sign in with unknown user ID nobody.99", "Sign in as the inactive user letter.off2 with the right password"],
  "All three attempts stay on /login and show \"Invalid user ID or password\"; the message does not tell which part was wrong; no session is created",
  "sales.01 / wrong password; nobody.99; letter.off2 (inactive)", "F01 B01", "Any staff user")
C("TS01-TC003", "Role access", "A page the role may not use shows 403 and the server also refuses", "Negative", "Tinggi",
  [P + "Signed in as sales.01"],
  ["Open http://localhost:5173/admin/parameters", "Call GET /api/v1/parameters with the same token (REST client)"],
  "The page shows \"403 - Not allowed\"; the API answers HTTP 403 with the standard error body and a requestId",
  "sales.01 / " + PW, "F01 B03 S02", "Sales Officer")
C("TS01-TC004", "Session", "Sign out clears the session and protected URLs return to sign-in", "Positive", "Tinggi",
  [P + "Signed in as sales.01"],
  ["Click \"Sign out\" in the top bar", "Open http://localhost:5173/leads directly", "Press the browser Back button"],
  "After sign out the sign-in page shows; /leads redirects to /login; Back does not show data of the earlier session",
  "sales.01 / " + PW, "F01 B02", "Sales Officer")
C("TS01-TC005", "Session", "An invalid or expired token returns the user to the sign-in page", "Negative", "Tinggi",
  [P + "Signed in as sales.01"],
  ["In the browser developer tools change the stored session token to a wrong value", "Click \"Leads\" in the menu"],
  "The API answers 401; the UI returns to /login without showing data. A token older than SESSION_HOURS (8 h) behaves the same",
  "tampered token", "F01 B02 S01", "Sales Officer")
C("TS01-TC006", "Role access", "Each role lands on its own home page and sees only its own menu", "Positive", "Sedang",
  [P + "All 12 roles available"],
  ["Sign in as supv.001, bizadmin, useradmin and monitor.01 one after the other", "Note the first page and the menu items"],
  ["supv.001 -> /work; menu My work, Leads, Search, Simulation, Task management, Reports",
   "bizadmin -> /admin/parameters; menu includes Parameters, Reports, Audit log",
   "useradmin -> /admin/users; menu shows Users and Simulation only (no Search, because the role has no search access in F35)",
   "monitor.01 -> /search; menu Search, Simulation, Reports, Audit log"],
  "supv.001, bizadmin, useradmin, monitor.01 / " + PW, "F01 B03 S02", "Several roles",
  note="Code check: the menu list gives Search to all roles including User Administrator, while the API refuses it (RF-044). Expected result follows the FSD.")
C("TS01-TC007", "Session", "Without sign-in only the sign-in page, the health check and a valid offer link are open", "Negative", "Tinggi",
  [P + "Browser has no session"],
  ["Open /applications/1 and /search in the browser", "Call GET /api/v1/applications without a token", "Call GET /api/v1/health"],
  "The two pages redirect to /login; the applications call answers 401; the health call answers status ok without sign-in",
  "no credentials", "F01 NF07 S01", "No sign-in", api="01 02 11")

# ---------------------------------------------------------------- TS02 Lead upload and list (F02, F03)
C("TS02-TC001", "Lead upload", "A valid lead file loads every row", "Positive", "Tinggi",
  [P + "Signed in as sales.02; file leads-valid.csv with header full_name,national_id,mobile_phone,employer_name and 4 valid rows (new national IDs 31710101500xxxxx)"],
  ["Open Leads", "In \"Upload leads\" choose leads-valid.csv", "Click the upload button"],
  "Result card shows loaded 4, rejected 0; the 4 leads appear in the list with status New",
  "leads-valid.csv (4 rows)", "F02 B05 B06", "Sales Officer")
C("TS02-TC002", "Lead upload", "Invalid rows and duplicates are rejected with row number and reason; valid rows still load", "Negative", "Tinggi",
  [P + "Signed in as sales.02; file leads-mixed.csv with 5 rows: 2 valid, 1 with a 15-digit national ID, 1 with phone \"0812\", 1 repeating the national ID of the first row"],
  ["Upload leads-mixed.csv"],
  "Loaded 2, rejected 3; the table lists row number and reason for each rejected row (including \"Duplicate lead\"); the 2 valid rows are in the list",
  "leads-mixed.csv", "F02 B06 B07", "Sales Officer")
C("TS02-TC003", "Lead upload", "A file that breaks the file limits is refused as a whole", "Negative", "Tinggi",
  [P + "Signed in as sales.02; three prepared files: (a) 501 valid rows, (b) a CSV over 2 MB, (c) a CSV without the employer_name column"],
  ["Upload file (a)", "Upload file (b)", "Upload file (c)"],
  "Each upload is refused with the reason (row limit, size limit, missing column) and no lead is loaded",
  "leads-501.csv; leads-big.csv; leads-nocol.csv", "F02 B05", "Sales Officer")
C("TS02-TC004", "Lead upload", "The rejected rows can be downloaded", "Positive", "Sedang",
  [P + "The result of TS02-TC002 is still on screen"],
  ["Click \"Download rejected rows\"", "Open the downloaded CSV"],
  "A CSV with columns row, full_name, national_id, mobile_phone, employer_name, reason is saved and holds the 3 rejected rows with their reasons",
  "result of TS02-TC002", "F02 B06", "Sales Officer", api="06 08")
C("TS02-TC005", "Lead list", "A Sales Officer sees only own leads; the Sales Supervisor sees all", "Positive", "Tinggi",
  [P + "Leads were loaded by sales.01 (seed, 4 leads) and sales.02 (TS02-TC001)"],
  ["Sign in as sales.01 and open Leads", "Sign out, sign in as sales.02 and open Leads", "Sign in as supv.001 and open Leads"],
  "sales.01 sees only the seed leads; sales.02 sees only the leads from TS02-TC001/002; supv.001 sees all leads and no upload card",
  "sales.01, sales.02, supv.001", "F03 B08 S03", "Sales Officer, Sales Supervisor")
C("TS02-TC006", "Lead list", "Start application pre-fills identity and employer and sets the lead to Applied", "Positive", "Tinggi",
  [P + "Signed in as sales.01; lead Yoga Pradana (3171010101300000) has status New"],
  ["Open Leads", "Click \"Start application\" on Yoga Pradana"],
  "The application form opens with full name, national ID, phone and employer filled; a new application number APP-YYYY-NNNNNN shows; the lead status is now Applied",
  "lead Yoga Pradana / PT Alfa Sejahtera", "F03 B09", "Sales Officer")
C("TS02-TC007", "Lead list", "A lead that already has an application cannot start a second one", "Negative", "Tinggi",
  [P + "Signed in as sales.01; TS02-TC006 was run for Yoga Pradana"],
  ["Open Leads", "Look at the row of Yoga Pradana", "Call POST /api/v1/leads/{id}/start-application again"],
  "The row shows status Applied and offers no \"Start application\"; the repeated call is refused with a conflict message and no second application exists",
  "lead Yoga Pradana", "F03 B09", "Sales Officer")
C("TS02-TC008", "Lead upload", "A national ID that already exists in an open lead is rejected as a duplicate", "Negative", "Sedang",
  [P + "Signed in as sales.01; seed lead 3171010101300100 (Nina Safitri) is still New"],
  ["Upload a one-row file that repeats national ID 3171010101300100"],
  "Loaded 0, rejected 1 with reason \"Duplicate lead\"",
  "one-row CSV", "F02 B07", "Sales Officer")
C("TS02-TC009", "Lead upload", "A file that is not a UTF-8 CSV is refused", "Negative", "Sedang",
  [P + "Signed in as sales.01; a PDF renamed to leads.csv and an .xlsx file"],
  ["Upload the renamed PDF", "Upload the .xlsx file"],
  "Both are refused as a whole with the reason; no lead is loaded", "leads.pdf, leads.xlsx", "F02 B05", "Sales Officer")
C("TS02-TC010", "Lead upload", "Row checks: short name, wrong phone prefix and empty employer are rejected with reasons", "Negative", "Sedang",
  [P + "Signed in as sales.01; file with 3 rows: name \"Al\", phone 0712345678901, empty employer name"],
  ["Upload the file"],
  "Loaded 0, rejected 3; each reason names the field in error", "leads-fields.csv", "F02 B06", "Sales Officer")
C("TS02-TC011", "Role access", "A Sales Supervisor cannot upload leads", "Negative", "Sedang",
  [P + "Signed in as supv.001"],
  ["Open Leads", "Call POST /api/v1/leads/upload with a valid file and the supervisor token"],
  "The page shows the list without an upload card; the API answers 403", "supv.001 / " + PW, "F02 S02", "Sales Supervisor")
C("TS02-TC012", "Lead list", "The lead list filters by status and searches by name or employer", "Positive", "Rendah",
  [P + "Signed in as sales.01; one lead already Applied"],
  ["Choose \"Applied\" in the Lead status filter", "Clear the filter and type \"Putri\" in the search box"],
  "The first view lists only Applied leads; the second lists only Putri Ayu", "seed leads", "F03", "Sales Officer", api="07")

# ---------------------------------------------------------------- TS03 Application entry, documents, submit (F04, F05, F06)
C("TS03-TC001", "Application form", "Fixed fields cannot be changed and the application gets a number with status Draft", "Positive", "Tinggi",
  [P + "Signed in as sales.01"],
  ["Click \"New application\"", "Try to change product, request type and segment"],
  "The subtitle reads \"Fleksi Aktif - New Booking - Corporate Client\" and cannot be edited; the application number has the form APP-2026-NNNNNN and the status is Draft",
  "sales.01 / " + PW, "F04 B10 B11", "Sales Officer")
C("TS03-TC002", "Application form", "Each invalid field shows its error next to the field and nothing is saved", "Negative", "Tinggi",
  [P + "New application open as sales.01"],
  ["Enter national ID 123, phone 0712345678, e-mail abc, address \"Jl A\", NPWP 12345678901234", "Click \"Save draft\""],
  "An error appears beside each of the five fields (16 digits, 08 prefix, e-mail format, 10-200 characters, 15 or 16 digits); the invalid values are not stored (reopen the form to confirm)",
  "values in step 1", "F04 B12", "Sales Officer")
C("TS03-TC003", "Application form", "Data can be saved as Draft with incomplete fields", "Positive", "Tinggi",
  [P + "New application open as sales.01"],
  ["Enter only full name and mobile phone", "Click \"Save draft\"", "Reload the page"],
  "A success message shows; after reload the two values are present and the status is still Draft",
  "Name: Test Applicant One; phone 081234567801", "F04 F06 B12", "Sales Officer")
C("TS03-TC004", "Application form", "The form is usable on 360 px and on a desktop screen", "Positive", "Sedang",
  [P + "Browser dev tools device mode, width 360 px, then 1440 px; signed in as sales.01"],
  ["Open \"New application\" at 360 px width", "Scroll the whole form and click \"Save draft\"", "Repeat at 1440 px"],
  "No horizontal scrolling at 360 px; fields stack in one column; all buttons reachable; at 1440 px the layout uses the wide layout; both save successfully",
  "360 px and 1440 px", "F04 NF10 N01", "Sales Officer")
C("TS03-TC005", "Documents", "Only PDF, JPG and PNG up to 5 MB are accepted and the file signature must match", "Negative", "Tinggi",
  [P + "Draft application open as sales.01; files: ok.pdf (1 MB), big.pdf (6 MB), run.exe, fake.pdf (an .exe renamed to .pdf), photo.png"],
  ["Upload ok.pdf as KTP", "Upload big.pdf as NPWP", "Upload run.exe as Payslip", "Upload fake.pdf as Bank statement", "Upload photo.png as Employment letter"],
  "ok.pdf and photo.png are accepted; big.pdf, run.exe and fake.pdf are refused with a reason each",
  "files listed in the precondition", "F05 B16 B17 S06", "Sales Officer")
C("TS03-TC006", "Documents", "A rejected upload shows the reason and nothing is stored", "Negative", "Tinggi",
  [P + "Draft application with no NPWP document"],
  ["Upload big.pdf (6 MB) as NPWP", "Open the document list"],
  "A reason (size above 5 MB) shows; the NPWP row still says missing; no file is stored (document list unchanged)", "big.pdf", "F05 B17 S06", "Sales Officer")
C("TS03-TC007", "Documents", "A new upload for the same type replaces the current file and keeps the earlier one in the history", "Positive", "Sedang",
  [P + "Draft application with a Payslip uploaded"],
  ["Upload a second file as Payslip", "Open the document list (button now reads \"Replace\")", "Call GET /api/v1/applications/{id}/documents"],
  "One current Payslip (the new file); the earlier file is kept as history and marked not current", "payslip-1.pdf, payslip-2.pdf", "F05 B17", "Sales Officer")
C("TS03-TC008", "Documents", "After submission the documents are read-only", "Negative", "Tinggi",
  [P + "Submitted application APP-2026-000009 (seed A9), owner sales.02"],
  ["Sign in as sales.02 and open APP-2026-000009", "Look for upload buttons", "Call POST /api/v1/applications/{id}/documents"],
  "No Upload or Replace button is shown; the API refuses the upload", "sales.02 / " + PW, "F05 B15 B17", "Sales Officer")
C("TS03-TC009", "Submit", "Submit with missing data or documents lists every missing item and the status stays Draft", "Negative", "Tinggi",
  [P + "Draft application APP-2026-000010 (seed A10): 2 of 5 documents uploaded"],
  ["Sign in as sales.01 and open APP-2026-000010", "Click \"Submit for review\""],
  "A list names every missing data field and the three missing documents; the status stays Draft; no review task is created",
  "sales.01 / " + PW, "F06 B18", "Sales Officer")
C("TS03-TC010", "Submit", "A complete application becomes Submitted and a review task appears for the Sales Supervisor", "Positive", "Tinggi",
  [P + "Draft application with all fields valid (" + STD + ") and 5 documents"],
  ["Click \"Submit for review\"", "Sign in as supv.001 and open My work"],
  "Status Submitted; the audit trail has a submit entry; My work of a Sales Supervisor shows a review task for this application",
  STD, "F06 B19 B67", "Sales Officer, Sales Supervisor", api="13 48")
C("TS03-TC011", "Submit", "Resubmission of a Returned application follows the same check", "Positive", "Tinggi",
  [P + "An application returned by supv.001 with a reason (see TS04-TC002)"],
  ["Sign in as the owner and open the application (status Returned)", "Remove one document requirement by leaving a field empty, click \"Submit for review\"", "Complete the item and submit again"],
  "The first submit lists the missing item and stays Returned; the second changes the status to Submitted and creates a new review task",
  "returned application of TS04-TC002", "F06 B15 B18", "Sales Officer")
C("TS03-TC012", "Application form", "Age boundaries: 20 refused, 21 accepted, 55 accepted, 56 refused", "Negative", "Sedang",
  [P + "Draft application open; AGE_MIN 21, AGE_MAX 55; today's date known to the tester"],
  ["Enter a date of birth that gives age 20 years 11 months, click \"Save draft\"", "Change it to exactly 21 years", "Change it to exactly 55 years, then to 56 years"],
  "Age 20 and 56 show an age error; 21 and 55 are saved", "four dates of birth", "F04 B12", "Sales Officer")
C("TS03-TC013", "Application form", "Amount and tenor boundaries of the product range", "Negative", "Sedang",
  [P + "Draft application open; PRODUCT_MIN 5,000,000, PRODUCT_MAX 150,000,000, TENOR 6-60"],
  ["Save amount 4,999,999, then 5,000,000, then 150,000,000, then 150,000,001", "Save tenor 5, then 6, then 60, then 61"],
  "4,999,999 / 150,000,001 / 5 / 61 are refused with the allowed range; the four boundary values are saved", "boundary values", "F04 B13", "Sales Officer")
C("TS03-TC014", "Application form", "Employment date in the future, income 0 and negative obligations are refused", "Negative", "Sedang",
  [P + "Draft application open as sales.01"],
  ["Enter employment start date one day after today", "Enter monthly income 0", "Enter existing obligations -1", "Click \"Save draft\""],
  "Each of the three fields shows its error and is not saved", "values in step 1-3", "F04 B13", "Sales Officer")
C("TS03-TC015", "Application form", "One application has one applicant and no co-borrower fields", "Positive", "Rendah",
  [P + "New application open as sales.01"],
  ["Scroll the whole form and look for a second applicant or co-borrower section"],
  "The form holds one \"Applicant and request\" section only; no co-borrower input exists", "-", "F04 B14", "Sales Officer", api="10 12")
C("TS03-TC016", "Application form", "Only the owning Sales Officer can change a Draft", "Negative", "Tinggi",
  [P + "Draft APP-2026-000010 is owned by sales.01"],
  ["Sign in as sales.02", "Open /applications/{id}/edit of APP-2026-000010", "Call PUT /api/v1/applications/{id} with a valid body"],
  "The form is not editable (error or no access); the API answers 403 and the data is unchanged", "sales.02 / " + PW, "F04 B15 S03", "Sales Officer")
C("TS03-TC017", "Application form", "A Submitted application cannot be changed by its owner", "Negative", "Tinggi",
  [P + "Submitted APP-2026-000009 owned by sales.02"],
  ["Sign in as sales.02", "Call PUT /api/v1/applications/{id} with a changed income"],
  "The call is refused (status not Draft or Returned); the income is unchanged", "sales.02 / " + PW, "F04 B15", "Sales Officer", api="12")
C("TS03-TC018", "Application form", "An impossible calendar date (31 February) is refused", "Negative", "Sedang",
  [P + "Draft application open as sales.01"],
  ["Call PUT /api/v1/applications/{id} with dateOfBirth 1990-02-31", "Call it again with employmentStartDate 2020-04-31"],
  "Both calls are refused with a field error",
  "1990-02-31; 2020-04-31", "F04 B12 B13", "Sales Officer", api="12",
  note="Known gap RF-034 / OQ-037: stage 5 found impossible dates accepted. Expected result follows BRL-12/13; this case is expected to Fail until the open question is decided.")
C("TS03-TC019", "Documents", "The documents panel lists the five mandatory types and shows which are missing", "Positive", "Sedang",
  [P + "Draft APP-2026-000010 (2 of 5 documents)"],
  ["Open the application as sales.01 and look at \"Documents\""],
  "KTP and Payslip show as uploaded; NPWP, Employment letter and Bank statement show as missing", "seed A10", "F05 B16", "Sales Officer", api="17")

# ---------------------------------------------------------------- TS04 Sales Supervisor review (F07)
C("TS04-TC001", "Supervisor review", "Forward sets Data checking and starts the checks; Return sets Returned", "Positive", "Tinggi",
  [P + "Submitted APP-2026-000009 (seed A9); a second Submitted application P-RET prepared as in TS03-TC010"],
  ["Sign in as supv.001, open APP-2026-000009 and click \"Forward\"", "Open P-RET, enter a reason and click \"Return\""],
  "A9 becomes Data checking and the nine check rows appear; P-RET becomes Returned",
  "supv.001 / " + PW, "F07 B21", "Sales Supervisor")
C("TS04-TC002", "Supervisor review", "Return without a reason is refused and the reason is shown to the Sales Officer", "Negative", "Tinggi",
  [P + "Submitted application P-RET owned by sales.01"],
  ["As supv.001 click \"Return\" with an empty reason", "Enter the reason \"Payslip is unreadable\" and click \"Return\"", "Sign in as sales.01 and open the application"],
  "The empty reason is refused with a field error; with a reason the status is Returned; the owner sees \"Payslip is unreadable\"",
  "reason text", "F07 B20 B21", "Sales Supervisor, Sales Officer")
C("TS04-TC003", "Supervisor review", "The owning Sales Officer cannot review his or her own application", "Negative", "Tinggi",
  [P + "Submitted APP-2026-000009 owned by sales.02"],
  ["Sign in as sales.02 and open the application", "Call POST /api/v1/applications/{id}/review as sales.02"],
  "No review panel is shown; the API answers 403 and the status stays Submitted", "sales.02 / " + PW, "F07 B20 S04", "Sales Officer")
C("TS04-TC004", "Supervisor review", "A Return reason of 501 characters is refused", "Negative", "Sedang",
  [P + "Submitted application P-RET"],
  ["As supv.001 enter a 501-character reason", "Shorten it to 500 characters and click \"Return\""],
  "501 characters are refused; 500 characters are accepted", "reason of 501 / 500 characters", "F07 B20", "Sales Supervisor")
C("TS04-TC005", "Supervisor review", "A review is refused when the application is not in Submitted", "Negative", "Sedang",
  [P + "APP-2026-000008 is Rejected (seed A8)"],
  ["As supv.001 call POST /api/v1/applications/{id}/review with outcome FORWARD"],
  "The call is refused (invalid status for review) and the status is unchanged", "supv.001 / " + PW, "F07 B21", "Sales Supervisor", api="14")

# ---------------------------------------------------------------- TS05 Data checks and adverse-result decision (F08, F09, F10)
C("TS05-TC001", "Data checks", "The four internal checks each show Clear, Hit or Error with time and reference", "Positive", "Tinggi",
  [P + "APP-2026-000009 forwarded in TS04-TC001 (status Data checking); national ID 3171010101966000 gives Clear for all checks"],
  ["Sign in as supv.001 and open the application", "Read the \"Check results\" card"],
  "DHN, AML, Central deduplication and ICR internal each show Clear with a time and a reference",
  "3171010101966000", "F08 B22 B23", "Sales Supervisor")
C("TS05-TC002", "Data checks", "An Error check can be retried up to the limit and the next retry is refused", "Negative", "Tinggi",
  [P + "Application P-DUKE with national ID " + ID["DUK_E"] + " in Data checking (Dukcapil persistent Error); MAX_CHECK_RETRIES 3"],
  ["As supv.001 open P-DUKE", "Click \"Retry\" on Dukcapil three times", "Try a fourth retry"],
  "The button shows \"Retry (2 left)\", \"(1 left)\", \"(0 left)\"; the fourth retry is refused with \"Retry limit reached\"; the check stays Error",
  ID["DUK_E"], "F08 F09 B23", "Sales Supervisor")
C("TS05-TC003", "Data checks", "Check results cannot be edited", "Negative", "Sedang",
  [P + "Application in Data checking opened as credit.01"],
  ["Look for edit controls on a check result", "Call PUT /api/v1/applications/{id}/checks/DHN"],
  "No edit control exists; the API route does not exist (404/405)", "credit.01 / " + PW, "F08 B25", "Credit Analyst", api="20")
C("TS05-TC004", "Data checks", "The five external checks each show Clear, Hit or Error with time and reference", "Positive", "Tinggi",
  [P + "APP-2026-000009 in Data checking"],
  ["Open the application and read the \"Check results\" card"],
  "Dukcapil, NPWP, SLIK deduplication, SLIK rules and ICR external each show Clear with time and reference", "3171010101966000", "F09 B22 B23", "Sales Supervisor")
C("TS05-TC005", "Data checks", "A transient Error can be retried and then shows Clear", "Positive", "Tinggi",
  [P + "Application P-DUKT with national ID " + ID["DUK_T"] + " in Data checking (Dukcapil first call Error)"],
  ["Open P-DUKT as supv.001", "Click \"Retry\" on Dukcapil once"],
  "Dukcapil changes from Error to Clear; the retries left drop by one", ID["DUK_T"], "F09 B23", "Sales Supervisor")
C("TS05-TC006", "Data checks", "SLIK deduplication and SLIK rules are two separate results", "Positive", "Sedang",
  [P + "APP-2026-000009 in Data checking"],
  ["Read the external check rows"],
  "Two separate rows \"SLIK deduplication\" and \"SLIK rules\" exist, each with its own result, time and reference", "-", "F09 B22", "Sales Supervisor")
C("TS05-TC007", "Adverse result", "Any Hit shows the flag \"Adverse result\" at the top of the application", "Positive", "Tinggi",
  [P + "APP-2026-000007 (seed A7), national ID ending 81 = DHN Hit; task open for credit.02"],
  ["Sign in as credit.02 and open APP-2026-000007"],
  "The flag \"Adverse result\" shows at the top; the DHN row shows Hit", "3171010101760081", "F10 B24", "Credit Analyst")
C("TS05-TC008", "Adverse result", "Each Hit needs a decision with a reason before Verification", "Negative", "Tinggi",
  [P + "APP-2026-000007 as credit.02; all other checks Clear"],
  ["Click \"Decide\" on the DHN Hit and choose Proceed with an empty reason", "Enter reason \"Name match is a different person\" and submit Proceed"],
  "The empty reason is refused; with a reason the decision is stored and the application moves to Verification automatically",
  "reason text", "F10 B24 B26", "Credit Analyst")
C("TS05-TC009", "Adverse result", "Reject sets status Rejected with the reason", "Positive", "Tinggi",
  [P + "Application P-HIT with national ID " + ID["DHN"] + " in Data checking (DHN Hit)"],
  ["As credit.01 open P-HIT", "Choose Reject on the Hit with reason \"Applicant on the DHN list\" and submit"],
  "Status Rejected; the reason is shown in the timeline", ID["DHN"], "F10 B27", "Credit Analyst")
C("TS05-TC010", "Check results", "Check results are visible to every role with access and cannot be changed", "Positive", "Sedang",
  [P + "APP-2026-000007 in Data checking"],
  ["Sign in as monitor.01 and open the application from Search", "Sign in as supv.001 and open the same application"],
  "Both see the check results read-only; no Decide, Retry or Reject control for these roles", "monitor.01, supv.001", "F10 B25", "Monitoring User, Sales Supervisor")
C("TS05-TC011", "Data checks", "The application does not move on while a check is still in Error", "Negative", "Tinggi",
  [P + "P-DUKE from TS05-TC002 (Dukcapil Error after retries)"],
  ["As credit.01 open P-DUKE", "Check the status"],
  "Status stays Data checking; \"Verification\" is not reached; the only options are Reject or Retry (exhausted)", ID["DUK_E"], "F08 F09 F10 B26", "Credit Analyst")
C("TS05-TC012", "Data checks", "The Credit Analyst can reject when a check stays in Error after the last retry", "Positive", "Sedang",
  [P + "P-DUKE with retries exhausted"],
  ["As credit.01 use \"Reject at data check\" with a reason"],
  "Status Rejected with the reason", ID["DUK_E"], "F10 B27 B23", "Credit Analyst", api="23")
C("TS05-TC013", "Data checks", "Roles other than Sales Supervisor and Credit Analyst cannot retry a check", "Negative", "Sedang",
  [P + "P-DUKE in Data checking"],
  ["Call POST /api/v1/applications/{id}/checks/DUKCAPIL/retry as verif.01"],
  "The API answers 403 and the retry count is unchanged", "verif.01 / " + PW, "F08 F09 B23 S02", "Verification Officer", api="21")
C("TS05-TC014", "Adverse result", "A decision reason of 501 characters is refused", "Negative", "Rendah",
  [P + "Application with a Hit open for credit.01"],
  ["Submit a decision with a 501-character reason", "Shorten to 500 and submit"],
  "501 is refused; 500 is accepted", "reasons of 501 and 500 characters", "F10 B24", "Credit Analyst", api="22")
C("TS05-TC015", "Data checks", "Mock outcomes are repeatable and chosen by the national ID", "Positive", "Sedang",
  [P + "Two new applications P-AML1 and P-AML2 with the same national ID " + ID["AML"] + " (tail 88 = AML Hit)"],
  ["Forward both applications", "Compare the AML result of both"],
  "Both show AML Hit; all other checks Clear; the same national ID always gives the same result (mock adapter, no real service)", ID["AML"], "F08 NF11 N10 S14", "Sales Supervisor")

# ---------------------------------------------------------------- TS06 Enhanced due diligence (F11)
C("TS06-TC001", "EDD", "An AML Hit creates one EDD task for the EDD Officer with the fewest open tasks", "Positive", "Tinggi",
  [P + "No open EDD task exists; application P-AML1 (" + ID["AML"] + ") forwarded to Data checking"],
  ["Sign in as edd.001 and open My work", "Sign in as edd.002 and open My work", "As supv.001 open Task management and filter on role EDD"],
  "Exactly one EDD task exists; it is assigned to edd.001 (tie on open tasks, never assigned, lowest id); edd.002 has none",
  ID["AML"], "F11 B28 B29", "EDD Officer")
C("TS06-TC002", "EDD", "Completion without an uploaded EDD document is refused", "Negative", "Tinggi",
  [P + "EDD task of P-AML1 open for edd.001"],
  ["Open the application from My work", "Enter a completion note and click \"Complete EDD\" without uploading a file"],
  "The completion is refused with a message that an EDD document is required; the task stays open", "note text", "F11 B30", "EDD Officer")
C("TS06-TC003", "EDD", "After completion the EDD requirement for Verification is met", "Positive", "Tinggi",
  [P + "EDD task of P-AML1 open; the AML Hit already has a Proceed decision from credit.01"],
  ["As edd.001 upload edd-note.pdf with \"Upload EDD document\"", "Enter a note and click \"Complete EDD\"", "Check the application status"],
  "The task is Done; the application moves to Verification (all checks present, Hit decided, EDD completed)", "edd-note.pdf", "F11 B26 B30", "EDD Officer")
C("TS06-TC004", "EDD", "EDD documents follow the same file rules", "Negative", "Sedang",
  [P + "EDD task open for edd.001"],
  ["Upload run.exe", "Upload a 6 MB PDF", "Upload an .exe renamed to .pdf"],
  "All three are refused with a reason and are not stored", "run.exe, big.pdf, fake.pdf", "F11 B30 B17 S06", "EDD Officer", api="24")
C("TS06-TC005", "EDD", "A Hit on another check does not create an EDD task", "Negative", "Sedang",
  [P + "P-HIT (" + ID["DHN"] + ") from TS05-TC009"],
  ["As supv.001 open Task management and search the tasks of P-HIT"],
  "No EDD task exists for P-HIT (only the AML Hit triggers EDD)", ID["DHN"], "F11 B28", "Sales Supervisor", api="48")
C("TS06-TC006", "EDD", "Another EDD Officer cannot upload to or complete the task", "Negative", "Sedang",
  [P + "EDD task of P-AML1 belongs to edd.001"],
  ["Call POST /api/v1/applications/{id}/edd/documents as edd.002"],
  "The API answers 403 (no open EDD task for this user)", "edd.002 / " + PW, "F11 B29 S02", "EDD Officer", api="24")
