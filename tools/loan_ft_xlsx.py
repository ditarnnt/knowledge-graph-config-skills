#!/usr/bin/env python3
"""Builds the Loan functional test script (stage 6) from Template_Functional_Test_Script.xlsx.

Method: the template package is copied part by part; styles.xml, theme and the style ids of the template are kept.
Sheet 'Ringkasan' and sheet 'Skenario Pengujian' are rewritten with inline strings (openpyxl is not available).
The hidden 'Skenario Pengujian - old' sheet, shared strings and calcChain of the template are not carried over.
All Status cells stay 'Belum Dijalankan': nothing has been executed. Plain ASCII in this script.
"""
import math
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

from loan_ft.build_cases import ordered, check, SCEN  # noqa: E402

TEMPLATE = ROOT / "knowledge/templates/Template_Functional_Test_Script.xlsx"
OUT = ROOT / "knowledge/generated/loan/unit-review/04_Functional_Test_Script_Retail_Credit_Loan_Application.xlsx"
PROJECT = "Retail Credit Loan Application (Fleksi Aktif)"
STATUS = "Belum Dijalankan"

HEADER = ["No", "ID Test Scenario", "Test Scenario Desc", "ID Test Case", "Modul/Fitur", "Test Case Desc", "Type", "Prioritas",
          "Prakondisi", "Langkah Pengujian", "Hasil yang Diharapkan", "Data Pengujian", "Status", "Diuji Oleh", "Hasil Aktual",
          "Catatan", "Tanggal Pengujian", "Bug ID", "Note Dev", "Ref FSD (function / rule)", "Ref TSD (API)", "User Role"]
WIDTH = [7, 12.4, 22, 14.3, 18, 40, 10.7, 10.7, 42, 52, 52, 36, 18, 16, 28, 26, 16, 12, 44, 30, 22, 24]


def col(n):
    s = ""
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def esc(t):
    t = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", str(t))
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def s_cell(ref, text, style):
    if text is None or text == "":
        return '<c r="%s" s="%d"/>' % (ref, style)
    return '<c r="%s" s="%d" t="inlineStr"><is><t xml:space="preserve">%s</t></is></c>' % (ref, style, esc(text))


def n_cell(ref, value, style):
    return '<c r="%s" s="%d"><v>%s</v></c>' % (ref, style, value)


def f_cell(ref, formula, cached, style):
    return '<c r="%s" s="%d"><f>%s</f><v>%s</v></c>' % (ref, style, esc(formula), cached)


def row_height(values):
    lines = 1
    for v, w in values:
        if not v:
            continue
        per = max(4, int(w * 0.95))
        n = sum(max(1, math.ceil(len(line) / per)) for line in str(v).split("\n"))
        lines = max(lines, n)
    return min(409, round(lines * 14.6 + 6, 2))


# --------------------------------------------------------------------------------------------- sheet 2
def sheet_cases(cases):
    rows = []
    hdr = "".join(s_cell("%s1" % col(i + 1), h, 9 if h == "Data Pengujian" else 7) for i, h in enumerate(HEADER))
    rows.append('<row r="1" ht="30" customHeight="1">%s</row>' % hdr)
    for i, c in enumerate(cases):
        r = i + 2
        vals = [i + 1, c["tc"][:4], SCEN[c["tc"][:4]], c["tc"], c["module"], c["desc"], c["type"], c["prio"], c["pre"], c["steps"],
                c["exp"], c["data"], STATUS, "", "", "", "", "", c["note"], c["fsd"], c["api"], c["role"]]
        cells = []
        for j, v in enumerate(vals):
            ref = "%s%d" % (col(j + 1), r)
            letter = col(j + 1)
            if j == 0:
                cells.append(n_cell(ref, v, 59))
                continue
            style = 27
            if letter in ("B", "C"):
                style = 60
            elif letter == "J":
                style = 26
            elif letter == "L":
                style = 62
            cells.append(s_cell(ref, v, style))
        h = row_height([(vals[k], WIDTH[k]) for k in (5, 8, 9, 10, 11, 18, 19, 20, 21)])
        rows.append('<row r="%d" ht="%s" customHeight="1">%s</row>' % (r, h, "".join(cells)))
    last = len(cases) + 1
    cols = "".join('<col min="%d" max="%d" width="%s" customWidth="1"/>' % (i + 1, i + 1, w) for i, w in enumerate(WIDTH))
    xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<dimension ref="A1:V%d"/>'
        '<sheetViews><sheetView workbookViewId="0"><pane xSplit="4" ySplit="1" topLeftCell="E2" activePane="bottomRight" state="frozen"/>'
        '<selection pane="topRight" activeCell="E1" sqref="E1"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>'
        '<selection pane="bottomRight" activeCell="E2" sqref="E2"/></sheetView></sheetViews>'
        '<sheetFormatPr defaultColWidth="12.5703125" defaultRowHeight="15" customHeight="1"/>'
        '<cols>%s</cols><sheetData>%s</sheetData>'
        '<autoFilter ref="A1:V%d"/>'
        '<dataValidations count="3">'
        '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="G2:G925"><formula1>"Positive,Negative"</formula1></dataValidation>'
        '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="H2:H925"><formula1>"Tinggi,Sedang,Rendah"</formula1></dataValidation>'
        '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="M2:M925"><formula1>"Belum Dijalankan,Success,Failed,Fixing,Dihilangkan"</formula1></dataValidation>'
        '</dataValidations>'
        '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0" footer="0"/><pageSetup orientation="landscape"/>'
        '</worksheet>' % (last, cols, "".join(rows), last)
    )
    return xml


