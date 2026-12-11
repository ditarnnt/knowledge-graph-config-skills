"""Functional test cases TS13..TS18 (Loan). Plain ASCII only."""
from .common import C, ID, STD, PW

P = "Fresh database: npm run db:reset; API :4000, UI :5173. "

# ---------------------------------------------------------------- TS13 Credit simulation (F28)
C("TS13-TC001", "Simulation", "Amount and tenor inside the range show instalment, total interest and total payment", "Positive", "Tinggi",
  [P + "Signed in as sales.01; ANNUAL_RATE 12.0"],
  ["Open Simulation", "Enter amount 20,000,000 and tenor 24", "Click \"Calculate\""],
  "Monthly instalment 941,469; total payment 22,595,256; total interest 2,595,256", "20,000,000 / 24", "F28 B61 B42", "Sales Officer")
C("TS13-TC002", "Simulation", "Values outside the range are refused with the allowed range", "Negative", "Tinggi",
  [P + "Signed in as sales.01"],
  ["Enter amount 4,999,999 and tenor 24, click \"Calculate\"", "Enter amount 20,000,000 and tenor 61, click \"Calculate\""],
  "Both are refused with the allowed range (5,000,000 - 150,000,000; 6 - 60 months); no result card shows", "boundary values", "F28 B61", "Sales Officer")
C("TS13-TC003", "Simulation", "The rate used is the current ANNUAL_RATE parameter", "Positive", "Tinggi",
  [P + "bizadmin changed ANNUAL_RATE to 15.0"],
  ["Sign in as sales.01", "Calculate amount 20,000,000 and tenor 24"],
  "Monthly instalment 969,733 and total payment 23,273,592 (restore ANNUAL_RATE to 12.0 afterwards)", "ANNUAL_RATE 15.0", "F28 F30 B61", "Sales Officer, Business Administrator", api="45 52")
C("TS13-TC004", "Simulation", "Range boundaries are accepted", "Positive", "Sedang",
  [P + "Signed in as credit.01"],
  ["Calculate 5,000,000 / 6", "Calculate 150,000,000 / 60"],
  "Instalments 862,742 and 3,336,667 show; totals follow instalment x tenor", "5,000,000 / 6; 150,000,000 / 60", "F28 B61 B42", "Credit Analyst")
C("TS13-TC005", "Simulation", "Every signed-in staff role can use the simulation; nothing is stored", "Positive", "Sedang",
  [P + "Users supv.001, useradmin and monitor.01"],
  ["Sign in as each user and calculate 30,000,000 / 24", "Open Search afterwards as monitor.01"],
  "Result 1,412,204 for all three; no new application or audit entry from the simulation", "three users", "F28 B61", "All staff")
C("TS13-TC006", "Simulation", "The simulation needs sign-in", "Negative", "Sedang",
  [P + "No session"],
  ["Call GET /api/v1/simulation?amount=20000000&tenor=24 without a token"],
  "401", "no credentials", "F28 S01", "No sign-in", api="45")

# ---------------------------------------------------------------- TS14 Recontest (F29)
C("TS14-TC001", "Recontest", "Start recontest is offered only on a Rejected application, once, within 30 days, with a reason", "Positive", "Tinggi",
  [P + "APP-2026-000008 (seed A8) is Rejected (about 60 hours before seeding); APP-2026-000005 is in Credit assessment"],
  ["Sign in as supv.001 and open the recontest page of APP-2026-000008", "Click \"Start recontest\" with an empty reason", "Enter a reason and start", "Try to start a second recontest"],
  "The empty reason is refused; with a reason the recontest is open; the second start is refused; the control does not exist for APP-2026-000005 (not Rejected)", "reason text", "F29 B62", "Sales Supervisor")
C("TS14-TC002", "Recontest", "Accept returns the application to the status it was rejected from; Decline keeps it Rejected", "Positive", "Tinggi",
  [P + "Recontest open for APP-2026-000008 (rejected from Data checking) and for a second rejected application R2"],
  ["Sign in as approver.t1", "Accept the recontest of A8 with a note", "Decline the recontest of R2 with a note"],
  "A8 returns to Data checking and the nine checks run again (its national ID ends 81, so the DHN Hit shows again); R2 stays Rejected and the recontest is closed", "approver.t1 / " + PW, "F29 B63 B27", "Approver")
