"""Functional test cases TS07..TS12 (Loan). Plain ASCII only."""
from .common import C, ID, STD, PW

P = "Fresh database: npm run db:reset; API :4000, UI :5173. "
# Journey applications used as preconditions (created through the UI by sales.01, forwarded by supv.001):
#   J1 = national ID 3171010150178000 (all Clear, score 780 band A), amount 20,000,000, tenor 24, income 14,000,000 -> tier 1
#   J2 = amount 60,000,000, tenor 36, income 20,000,000 -> tier 2        J3 = amount 120,000,000, tenor 48, income 45,000,000 -> tier 3
VER = "J1 in status Verification (four required tasks created)"
CRE = "J1 in status Credit assessment (verification Verified)"

# ---------------------------------------------------------------- TS07 Verification (F12, F13, F14)
C("TS07-TC001", "Verification", "Corporate Client creates document, income, phone and SLIK verification tasks", "Positive", "Tinggi",
  [P + "J1 has just moved from Data checking to Verification"],
  ["Sign in as verif.01 and open My work", "Sign in as verif.02 and open My work"],
  "Four tasks exist for J1 (document, income, phone, SLIK), spread over verif.01 and verif.02 by fewest open tasks; no site or other task",
  ID["A"], "F12 B31 B32", "Verification Officer")
C("TS07-TC002", "Verification", "Site and other verification can be added as optional tasks", "Positive", "Sedang",
  [P + VER],
  ["As verif.01 open /applications/{id}/verification", "Choose \"Site\" and click \"Add optional type\"", "Repeat with \"Other\""],
  "Two more tasks appear (marked optional); a type is not offered twice", ID["A"], "F12 B32", "Verification Officer")
C("TS07-TC003", "Verification", "The strategy table is maintained as a parameter", "Positive", "Sedang",
  [P + "Signed in as bizadmin"],
  ["Open Parameters and scroll to \"Verification strategy\"", "Change SITE from optional to required for Corporate Client and save", "Forward a new clean application"],
  "The change is saved and audited; the new application gets a required Site task in addition to the four standard tasks; the earlier application is unchanged",
  "bizadmin / " + PW, "F12 F30 B31 B64", "Business Administrator")
C("TS07-TC004", "Verification", "Each of the six types accepts Passed, Failed or Inconclusive with verifier and time", "Positive", "Tinggi",
  [P + VER + "; optional Site and Other tasks added (TS07-TC002)"],
  ["As verif.01 choose Passed for Document and click \"Save result\"", "Repeat with Failed (with a note) on a separate application and Inconclusive (with a note) on Income"],
  "Each saved result shows the result, the verifier and the time; one record per type", "notes: \"Salary slip is consistent\"", "F13 B33", "Verification Officer")
C("TS07-TC005", "Verification", "A note is mandatory for Failed and Inconclusive", "Negative", "Tinggi",
  [P + VER],
  ["Choose Failed and leave the note empty", "Choose Inconclusive and leave the note empty"],
  "\"Save result\" is disabled and the field shows \"Required for Failed / Inconclusive\"; the API refuses the same call", "-", "F13 B33", "Verification Officer", api="27")
C("TS07-TC006", "Verification", "A recorded result can be corrected until the overall result is decided; the correction is audited", "Positive", "Tinggi",
  [P + "J1 with Phone recorded as Passed; overall result not yet decided"],
  ["Change Phone to Failed with a note and save", "Open the Audit trail tab"],
  "The result changes; the audit trail has an entry \"result: PASSED -> FAILED\" with user and time", "-", "F13 B33", "Verification Officer", api="27")
C("TS07-TC007", "Verification result", "All required Passed and no Failed gives Verified and status Credit assessment", "Positive", "Tinggi",
  [P + VER],
  ["As verif.01 and verif.02 record Passed for Document, Income, Phone and SLIK", "Open the application as credit.01"],
  "The overall result is Verified; the status is Credit assessment; scoring has started (TS08-TC009)", ID["A"], "F14 B34 B36", "Verification Officer, System")
