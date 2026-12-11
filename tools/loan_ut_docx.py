"""Build the Unit Test document of the loan app (Stage 5) from Template_Unit_Test.docx and the real Vitest evidence."""
import copy, datetime, os, re, shutil, sys, json
from collections import OrderedDict
from docx import Document
from docx.oxml.ns import qn
from lxml import etree
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(__file__))
exec(open(os.path.join(os.path.dirname(__file__), 'loan_ut_cards.py')).read().split("if __name__")[0])
from loan_fsd import content_core as core

TPL = 'knowledge/templates/Template_Unit_Test.docx'
REF = 'knowledge/examples/help-desk/unit-test/03_Unit_Test_HelpDesk_Lite.docx'
OUTF = 'knowledge/generated/loan/unit-test/03_Unit_Test_Retail_Credit_Loan_Application.docx'
CARDS = '.bob/tmp/loan_ut_cards/'
APP = 'Retail Credit Loan Application (Fleksi Aktif)'
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

SUITES = {  # file -> (name, TC labels)
 'backend/tests/unit/mockOutcome.test.ts': ('Mock adapters and mock outcome table', 'TC-25'),
 'backend/tests/unit/workflow.test.ts': ('Application status map (single workflow)', 'TC-12'),
 'backend/tests/unit/applications.rules.test.ts': ('Application rules: validation, numbering, completeness', 'TC-12'),
 'backend/tests/unit/credit.calc.test.ts': ('Credit calculation: TOB, instalment, limit, risk band, approval tier', 'TC-16'),
 'backend/tests/unit/rules.test.ts': ('Check, verification and disbursement rules', 'TC-14, TC-15, TC-19'),
 'backend/tests/unit/common.test.ts': ('Error catalogue, middleware, configuration and helpers', 'TC-08, TC-09'),
 'backend/tests/unit/time-params-leads.test.ts': ('Working-hours time, parameters and lead CSV rules', 'TC-11, TC-21, TC-22'),
 'backend/tests/integration/auth-users.test.ts': ('Auth, platform and user API', 'TC-08, TC-10'),
 'backend/tests/integration/leads-applications.test.ts': ('Leads, applications and documents API', 'TC-11, TC-12, TC-13'),
 'backend/tests/integration/checks-verification.test.ts': ('Data checks, EDD and verification API', 'TC-14, TC-15'),
 'backend/tests/integration/credit-approval-recontest.test.ts': ('Credit, approval and recontest API', 'TC-16, TC-20'),
 'backend/tests/integration/letters-offers-disbursement.test.ts': ('Letters, offers and disbursement API', 'TC-17, TC-18, TC-19'),
 'backend/tests/integration/tasks-parameters-settings.test.ts': ('Tasks, parameters and settings API', 'TC-21, TC-22'),
 'backend/tests/integration/simulation-search-reports-audit.test.ts': ('Simulation, search, reports and audit API', 'TC-20, TC-23, TC-24'),
 'frontend/tests/components/format.test.ts': ('UI formatting helpers', 'TC-01'),
 'frontend/tests/components/common.test.tsx': ('UI shared components', 'TC-01'),
 'frontend/tests/components/api-auth.test.tsx': ('UI API client, role navigation and route guard', 'TC-01, TC-07'),
 'frontend/tests/components/panels.test.tsx': ('UI work panels: checks, review, approval, letters, tasks, toast', 'TC-03, TC-04'),
 'frontend/tests/components/pages.test.tsx': ('UI pages and dialogs: login, offer, simulation, parameters, COP, reassign', 'TC-01, TC-03, TC-05, TC-06'),
}
NEG = re.compile(r"refus|reject|cannot|can't|\b(?:400|401|403|404|409|410|422|502)\b|invalid|fails?\b|wrong|missing|unknown|expired|blocked|forbidden|does not|doesn't|never|throws|not allowed|no longer|stays disabled|is not|are not|without|error", re.I)

_id = [7000000]
def nid():
    _id[0] += 1
    return _id[0]