C("TS14-TC003", "Recontest", "Outcome, note, user and time are recorded", "Positive", "Sedang",
  [P + "TS14-TC002 done"],
  ["Open the timeline and audit trail of A8 and R2"],
  "Both show the recontest decision with outcome, note, user and time", "-", "F29 B63 B76", "Approver", api="15 16")
C("TS14-TC004", "Recontest", "A recontest after 30 days is refused", "Negative", "Tinggi",
  [P + "A rejected application whose rejection date is older than 30 days (set RECONTEST_DAYS to 1 as bizadmin and wait/shift data, or use a database prepared 31 days back)"],
  ["As supv.001 try to start a recontest"],
  "Refused: the recontest period has ended", "RECONTEST_DAYS 1", "F29 B62", "Sales Supervisor",
  note="Needs a rejection older than the parameter; the test environment must allow date shifting (see OQ in the handoff).")
C("TS14-TC005", "Recontest", "Only the Sales Supervisor and Credit Analyst start; only the Approver decides", "Negative", "Sedang",
  [P + "A rejected application"],
  ["As sales.01 call POST .../recontest", "As credit.01 call POST .../recontest/decision"],
  "Both answer 403", "sales.01, credit.01", "F29 S02", "Sales Officer, Credit Analyst", api="46 47")
C("TS14-TC006", "Recontest", "A recontest reason of 501 characters is refused", "Negative", "Rendah",
  [P + "A rejected application"],
  ["Enter a 501-character reason and start"],
  "Refused with a field error", "501 characters", "F29 B62", "Sales Supervisor", api="46")

# ---------------------------------------------------------------- TS15 Parameters, time settings, user access (F30, F31, F34)
C("TS15-TC001", "Parameters", "Numbers use a number field and out-of-bound values are refused with the allowed range", "Negative", "Tinggi",
  [P + "Signed in as bizadmin"],
  ["Open Parameters", "Set MAX_UPLOAD_MB to 21 and save", "Set MAX_UPLOAD_MB to 20 and save", "Set WORK_HOURS to a text value"],
  "21 is refused with \"Allowed 1 - 20\"; 20 is saved; the text parameter uses a text field", "bizadmin / " + PW, "F30 B64", "Business Administrator")
C("TS15-TC002", "Parameters", "A saved change shows the change time and is audited as KEY: old -> new", "Positive", "Tinggi",
  [P + "Signed in as bizadmin"],
  ["Change OFFER_VALID_DAYS from 7 to 10 and save", "Open Audit log and filter entity PARAMETER"],
  "The row shows the new value and \"Last change <time>\"; the audit log has \"OFFER_VALID_DAYS: 7 -> 10\" with actor and time", "OFFER_VALID_DAYS 10", "F30 B64 B76 N05", "Business Administrator",
  note="The FSD wording says \"by <user>\"; the screen shows the change time only (see RF-042).")
C("TS15-TC003", "Parameters", "Decisions already taken keep the values used at that time", "Positive", "Tinggi",
  [P + "J1 sent to approval with TIER1_MAX 25,000,000 (Tier 1)"],
  ["Change TIER1_MAX to 10,000,000 as bizadmin", "Open the approval page of J1 as approver.t1"],
  "J1 still shows Tier 1; only new applications use the new bound", "TIER1_MAX 10,000,000", "F30 B65", "Business Administrator, Approver", api="30")
C("TS15-TC004", "User access", "The list shows user, role, tier and status; the administrator changes role, tier and status", "Positive", "Tinggi",
  [P + "Signed in as useradmin"],
  ["Open Users", "Change letter.off2 to inactive", "Change approver.t2 tier to 3"],
  "The list shows 21 users; both changes show immediately and are audited with old and new value", "useradmin / " + PW, "F31 B66", "User Administrator")