C("TS07-TC008", "Verification result", "Any Failed gives Not Verified and status Rejected with the reason \"Verification failed\"", "Positive", "Tinggi",
  [P + "Application J4 (national ID " + ID["B"] + ") in Verification"],
  ["Record Passed for Document, Income, SLIK; record Failed with a note for Phone"],
  "Overall result Not Verified; status Rejected; reason \"Verification failed\" shows in the timeline", ID["B"], "F14 B34 B36", "Verification Officer, System")
C("TS07-TC009", "Verification result", "An Inconclusive result refers to the analyst, who decides with a reason", "Positive", "Tinggi",
  [P + "Application J5 in Verification; Income recorded Inconclusive, the other required types Passed"],
  ["Open the verification page as credit.01", "Under \"Final result (Credit Analyst)\" choose \"Verified\" with reason \"Income confirmed by phone\""],
  "Before the decision the result reads Refer to analyst; after the decision the status is Credit assessment and the reason is stored", "-", "F14 B35 B36", "Credit Analyst")
C("TS07-TC010", "Verification result", "The result and the individual results are visible to every role with access", "Positive", "Sedang",
  [P + "APP-2026-000006 (seed A6) in Verification"],
  ["Sign in as monitor.01, open the application, view the verification section", "Sign in as approver.t1 and repeat"],
  "Both see each type with result, verifier and time, read-only", "monitor.01, approver.t1", "F14 B36 B25", "Monitoring User, Approver", api="26")
C("TS07-TC011", "Verification", "The overall result is not decided while a required type is missing", "Negative", "Tinggi",
  [P + VER + "; only three of four required types recorded"],
  ["As credit.01 call POST /api/v1/applications/{id}/verification/finalise with Verified"],
  "The call is refused (not all required verifications are recorded); the status stays Verification", "credit.01 / " + PW, "F14 B34", "Credit Analyst", api="29")
C("TS07-TC012", "Verification", "A result cannot be corrected after the overall result is decided", "Negative", "Sedang",
  [P + "J1 after TS07-TC007 (Credit assessment)"],
  ["As verif.01 call PUT /api/v1/applications/{id}/verification/PHONE with Failed"],
  "The call is refused (status not Verification) and the stored result is unchanged", "verif.01 / " + PW, "F13 B33", "Verification Officer", api="27")
C("TS07-TC013", "Verification", "Only a Verification Officer records results and only the Credit Analyst finalises", "Negative", "Sedang",
  [P + VER],
  ["As sales.01 call PUT /api/v1/applications/{id}/verification/PHONE", "As verif.01 call POST .../verification/finalise"],
  "Both calls answer 403", "sales.01, verif.01", "F13 F14 S02", "Sales Officer, Verification Officer", api="27 29")
C("TS07-TC014", "Verification", "Final-result reason of 501 characters is refused", "Negative", "Rendah",
  [P + "J5 in Refer to analyst"],
  ["As credit.01 enter a 501-character reason and submit", "Shorten to 500 and submit"],
  "501 is refused; 500 is accepted", "reasons of 501 and 500 characters", "F14 B35", "Credit Analyst", api="29")

# ---------------------------------------------------------------- TS08 TOB, limit, structure, score (F15..F18)
C("TS08-TC001", "TOB", "Five criteria each show Pass or Fail; TOB passes only if all pass", "Positive", "Tinggi",
  [P + CRE],
  ["Sign in as credit.01 and open /applications/{id}/credit", "Read the TOB card"],
  "Five criteria (age, amount, tenor, income, employment length) each show Pass with a message; TOB badge shows Pass", ID["A"], "F15 B37", "Credit Analyst")
C("TS08-TC002", "TOB", "A TOB Fail blocks Send to approval; the analyst can reject with a reason", "Negative", "Tinggi",
  [P + "Application J6 with monthly income 2,500,000 (MIN_INCOME 3,000,000) in Credit assessment"],
  ["Open the credit page as credit.01", "Try \"Send to approval\"", "Reject with reason \"Income below the minimum\""],
  "The income criterion shows Fail and TOB Fail; \"Send to approval\" is disabled or refused; Reject sets status Rejected", "income 2,500,000", "F15 B38 B44", "Credit Analyst", api="34 35")
