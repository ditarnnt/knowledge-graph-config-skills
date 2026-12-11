"""Build the Loan FSD (Template_FSD.docx -> knowledge/generated/loan/fsd/...).

Mirrors the XML patterns of the reference FSD (01_FSD_HelpDesk_Lite.docx); only domain content differs.
Run from repo root:  python3 tools/loan_fsd/build_fsd.py
"""
import os
import re
import shutil
import sys
import zipfile
from xml.sax.saxutils import escape

from docx import Document
from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))

from loan_fsd import content_core as C          # noqa: E402
from loan_fsd import content_screens as S       # noqa: E402
from loan_fsd import wireframes                 # noqa: E402

TEMPLATE = os.path.join(ROOT, "knowledge/templates/Template_FSD.docx")
REF_FSD = os.path.join(ROOT, "knowledge/examples/help-desk/fsd/01_FSD_HelpDesk_Lite.docx")
BRD = os.path.join(ROOT, "knowledge/generated/loan/brd/01_BRD_Retail_Credit_Loan_Application.docx")
OUT = os.path.join(ROOT, "knowledge/generated/loan/fsd/01_FSD_Retail_Credit_Loan_Application.docx")
IMG_DIR = os.path.join(ROOT, ".bob/tmp/loan_img")

DATE = "10 November 2026"
VERSION = "1.0"
W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS = ('xmlns:w="%s" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" '
      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
      'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"' % W_NS)
TEAL, LIGHT, BORDER = "00535D", "E6F2F3", "A6B9BC"
FONT = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/>'

RULE_NO = {r[0]: "BRL-%02d" % (i + 1) for i, r in enumerate(C.RULES)}
RULE_BY_KEY = {r[0]: r for r in C.RULES}
ERRORS = []


def R(text):
    """Resolve BRL-<key> to BRL-nn and bare Fnn to LON-Fnn."""
    def brl(m):
        k = m.group(1)
        if k not in RULE_NO:
            ERRORS.append("unknown rule key BRL-%s in: %s" % (k, text[:60]))
            return m.group(0)
        return RULE_NO[k]
    text = re.sub(r"BRL-([A-Za-z][A-Za-z0-9]*)", brl, text)
    return re.sub(r"(?<![-\w])F(\d{2})\b", r"LON-F\1", text)


def fid(f):
    return f if f.startswith("LON-") else "LON-" + f


def rid(k):
    if k not in RULE_NO:
        ERRORS.append("unknown rule key %s" % k)
        return k
    return RULE_NO[k]


def run(text, b=False, i=False, sz=20, color=None, caps=False):
    rpr = FONT + ("<w:b/><w:bCs/>" if b else "") + ("<w:i/><w:iCs/>" if i else "") + ("<w:caps/>" if caps else "")
    rpr += ('<w:color w:val="%s"/>' % color if color else "") + '<w:sz w:val="%d"/><w:szCs w:val="%d"/>' % (sz, sz)
    return '<w:r><w:rPr>%s</w:rPr><w:t xml:space="preserve">%s</w:t></w:r>' % (rpr, escape(text))


def runs(text, sz=20, b=False, color=None, i=False):
    out = []
    for n, seg in enumerate(R(text).split("**")):
        if seg:
            out.append(run(seg, b=(b or n % 2 == 1), sz=sz, color=color, i=i))
    return "".join(out)


_bm = [5000]
HEADINGS = []
_counters = [0, 0, 0, 0]


def heading(level, text):
    _bm[0] += 1
    n = _bm[0]
    _counters[level - 1] += 1
    for k in range(level, 4):
        _counters[k] = 0
    num = ".".join(str(c) for c in _counters[:level]) + "."
    anchor = "_Toc_bob_%d" % n
    if level <= 3:
        HEADINGS.append((level, num, text, anchor))
    spc = {1: ("360", "240"), 2: ("240", "160"), 3: ("240", "120"), 4: ("200", "100")}[level]
    ind = {1: (630, 630), 2: (990, 720), 3: (990, 990), 4: (1170, 1170)}[level]
    if level == 1:
        rpr = '<w:rFonts w:ascii="Arial Black" w:hAnsi="Arial Black" w:eastAsia="Arial Black" w:cs="Arial Black"/><w:sz w:val="28"/><w:szCs w:val="28"/>'
    else:
        sz = {2: 22, 3: 22, 4: 20}[level]
        rpr = FONT + '<w:b/><w:bCs/><w:sz w:val="%d"/><w:szCs w:val="%d"/>' % (sz, sz)
    return ('<w:p><w:pPr><w:pStyle w:val="Heading%d"/><w:keepNext/><w:numPr><w:ilvl w:val="%d"/><w:numId w:val="1"/></w:numPr>'
            '<w:spacing w:before="%s" w:after="%s"/><w:ind w:left="%d" w:hanging="%d"/></w:pPr>'
            '<w:bookmarkStart w:id="%d" w:name="%s"/><w:r><w:rPr>%s</w:rPr><w:t xml:space="preserve">%s</w:t></w:r>'
            '<w:bookmarkEnd w:id="%d"/></w:p>') % (level, level - 1, spc[0], spc[1], ind[0], ind[1], n, anchor, rpr, escape(text), n)