C("TS15-TC005", "User access", "A user cannot change his or her own access", "Negative", "Tinggi",
  [P + "Signed in as useradmin"],
  ["Try to change the role or status of useradmin in the list", "Call PATCH /api/v1/users/{own id}"],
  "The row is disabled; the API answers 403 \"You cannot change your own access\"", "useradmin / " + PW, "F31 B66 S13", "User Administrator", api="05")
C("TS15-TC006", "User access", "A deactivated user is refused at the next call", "Negative", "Tinggi",
  [P + "monitor.01 signed in in a second browser"],
  ["As useradmin set monitor.01 to inactive", "In the second browser click \"Search\" or reload"],
  "The call is refused with 401 and the browser returns to the sign-in page; signing in again shows \"Invalid user ID or password\"", "useradmin, monitor.01", "F31 B66 B01", "User Administrator, Monitoring User")
C("TS15-TC007", "Time settings", "Working days, hours and target hours per stage are editable parameters with bounds", "Positive", "Tinggi",
  [P + "Signed in as bizadmin"],
  ["Open Parameters", "Set TARGET_HOURS_REVIEW to 0, then 201, then 8", "Set WORK_HOURS to 09:00-18:00"],
  "0 and 201 are refused (1 - 200); 8 and the new hours are saved and audited", "TARGET_HOURS_REVIEW; WORK_HOURS", "F34 B71", "Business Administrator", api="52")
C("TS15-TC008", "Time settings", "A new task gets a due time counted in working hours; overdue tasks are flagged", "Positive", "Tinggi",
  [P + "WORK_HOURS 08:00-17:00 Mon-Fri; TARGET_HOURS_REVIEW 8; tester notes the current time; a database prepared with an old task (seed APP-2026-000009 review task)"],
  ["Submit an application on Friday 15:00", "Open Task management as supv.001 and read the due time", "Filter \"Overdue only\" for the old seed task"],
  "The due time is Monday 14:00 (2 working hours on Friday + 6 on Monday); the old task shows the Overdue flag", "Friday 15:00 submission", "F34 B71", "Sales Supervisor", api="48")
C("TS15-TC009", "User access", "Directory users are mapped to exactly one role; an unmapped login is refused", "Negative", "Sedang",
  [P + "Signed in as useradmin"],
  ["Open Users and check that every user has one role selector", "Sign in with a user that is not in the staff directory"],
  "One role per user; the unknown user is refused with the standard message", "-", "F31 B03 B01", "User Administrator", api="04")
C("TS15-TC010", "Parameters", "Tier bounds: TIER2_MAX not below TIER1_MAX and age bounds consistent", "Negative", "Sedang",
  [P + "Signed in as bizadmin"],
  ["Set TIER1_MAX 80,000,000 while TIER2_MAX is 75,000,000", "Set AGE_MIN 40 and AGE_MAX 40"],
  "Out-of-bound or inconsistent values are refused with a message", "see steps", "F30 B64", "Business Administrator", api="52",
  note="The FSD states bounds per parameter only; a cross-parameter check is not specified (see OQ in the handoff).")
C("TS15-TC011", "Role access", "Only the Business Administrator edits parameters and only the User Administrator edits users", "Negative", "Sedang",
  [P + "Signed in as credit.01"],
  ["Call PUT /api/v1/parameters/ANNUAL_RATE", "Call PATCH /api/v1/users/{id}"],
  "Both answer 403", "credit.01 / " + PW, "F30 F31 S02 S13", "Credit Analyst", api="52 05")

# ---------------------------------------------------------------- TS16 Work distribution and task management (F32, F33)
C("TS16-TC001", "Auto assignment", "A new task goes to the user of the role with the fewest open tasks", "Positive", "Tinggi",
  [P + "verif.01 has 2 open tasks, verif.02 has 0"],
  ["Forward a new application so that verification tasks are created", "Open My work as verif.02 and as verif.01"],
  "The first new task goes to verif.02; the next goes to the user with fewer open tasks; ties go to the least recently assigned, then the lowest id", "-", "F32 B68", "Verification Officer, System")