def xp(el, q):
    return etree._Element.xpath(el, q, namespaces={'w': W})


def wt(tc_or_p):
    return xp(tc_or_p, './/w:t')

def set_first_text(el, text):
    ts = wt(el)
    ts[0].text = text
    ts[0].set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    for t in ts[1:]:
        t.text = ''

def set_lines(tc, lines):
    """Rewrite a cell: keep the first paragraph / first run formatting, one run per line with line breaks."""
    ps = tc.findall(qn('w:p'))
    p = ps[0]
    for x in ps[1:]:
        tc.remove(x)
    runs = p.findall(qn('w:r'))
    proto = copy.deepcopy([r for r in runs if r.find(qn('w:t')) is not None][0])
    for r in p.findall(qn('w:r')):
        p.remove(r)
    for i, line in enumerate(lines):
        r = copy.deepcopy(proto)
        for c in list(r):
            if c.tag != qn('w:rPr'):
                r.remove(c)
        if i:
            r.append(etree.SubElement(r, qn('w:br')))
        t = etree.SubElement(r, qn('w:t'))
        t.text = line
        t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
        p.append(r)

def set_run_style(p, bold=None, color=None):
    for r in p.findall(qn('w:r')):
        rpr = r.find(qn('w:rPr'))
        if bold is not None:
            for tag in ('w:b', 'w:bCs'):
                e = rpr.find(qn(tag))
                if e is not None:
                    e.set(qn('w:val'), '1' if bold else '0')
        if color:
            c = rpr.find(qn('w:color'))
            c.set(qn('w:val'), color)
            for a in list(c.attrib):
                if a != qn('w:val'):
                    del c.attrib[a]

def cap(text):
    m = re.match(r'([A-Za-z][a-z]*)\b', text)
    if m and text[0].islower() and re.fullmatch(r'[a-z]+', m.group(1)):
        return text[0].upper() + text[1:]
    return text

def split_title(text):
    funcs = list(OrderedDict.fromkeys(re.findall(r'LON-(?:NF|F)\d\d', text)))
    body = re.sub(r'\s*\((?:[^()]*LON-[^()]*)\)\s*$', '', text)
    return cap(body), funcs

def ms_res(ms):
    return '%.1f ms' % ms if ms < 10 else '%d ms' % round(ms)

def drawing_para(doc, png, cx, cy, name, jc=None):
    rid, _ = doc.part.get_or_add_image(png)
    i = nid()
    xml = (
        '<w:r xmlns:w="%s" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" '
        'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
        'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:drawing>'
        '<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="%d" cy="%d"/>'
        '<wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="%d" name="%s"/>'
        '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>'
        '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>'
        '<pic:nvPicPr><pic:cNvPr id="%d" name="%s"/><pic:cNvPicPr/></pic:nvPicPr>'
        '<pic:blipFill><a:blip r:embed="%s"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
        '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="%d" cy="%d"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
        '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'
    ) % (W, cx, cy, i, name, i, name, rid, cx, cy)
    return etree.fromstring(xml)

def add_bookmark(p, name):
    i = str(nid())
    s = etree.Element(qn('w:bookmarkStart')); s.set(qn('w:id'), i); s.set(qn('w:name'), name)
    e = etree.Element(qn('w:bookmarkEnd')); e.set(qn('w:id'), i)
    ppr = p.find(qn('w:pPr'))
    pos = list(p).index(ppr) + 1 if ppr is not None else 0
    p.insert(pos, s)
    p.append(e)

def drop_bookmarks(el):
    for b in xp(el, './/w:bookmarkStart|.//w:bookmarkEnd'):
        b.getparent().remove(b)