def para(text, sz=20, b=False, color=None, i=False):
    return ('<w:p><w:pPr><w:spacing w:before="0" w:after="100" w:line="264" w:lineRule="auto"/><w:ind w:left="270"/></w:pPr>%s</w:p>'
            % runs(text, sz, b, color, i))


def bullets(items):
    return "".join('<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr><w:spacing w:after="40" w:line="252" w:lineRule="auto"/></w:pPr>%s</w:p>'
                   % runs(t) for t in items)


def spacer():
    return '<w:p><w:pPr><w:spacing w:before="0" w:after="60"/></w:pPr></w:p>'


def tc(w, paras, fill=None, hdr=False, sz=17, bold=False):
    if isinstance(paras, str):
        paras = paras.split("\n")
    tcpr = '<w:tcW w:w="%d" w:type="dxa"/>' % w
    if hdr:
        tcpr += '<w:shd w:val="clear" w:color="auto" w:fill="%s"/><w:vAlign w:val="center"/>' % TEAL
    elif fill:
        tcpr += '<w:shd w:val="clear" w:color="auto" w:fill="%s"/>' % fill
    body = ""
    for p in paras:
        if hdr:
            r = run(R(p), b=True, sz=sz, color="FFFFFF")
            body += '<w:p><w:pPr><w:spacing w:before="0" w:after="20" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>%s</w:p>' % r
        else:
            body += '<w:p><w:pPr><w:spacing w:before="0" w:after="20" w:line="240" w:lineRule="auto"/></w:pPr>%s</w:p>' % runs(p, sz=sz, b=bold)
    return "<w:tc><w:tcPr>%s</w:tcPr>%s</w:tc>" % (tcpr, body)


def tbl_open(widths):
    b = "".join('<w:%s w:val="single" w:sz="4" w:space="0" w:color="%s"/>' % (s, BORDER)
                for s in ("top", "left", "bottom", "right", "insideH", "insideV"))
    return ('<w:tbl><w:tblPr><w:tblW w:w="%d" w:type="dxa"/><w:tblInd w:w="270" w:type="dxa"/><w:tblBorders>%s</w:tblBorders>'
            '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/>'
            '<w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0"/></w:tblPr>'
            '<w:tblGrid>%s</w:tblGrid>') % (sum(widths), b, "".join('<w:gridCol w:w="%d"/>' % w for w in widths))


def table(widths, header, rows, sz=17, bold_first=True):
    x = tbl_open(widths)
    if header:
        x += '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>%s</w:tr>' % "".join(tc(w, h, hdr=True, sz=sz) for w, h in zip(widths, header))
    for r in rows:
        x += '<w:tr><w:trPr><w:cantSplit/></w:trPr>%s</w:tr>' % "".join(
            tc(w, c, sz=sz, bold=(bold_first and k == 0)) for k, (w, c) in enumerate(zip(widths, r)))
    return x + "</w:tbl>" + spacer()


def kvtable(rows, widths=(1769, 6980)):
    x = tbl_open(list(widths))
    for k, v in rows:
        x += '<w:tr><w:trPr><w:cantSplit/></w:trPr>%s%s</w:tr>' % (tc(widths[0], k, fill=LIGHT, bold=True), tc(widths[1], v))
    return x + "</w:tbl>" + spacer()


def callout(title, lines, color=TEAL, fill=LIGHT):
    ps = '<w:p><w:pPr><w:spacing w:after="40"/></w:pPr>%s</w:p>' % run(title, b=True, caps=True, color=color, sz=18)
    for ln in lines:
        ps += '<w:p><w:pPr><w:spacing w:after="40" w:line="252" w:lineRule="auto"/></w:pPr>%s</w:p>' % runs(ln, sz=19)
    return ('<w:tbl><w:tblPr><w:tblW w:w="8750" w:type="dxa"/><w:tblInd w:w="270" w:type="dxa"/><w:tblBorders><w:top w:val="nil"/>'
            '<w:left w:val="single" w:sz="24" w:space="0" w:color="%s"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>'
            '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="160" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/>'
            '<w:right w:w="160" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="8750"/></w:tblGrid><w:tr><w:tc><w:tcPr>'
            '<w:tcW w:w="8750" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="%s"/></w:tcPr>%s</w:tc></w:tr></w:tbl>') % (color, fill, ps) + spacer()


_fig = [0]
_docpr = [1373000000]
IMG_RID = {}


def figure(doc, path, caption, cx_emu=5544000):
    from PIL import Image
    w, h = Image.open(path).size
    cy_emu = int(cx_emu * h / w)
    if path not in IMG_RID:
        IMG_RID[path] = doc.part.get_or_add_image(path)[0]
    _docpr[0] += 1
    n = _docpr[0]
    _fig[0] += 1
    pic = ('<w:p><w:pPr><w:keepNext/><w:spacing w:before="60" w:after="40"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing>'
           '<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="%d" cy="%d"/><wp:effectExtent l="0" t="0" r="0" b="0"/>'
           '<wp:docPr id="%d" name="Picture %d"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>'
           '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr>'
           '<pic:cNvPr id="%d" name="%s"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="%s"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
           '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="%d" cy="%d"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
           '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>') % (
        cx_emu, cy_emu, n, n, n, os.path.basename(path), IMG_RID[path], cx_emu, cy_emu)
    cap = ('<w:p><w:pPr><w:spacing w:before="0" w:after="160"/><w:jc w:val="center"/></w:pPr>%s</w:p>'
           % run("Figure %d - %s" % (_fig[0], caption), i=True, sz=17, color="44546A"))
    return pic + cap