C("TS08-TC003", "Limit", "The screen shows requested amount, product maximum, affordability and the calculated limit", "Positive", "Tinggi",
  [P + CRE],
  ["Read the \"Limit\" card"],
  "Requested 20,000,000; product maximum 150,000,000; affordability (14,000,000 x 40 % - 1,000,000) x 24 = 110,400,000; calculated limit 20,000,000 (the lowest)",
  "income 14,000,000; obligations 1,000,000; amount 20,000,000; tenor 24", "F16 B39", "Credit Analyst")
C("TS08-TC004", "Limit", "A maximum instalment of 0 or less gives limit 0 and blocks Send to approval", "Negative", "Tinggi",
  [P + "Application J7 with income 3,000,000 (TOB income criterion passes) and obligations 1,500,000 (maximum instalment 0.4 x 3,000,000 - 1,500,000 = -300,000) in Credit assessment"],
  ["Read the Limit card", "Try \"Send to approval\""],
  "Calculated limit shows 0; sending to approval is refused although TOB is Pass", "income 3,000,000; obligations 1,500,000", "F16 B39 B44", "Credit Analyst", api="34 35")
C("TS08-TC005", "Limit adjustment", "Adjustments outside +/- 20 %, above the product maximum or above the request are refused", "Negative", "Tinggi",
  [P + CRE + "; calculated limit 20,000,000; requested 20,000,000"],
  ["Adjust limit to 16,000,000 (-20 %) with a reason", "Adjust to 15,999,999", "Adjust to 21,000,000 (above request)"],
  "16,000,000 is accepted (boundary); 15,999,999 is refused (below -20 %); 21,000,000 is refused (above the requested amount) with the reason shown", "see steps", "F17 B40", "Credit Analyst")
C("TS08-TC006", "Limit adjustment", "An adjustment without a reason is refused", "Negative", "Tinggi",
  [P + CRE],
  ["Enter a new limit 18,000,000 and leave the reason empty", "Click \"Adjust limit\""],
  "The reason field shows an error and the limit is unchanged", "18,000,000", "F17 B40", "Credit Analyst", api="32")
C("TS08-TC007", "Structure", "After a structure change the instalment is recalculated and shown", "Positive", "Tinggi",
  [P + CRE + "; ANNUAL_RATE 12.0"],
  ["Enter amount 15,000,000, tenor 12 and a reason", "Click \"Adjust structure\""],
  "Monthly instalment shows 1,332,732 (annuity at 12 % per year, 12 months)", "15,000,000 / 12 months", "F17 B41 B42", "Credit Analyst", api="33")
C("TS08-TC008", "Audit", "Every adjustment is audited with old and new value", "Positive", "Sedang",
  [P + "TS08-TC005 and TS08-TC007 done"],
  ["Open the Audit trail tab of the application"],
  "Entries \"limit: 20000000 -> 16000000\" and \"amount/tenor: old -> new\" exist with user and time", "-", "F17 B40 B41 B76", "Credit Analyst", api="16")
C("TS08-TC009", "Score", "On entering Credit assessment the score and band are shown with time", "Positive", "Tinggi",
  [P + CRE],
  ["Read the \"Score and tier\" card"],
  "Score 780 and band A (>= 750) show with the request time", ID["A"], "F18 B43", "Credit Analyst")
C("TS08-TC010", "Score", "If scoring returns Error the analyst can retry; Send to approval stays blocked until a score exists", "Negative", "Tinggi",
  [P + "Application J8 with national ID " + ID["SC_T"] + " in Credit assessment (scoring first call Error)"],
  ["Read the Score card", "Try \"Send to approval\"", "Click \"Retry scoring\""],
  "The score is missing and sending is blocked; after one retry a score of 700 (band B) appears and sending is possible", ID["SC_T"], "F18 B44", "Credit Analyst", api="31 34")
C("TS08-TC011", "Score", "The Approver sees the score and band on the approval screen", "Positive", "Sedang",
  [P + "APP-2026-000004 (seed A4) in Approval"],
  ["Sign in as approver.t1 and open the approval page of APP-2026-000004"],
  "\"Checks, verification and score\" shows the score and band", "approver.t1 / " + PW, "F18 B43", "Approver", api="30")