C("TS16-TC002", "Get next work", "Get next work returns the user's own earliest-due task, otherwise claims the earliest-due pool task", "Positive", "Tinggi",
  [P + "credit.02 has one open task due later and the role pool holds one unassigned task due earlier"],
  ["Sign in as credit.02 and click \"Get next work\"", "Click again after finishing the first task"],
  "The first click shows the own task; when none is left the pool task is claimed and assigned to credit.02", "credit.02 / " + PW, "F32 B69", "Credit Analyst")
C("TS16-TC003", "Get next work", "At MAX_OPEN_TASKS the user gets a message and nothing is claimed; an empty pool shows No work available", "Negative", "Tinggi",
  [P + "MAX_OPEN_TASKS set to 1 by bizadmin; credit.02 has 1 open task"],
  ["As credit.02 click \"Get next work\" with an unassigned pool task waiting", "Set MAX_OPEN_TASKS back to 10, finish all pool tasks and click again"],
  "The first click shows \"You already have 1 open tasks (limit 1)\" and claims nothing; the second shows \"No work available\"", "MAX_OPEN_TASKS 1", "F32 B69", "Credit Analyst", api="49")
C("TS16-TC004", "Task management", "The task list shows stage, application, role, assignee, due time and the Overdue flag with filters", "Positive", "Tinggi",
  [P + "Seed data"],
  ["Sign in as supv.001 and open Task management", "Filter by status Open, by role and by Overdue only"],
  "Columns for stage, application, role, assignee, due time and Overdue show; each filter narrows the list", "supv.001 / " + PW, "F33 B67 B71", "Sales Supervisor", api="48")
C("TS16-TC005", "Task management", "Reassign needs a reason, targets an active user of the same role and is audited", "Positive", "Tinggi",
  [P + "An open Credit task assigned to credit.01"],
  ["Click \"Reassign\"", "Choose credit.02 with an empty reason", "Enter the reason \"Workload\" and confirm", "Try to choose a user of another role"],
  "The empty reason is refused; with a reason the task moves to credit.02 and the audit trail shows it; users of other roles or inactive users are not offered", "supv.001", "F33 B70 B76", "Sales Supervisor", api="50 04")
C("TS16-TC006", "Task management", "Done tasks cannot be reassigned", "Negative", "Tinggi",
  [P + "A Done task (for example the review task of APP-2026-000001)"],
  ["Open Task management with status Done", "Call POST /api/v1/tasks/{id}/reassign"],
  "No Reassign button for Done tasks; the API refuses the call", "supv.001 / " + PW, "F33 B70", "Sales Supervisor", api="50")
C("TS16-TC007", "Auto assignment", "A task waits in the pool when nobody qualifies", "Negative", "Sedang",
  [P + "All EDD Officers inactive (useradmin)"],
  ["Create an AML Hit application", "Open Task management as supv.001"],
  "The EDD task exists with no assignee (pool); after reactivating an EDD Officer it can be claimed with Get next work", ID["AML"], "F32 F11 B68 B29", "Sales Supervisor, EDD Officer", api="48 49")
C("TS16-TC008", "Auto assignment", "Segregation: pool tasks of applications the user owns or analysed are skipped", "Negative", "Sedang",
  [P + "An unassigned approval task for an application analysed by an approver account that is also tier-qualified (role changed as in TS09-TC006)"],
  ["Click \"Get next work\" as that user"],
  "The task is not claimed; \"No work available\" shows", "role-changed user", "F32 B69 S04", "Approver", api="49",
  note="Same test setup as TS09-TC006.")
C("TS16-TC009", "Task management", "Only the Sales Supervisor sees all tasks and reassigns", "Negative", "Sedang",
  [P + "Signed in as credit.01"],
  ["Open /tasks", "Call POST /api/v1/tasks/{id}/reassign"],
  "The page shows 403 - Not allowed; the API answers 403", "credit.01 / " + PW, "F33 S02", "Credit Analyst", api="50")