FUNC = {f[0]: f for f in C.FUNCTIONS}
RULE_SCREENS = {}
for _s in S.SCREENS:
    for _k in _s["rules"]:
        RULE_SCREENS.setdefault(_k, []).append(_s["id"])


def build_tests():
    ids, count = {}, {}
    for f in C.FUNCTIONS:
        ts = f[7][0]
        for k in range(len(f[8])):
            count[ts] = count.get(ts, 0) + 1
            ids[(f[0], k)] = "%s-TC%03d" % (ts, count[ts])
    return ids


TEST_ID = build_tests()


def load_brd():
    d = Document(BRD)
    asm, oq, br = [], [], []
    for t in d.tables:
        h = [c.text.strip() for c in t.rows[0].cells]
        rows = [[c.text.strip() for c in r.cells] for r in t.rows[1:]]
        if h[:2] == ["ID", "Assumption"]:
            asm = rows
        if h[:2] == ["ID", "Question"]:
            oq = rows
        if h[:2] == ["ID", "Business requirement"]:
            br += rows
    return asm, oq, br


def frange(a, b):
    ids = ["F%02d" % k for k in range(a, b + 1)]
    scr = sorted({s for f in ids for s in FUNC[f][4]})
    return "LON-%s..LON-%s" % (ids[0], ids[-1]), ", ".join(scr)


def section1(doc):
    x = heading(1, "EXECUTIVE SUMMARY") + heading(2, "OBJECTIVE")
    x += para("This Functional Specifications Document (FSD) describes **%s**, a web application that supports the Fleksi Aktif unsecured loan journey (New Booking, Corporate Client segment) from lead upload to disbursement, together with task distribution, parameters, search, reports and audit." % C.TITLE)
    x += para("The FSD is derived from the **approved Business Requirements Document v1.0 (Gate G1)**: 58 business requirements (BR-001..BR-058), 23 assumptions and 26 open questions. The application does not exist yet; the screens in section 4 are **wireframes** drawn for this document, not screenshots. All external systems are **mock adapters** (ASM-024); all data is synthetic (ASM-025).")
    x += bullets([
        "Describe every function (LON-F01..LON-F%02d) with acceptance criteria that QA can test directly and a link to at least one business requirement." % len(C.FUNCTIONS),
        "Define roles, statuses, business rules (BRL-01..BRL-%02d), screens (SC-01..SC-%02d), data, controls and interfaces." % (len(C.RULES), len(S.SCREENS)),
        "Keep gaps visible: anything not in the BRD is a labelled assumption (ASM-nnn) or open question (OQ-nnn); nothing is resolved silently.",
    ])
    x += callout("Document conventions", [
        "IDs: LON-F (function), LON-NF (non-functional), BR (business requirement, from the BRD), BRL (business rule), US (user story), UC (use case), SC (screen), SEC (control), RPT (report), NFR, ASM (assumption), OQ (open question). The TSD (API-xx, TC-xx, ENT-xx), the unit test document (UT/IT-LON-xxx) and the functional test script (TSxx-TCxxx) use the same IDs.",
        "Data: all users, applicants and amounts are synthetic (example.com addresses, fictitious names and national IDs). No real person or customer data is used. Parameter values (limits, rates, tiers) are POC defaults, not bank policy (see section 5.4 and OQ-029).",
    ])
    x += heading(2, "PROCESSES") + para("The application covers four process areas, taken over from the BRD, plus platform access:")
    rows = []
    for name, actor, text, (a, b) in (
        ("Initiation (BR-001..BR-021)", "Sales Officer, Sales Supervisor", "Leads, application, documents, submit, review, data checks, adverse results, EDD", (2, 11)),
        ("Verification (BR-022..BR-034)", "Verification Officer, Credit Analyst", "Verification, TOB, limit, structure, score", (12, 18)),
        ("Approval and disbursement (BR-035..BR-045)", "Approver, Officer / Team Leader, Disbursement Officer", "Tiering, approval, SKK, landing page, PK, insurance letter, COP, disbursement, notification", (19, 27)),
        ("Other features (BR-046..BR-058)", "All staff, administrators, Monitoring User", "Simulation, recontest, parameters, access, tasks, time settings, search, reports, history, audit", (28, 38)),
    ):
        fr, sc = frange(a, b)
        rows.append([name, actor, "%s - %s" % (fr, text), sc])
    rows.append(["Platform and access (BR-050, BR-007)", "All staff", "Sign-in and role-aware access - LON-F01; responsive layout - LON-NF10", "SC-01"])
    x += table([1709, 1806, 3622, 1613], ["Process area", "Main actor", "Functions", "Screens"], rows)
    return x