C("TS08-TC012", "Score", "Risk bands follow the score boundaries A >= 750, B 600-749, C 450-599, D < 450", "Positive", "Sedang",
  [P + "Five applications in Credit assessment, one per national ID in the data column (score = the three digits before the last two)"],
  ["Open the score card of each application"],
  "Scores 750, 749, 600, 450, 449 show bands A, B, B, C, D", "3171010153175000 (750); 3171010153274900 (749); 3171010153360000 (600); 3171010153445000 (450); 3171010153544900 (449)", "F18 B43", "Credit Analyst")
C("TS08-TC013", "Score", "Persistent scoring Error keeps Send to approval blocked after retries", "Negative", "Sedang",
  [P + "Application with national ID " + ID["SC_E"] + " in Credit assessment"],
  ["Click \"Retry scoring\" twice", "Try \"Send to approval\""],
  "Score stays missing; sending stays blocked", ID["SC_E"], "F18 B44", "Credit Analyst", api="31 34")
C("TS08-TC014", "Structure", "Structure above the limit or a tenor outside the range is refused", "Negative", "Sedang",
  [P + CRE + "; limit 20,000,000"],
  ["Adjust structure to amount 25,000,000 / tenor 24", "Adjust to amount 15,000,000 / tenor 5", "Adjust to amount 15,000,000 / tenor 61"],
  "All three are refused with a reason", "see steps", "F17 B41", "Credit Analyst", api="33")
C("TS08-TC015", "Send to approval", "Send to approval needs TOB Pass, a limit above 0, a defined structure and a score", "Positive", "Tinggi",
  [P + CRE],
  ["Click \"Send to approval\" with all four conditions met"],
  "The status becomes Approval and an approval task is created for an Approver of a fitting tier", ID["A"], "F15 F16 F17 F18 F19 B44", "Credit Analyst", api="34")
C("TS08-TC016", "Role access", "Only the Credit Analyst can adjust or send to approval", "Negative", "Sedang",
  [P + CRE],
  ["As sales.01 call POST /api/v1/applications/{id}/credit/limit", "As approver.t1 call POST .../credit/send-to-approval"],
  "Both answer 403", "sales.01, approver.t1", "F17 S02", "Sales Officer, Approver", api="32 34")

# ---------------------------------------------------------------- TS09 Approval tiering and decision (F19, F20)
C("TS09-TC001", "Tiering", "Amount up to 25,000,000 is Tier 1, up to 75,000,000 Tier 2, above that Tier 3", "Positive", "Tinggi",
  [P + "J1 (20,000,000), J2 (60,000,000), J3 (120,000,000) in Credit assessment; plus boundary applications of 25,000,000, 25,000,001, 75,000,000 and 75,000,001"],
  ["Send each application to approval", "Read the tier on the approval screen"],
  "20M and 25M -> Tier 1; 25,000,001 and 60M and 75M -> Tier 2; 75,000,001 and 120M -> Tier 3", "amounts in the precondition", "F19 B45", "Credit Analyst, System")
C("TS09-TC002", "Tiering", "The approval task goes to an Approver of at least the tier; if none is free it stays in the pool", "Positive", "Tinggi",
  [P + "J3 (Tier 3) sent to approval; approver.t3 is the only tier-3 Approver"],
  ["Sign in as approver.t1 and open My work", "Sign in as approver.t3 and open My work", "Set approver.t3 to inactive (useradmin) and send another Tier 3 application"],
  "approver.t1 sees no task for J3; approver.t3 sees it; with approver.t3 inactive the new task is unassigned in the pool", "approver.t1, approver.t3", "F19 B46 B68", "Approver")
C("TS09-TC003", "Tiering", "The tier is shown on the approval screen", "Positive", "Sedang",
  [P + "APP-2026-000004 (seed A4, 15,000,000) in Approval"],
  ["Open the approval page as approver.t1"],
  "\"Score and tier\" shows Tier 1 and the 15,000,000 amount", "approver.t1 / " + PW, "F19 B45", "Approver", api="30")
C("TS09-TC004", "Approval decision", "Approve moves to Offering letter review; Reject to Rejected; Return to Credit assessment", "Positive", "Tinggi",
  [P + "J1 in Approval (Tier 1); two more Tier-1 applications J9 and J10 in Approval"],
  ["As approver.t1 click \"Approve\" on J1", "On J9 enter a note and click \"Reject\"", "On J10 enter a note and click \"Return for clarification\""],
  "J1 -> Offering letter review (SKK generated); J9 -> Rejected; J10 -> Credit assessment with the note shown to the analyst", "notes", "F20 B47 B48", "Approver")