# ---------------------------------------------------------------- TS17 Search, reports, history, audit (F35..F38)
C("TS17-TC001", "Search", "Criteria combine with AND; paging and sorting work", "Positive", "Tinggi",
  [P + "Seed data (10 applications); signed in as monitor.01"],
  ["Open Search", "Enter status Rejected and a created-from date, click \"Search\"", "Add Min amount 15,000,000 and search again", "Sort by requested amount and use the page controls (page size 20)"],
  "Each added criterion narrows the result; the pager shows \"1-N of N\"; sorting changes the order; a Max amount below Min amount returns no rows", "monitor.01 / " + PW, "F35 B72", "Monitoring User",
  note="FSD wording is \"N applications match\"; the screen shows the pager text \"1-N of N\" (see RF-043).")
C("TS17-TC002", "Search", "National ID and phone are masked in the result list", "Positive", "Tinggi",
  [P + "Signed in as monitor.01"],
  ["Search with no criteria", "Read the National ID column", "Click \"Export CSV\" and open the file"],
  "Only the last 4 characters of the national ID show (for example ************2000); the CSV is masked the same way", "monitor.01 / " + PW, "F35 B78 N09", "Monitoring User", api="58 59")
C("TS17-TC003", "Search", "A Sales Officer finds only own applications", "Positive", "Tinggi",
  [P + "sales.01 owns A1, A2, A4, A6, A8, A10; sales.02 owns A3, A5, A7, A9"],
  ["Sign in as sales.01 and search with no criteria", "Search for the national ID of A3 (3171010101364000)"],
  "Six rows (A1, A2, A4, A6, A8, A10) show; the national ID of A3 returns no rows", "sales.01 / " + PW, "F35 B72 S03", "Sales Officer")
C("TS17-TC004", "Reports", "The four reports show the latest automatic run time and can be refreshed on demand", "Positive", "Tinggi",
  [P + "Signed in as monitor.01; daily job run once (TS10-TC008)"],
  ["Open Reports", "Choose each report RPT-01 to RPT-04", "Click \"Refresh\""],
  "Each report shows a title and a generated time; after Refresh the generated time moves forward", "monitor.01 / " + PW, "F36 B73", "Monitoring User, System", api="60 61")
C("TS17-TC005", "Reports", "A date-range filter narrows the data and the CSV download follows the filter", "Positive", "Tinggi",
  [P + "Reports page open; seed applications created within the last 40 days"],
  ["Choose From and To so that only the last 3 days are included", "Click \"Export CSV\"", "Open the CSV"],
  "Screen and CSV show the same narrowed rows; a To date before the From date is refused", "date range", "F36 B73 B74", "Monitoring User", api="62")
C("TS17-TC006", "History", "The application detail shows status, owner, assignee and tier", "Positive", "Tinggi",
  [P + "APP-2026-000004 (seed A4)"],
  ["Open the application as monitor.01"],
  "Status Approval, owner Sari Sales, the current assignee approver.t1 and tier 1 show", "monitor.01 / " + PW, "F37 B75", "Monitoring User", api="11")
C("TS17-TC007", "History", "The timeline lists every status change with user, time and remarks, oldest first", "Positive", "Tinggi",
  [P + "APP-2026-000001 (seed A1, Disbursed)"],
  ["Open the application and select the tab \"Timeline\""],
  "Rows run from Draft to Disbursed in time order, each with user, time and remarks; the first row is the oldest", "monitor.01 / " + PW, "F37 B75", "Monitoring User", api="15")
C("TS17-TC008", "Audit", "Each business event has an audit entry with actor (or System) and time", "Positive", "Tinggi",
  [P + "Signed in as bizadmin; TS03-TC010 and TS07-TC007 done"],
  ["Open Audit log", "Filter by action SUBMITTED and by actor System"],
  "Entries exist for create, update, submit, status changes, uploads, generation and decisions; system-made changes show actor System", "bizadmin / " + PW, "F38 B76 N04", "Business Administrator")
C("TS17-TC009", "Audit", "Field changes show field: old -> new and document content is not stored", "Positive", "Tinggi",
  [P + "A draft whose income was changed from 14,000,000 to 15,000,000 and a document uploaded"],
  ["Open the Audit trail tab of the application"],
  "An entry \"monthlyIncome: 14000000 -> 15000000\" shows; the upload entry shows type and file name only; national ID and phone appear masked", "-", "F38 B76 B78 S08", "Business Administrator", api="16")