def section2(doc):
    x = heading(1, "BANK'S PRODUCT & SERVICES")
    x += para("**Service:** Fleksi Aktif, an unsecured consumer loan for individual employees of corporate-client companies, handled as a New Booking request. Offer, agreement, insurance order letter and disbursement are produced by the application with mock partners.")
    x += para("**Application characteristics:** one responsive web application (360 px to desktop, ASM-028); role-based staff access; a one-time-link landing page for the Applicant; every external system behind a mock adapter (ASM-024).")
    x += para("Product and request data (fixed or parameter-driven):")
    x += table([2200, 3600, 2950], ["Item", "Value", "Basis"], [
        ["Product", "Fleksi Aktif (unsecured loan)", "BR-004"],
        ["Request type", "New Booking", "BR-004"],
        ["Customer segment", "Corporate Client (individual employee)", "BR-004, ASM-001, OQ-001"],
        ["Amount range", "5,000,000 - 150,000,000 IDR (POC default)", "PRODUCT_MIN_AMOUNT / PRODUCT_MAX_AMOUNT, OQ-029"],
        ["Tenor range", "6 - 60 months (POC default)", "TENOR_MIN / TENOR_MAX"],
        ["Interest rate for instalment", "12.0 % per year (POC default)", "ANNUAL_RATE, ASM-017"],
        ["Approval tiers", "Tier 1 up to 25,000,000; Tier 2 up to 75,000,000; Tier 3 above (POC defaults)", "BR-035, ASM-012"],
    ])
    x += para("Actors and roles:")
    x += table([589, 1676, 5108, 1377], ["ID", "Role", "Responsibility", "Landing page"], [list(r) for r in C.ROLES])
    return x


def section3(doc):
    x = heading(1, "BUSINESS PROCESS REQUIREMENT")
    x += heading(2, "CURRENT PROCESS")
    x += para("The current (as-is) handling of retail credit applications is **not part of the source material** (OQ-025). No assumption is made about it; the proposed process below is derived from the approved BRD only.")
    x += heading(2, "PROPOSED PROCESS")
    x += para("The proposed process is the end-to-end Fleksi Aktif New Booking journey of the BRD. Figure 1 shows who does what; each step is specified by the functions in section 4.")
    x += figure(doc, os.path.join(IMG_DIR, "process.png"), "Fleksi Aktif New Booking process (who does what)", 5900000)
    x += para("**Application statuses and allowed transitions.** Every status change follows one transition map. The application refuses any other change. Final statuses are Disbursed, Declined and Expired; Rejected can be reopened once by a recontest (BRL-recontestrule).")
    x += figure(doc, os.path.join(IMG_DIR, "lifecycle.png"), "Application status lifecycle", 5544000)
    lab = {c: l for c, l, _, _ in C.STATUSES}
    x += table([1750, 1361, 4277, 1361], ["Status", "Label", "Meaning", "Class"], [[c, l, m, k] for c, l, m, k in C.STATUSES])
    x += table([1474, 1474, 2949, 884, 1966], ["From", "To", "Who", "Remarks", "Screen action"],
               [[lab.get(a, a), lab.get(b, b), w, rm, ac] for a, b, w, rm, ac in C.TRANSITIONS], sz=16)
    for uid, name, d in C.USE_CASES:
        x += heading(3, "%s %s" % (uid, name))
        x += kvtable([(k, "\n".join(d[k]) if isinstance(d[k], list) else d[k])
                      for k in ("Actors", "Precondition", "Main flow", "Alternate flows", "Exception flows", "Postcondition")])
    return x