C("TS09-TC005", "Approval decision", "A note is mandatory for Reject and Return", "Negative", "Tinggi",
  [P + "J9 in Approval"],
  ["Click \"Reject\" with an empty note", "Click \"Return for clarification\" with an empty note"],
  "Both are refused with a field error; the status stays Approval", "-", "F20 B47", "Approver")
C("TS09-TC006", "Approval decision", "An Approver cannot decide an application he or she analysed or entered", "Negative", "Tinggi",
  [P + "APP-2026-000004 (seed A4) is in Approval; it was entered by sales.01 and analysed by credit.01. The seed has no user who holds the Approver role and also worked on it"],
  ["As useradmin change credit.01 to role Approver with tier 1", "Sign in as credit.01 and try to approve APP-2026-000004 (analysed by this user)", "Sign out; as useradmin restore credit.01 to Credit Analyst, then change sales.01 to Approver tier 1", "Sign in as sales.01 and try to approve APP-2026-000004 (entered by this user); restore sales.01 to Sales Officer"],
  "Both attempts are refused (\"An Approver cannot decide an application he or she analysed\" / \"...entered\"); the status stays Approval; both role changes are audited", "useradmin, credit.01, sales.01 / " + PW, "F20 F31 B47 S04", "Approver, User Administrator",
  api="36 05", note="Needs temporary role changes because the seed has no dual-role user; roles must be restored after the case.")
C("TS09-TC007", "Approval decision", "The decision, note, user and time are recorded and audited", "Positive", "Tinggi",
  [P + "TS09-TC004 done"],
  ["Open the Timeline and the Audit trail tab of J9"],
  "The timeline row reads Approval -> Rejected with user, time and the note; the audit trail has a decision entry", "-", "F20 B47 B75 B76", "Approver", api="15 16")
C("TS09-TC008", "Tiering", "An Approver of a lower tier cannot decide a higher-tier application", "Negative", "Tinggi",
  [P + "J3 (Tier 3) in Approval"],
  ["As approver.t1 call POST /api/v1/applications/{id}/approval/decision with APPROVE"],
  "The API answers 403 (needs tier 3 or higher); the status stays Approval", "approver.t1 / " + PW, "F19 F20 B46 B47", "Approver", api="36")
C("TS09-TC009", "Approval decision", "A decision is refused when the application is not in Approval", "Negative", "Sedang",
  [P + "APP-2026-000001 is Disbursed (seed A1)"],
  ["As approver.t1 call POST .../approval/decision with APPROVE on APP-2026-000001"],
  "The call is refused (invalid status); nothing changes", "approver.t1 / " + PW, "F20 B47", "Approver", api="36")
C("TS09-TC010", "Tiering", "Tier limits follow the parameters TIER1_MAX and TIER2_MAX", "Positive", "Sedang",
  [P + "Signed in as bizadmin; J1 amount 20,000,000 not yet sent to approval"],
  ["Set TIER1_MAX to 10,000,000 and save", "As credit.01 send J1 to approval"],
  "J1 becomes Tier 2 (20,000,000 > 10,000,000); restore TIER1_MAX to 25,000,000 afterwards", "TIER1_MAX 10,000,000", "F19 F30 B45 B64", "Business Administrator, Credit Analyst", api="34 52")

# ---------------------------------------------------------------- TS10 Offering letter and landing page (F21, F22)
C("TS10-TC001", "Offering letter", "After Approve the SKK is generated with name, amount, tenor, instalment, rate and validity", "Positive", "Tinggi",
  [P + "J1 approved in TS09-TC004 (Offering letter review)"],
  ["Sign in as letter.off1 and open the letters page of J1"],
  "The SKK shows applicant name, 20,000,000, tenor 24 months, instalment 941,469, rate 12 % and the validity", "letter.off1 / " + PW, "F21 B49", "Letter Officer, System")