# --------------------------------------------------------------------------------------------- sheet 1
PREP = [
    ("J1", "Clean journey application: national ID 3171010150178000 (all checks Clear, score 780, band A), amount 20,000,000, tenor 24, income 14,000,000, obligations 1,000,000 -> Tier 1. Created by sales.01 (sales.02 in TS18-TC001)."),
    ("J2 / J3", "Same as J1 with amount 60,000,000 / tenor 36 / income 20,000,000 (Tier 2) and amount 120,000,000 / tenor 48 / income 45,000,000 (Tier 3)."),
    ("J4 / J5", "J4: national ID 3171010150270000 (Clear, score 700). J5: any clean national ID; used where one verification is Inconclusive. Both in Verification."),
    ("J6 / J7", "J6: income 2,500,000 (TOB income criterion fails). J7: income 3,000,000, obligations 1,500,000 (maximum instalment below 0 -> limit 0)."),
    ("J8", "National ID 3171010150870070: scoring Error on the first call, score 700 after one retry."),
    ("J9 - J13", "Clean applications driven to Approval (J9, J10), Offering letter review (J11), Offer sent (J12) and Agreement review (J13) through the UI."),
    ("P-RET, P-DUKE, P-DUKT, P-HIT, P-AML1, P-AML2, P-CB, P-CEM, R2", "Prepared applications. P-RET: Submitted, to be returned. P-DUKE 3171010150570094 and P-DUKT 3171010150670074: Dukcapil persistent / transient Error. P-HIT 3171010150365081: DHN Hit. P-AML1 / P-AML2 3171010150470088: AML Hit. P-CB 3171010150970010 / P-CEM 3171010151070020: core banking / CEMTEX fails at disbursement. R2: a second Rejected application."),
]
RULES_TXT = [
    "Mock outcome rules (ASM-045): last two digits of the 16-digit national ID. Units digit 1 DHN, 2 Central dedup, 3 ICR internal, 4 Dukcapil, 5 NPWP, 6 SLIK dedup, 7 SLIK rules, 8 AML, 9 ICR external; tens digit 8 = Hit, 9 = persistent Error, 7 = transient Error (first call Error, first retry Clear).",
    "Tail 90 / 70 = scoring persistent / transient Error; tail 10 = core banking fails; tail 20 = CEMTEX fails. Score = the three digits before the last two (A >= 750, B 600-749, C 450-599, D < 450). Anything else is Clear.",
    "All 21 demo users use the demo password in the README (section 4). Seed applications APP-2026-000001..000010 = A1..A10 (README). Every external system is a mock adapter.",
]