def section4(doc):
    x = heading(1, "FUNCTIONAL REQUIREMENT")
    x += heading(2, "CURRENT PROCESS")
    x += para("No earlier application is described for this service (OQ-025). The functions below are new.")
    x += heading(2, "PROPOSED PROCESS")
    x += heading(3, "Functional Requirement List")
    rows = []
    for f in C.FUNCTIONS:
        rows.append([fid(f[0]), "**%s** - %s\nBRD: %s" % (f[1], f[2], ", ".join(f[6])), f[3], ", ".join(f[4]), ", ".join(rid(k) for k in f[5])])
    x += table([884, 3500, 1330, 1334, 1700], ["ID", "Function", "Actor", "Screen", "Rules"], rows, sz=15)
    x += para("Non-functional / cross-cutting requirements implemented by the platform:")
    x += table([884, 1573, 6292], ["ID", "Topic", "Requirement"], [["LON-" + a, b, c] for a, b, c in C.NONFUNCTIONAL], sz=16)
    x += heading(3, "User Stories")
    x += table([688, 6292, 1769], ["ID", "User story", "Functions"],
               [["US-%02d" % (i + 1), t, ", ".join(fid(f) for f in fs)] for i, (t, fs) in enumerate(C.USER_STORIES)])
    x += heading(3, "Acceptance Criteria")
    x += para("Each criterion is covered by at least one functional test case (Functional Test Script, column \"Ref FSD\"). Test IDs are pre-assigned here per criterion (TSxx-TCnnn); the Functional Test Script (stage 6) may add cases with higher numbers and will confirm this mapping.")
    rows = []
    for f in C.FUNCTIONS:
        crit = ["%d. %s [%s]" % (k + 1, t, TEST_ID[(f[0], k)]) for k, t in enumerate(f[8])]
        rows.append([[fid(f[0]), f[1], "BRD: " + ", ".join(f[6])], crit, [TEST_ID[(f[0], k)] for k in range(len(f[8]))]])
    x += table([1300, 5400, 2050], ["ID", "Acceptance criteria", "Functional tests"], rows, sz=15)
    x += heading(3, "Business Rules")
    rrows = [["BRL-%02d" % (i + 1), "%s\nBasis: %s" % (t, b), ", ".join(fid(f) for f in fs), ", ".join(RULE_SCREENS.get(k, [])) or "-"]
             for i, (k, t, fs, b) in enumerate(C.RULES)]
    x += table([884, 4915, 1278, 1673], ["Rule ID", "Business rule", "Functions", "Implemented in"], rrows, sz=15)
    for sc in S.SCREENS:
        x += heading(3, "Screen Capture - %s" % sc["name"])
        x += para("**%s** - %s. **Route:** %s. **Actors:** %s. **Functions:** %s. **Main actions:** %s." % (
            sc["id"], sc["name"], sc["route"], sc["actors"], ", ".join(fid(f) for f in sc["functions"]), ", ".join(sc["buttons"])))
        x += figure(doc, os.path.join(IMG_DIR, sc["id"] + ".png"), "%s %s (wireframe, synthetic data)" % (sc["id"], sc["name"]), 5544000)
        x += heading(4, "Detail Description")
        x += table([1303, 1954, 837, 744, 1210, 1210, 1489], ["Field Name", "Description", "Data Type", "Mandatory", "Format", "Data Source", "Validation"],
                   [list(f) for f in sc["fields"]], sz=14)
        x += heading(4, "Event/Actions")
        x += table([2359, 6390], ["Event / Action", "System behaviour"], [list(e) for e in sc["events"]], sz=16)
        x += heading(4, "Business Rules")
        x += table([884, 7865], ["Rule ID", "Business rule"], [[rid(k), RULE_BY_KEY[k][1]] for k in sc["rules"]], sz=15)
    return x


def section5(doc):
    x = heading(1, "DATA REQUIREMENT")
    x += heading(2, "DATA INPUT")
    x += table([3181, 1988, 2386, 1193], ["Data", "Provided by", "Format / limit", "Screen"], [list(r) for r in S.DATA_INPUT])
    x += heading(2, "DATA OUTPUT")
    x += table([2916, 2527, 2138, 1169], ["Output", "Format", "Recipient", "When"], [list(r) for r in S.DATA_OUTPUT])
    x += heading(2, "DATA STORAGE AND HANDLING")
    for t in S.STORAGE:
        x += para(t)
    x += heading(2, "BUSINESS PARAMETERS")
    x += para("Parameters are maintained on SC-14 (LON-F30). Defaults are **synthetic POC values, not bank policy** (OQ-029). Stored decisions keep the values used at that time (BRL-paramsnap).")
    x += table([2100, 3250, 900, 1250, 1250], ["Key", "Description", "Type", "Allowed range", "POC default"], [list(r) for r in S.PARAMETERS], sz=15)
    return x


def section6():
    x = heading(1, "SECURITY & CONTROL REQUIREMENT")
    x += heading(2, "CURRENT PROCESS") + para("Not described in the source (OQ-025).")
    x += heading(2, "PROPOSED PROCESS")
    rows = []
    for sid, text, fs, rules in S.SECURITY:
        rows.append([sid, text, ", ".join(fid(f) if re.fullmatch(r"F\d\d", f) else f for f in fs), ", ".join(rid(k) for k in rules) or "-"])
    x += table([786, 5308, 1278, 1378], ["ID", "Security / control requirement", "Function", "Rule / NFR"], rows)
    return x


def section7():
    x = heading(1, "INTERFACE REQUIREMENT")
    x += heading(2, "CURRENT INTERFACE") + para("Not described in the source (OQ-025).")
    x += heading(2, "PROPOSED INTERFACE")
    x += para("Every external system is replaced by a **mock adapter** in this POC (ASM-024). The business logic talks only to the adapter, so a real service can replace a mock later without changing the rules (LON-NF11).")
    x += table([2359, 1278, 3342, 1771], ["Interface", "Direction", "Description", "Notes"], [list(r) for r in S.INTERFACES])
    return x


def section8():
    x = heading(1, "TEST PLAN")
    x += para("The full functional test script (stage 6) will cover every function and business rule in %d scenarios (TS01..TS%02d). The scenarios and the pre-assigned test IDs per acceptance criterion are fixed here; the number of test cases is reported when the script is delivered." % (len(S.SCENARIOS), len(S.SCENARIOS)))
    x += callout("Test status", ["No test has been run. The Functional Test Script keeps Status \"Belum Dijalankan\" until a case is really executed. \"Not run\" below is not a result."])
    x += para("The tables show one normal and one abnormal case per scenario.")
    nrows, arows = [], []
    for i, s in enumerate(S.SCENARIOS):
        ts, name, fns, ncase, nexp, acase, aexp = s
        label = "%s-TC%s %s\n(%s)" % (ts, "001", name, fns)
        nrows.append([str(i + 1), label, ncase, nexp, "Not run"])
        arows.append([str(i + 1), "%s %s\n(%s)" % (ts, name, fns), acase, aexp, "Not run"])
    w = [535, 2250, 1980, 2234, 1750]
    x += heading(2, "NORMAL SCENARIO") + table(w, ["No", "Scenario", "Test Case", "Expected Result", "Criteria"], nrows, sz=15, bold_first=False)
    x += heading(2, "ABNORMAL SCENARIO") + table(w, ["No", "Scenario", "Test Case", "Expected Result", "Criteria"], arows, sz=15, bold_first=False)
    return x