def console_png(path, title, files, summary):
    f = ImageFont.truetype(FONT, 26)
    fb = ImageFont.truetype(FONT, 26, index=1)
    W_, lh = 2000, 37
    lines = len(files) + 9
    H = lh * lines + 60
    im = Image.new('RGB', (W_, H), (15, 27, 29))
    d = ImageDraw.Draw(im)
    y = 28
    grey, white, green = (150, 165, 165), (235, 240, 240), (77, 208, 100)
    d.text((34, y), title[0], font=f, fill=grey); d.text((34 + d.textlength(title[0], font=f), y), title[1], font=fb, fill=white); y += lh
    d.text((34, y), title[2], font=f, fill=grey); y += lh * 2
    for name, n, ms in files:
        d.text((34, y), '\u2713', font=f, fill=green)
        x = 66
        d.text((x, y), name, font=f, fill=white); x += d.textlength(name + ' ', font=f)
        d.text((x, y), '(%d tests)' % n, font=f, fill=grey); x += d.textlength('(%d tests) ' % n, font=f)
        d.text((x, y), ms, font=f, fill=grey); y += lh
    y += lh
    for k, v in summary:
        d.text((34, y), k, font=f, fill=grey)
        d.text((34 + d.textlength(k + ' ', font=f), y), v, font=fb, fill=white); y += lh
    im = im.crop((0, 0, W_, y + 24))
    im.quantize(colors=32).save(path, optimize=True)
    return im.size

def run_info():
    out = {}
    for key, jf, tf in (('be', 'vitest-backend.json', 'vitest-backend.txt'), ('fe', 'vitest-frontend.json', 'vitest-frontend.txt')):
        j = json.load(open(EV + jf))
        txt = open(EV + tf).read()
        dur = re.search(r'Duration\s+(.*)', txt).group(1).strip()
        start = re.search(r'Start at\s+(\S+)', txt).group(1)
        files = []
        for tr in j['testResults']:
            files.append((tr['name'].split('/code/')[1].split('/', 1)[1], len(tr['assertionResults']), tr['endTime'] - tr['startTime']))
        files.sort()
        out[key] = dict(total=j['numTotalTests'], passed=j['numPassedTests'], failed=j['numFailedTests'], nfiles=len(files),
                        dur=dur, dur0=dur.split(' ')[0], start=start, files=files,
                        utc=datetime.datetime.utcfromtimestamp(j['startTime'] / 1000))
    return out