FINDINGS = [
    ("RF-042", "Low", "Parameters page shows the change time but not the user (FSD TS15-TC002 says \"by <user>\"). Open question OQ-038."),
    ("RF-043", "Low", "Search shows the pager text \"1-N of N\"; the FSD says \"N applications match\" (TS17-TC001). Open question OQ-038."),
    ("RF-044", "Medium", "User Administrator has a Search menu item and route in the UI but the API refuses the call (TS01-TC006, TS17-TC014)."),
    ("RF-045", "Low", "No cross-parameter check (TS15-TC010 expected to fail until OQ-039 is decided)."),
    ("RF-046", "Medium", "Cases that need shifted time or a large data set: TS10-TC008, TS14-TC004, TS15-TC008, TS17-TC013 (OQ-040)."),
    ("RF-047", "Low", "Cases that need a temporary role change: TS09-TC006, TS10-TC004, TS16-TC008."),
    ("RF-048", "Info", "The script is not executed; every Status is Belum Dijalankan."),
]


def sheet_summary(n):
    def rowx(r, cells, ht=14.25):
        return '<row r="%d" ht="%s" customHeight="1">%s</row>' % (r, ht, "".join(cells))

    rows = []
    rows.append(rowx(1, [s_cell("A1", "Ringkasan Skenario - %s" % PROJECT, 1)]))
    rows.append(rowx(3, [s_cell("F3", "Status", 4), s_cell("G3", "Count", 5), s_cell("H3", "Persentase", 5)]))
    names = ["Belum Dijalankan", "Success", "Failed", "Fixing"]
    for k, nm in enumerate(names):
        r = 4 + k
        cached = n if nm == STATUS else 0
        pct = 1 if nm == STATUS else 0
        rows.append(rowx(r, [s_cell("F%d" % r, nm, 6),
                             f_cell("G%d" % r, "COUNTIFS('Skenario Pengujian'!M:M,F%d)" % r, cached, 8),
                             f_cell("H%d" % r, "G%d/G8*100%%" % r, pct, 11)]))
    rows.append(rowx(8, [s_cell("F8", "TOTALS", 20), f_cell("G8", "SUM(G4:G7)", n, 22), s_cell("H8", "", 23)]))
    rows.append(rowx(12, [s_cell("F12", "Tester", 4), s_cell("G12", "Skenario", 28)]))
    rows.append(rowx(13, [s_cell("F13", "Belum ditentukan", 6), f_cell("G13", "COUNTIFS('Skenario Pengujian'!N:N,F13)", 0, 8)]))
    rows.append(rowx(14, [s_cell("A14", "Total Test Case", 3), f_cell("B14", "COUNT('Skenario Pengujian'!A2:A925)", n, 3),
                          s_cell("F14", "", 6), s_cell("G14", "", 8)]))
    rows.append(rowx(15, [s_cell("F15", "", 6), s_cell("G15", "", 8)]))
    rows.append(rowx(16, [s_cell("F16", "", 6), s_cell("G16", "", 8)]))
    rows.append(rowx(17, [s_cell("F17", "TOTALS", 20), f_cell("G17", "SUM(G13:G16)", 0, 22)]))
    rows.append(rowx(21, [s_cell("A21", "Link FSD", 58), s_cell("B21", "01_FSD_Retail_Credit_Loan_Application.docx (section 4 acceptance criteria and pre-assigned test case ids, section 8 test plan)", 58)]))
    rows.append(rowx(22, [s_cell("A22", "Link API Detail Specification", 58), s_cell("B22", "02_TSD_Retail_Credit_Loan_Application.docx (API specification API-01..API-64)", 58)]))
    notes = [
        "Version 1.0 - Approved (gate G6, user approval). This version approves the cases, not any test result.",
        "Not executed. All %d cases are Belum Dijalankan; Hasil Aktual, Catatan, Tanggal Pengujian, Bug ID and Diuji Oleh are empty until a tester runs the case." % n,
        "Run on a freshly seeded database (npm run db:reset), API http://localhost:4000, UI http://localhost:5173. Status values follow the template list: Belum Dijalankan, Success, Failed, Fixing, Dihilangkan.",
        "Note Dev lists developer tests of stage 5 (UT/IT/CT) on the same function. They are a hint for the tester and are not a result of this script.",
    ]
    r = 24
    for t in notes:
        rows.append(rowx(r, [s_cell("A%d" % r, t, 58)]))
        r += 1
    r += 1
    rows.append(rowx(r, [s_cell("A%d" % r, "Test data", 3)]))
    r += 1
    for t in RULES_TXT:
        rows.append(rowx(r, [s_cell("A%d" % r, t, 58)]))
        r += 1
    r += 1
    rows.append(rowx(r, [s_cell("A%d" % r, "Prepared test applications (used in Prakondisi)", 3)]))
    r += 1
    for k, t in PREP:
        rows.append(rowx(r, [s_cell("A%d" % r, k, 58), s_cell("F%d" % r, t, 58)]))
        r += 1
    r += 1
    rows.append(rowx(r, [s_cell("A%d" % r, "Review findings that affect execution (see RTM, sheet Review Findings)", 3)]))
    r += 1
    for rid, sev, t in FINDINGS:
        rows.append(rowx(r, [s_cell("A%d" % r, rid, 58), s_cell("B%d" % r, sev, 58), s_cell("F%d" % r, t, 58)]))
        r += 1
    last = r - 1
    xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<dimension ref="A1:H%d"/>'
        '<sheetViews><sheetView tabSelected="1" workbookViewId="0"><selection activeCell="A1" sqref="A1"/></sheetView></sheetViews>'
        '<sheetFormatPr defaultColWidth="12.5703125" defaultRowHeight="15" customHeight="1"/>'
        '<cols><col min="1" max="2" width="20.7109375" customWidth="1"/><col min="3" max="5" width="8.5703125" customWidth="1"/>'
        '<col min="6" max="6" width="24" customWidth="1"/><col min="7" max="7" width="10.85546875" customWidth="1"/>'
        '<col min="8" max="8" width="13.85546875" customWidth="1"/></cols>'
        '<sheetData>%s</sheetData>'
        '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0" footer="0"/><pageSetup orientation="landscape"/>'
        '</worksheet>' % (last, "".join(rows))
    )
    return xml