C("TS10-TC002", "Offering letter", "Officer approval moves the review to the Team Leader; Team Leader approval issues the offer", "Positive", "Tinggi",
  [P + "J1 SKK in review"],
  ["As letter.off1 click \"Approve letter\"", "As letter.tl01 click \"Approve letter\""],
  "After the Officer the Team Leader review opens; after the Team Leader the status is Offer sent and a one-time link notification exists", "-", "F21 B49 B51", "Letter Officer, Letter Team Leader", api="38")
C("TS10-TC003", "Offering letter", "A Return needs remarks, regenerates the letter and restarts at the Officer", "Negative", "Tinggi",
  [P + "J11 SKK in review"],
  ["As letter.off1 click \"Return letter\" with empty remarks", "Enter remarks and return again"],
  "Empty remarks are refused; with remarks the SKK is generated again and the review starts at the Officer", "remarks text", "F21 B49 B48", "Letter Officer")
C("TS10-TC004", "Offering letter", "The Team Leader cannot be the same user as the Officer for the same letter", "Negative", "Tinggi",
  [P + "J11 SKK reviewed by letter.off1; useradmin has changed letter.off1 to Letter Team Leader (restore afterwards)"],
  ["As letter.off1 (now Team Leader) try to approve the same letter"],
  "Refused: \"The Team Leader must be a different user from the Officer\"", "letter.off1 / " + PW, "F21 B50 S04", "Letter Team Leader", api="38",
  note="Role change needed because the seed has no user holding both roles.")
C("TS10-TC005", "Landing page", "The link opens without sign-in and shows the offer summary with Accept and Decline", "Positive", "Tinggi",
  [P + "J1 offer issued; token taken from the Notifications tab (text /offer/<64 hex>)"],
  ["In a private browser window open http://localhost:5173/offer/<token>"],
  "Page \"Your Fleksi Aktif offer\" shows amount, tenor, instalment, annual rate, validity and the buttons \"Accept offer\" and \"Decline offer\"", "offer link of J1", "F22 B52 B04 S12", "Applicant (no sign-in)")
C("TS10-TC006", "Landing page", "Accept goes to Agreement review; Decline to Declined; the link works only once", "Positive", "Tinggi",
  [P + "Two issued offers J1 and J11"],
  ["Click \"Accept offer\" on the link of J1", "Click \"Decline offer\" on the link of J11", "Open the link of J1 again"],
  "J1 -> Agreement review; J11 -> Declined; the second visit shows \"This link is no longer valid\"", "two offer links", "F22 B52 B53", "Applicant (no sign-in)")
C("TS10-TC007", "Landing page", "An expired or used link shows the message and no data", "Negative", "Tinggi",
  [P + "The used link of J1; the link of seed APP-2026-000003 older than 7 days"],
  ["Open the used link", "Open a link with a random 64-character token"],
  "\"This link is no longer valid\" shows; no amount, name or other data is shown", "used link; random token", "F22 B52 S12", "Applicant (no sign-in)")
C("TS10-TC008", "Landing page", "A link not used within 7 days sets the application to Expired", "Positive", "Tinggi",
  [P + "Seed APP-2026-000003 (A3) is Offer sent; its offer was issued more than 7 days before the database was seeded"],
  ["Sign in as bizadmin", "Call POST /api/v1/admin/jobs/daily", "Open APP-2026-000003 as monitor.01"],
  "The job reports one expired offer; APP-2026-000003 is Expired with a timeline row", "bizadmin / " + PW, "F22 B53", "Business Administrator, System", api="64")
C("TS10-TC009", "Landing page", "The Decline reason is optional", "Positive", "Rendah",
  [P + "An issued offer J12"],
  ["Enter \"Rate is too high\" in the optional reason and click \"Decline offer\""],
  "Status Declined; the reason is stored and shown in the timeline", "-", "F22 B53", "Applicant (no sign-in)", api="40")
C("TS10-TC010", "Landing page", "Offer data is shown per link only; a guessed token shows nothing", "Negative", "Sedang",
  [P + "None"],
  ["Call GET /api/v1/offers/0000000000000000000000000000000000000000000000000000000000000000"],
  "The API answers an error without any application data and without revealing whether the token ever existed", "all-zero token", "F22 S12", "Applicant (no sign-in)", api="39")