C("TS17-TC010", "Audit", "The audit log is append-only and can be filtered by entity, action, actor and date", "Positive", "Tinggi",
  [P + "Signed in as monitor.01"],
  ["Filter by entity APPLICATION, action, From and To dates", "Look for edit or delete controls", "Call DELETE /api/v1/audit-events/1"],
  "Filters narrow the list (newest first); there is no edit or delete control; the delete call is not found (404/405)", "monitor.01 / " + PW, "F38 B77 S08", "Monitoring User", api="63")
C("TS17-TC011", "Search", "Search text with special characters and an invalid sort field are handled safely", "Negative", "Sedang",
  [P + "Signed in as monitor.01"],
  ["Search applicant name with %' OR 1=1 --", "Call GET /api/v1/applications?sort=password"],
  "The first search returns no rows without an error; the second call answers 400 with a field detail", "see steps", "F35 B72 S05", "Monitoring User", api="58")
C("TS17-TC012", "Reports", "CSV cells that start with = + - @ are prefixed with an apostrophe", "Negative", "Sedang",
  [P + "An application with applicant name \"=1+1\" (created by sales.01)"],
  ["Search and click \"Export CSV\"", "Open the file in a spreadsheet"],
  "The name cell shows '=1+1 as text and no formula runs", "name =1+1", "F35 F36 B74 S11", "Monitoring User", api="59 62")
C("TS17-TC013", "Search", "The export holds at most 5,000 rows", "Positive", "Rendah",
  [P + "Database with more than 5,000 applications (script prepared by the test team)"],
  ["Export CSV with no criteria"],
  "The file holds 5,000 data rows at most", ">5,000 applications", "F35 B74", "Monitoring User", api="59",
  note="Needs a large data set; listed as a volume case, may be skipped in the POC (see OQ in the handoff).")
C("TS17-TC014", "Search", "User Administrator has no search access", "Negative", "Sedang",
  [P + "Signed in as useradmin"],
  ["Open /search", "Call GET /api/v1/applications"],
  "The Search menu item is not shown and /search opens \"403 - Not allowed\"; API 403", "useradmin / " + PW, "F35 S02", "User Administrator", api="58",
  note="Code check: the screen route allows all roles (RF-044), so the page may open and only the API call fails. Expected result follows the FSD.")
C("TS17-TC015", "History", "Rejected applications show the reject reason in the status history", "Positive", "Sedang",
  [P + "APP-2026-000008 (seed A8)"],
  ["Open the application and the Timeline tab"],
  "The Rejected row shows the remarks \"Applicant found on the blacklist\" with user and time", "monitor.01 / " + PW, "F37 B75", "Monitoring User", api="15")

# ---------------------------------------------------------------- TS18 End-to-end loan journey (F02..F27) and cross-cutting controls
C("TS18-TC001", "End-to-end", "Lead to disbursement: the full journey ends in Disbursed with timeline and audit complete", "Positive", "Tinggi",
  [P + "Users of all roles; clean national ID " + ID["A"] + " (all checks Clear, score 780)"],
  ["sales.02 uploads a lead file and starts the application from the lead; fills the data and uploads five documents; submits",
   "supv.001 forwards; the nine checks show Clear and the application moves to Verification automatically",
   "verif.01 and verif.02 record Passed for document, income, phone and SLIK",
   "credit.01 opens the credit page (TOB Pass, limit 20,000,000, score 780, band A) and clicks \"Send to approval\"",
   "approver.t1 approves; letter.off1 and letter.tl01 approve the SKK",
   "The applicant opens the link and accepts; letter.off1 and letter.tl01 approve the PK",
   "disb.0001 ticks all checklist items and disburses"],
  ["Final status Disbursed with a loan account number and a CEMTEX file record",
   "The timeline shows Draft, Submitted, Data checking, Verification, Credit assessment, Approval, Offering letter review, Offer sent, Agreement review, Pre-disbursement, Disbursed in order",
   "The audit trail shows every step with actor and time; three notifications exist"],
  ID["A"], "F02 F03 F04 F05 F06 F07 F08 F09 F10 F12 F13 F14 F15 F16 F17 F18 F19 F20 F21 F22 F23 F24 F25 F26 F27 F37 F38",
  "Sales Officer, Sales Supervisor, Verification Officer, Credit Analyst, Approver, Letter Officer, Letter Team Leader, Disbursement Officer",
  api="06 09 10 12 13 14 18 20 27 30 34 36 38 39 40 42 43")