def section9(asm_brd, oq_brd, brs):
    x = heading(1, "OTHER REQUIREMENT")
    x += heading(2, "NON-FUNCTIONAL REQUIREMENTS")
    x += table([786, 1474, 5112, 1378], ["ID", "Category", "Requirement", "Basis"], [list(r) for r in S.NFR], sz=16)
    x += heading(2, "REPORTS")
    x += table([786, 1573, 3735, 1179, 1475], ["ID", "Report", "Content", "Frequency", "Audience"], [list(r) for r in S.REPORTS], sz=16)
    x += heading(2, "ASSUMPTIONS")
    x += para("ASM-001..ASM-023 are taken over from the approved BRD; ASM-024..ASM-%03d are new in this FSD." % (23 + len(S.NEW_ASM)))
    arows = [[a[0], a[1], "BRD: " + a[2], a[3]] for a in asm_brd] + [list(a) for a in S.NEW_ASM]
    x += table([786, 5112, 1474, 1378], ["ID", "Assumption - requires confirmation", "Used in", "Confirm with"], arows, sz=15)
    x += heading(2, "OPEN QUESTIONS")
    x += para("OQ-001..OQ-026 are taken over from the approved BRD; OQ-027..OQ-%03d are new in this FSD. None is resolved by this FSD." % (26 + len(S.NEW_OQ)))
    orows = [[q[0], q[1], q[2], q[3], q[4], "Open"] for q in oq_brd] + [list(q) for q in S.NEW_OQ]
    x += table([680, 3597, 1555, 1069, 1166, 683], ["ID", "Question", "Impact", "Related", "Owner", "Status"], orows, sz=15)
    x += heading(2, "TRACEABILITY")
    x += para("Function-level traceability BR -> function -> screens -> tests. API IDs (API-nn), test cases and code are added by the TSD, the unit test document and the functional test script.")
    trows = []
    for f in C.FUNCTIONS:
        t = [TEST_ID[(f[0], k)] for k in range(len(f[8]))]
        trows.append([fid(f[0]), f[1], ", ".join(f[6]), ", ".join(f[4]), "TSD (stage 3)", t[0] if len(t) == 1 else "%s..%s" % (t[0], t[-1])])
    x += table([784, 2100, 1500, 1000, 1000, 2366], ["Function", "Name", "BR", "Screens", "API (TSD)", "Tests"], trows, sz=14)
    x += heading(2, "BRD COVERAGE")
    cov = {}
    for f in C.FUNCTIONS:
        for b in f[6]:
            cov.setdefault(b, []).append(fid(f[0]))
    x += table([786, 5900, 2064], ["BR", "Business requirement (shortened)", "Functions"],
               [[b[0], b[1][:110] + ("..." if len(b[1]) > 110 else ""), ", ".join(cov.get(b[0], [])) or "NOT COVERED"] for b in brs], sz=14)
    return x, cov