C("TS10-TC011", "Offering letter", "Roles other than Letter Officer and Team Leader cannot review letters", "Negative", "Sedang",
  [P + "J11 SKK in review"],
  ["As credit.01 call POST /api/v1/letters/{id}/review with APPROVE"],
  "The API answers 403", "credit.01 / " + PW, "F21 S02", "Credit Analyst", api="38")

# ---------------------------------------------------------------- TS11 Credit agreement and insurance letter (F23, F24)
C("TS11-TC001", "Credit agreement", "After acceptance the PK is generated automatically from the application and the accepted offer", "Positive", "Tinggi",
  [P + "J1 accepted in TS10-TC006 (Agreement review)"],
  ["As letter.off1 open the letters page of J1"],
  "A PK exists with applicant name, 20,000,000, 24 months, instalment and rate equal to the accepted offer", "letter.off1 / " + PW, "F23 B53 B54", "Letter Officer, System", api="37")
C("TS11-TC002", "Credit agreement", "Officer then Team Leader approve; the Team Leader must be a different user", "Positive", "Tinggi",
  [P + "J1 PK in review"],
  ["As letter.off1 click \"Approve letter\"", "As letter.tl01 click \"Approve letter\"", "Try the same with the same user in both roles (see TS10-TC004)"],
  "Both approvals are stored in order; the same user cannot do both", "-", "F23 B50 B54", "Letter Officer, Letter Team Leader", api="38")
C("TS11-TC003", "Credit agreement", "Team Leader approval sets status Pre-disbursement", "Positive", "Tinggi",
  [P + "J1 PK approved by the Officer"],
  ["As letter.tl01 click \"Approve letter\"", "Open the application detail"],
  "Status Pre-disbursement; a Disbursement task is created for disb.0001", "letter.tl01 / " + PW, "F23 B53 B54", "Letter Team Leader", api="38")
C("TS11-TC004", "Insurance letter", "The insurance order letter is generated with the PK and shows insured amount and tenor", "Positive", "Tinggi",
  [P + "J1 in Agreement review"],
  ["Open the letters page of J1 as letter.off1"],
  "An insurance order letter exists with insured amount 20,000,000 and tenor 24 months; it has no separate approval step", "-", "F24 B55 B53", "Letter Officer, System", api="37")
C("TS11-TC005", "Insurance letter", "It is visible to the PK reviewers and the Disbursement Officer", "Positive", "Sedang",
  [P + "J1 PK and insurance letter generated"],
  ["Open the letters page as letter.off1, letter.tl01", "Open the disbursement page as disb.0001"],
  "The insurance letter is visible to all three; credit.01 does not see the letters page", "three users", "F24 B55", "Letter Officer, Disbursement Officer", api="37 41")
C("TS11-TC006", "Credit agreement", "The PK is generated once only", "Negative", "Sedang",
  [P + "J1 PK already generated"],
  ["Call POST /api/v1/offers/{token}/answer again with ACCEPT", "Count the PK letters of J1"],
  "The second answer is refused (link used); still exactly one PK and one insurance letter exist", "used token", "F23 F24 NF12", "Applicant (no sign-in)", api="40 37")
C("TS11-TC007", "Credit agreement", "Return of the PK needs remarks and restarts the review at the Officer", "Negative", "Sedang",
  [P + "J13 PK in review"],
  ["As letter.off1 return the PK with empty remarks", "Return it with remarks"],
  "Empty remarks are refused; with remarks the PK is regenerated and returns to the Officer step", "remarks text", "F23 B54 B49", "Letter Officer", api="38")

# ---------------------------------------------------------------- TS12 Pre-disbursement, disbursement, notification (F25, F26, F27)
C("TS12-TC001", "Pre-disbursement", "Checklist items come from parameters and each tick records user and time", "Positive", "Tinggi",
  [P + "APP-2026-000002 (seed A2) in Pre-disbursement"],
  ["Sign in as disb.0001 and open the disbursement page", "Tick the first checklist item"],
  "Five items are listed (default); after the tick the item shows disb.0001 and the time", "disb.0001 / " + PW, "F25 B56", "Disbursement Officer")