C("TS18-TC002", "End-to-end", "A rejection at verification stops the journey; no later stage is reachable", "Negative", "Tinggi",
  [P + "Application " + "J4" + " with national ID " + ID["B"] + " in Verification"],
  ["Record Failed with a note for one required verification", "Try to open the credit, approval and letters pages of the application", "Call POST .../credit/send-to-approval and POST .../disbursement"],
  "Status Rejected with reason \"Verification failed\"; the later calls are refused (invalid status); no task for later stages exists", ID["B"], "F13 F14 F15 F20 F26 B36", "Verification Officer, Credit Analyst", api="27 34 43")
C("TS18-TC003", "End-to-end", "A decline by the applicant ends the journey", "Negative", "Sedang",
  [P + "Application with an issued offer"],
  ["Decline the offer on the landing page", "Try to generate a PK or open the disbursement page"],
  "Status Declined; no PK, no insurance letter and no disbursement task exist", "-", "F22 F23 F26 B53", "Applicant (no sign-in)", api="40 37 41")
C("TS18-TC004", "End-to-end", "A Hit with Proceed continues the journey and keeps the adverse flag visible to later roles", "Positive", "Sedang",
  [P + "National ID " + ID["DHN"] + " (DHN Hit)"],
  ["Forward the application; credit.01 records Proceed with a reason", "Continue through verification and credit assessment", "Open the approval page as approver.t1"],
  "The adverse flag remains visible at the top on every page of the application; the journey reaches Approval", ID["DHN"], "F10 F14 F20 B24 B26", "Credit Analyst, Approver")
C("TS18-TC005", "Cross-cutting", "Standard error body, request id and no stack trace", "Negative", "Tinggi",
  [P + "Signed in as sales.01 with a REST client"],
  ["Call GET /api/v1/applications/999999", "Call PUT /api/v1/applications/{own id} with a body containing unknown fields", "Send the header X-Request-Id: test-req-1 on the first call"],
  "Each answer has { error: { code, message, details }, requestId }; the request id echoes test-req-1; no stack trace; the UI shows \"Reference: <id>\" for failed actions", "-", "NF01 NF02 NF03 N07 S07", "Sales Officer", api="11 12")
C("TS18-TC006", "Cross-cutting", "List responses carry page, pageSize and total; success responses use data / meta", "Positive", "Sedang",
  [P + "Signed in as monitor.01"],
  ["Call GET /api/v1/applications?page=1&pageSize=5"],
  "Body { data: [...], meta: { page: 1, pageSize: 5, total: 10 } }", "monitor.01 / " + PW, "NF06", "Monitoring User", api="58")
C("TS18-TC007", "Cross-cutting", "Health check answers ok after a database check", "Positive", "Sedang",
  [P + "API running"],
  ["Call GET http://localhost:4000/api/v1/health"],
  "HTTP 200 with status ok", "-", "NF07", "Operator", api="01")
C("TS18-TC008", "Cross-cutting", "Production start refuses a missing or placeholder JWT secret", "Negative", "Sedang",
  [P + "Access to the API start command"],
  ["Start the API with NODE_ENV=production and no JWT_SECRET", "Start it with JWT_SECRET=change-me-in-local-dev"],
  "Both starts stop with a configuration error that names JWT_SECRET", "-", "NF04 N06", "Operator", api="01")
C("TS18-TC009", "Cross-cutting", "A business change and its audit entry are stored together", "Negative", "Tinggi",
  [P + "Disbursement set to fail (national ID " + ID["CEM"] + ")"],
  ["Try to disburse the application", "Open its audit trail"],
  "No disbursement audit entry exists because the transaction rolled back; status unchanged", ID["CEM"], "NF05 NF12 S08", "Disbursement Officer", api="43 16")