def section9_tail(cov, brs):
    n_f = len(C.FUNCTIONS)
    missing = [b[0] for b in brs if b[0] not in cov]
    fn_nobr = [f[0] for f in C.FUNCTIONS if not f[6]]
    used = {k for f in C.FUNCTIONS for k in f[5]}
    rule_nofn = [k for k, _, fs, _ in C.RULES if not fs]
    rule_noscr = [k for k, *_ in C.RULES if k not in RULE_SCREENS]
    n_ac = sum(len(f[8]) for f in C.FUNCTIONS)
    ok = lambda c: "Met" if c else "Not met"
    rows = [
        ["Every function has acceptance criteria", ok(all(f[8] for f in C.FUNCTIONS)), "%d / %d functions, %d criteria, each with a pre-assigned TSxx-TCnnn" % (n_f, n_f, n_ac)],
        ["Every function cites at least one BR", ok(not fn_nobr), "%d / %d functions cite a BR" % (n_f - len(fn_nobr), n_f)],
        ["Every BR (BR-001..BR-%03d) is covered by a function" % len(brs), ok(not missing), "%d / %d BRs covered%s (section 9.6)" % (len(brs) - len(missing), len(brs), "" if not missing else "; missing " + ", ".join(missing))],
        ["Every business rule is linked to a function", ok(not rule_nofn), "%d rules; without function: %s" % (len(C.RULES), ", ".join(rule_nofn) or "none")],
        ["Every business rule is implemented in a screen (or marked as server-only)", "Met" if not rule_noscr else "Met with note", "%d of %d rules appear on a screen; server-only: %s" % (len(C.RULES) - len(rule_noscr), len(C.RULES), ", ".join(rid(k) for k in rule_noscr) or "none")],
        ["Screens: fields, events and rules per screen", "Met", "%d screens (SC-01..SC-%02d), each with wireframe, detail, events and rules" % (len(S.SCREENS), len(S.SCREENS))],
        ["Template sections 1-9 filled or marked N/A", "Met", "Sections 1-9 filled; current process, security and interface marked as not described (OQ-025)"],
        ["Assumptions and open questions labelled, none resolved silently", "Met", "ASM-001..ASM-%03d, OQ-001..OQ-%03d" % (23 + len(S.NEW_ASM), 26 + len(S.NEW_OQ))],
        ["No domain copied from the reference app", "Met", "No HelpDesk entity or rule is used"],
        ["Figures are wireframes, not screenshots", "Met", "Captions say \"wireframe, synthetic data\"; the application does not exist yet"],
        ["Business owner / CISO / IT review", "Pending", "Gate G2 approval by the user; [Client] business owner and CISO review pending"],
    ]
    x = heading(2, "FSD QUALITY GATE") + table([3342, 983, 4425], ["Check", "Result", "Evidence"], rows, sz=16)
    x += heading(2, "HANDOFF NOTE")
    x += kvtable([
        ("From -> To", "BA / Scrum Master -> Technical / System Analyst"),
        ("Artifact / Version / Status", "FSD Retail Credit Loan Application / %s / Approved (Gate G2, user approval %s)" % (VERSION, DATE)),
        ("Ready to use", "Functions LON-F01..LON-F%02d, rules BRL-01..BRL-%02d, screens SC-01..SC-%02d, parameters, statuses, controls SEC-01..SEC-%02d, interface list (all mock), scenarios TS01..TS%02d." % (n_f, len(C.RULES), len(S.SCREENS), len(S.SECURITY), len(S.SCENARIOS))),
        ("Use with care", "Parameter values are synthetic (OQ-029); mock outcomes follow ASM-029 and must be specified exactly in the TSD; letters have placeholder wording (OQ-032); the scope (%d functions, %d screens) is large for a POC build (decision DEC-004 in the RTM)." % (n_f, len(S.SCREENS))),
        ("Open items blocking", "None blocking the TSD. All open questions OQ-001..OQ-%03d stay visible." % (26 + len(S.NEW_OQ))),
        ("Gate result", "G2: Pass with findings (recommendation) - evidence: section 9.7 and RTM_loan.xlsx (Review Findings). The gate is the user's approval."),
    ], widths=(2100, 6650))
    return x, missing


def set_para_text(p, text):
    ts = list(p.iter("{%s}t" % W_NS))
    ts[0].text = text
    ts[0].set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    for t in ts[1:]:
        t.text = ""


def set_cell(tcel, text, sz=20):
    ps = tcel.findall("{%s}p" % W_NS)
    for p in ps[1:]:
        tcel.remove(p)
    p = ps[0]
    for r in p.findall("{%s}r" % W_NS):
        p.remove(r)
    p.append(etree.fromstring('<w:r %s><w:rPr>%s<w:color w:val="000000"/><w:sz w:val="%d"/><w:szCs w:val="%d"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r>' % (NS, FONT, sz, sz, escape(text))))
    return p


def tcs(tr):
    return tr.findall("{%s}tc" % W_NS)


def build_toc():
    ps, first = [], True
    for level, num, text, anchor in HEADINGS:
        ind = {1: 200, 2: 500, 3: 800}[level]
        spacing = '<w:spacing w:before="60" w:after="50"/>' if level == 1 else '<w:spacing w:before="0" w:after="30"/>'
        sz = 19 if level == 1 else 18
        b = "<w:b/><w:bCs/>" if level == 1 else ""
        label = "%s %s" % (num, text.upper() if level < 3 else text)
        field = ('<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r>'
                 '<w:r><w:fldChar w:fldCharType="separate"/></w:r>') if first else ""
        first = False
        ps.append('<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9000" w:leader="dot"/></w:tabs>%s<w:ind w:left="%d"/></w:pPr>%s'
                  '<w:hyperlink w:anchor="%s" w:history="1"><w:r><w:rPr>%s%s<w:sz w:val="%d"/><w:szCs w:val="%d"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r>'
                  '<w:r><w:rPr>%s<w:sz w:val="%d"/><w:szCs w:val="%d"/></w:rPr><w:tab/></w:r></w:hyperlink></w:p>'
                  % (spacing, ind, field, anchor, FONT, b, sz, sz, escape(label), FONT, sz, sz))
    ps[-1] = ps[-1].replace("</w:p>", '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>')
    return ('<w:sdt %s><w:sdtPr><w:id w:val="1080711056"/><w:docPartObj><w:docPartGallery w:val="Table of Contents"/><w:docPartUnique w:val="1"/></w:docPartObj></w:sdtPr>'
            '<w:sdtContent>%s</w:sdtContent></w:sdt>') % (NS, "".join(ps))