C("TS12-TC002", "Pre-disbursement", "The four requirements show Met or Not met; Disburse is disabled while any is Not met", "Negative", "Tinggi",
  [P + "APP-2026-000002 with 2 of 5 checklist items ticked"],
  ["Read the \"Requirements\" card", "Look at the Disburse button"],
  "COP complete shows Not met; Disburse is disabled; after ticking all five the four requirements show Met and Disburse is enabled", "-", "F25 B57", "Disbursement Officer", api="41")
C("TS12-TC003", "Disbursement", "Disburse creates a loan account number and a CEMTEX file record in one transaction", "Positive", "Tinggi",
  [P + "APP-2026-000002 with all requirements Met"],
  ["Click Disburse", "Read the \"Disbursed\" card", "Open the Notifications tab"],
  "Status Disbursed; a loan account number and a CEMTEX file record show; a disbursement notification exists", "disb.0001 / " + PW, "F26 B58 B60", "Disbursement Officer", api="43")
C("TS12-TC004", "Disbursement", "If one step fails nothing is stored and the status is unchanged", "Negative", "Tinggi",
  [P + "Application " + "P-CB" + " (national ID " + ID["CB"] + ", core banking fails) and P-CEM (" + ID["CEM"] + ", CEMTEX fails) in Pre-disbursement with all requirements Met"],
  ["Click Disburse on P-CB", "Click Disburse on P-CEM"],
  "Both attempts show an error with a reference id; both applications stay in Pre-disbursement; no loan account, file record or notification exists", ID["CB"] + "; " + ID["CEM"], "F26 B58 NF05 N10", "Disbursement Officer", api="43")
C("TS12-TC005", "Disbursement", "A second Disburse on the same application is refused", "Negative", "Tinggi",
  [P + "APP-2026-000001 (seed A1) already Disbursed"],
  ["Call POST /api/v1/applications/{id}/disbursement as disb.0001"],
  "Refused; the loan account number is unchanged", "disb.0001 / " + PW, "F26 B59 NF12", "Disbursement Officer", api="43")
C("TS12-TC006", "Notification", "A notification entry exists for each of the three events", "Positive", "Tinggi",
  [P + "J1 disbursed through the full journey"],
  ["Open the application detail and the Notifications tab"],
  "Three entries: offer issued, offer accepted, disbursement; each with channel, time and text", "-", "F27 B51 B60", "Disbursement Officer, System", api="44")
C("TS12-TC007", "Notification", "The notification log can be read on the application detail", "Positive", "Sedang",
  [P + "APP-2026-000001 (seed A1)"],
  ["Sign in as monitor.01 and open APP-2026-000001 from Search", "Select the tab \"Notifications\""],
  "Entries with channel, time and text show; the offer text carries the one-time token only and no national ID", "monitor.01 / " + PW, "F27 B60 B78", "Monitoring User", api="44")
C("TS12-TC008", "Pre-disbursement", "The checklist can be changed only by the Business Administrator and a change applies to new applications", "Positive", "Sedang",
  [P + "Signed in as bizadmin"],
  ["Open Parameters and \"Pre-disbursement checklist items\"", "Add the item \"Customer signed the agreement\" and save", "Open the disbursement page of a new application"],
  "The new item shows for new applications; applications already past this stage keep their list", "bizadmin / " + PW, "F25 F30 B56", "Business Administrator", api="56")
C("TS12-TC009", "Pre-disbursement", "Only the Disbursement Officer can tick items or disburse", "Negative", "Sedang",
  [P + "APP-2026-000002 in Pre-disbursement"],
  ["As sales.01 call PUT .../disbursement/cop/1", "As credit.01 call POST .../disbursement"],
  "Both answer 403", "sales.01, credit.01", "F25 F26 S02", "Sales Officer, Credit Analyst", api="42 43")
C("TS12-TC010", "Disbursement", "Disburse is refused when the offer was not accepted or the PK is not approved", "Negative", "Tinggi",
  [P + "APP-2026-000003 (seed A3) is Offer sent, not in Pre-disbursement"],
  ["As disb.0001 call POST .../disbursement on APP-2026-000003"],
  "Refused (invalid status or requirements not met); no loan account is created", "disb.0001 / " + PW, "F26 B57", "Disbursement Officer", api="43")