C("TS18-TC010", "Cross-cutting", "Logs hold no passwords, tokens, national IDs or phone numbers", "Positive", "Tinggi",
  [P + "API log file or console available; TS01, TS03 and TS05 done"],
  ["Search the API log for the demo password, a bearer token, a full national ID and a phone number"],
  "No match; every line is JSON and carries the request id", "log output", "NF08 N09 S09", "Operator",
  api="02")
C("TS18-TC011", "Cross-cutting", "Only synthetic data and mock adapters", "Positive", "Rendah",
  [P + "Seed data"],
  ["Read the e-mail addresses and national IDs of the 21 users and 10 applications", "Check the README and the adapters folder"],
  "All e-mails end with example.com; all names are fictitious; the adapters are named mock*; no real endpoint is configured", "-", "NF09 NF11 S14", "Operator", api="04")
C("TS18-TC012", "Cross-cutting", "The security headers and the CORS origin are set", "Positive", "Sedang",
  [P + "API running"],
  ["Call GET /api/v1/health and read the response headers", "Send an Origin header of http://evil.example"],
  "X-Content-Type-Options and related security headers are present; the foreign origin is not allowed", "-", "S10", "Operator", api="01")
C("TS18-TC013", "Responsive layout", "The main screens work at 360 px and at desktop width", "Positive", "Tinggi",
  [P + "Browser dev tools device mode 360 px, then 1440 px"],
  ["At 360 px open Sign-in, Leads, an application detail, Credit page, Search and the offer landing page", "Perform one action on each (sign in, filter leads, open a tab, adjust a limit field, search, accept)", "Repeat the first step at 1440 px"],
  "No horizontal scrolling and no overlapping controls at 360 px; menu reachable in at most two clicks; layout uses the wide layout at 1440 px", "360 px and 1440 px", "NF10 N01 F04", "Several roles", api="02 11 58")
C("TS18-TC014", "Idempotent generation", "Letters, loan account and CEMTEX record are generated once; repeated requests return the existing result", "Negative", "Tinggi",
  [P + "J1 disbursed"],
  ["Call POST .../disbursement twice", "Call GET .../letters twice and count the SKK, PK and insurance letters"],
  "One loan account, one CEMTEX record, one SKK, one PK and one insurance letter exist", "-", "NF12 F21 F23 F24 F26 B59", "Disbursement Officer", api="43 37")
C("TS18-TC015", "Cross-cutting", "Every stage hands over to the next role without manual data copying", "Positive", "Sedang",
  [P + "The journey of TS18-TC001 in progress"],
  ["At each hand-over note which role gets the new task in My work", "Check that no field must be typed again"],
  "Each next role finds the task in My work and sees the earlier data read-only", "-", "F32 F37 B67", "All working roles", api="48")
C("TS18-TC016", "Cross-cutting", "Performance and availability observation with POC data volume", "Positive", "Rendah",
  [P + "Seed data (10 applications); single API node"],
  ["Open Sign-in, Leads, Search, an application detail and Reports as the matching roles and note any screen that feels slow", "Stop the API, start it again and sign in"],
  "Every screen answers without noticeable delay (no load target is set); after the restart the data and users are still there",
  "-", "N02 N03", "Several roles", api="01 02",
  note="NFR-02 and NFR-03 carry no measurable target (marked TBC in the FSD, see OQ in the handoff); the case records an observation, not a pass/fail threshold.")
C("TS18-TC017", "Cross-cutting", "The automated developer tests of stage 5 still pass on the delivered code", "Positive", "Sedang",
  [P + "Node installed; npm install done in the code folder"],
  ["Run npm test in the code folder", "Compare the counts with the Unit Test document (233 backend + 82 frontend tests)"],
  "All tests pass; the counts match the Unit Test document", "-", "N08", "Developer", api="01",
  note="Repeats the stage 5 run; it is the only case that checks NFR-08.")