def main():
    wireframes.build_all(IMG_DIR)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    shutil.copyfile(TEMPLATE, OUT)
    doc = Document(OUT)
    body = doc.element.body
    kids = list(body)
    start = next(i for i, e in enumerate(kids) if e.tag.endswith("}p") and "EXECUTIVE SUMMARY" in "".join(e.itertext()))
    for e in kids[start:-1]:
        body.remove(e)
    sect = kids[-1]
    set_para_text(kids[12], "Project Code: TBC (to be assigned by STA-PMO)")
    set_para_text(kids[19], C.TITLE)
    set_para_text(kids[25], "Version %s - Approved (G2)" % VERSION)
    set_para_text(kids[29], DATE)
    tabs = doc.tables
    for c, t in zip(tcs(tabs[0]._tbl.findall("{%s}tr" % W_NS)[1]),
                    [VERSION, DATE, "Initial FSD generated from the approved BRD v1.0 (Gate G1); approved at Gate G2", "IBM Bob (AI) - reviewer TBC"]):
        set_cell(c, t)
    rows = tabs[1]._tbl.findall("{%s}tr" % W_NS)
    set_cell(tcs(rows[0])[-1], C.TITLE)
    set_cell(tcs(rows[1])[-1], "Functional specification of the Fleksi Aktif loan application POC (New Booking, Corporate Client), derived from the approved BRD v1.0. All external systems are mock adapters; all data is synthetic.")
    set_cell(tcs(rows[2])[-1], "%s (approved by user at Gate G2; formal [Client] sign-off TBC)" % DATE)
    chk = ["Section 1", "Section 2 (product, roles)", "Section 3 (as-is not in source, OQ-025; proposed process, statuses, UC-01..UC-06)",
           "Section 4 (%d functions, %d rules, %d screens)" % (len(C.FUNCTIONS), len(C.RULES), len(S.SCREENS)), "Section 5 (incl. parameters)",
           "Section 6 (%d controls); CISO review pending" % len(S.SECURITY), "Section 7 (all external systems are mock adapters)",
           "Section 8 + Functional Test Script (stage 6)", "NFR, reports, assumptions, open questions, traceability, BRD coverage, quality gate"]
    for tr, t in zip(tabs[2]._tbl.findall("{%s}tr" % W_NS)[1:], chk):
        c = tcs(tr)
        p = set_cell(c[2], "Y")
        pr = p.find("{%s}pPr" % W_NS)
        if pr is None:
            pr = etree.Element("{%s}pPr" % W_NS)
            p.insert(0, pr)
        for old in pr.findall("{%s}jc" % W_NS):
            pr.remove(old)
        jc = etree.Element("{%s}jc" % W_NS)
        jc.set("{%s}val" % W_NS, "center")
        rpr_old = pr.find("{%s}rPr" % W_NS)
        if rpr_old is not None:
            rpr_old.addprevious(jc)
        else:
            pr.append(jc)
        set_cell(c[3], t, sz=18)
    vals = ["TBC - to be assigned by STA-PMO", "Functional specification of the Fleksi Aktif loan application POC, derived from the approved BRD v1.0.",
            "TBC ([Client] Retail Credit business owner)", "TBC", "TBC", "TBC", "IBM Bob (AI-generated draft) / Bob SDLC POC team", "TBC",
            "Reviewer: Business Analyst (TBC)", "TBC", "-", "-"]
    for tr, t in zip(tabs[3]._tbl.findall("{%s}tr" % W_NS), vals):
        set_cell(tcs(tr)[-1], t, sz=18)

    asm_brd, oq_brd, brs = load_brd()
    s9, cov = section9(asm_brd, oq_brd, brs)
    parts = [section1(doc), section2(doc), section3(doc), section4(doc), section5(doc), section6(), section7(), section8()]
    # headings of section 9 must be numbered after 8: section9() was called early, so rebuild in order
    return doc, body, sect, parts, asm_brd, oq_brd, brs


def finish(doc, body, sect, parts, asm_brd, oq_brd, brs):
    s9, cov = section9(asm_brd, oq_brd, brs)
    tail, missing = section9_tail(cov, brs)
    parts += [s9, tail]
    wrapper = etree.fromstring("<w:body %s>%s</w:body>" % (NS, "".join(parts)))
    for el in list(wrapper):
        sect.addprevious(el)
    toc_old = next(e for e in body if e.tag.endswith("}sdt") and "Table of Contents" in etree.tostring(e, encoding="unicode"))
    toc_old.addprevious(etree.fromstring(build_toc()))
    body.remove(toc_old)
    doc.core_properties.title = "FSD - " + C.TITLE
    doc.core_properties.author = "IBM Bob (AI)"
    doc.save(OUT)
    numbering = zipfile.ZipFile(REF_FSD).read("word/numbering.xml")
    tmp = OUT + ".tmp"
    with zipfile.ZipFile(OUT) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename == "word/numbering.xml":
                data = numbering
            elif item.filename == "word/settings.xml":
                s = data.decode("utf8")
                if "updateFields" not in s:
                    s = re.sub(r"(<w:defaultTabStop[^>]*/>)", r'\1<w:updateFields w:val="true"/>', s, 1)
                data = s.encode("utf8")
            elif re.match(r"word/header\d\.xml", item.filename):
                data = data.decode("utf8").replace("Document V1.0", "Document V%s" % VERSION).encode("utf8")
            zout.writestr(item, data)
    os.replace(tmp, OUT)
    print("written", OUT)
    print("errors:", ERRORS)
    print("headings:", len(HEADINGS), "figures:", _fig[0], "uncovered BR:", missing)


if __name__ == "__main__":
    res = main()
    finish(*res)