# --------------------------------------------------------------------------------------------- package
WORKBOOK = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
    '<workbookPr/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="16000" activeTab="0"/></bookViews>'
    '<sheets><sheet name="Ringkasan" sheetId="1" r:id="rId1"/><sheet name="Skenario Pengujian" sheetId="2" r:id="rId2"/></sheets>'
    '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">\'Skenario Pengujian\'!$A$1:$V$%d</definedName></definedNames>'
    '<calcPr calcId="191028" fullCalcOnLoad="1"/></workbook>'
)
WB_RELS = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>'
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>'
    '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
    '</Relationships>'
)
CONTENT_TYPES = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    '<Default Extension="xml" ContentType="application/xml"/>'
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
    '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
    '<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>'
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
    '</Types>'
)
CORE = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" '
    'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
    '<dc:title>Functional Test Script - %s</dc:title><dc:creator>IBM Bob SDLC POC</dc:creator>'
    '<cp:lastModifiedBy>IBM Bob SDLC POC</cp:lastModifiedBy>'
    '<dcterms:created xsi:type="dcterms:W3CDTF">2026-11-10T00:00:00Z</dcterms:created>'
    '<dcterms:modified xsi:type="dcterms:W3CDTF">2026-11-10T00:00:00Z</dcterms:modified></cp:coreProperties>'
)


def main():
    probs = check()
    if probs:
        print("coverage problems:", probs)
        sys.exit(1)
    cases = ordered()
    n = len(cases)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(TEMPLATE) as zin, zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as zout:
        zout.writestr("[Content_Types].xml", CONTENT_TYPES)
        zout.writestr("_rels/.rels", zin.read("_rels/.rels"))
        zout.writestr("xl/workbook.xml", WORKBOOK % (n + 1))
        zout.writestr("xl/_rels/workbook.xml.rels", WB_RELS)
        zout.writestr("xl/worksheets/sheet1.xml", sheet_summary(n))
        zout.writestr("xl/worksheets/sheet2.xml", sheet_cases(cases))
        zout.writestr("xl/styles.xml", zin.read("xl/styles.xml"))
        zout.writestr("xl/theme/theme1.xml", zin.read("xl/theme/theme1.xml"))
        zout.writestr("docProps/core.xml", CORE % PROJECT)
        zout.writestr("docProps/app.xml", zin.read("docProps/app.xml"))
    print("written", OUT.relative_to(ROOT), n, "cases")


if __name__ == "__main__":
    main()