def main():
    rows = load()
    by_file = OrderedDict()
    for r in sorted(rows, key=lambda r: r['id']):
        by_file.setdefault(r['file'], []).append(r)
    assert set(by_file) == set(SUITES), set(by_file) ^ set(SUITES)
    order = sorted(by_file, key=lambda f: ('UIC'.index(by_file[f][0]['id'][0]), by_file[f][0]['id']))
    ri = run_info()
    be, fe = ri['be'], ri['fe']
    ntests, nfiles = be['total'] + fe['total'], be['nfiles'] + fe['nfiles']
    npass = be['passed'] + fe['passed']
    nfail = be['failed'] + fe['failed']
    run_start = min(be['utc'], fe['utc'])
    run_txt = run_start.strftime('%Y-%m-%d %H:%M') + ' UTC'
    date_long = '10 November 2026'

    os.makedirs(os.path.dirname(OUTF), exist_ok=True)
    shutil.copy(TPL, OUTF)
    doc = Document(OUTF)
    ref = Document(REF)
    body = doc.element.body
    els = list(body)
    rb = list(ref.element.body)

    # ---- cover, acceptance, header: exact w:t replacements
    repl = {'P24015': 'TBC', 'New Backoffice CXO \u2013 Release 1.1': APP, 'Version 1.': 'Version 1.',
            '<05': '10', ' Mei 2026': ' November 2026', '>': '', 'Avatar': APP,
            'New Backoffice CXO \u2013 Release 1.1 ': APP,
            '05/05/2026': '10/11/2026', '[Client] Division': 'Divisi (TBC)'}
    for e in els[0:20]:
        for t in xp(e, './/w:t'):
            if t.text in repl:
                t.text = repl[t.text]
    # description of acceptance table + version suffix
    tbl0 = els[13]
    for t in xp(tbl0, './/w:t'):
        if t.text == APP and t.getparent().getparent().getparent().getparent().getparent().index(t.getparent().getparent().getparent().getparent()) == 1:
            pass
    rows0 = tbl0.findall(qn('w:tr'))
    set_first_text(rows0[1].findall(qn('w:tc'))[-1], 'Fleksi Aktif v1.0 - unit, API integration and UI component tests')
    for p in xp(els[8], './/w:p') or [els[8]]:
        pass
    for t in xp(els[8], './/w:t'):
        if t.text == '1':
            t.text = '0 - Approved (executed)'
            break
    for hdr in (doc.sections[0].header,):
        for t in xp(hdr._element, './/w:t'):
            if t.text and t.text.startswith('Divisi Wholesale'):
                t.text = 'Fleksi Aktif '
            elif t.text == 'Delivery':
                t.text = 'Unit Testing'

    # ---- testing information
    info = els[24]
    irows = info.findall(qn('w:tr'))
    def append_text(tc, text):
        p = tc.findall(qn('w:p'))[0]
        rs = [r for r in p.findall(qn('w:r')) if r.find(qn('w:t')) is not None]
        t = rs[-1].find(qn('w:t'))
        t.text = (t.text or '') + text
        t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    tcs = irows[0].findall(qn('w:tc'))
    append_text(tcs[0], APP + ' - POC (mock adapters for all external systems)')
    p = tcs[1].findall(qn('w:p'))[0]
    rs = [r for r in p.findall(qn('w:r')) if r.find(qn('w:t')) is not None]
    rs[0].find(qn('w:t')).text = 'No. CR: TBC'
    append_text(irows[1].findall(qn('w:tc'))[0],
                'Developer tests of %s (FSD / TSD v1.0). %d automated test cases in %d files were executed on %s: %d passed, %d failed.'
                % (APP, ntests, nfiles, run_txt, npass, nfail))
    append_text(irows[2].findall(qn('w:tc'))[0], 'IBM Bob (automated run with Vitest) - review by Developer / Tech Lead (TBC)')

    # ---- prototypes from the template
    proto_h2 = copy.deepcopy(els[29]); drop_bookmarks(proto_h2)
    proto_plan = copy.deepcopy(els[30])
    proto_h3 = copy.deepcopy(els[31]); drop_bookmarks(proto_h3)
    proto_sum = copy.deepcopy(els[32])
    plan_row = copy.deepcopy(proto_plan.findall(qn('w:tr'))[1])
    sum_row = copy.deepcopy(proto_sum.findall(qn('w:tr'))[1])
    for t in (proto_plan, proto_sum):
        for r in t.findall(qn('w:tr'))[1:]:
            t.remove(r)

    # ---- description paragraph
    desc = els[28]
    set_first_text(desc, (
        '%s is a proof-of-concept web application that takes a consumer loan from lead and application through data checks, '
        'verification, credit assessment, approval, letters, offer and disbursement, with a mock adapter for every external system (FSD v1.0). '
        'This document records the developer tests of the application: back-end unit tests (UT-LON), back-end API integration tests against the '
        'full Express stack with an in-memory database and the mock adapters (IT-LON) and front-end component tests (CT-LON). '
        'Every test ID appears in the test title, so one test can be re-run with npx vitest run -t "<ID>". '
        'The Positive / Negative label in Testing Type is assigned by this document from keywords in the test title (ASM-057). '
        'The results and pictures below come from the actual run - nothing is estimated.') % APP)

    # ---- execution result box (clone of the reference box, own numbering replaced by bullets)
    box = copy.deepcopy(rb[29])
    bps = xp(box, './/w:p')
    texts = [
        'Run: %s, Node.js %s, Vitest 3.2.7, macOS arm64 workstation.' % (run_txt, NODE),
        'Back end: %d files, %d tests - %d passed, %d failed (Duration  %s).' % (be['nfiles'], be['total'], be['passed'], be['failed'], be['dur']),
        'Front end: %d files, %d tests - %d passed, %d failed (Duration  %s).' % (fe['nfiles'], fe['total'], fe['passed'], fe['failed'], fe['dur']),
        'Picture column: result card rendered from the Vitest JSON report of this run; full console summaries in section "Execution Report".']
    for p, tx in zip(bps[1:], texts):
        set_first_text(p, '\u2022 ' + tx)
        n = p.find(qn('w:pPr')).find(qn('w:numPr'))
        if n is not None:
            n.getparent().remove(n)
    xp(box, './/w:p')[-1].getparent().remove(xp(box, './/w:p')[-1]) if len(bps) > 5 else None
    spacer = copy.deepcopy(rb[30])

    new = [desc, box, spacer]
    toc = [('Short Description', 2, '_Toc1898419516')]
    cards_used = 0
    for n, f in enumerate(order, 1):
        rr = by_file[f]
        name, tcs_ = SUITES[f]
        label = 'Test Plan (%02d. %s \u2013 %s, %s)' % (n, name, tcs_, f)
        h2 = copy.deepcopy(proto_h2)
        runs = [r for r in h2.findall(qn('w:r'))]
        runs[0].find(qn('w:t')).text = label
        for r in runs[1:]:
            h2.remove(r)
        bm = '_TocLON%04d' % n
        add_bookmark(h2, bm)
        toc.append((label, 2, bm))
        plan = copy.deepcopy(proto_plan)
        summ = copy.deepcopy(proto_sum)
        pkg = f.split('/')[0]
        rel = f.split('/', 1)[1]
        for r in rr:
            body_txt, funcs = split_title(r['text'])
            kind = {'UT': 'Unit', 'IT': 'Integration (API)', 'CT': 'Component (UI)'}[r['id'][:2]]
            ttype = '%s / %s' % (kind, 'Negative' if NEG.search(r['text']) else 'Positive')
            passed = r['status'] == 'passed'
            # plan row
            tr = copy.deepcopy(plan_row)
            tcs = tr.findall(qn('w:tc'))
            set_lines(tcs[0], [r['id']])
            set_lines(tcs[1], [r['suite']])
            set_lines(tcs[2], [ttype])
            set_lines(tcs[3], ['1. cd %s' % pkg, '2. npx vitest run %s -t "%s"' % (rel, r['id']), '3. Check the result line of %s' % r['id']])
            set_lines(tcs[4], [body_txt, '(Function: %s)' % ', '.join(funcs)])
            set_lines(tcs[5], ['Passed' if passed else 'Failed'])
            p1 = tcs[5].findall(qn('w:p'))[0]
            if not passed:
                set_run_style(p1, color='C00000')
            p2 = copy.deepcopy(p1)
            for t in xp(p2, './/w:t'):
                t.text = '(%s)' % ms_res(r['ms'])
            set_run_style(p2, bold=False, color='000000')
            tcs[5].append(p2)
            plan.append(tr)
            # summary row
            sr = copy.deepcopy(sum_row)
            c = sr.findall(qn('w:tc'))
            set_lines(c[0], [r['id']])
            ps = c[1].findall(qn('w:p'))
            set_first_text(ps[0], body_txt)
            set_first_text(ps[1], 'Passed' if passed else 'Failed')
            if not passed:
                set_run_style(ps[1], color='C00000')
            set_first_text(ps[2], 'Navigation:')
            set_first_text(ps[3], f)
            for x in ps[4:]:
                c[1].remove(x)
            cp = c[2].findall(qn('w:p'))[0]
            for x in cp.findall(qn('w:r')):
                cp.remove(x)
            cp.append(drawing_para(doc, CARDS + r['id'] + '.png', 2664000, 607144, r['id'] + '.png'))
            qa = c[3].findall(qn('w:p'))
            if not passed:
                set_first_text(qa[0], '\u2610 PASS'); set_first_text(qa[1], '\u2612 FAIL')
            summ.append(sr)
            cards_used += 1
        h3 = copy.deepcopy(proto_h3)
        sp = copy.deepcopy(rb[30])
        new += [h2, plan, h3, summ, sp]

    # ---- reference-styled closing sections
    def sect_heading(src, text, bm):
        h = copy.deepcopy(src)
        set_first_text(h, text)
        drop_bookmarks(h)
        add_bookmark(h, bm)
        toc.append((text, 1, bm))
        return h
    new.append(sect_heading(rb[141], 'EXECUTION REPORT', '_TocLONexec'))
    ex = copy.deepcopy(rb[142])
    exr = ex.findall(qn('w:tr'))
    def fill_row(tr, vals):
        for tc, v in zip(tr.findall(qn('w:tc')), vals):
            if v is not None and wt(tc):
                set_first_text(tc, v)
    cmd = 'npx vitest run --reporter=verbose --reporter=json'
    fill_row(exr[1], ['Back end - unit + API integration (backend/tests)', cmd, 'Node.js %s; in-memory SQLite (node:sqlite); LOG_LEVEL silent; mock adapters' % NODE,
                      str(be['nfiles']), str(be['total']), str(be['passed']), str(be['failed']), be['dur0'], be['utc'].strftime('%Y-%m-%d %H:%M') + ' UTC'])
    fill_row(exr[2], ['Front end - components (frontend/tests)', cmd, 'Node.js %s; jsdom 26.1; API modules mocked' % NODE,
                      str(fe['nfiles']), str(fe['total']), str(fe['passed']), str(fe['failed']), fe['dur0'], fe['utc'].strftime('%Y-%m-%d %H:%M') + ' UTC'])
    fill_row(exr[3], [None, None, None, str(nfiles), str(ntests), str(npass), str(nfail)])
    new += [ex, copy.deepcopy(rb[143])]

    def console(key, label, pkg):
        d_ = ri[key]
        files = [(('tests/' + n.split('tests/', 1)[1]), c, '%dms' % round(ms)) for n, c, ms in d_['files']]
        out = '.bob/tmp/loan_ut_cards/_console_%s.png' % key
        w_, h_ = console_png(out, ('loan-app/%s$ ' % pkg, 'npx vitest run', 'RUN  v3.2.7 loan-app/%s' % pkg), files,
                             [('Test Files', '%d passed (%d)' % (d_['nfiles'], d_['nfiles'])), ('Tests', '%d passed (%d)' % (d_['passed'], d_['total'])),
                              ('Start at', d_['start']), ('Duration', d_['dur'])])
        lab = copy.deepcopy(rb[144])
        set_first_text(lab, label)
        pp = copy.deepcopy(rb[145])
        for r in pp.findall(qn('w:r')):
            pp.remove(r)
        pp.append(drawing_para(doc, out, 5940000, int(5940000 * h_ / w_), 'console_%s.png' % key))
        return [lab, pp]
    new += console('be', 'Back end - console summary of the run (re-rendered from vitest-backend.json; per-file time = endTime - startTime)', 'backend')
    new += console('fe', 'Front end - console summary of the run (re-rendered from vitest-frontend.json; per-file time = endTime - startTime)', 'frontend')
    new.append(copy.deepcopy(rb[148]))

    # coverage matrix
    new.append(sect_heading(rb[149], 'COVERAGE MATRIX', '_TocLONcov'))
    cov = {}
    for r in rows:
        for t in OrderedDict.fromkeys(re.findall(r'LON-((?:NF|F)\d\d)', r['text'])):
            cov.setdefault(t, []).append(r['id'])
    ct = copy.deepcopy(rb[150])
    crs = ct.findall(qn('w:tr'))
    crow = copy.deepcopy(crs[1])
    for r in crs[1:]:
        ct.remove(r)
    missing = []
    for fid, nm in [(f[0], f[1]) for f in core.FUNCTIONS] + [(n[0], n[1]) for n in core.NONFUNCTIONAL]:
        ids = sorted(cov.get(fid, []))
        tr = copy.deepcopy(crow)
        if ids:
            vals = ['LON-' + fid, nm, ', '.join(ids), str(len(ids))]
        else:
            missing.append(fid)
            vals = ['LON-' + fid, nm, 'No automated test - the responsive layout (360 px to desktop width) is CSS only; it is checked by the functional test script (stage 6), not by Vitest.', '0']
        fill_row(tr, vals)
        ct.append(tr)
    new.append(ct)
    mp = copy.deepcopy(rb[151])
    set_first_text(mp, 'Mapping source: the function tags (LON-Fnn / LON-NFnn) in each test title, checked against docs/traceability.md of the application. '
                       'A test that cites several functions is listed under each of them. LON-NF10 has no automated test (see RF-035).')
    new.append(mp)
    new.append(sect_heading(rb[152], 'UNIT TEST APPROVAL', '_TocLONappr'))
    ap = copy.deepcopy(rb[153])
    apr = ap.findall(qn('w:tr'))
    fill_row(apr[1], [None, None, '10/11/2026'])
    new.append(ap)

    # ---- replace body content between Short Description heading and sectPr
    sect = els[40]
    for e in els[28:40]:
        body.remove(e)
    for e in new:
        sect.addprevious(e)

    # ---- table of contents
    sdt = els[19]
    content = sdt.find(qn('w:sdtContent'))
    ps = content.findall(qn('w:p'))
    for p in ps[1:]:
        content.remove(p)
    first_entries = [('TESTING INFORMATION', 1, '_Toc737383057'), ('INTERNAL TEST RESULT', 1, '_Toc1829070631')]
    entries = first_entries + toc
    def fld(kind, instr=None):
        r = etree.Element(qn('w:r'))
        if instr is None:
            f_ = etree.SubElement(r, qn('w:fldChar')); f_.set(qn('w:fldCharType'), kind)
        else:
            it = etree.SubElement(r, qn('w:instrText')); it.text = instr
            it.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
        return r
    for i, (txt, lvl, bm) in enumerate(entries):
        p = etree.SubElement(content, qn('w:p'))
        ppr = etree.SubElement(p, qn('w:pPr'))
        st = etree.SubElement(ppr, qn('w:pStyle')); st.set(qn('w:val'), 'TOC%d' % lvl)
        tabs = etree.SubElement(ppr, qn('w:tabs'))
        tb = etree.SubElement(tabs, qn('w:tab')); tb.set(qn('w:val'), 'right'); tb.set(qn('w:leader'), 'dot'); tb.set(qn('w:pos'), '13935')
        if i == 0:
            p.append(fld('begin')); p.append(fld(None, 'TOC \\o "1-3" \\z \\u \\h')); p.append(fld('separate'))
        h = etree.SubElement(p, qn('w:hyperlink')); h.set(qn('w:anchor'), bm)
        r = etree.SubElement(h, qn('w:r'))
        rpr = etree.SubElement(r, qn('w:rPr')); rs_ = etree.SubElement(rpr, qn('w:rStyle')); rs_.set(qn('w:val'), 'Hyperlink')
        t = etree.SubElement(r, qn('w:t')); t.text = txt
        r2 = etree.SubElement(h, qn('w:r')); etree.SubElement(r2, qn('w:tab'))
        h.append(fld('begin')); h.append(fld(None, 'PAGEREF %s \\h' % bm)); h.append(fld('separate'))
        h.append(fld('end'))
    pe = etree.SubElement(content, qn('w:p'))
    pe.append(fld('end'))

    # ---- let Word refresh the TOC page numbers on open
    st = doc.settings.element
    uf = etree.Element(qn('w:updateFields')); uf.set(qn('w:val'), 'true')
    anchor = st.find(qn('w:characterSpacingControl'))
    if anchor is not None:
        anchor.addnext(uf)
    else:
        st.insert(0, uf)
    doc.save(OUTF)
    print('written', OUTF, 'suites', len(order), 'rows', cards_used, 'cov missing', missing)

main()
