"""Draw wireframes (SC-01..SC-19) and two diagrams with PIL. Synthetic data only.
The app is not built yet, so every screen figure is a WIREFRAME, not a screenshot."""
import os
import re
from PIL import Image, ImageDraw, ImageFont

from .content_screens import SCREENS
from . import diagrams

W, H = 1600, 1000
TEAL = (0, 83, 93)
LIGHT = (230, 242, 243)
GREY = (120, 130, 135)
LINE = (166, 185, 188)
RED = (192, 57, 43)
WHITE = (255, 255, 255)
INK = (30, 40, 45)
FD = "/System/Library/Fonts/Supplemental/"


def font(sz, bold=False):
    return ImageFont.truetype(FD + ("Arial Bold.ttf" if bold else "Arial.ttf"), sz)


def tsize(d, text, f):
    b = d.textbbox((0, 0), text, font=f)
    return b[2] - b[0], b[3] - b[1]


def wrap(d, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if tsize(d, t, f)[0] <= width:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


def clip(d, text, f, width):
    if tsize(d, text, f)[0] <= width:
        return text
    while text and tsize(d, text + "...", f)[0] > width:
        text = text[:-1]
    return text + "..."


ROLE = {
    "SC-01": None, "SC-10": None,
    "SC-02": ("Sales Officer", "Leads"), "SC-03": ("Sales Officer", "Applications"),
    "SC-04": ("Sales Officer", "My work"), "SC-05": ("Credit Analyst", "My work"),
    "SC-06": ("Verification Officer", "My work"), "SC-07": ("Credit Analyst", "My work"),
    "SC-08": ("Approver", "My work"), "SC-09": ("Officer (SKK)", "My work"),
    "SC-11": ("Disbursement Officer", "My work"), "SC-12": ("Sales Officer", "Simulation"),
    "SC-13": ("Sales Supervisor", "Recontest"), "SC-14": ("Business Administrator", "Parameters"),
    "SC-15": ("User Administrator", "User access"), "SC-16": ("Sales Supervisor", "Tasks"),
    "SC-17": ("Monitoring User", "Search"), "SC-18": ("Monitoring User", "Reports"),
    "SC-19": ("Monitoring User", "Audit log"),
}
MENU = {
    "Sales Officer": ["Leads", "Applications", "My work", "Simulation", "Search"],
    "Sales Supervisor": ["Leads", "My work", "Tasks", "Recontest", "Search", "Reports"],
    "Credit Analyst": ["My work", "Search", "Simulation"],
    "Verification Officer": ["My work", "Simulation"],
    "Approver": ["My work", "Search", "Simulation"],
    "Officer (SKK)": ["My work", "Simulation"],
    "Disbursement Officer": ["My work", "Simulation"],
    "Business Administrator": ["Parameters", "Audit log", "Reports", "Simulation"],
    "User Administrator": ["User access", "Simulation"],
    "Monitoring User": ["Search", "Reports", "Audit log", "Simulation"],
}
SAMPLE = {
    "User ID": "sales.officer", "Password": "........", "Full name": "Budi Example",
    "National ID": "3174000000000011", "Date of birth": "14-03-1990",
    "Mobile phone / e-mail": "081200000011 / budi@example.com",
    "Address / NPWP": "Jl. Contoh No. 1, Jakarta / 123456789012345",
    "Employer / position / start date": "PT Contoh Maju / Staff / 01-02-2020",
    "Monthly income / obligations": "12,000,000 / 1,500,000",
    "Requested amount / tenor / purpose": "60,000,000 / 24 / Working capital",
    "Amount": "50,000,000", "Tenor": "24", "Lead file": "leads_2026_11.csv",
    "Value": "13.0", "Role": "Credit Analyst", "Approval tier": "-", "Status": "Active",
    "Date range": "01-11-2026 to 10-11-2026", "Reason": "Workload balance",
    "Decision note": "Income documents are consistent.", "Remarks": "Wording to be corrected.",
    "Decline reason": "", "Recontest reason": "New payslip supplied.", "Note": "Employer confirmed by phone.",
    "Result": "Passed", "Final result": "Verified", "Hit decision": "Proceed",
    "Review reason": "Payslip unreadable.", "Adjustment reason": "Lower income than stated.",
    "Adjusted limit": "48,000,000", "Credit structure": "60,000,000 / 24 / 12.0% / 2,824,000",
    "New assignee": "credit.analyst2", "Criteria": "Status = Rejected; amount 10M-80M",
    "Decision": "Accept", "EDD task": "edd_note.pdf",
}
COLS = {
    "Application no.": "APP-2026-000042", "Applicant": "Budi Example", "National ID": "3174********0011",
    "National ID (masked)": "************0011", "Phone (masked)": "********0011", "Name": "Budi Example",
    "Employer": "PT Contoh Maju", "Status": "Submitted", "Created": "10-11-2026", "Stage": "Review",
    "Due": "11-11-2026 15:00", "Overdue": "-", "Amount": "60,000,000", "Assignee": "credit.analyst1",
    "Role": "Credit Analyst", "User ID": "credit.analyst1", "Tier": "-", "Key": "ANNUAL_RATE",
    "Description": "Annual interest rate", "Type": "Decimal", "Allowed range": "0.1-60", "Value": "12.0",
    "Last changed": "09-11-2026 / admin", "When": "10-11-2026 09:12", "Entity": "Application",
    "Action": "STATUS_CHANGE", "Actor": "sales.officer", "Change": "status: Draft -> Submitted",
    "Remarks": "-", "Check": "DHN", "Result (Clear / Hit / Error)": "Clear", "Result": "Clear",
    "Time": "10-11-2026 09:20", "Reference": "MOCK-DHN-0001", "Message": "No match", "Criterion": "Age",
    "Value ": "35", "Rule": "21-55", "Requirement": "PK approved", "Event": "Offer issued",
    "Channel": "SMS (simulated)", "Text": "Your offer is ready", "Segment": "Corporate Client",
    "Verification type": "Income", "Required": "Yes", "Verifier": "verif.officer", "Note": "-",
    "Lead status": "New", "Name; ": "",
}


def shell(role_menu):
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 60], fill=TEAL)
    d.text((24, 16), "Retail Credit Tools - Fleksi Aktif", font=font(26, True), fill=WHITE)
    if role_menu:
        role, active = role_menu
        d.text((W - 24 - tsize(d, role + " (synthetic user)", font(20))[0], 20), role + " (synthetic user)", font=font(20), fill=WHITE)
        d.rectangle([0, 60, 230, H], fill=LIGHT)
        y = 90
        for m in MENU[role]:
            if m == active:
                d.rectangle([0, y - 8, 230, y + 36], fill=TEAL)
            d.text((24, y), m, font=font(22, m == active), fill=WHITE if m == active else INK)
            y += 54
        d.text((24, H - 80), "Sign out", font=font(20), fill=GREY)
    note = "WIREFRAME - illustrative layout, synthetic data. The application is not built yet."
    d.text((W - 16 - tsize(d, note, font(16))[0], H - 28), note, font=font(16), fill=GREY)
    return img, d


def button(d, x, y, text, primary=True, danger=False):
    f = font(20, True)
    w = tsize(d, text, f)[0] + 40
    col = RED if danger else TEAL
    if primary or danger:
        d.rounded_rectangle([x, y, x + w, y + 44], 8, fill=col)
        d.text((x + 20, y + 10), text, font=f, fill=WHITE)
    else:
        d.rounded_rectangle([x, y, x + w, y + 44], 8, outline=col, width=2, fill=WHITE)
        d.text((x + 20, y + 10), text, font=f, fill=col)
    return x + w + 16


def buttons_row(d, x, y, names):
    for i, n in enumerate(names):
        danger = n.lower().startswith(("reject", "decline", "return"))
        x = button(d, x, y, n, primary=(i == 0 or danger) and not danger, danger=danger) if True else x
    return y + 60


def input_box(d, x, y, w, label, value, mandatory, ftype):
    d.text((x, y), label + (" *" if mandatory.startswith("Y") else ""), font=font(17, True), fill=INK)
    h = 76 if ftype == "Text area" else 40
    d.rounded_rectangle([x, y + 24, x + w, y + 24 + h], 6, outline=LINE, width=2, fill=WHITE)
    if ftype in ("Select",) or "Select" in ftype:
        d.text((x + w - 28, y + 32), "v", font=font(18, True), fill=GREY)
    if ftype == "Switch":
        d.rounded_rectangle([x + 10, y + 32, x + 66, y + 54], 11, fill=TEAL)
        d.ellipse([x + 46, y + 33, x + 64, y + 53], fill=WHITE)
        d.text((x + 80, y + 32), value, font=font(18), fill=INK)
        return y + 24 + h + 20
    if ftype.startswith("File"):
        d.rounded_rectangle([x + 8, y + 31, x + 150, y + 24 + h - 7], 5, outline=TEAL, width=2)
        d.text((x + 20, y + 36), "Choose file", font=font(17), fill=TEAL)
        d.text((x + 170, y + 36), clip(d, value or "no file chosen", font(17), w - 190), font=font(17), fill=GREY)
        return y + 24 + h + 20
    if ftype == "Checkbox list":
        for i, it in enumerate(["ID check done", "Signed forms complete", "Collateral N/A confirmed", "Fee schedule shown", "Customer briefed"][:5]):
            d.rectangle([x + 10, y + 34 + i * 0, x + 10, y + 34], outline=LINE)
        return y + 24 + h + 20
    f = font(18)
    for i, ln in enumerate(wrap(d, value, f, w - 24)[: 3 if ftype == "Text area" else 1]):
        d.text((x + 12, y + 33 + i * 24), ln, font=f, fill=INK if value else GREY)
    return y + 24 + h + 20


def table(d, x, y, w, headers, rows=3):
    f = font(17, True)
    n = max(1, len(headers))
    cw = w // n
    d.rectangle([x, y, x + w, y + 36], fill=TEAL)
    for i, h in enumerate(headers):
        d.text((x + i * cw + 8, y + 8), clip(d, h, f, cw - 14), font=f, fill=WHITE)
    fr = font(16)
    for r in range(rows):
        yy = y + 36 + r * 36
        d.rectangle([x, yy, x + w, yy + 36], outline=LINE, fill=LIGHT if r % 2 else WHITE)
        for i, h in enumerate(headers):
            v = COLS.get(h, COLS.get(h.replace(" (Clear / Hit / Error)", ""), "..."))
            if h == "Application no.":
                v = "APP-2026-%06d" % (42 + r)
            d.text((x + i * cw + 8, yy + 9), clip(d, v, fr, cw - 14), font=fr, fill=INK)
    return y + 36 + rows * 36 + 20


def title(d, sc):
    d.text((260, 84), sc["name"], font=font(34, True), fill=TEAL)
    d.text((260, 130), "%s   |   Route: %s" % (sc["id"], sc["route"]), font=font(18), fill=GREY)
    d.line([260, 160, W - 30, 160], fill=LINE, width=2)


def cols_of(fmt):
    parts = [p.strip() for p in fmt.split(";") if p.strip()]
    return parts if len(parts) > 1 else None


INPUT_TYPES = ("Text", "Password", "Number", "Select", "Date", "Text area", "File", "Switch", "Checkbox list")


def draw_generic(sc):
    img, d = shell(ROLE[sc["id"]])
    title(d, sc)
    y = 185
    inputs, shown, tabs = [], [], []
    for f in sc["fields"]:
        name, desc, ftype, mand, fmt = f[0], f[1], f[2], f[3], f[4]
        if ftype == "Table":
            tabs.append(f)
        elif any(t in ftype for t in INPUT_TYPES) and ftype not in ("Tab", "Tag"):
            inputs.append(f)
        else:
            shown.append(f)
    # read-only summary card
    if shown:
        h = 40 + 30 * len(shown)
        d.rounded_rectangle([260, y, W - 30, y + h], 8, fill=LIGHT, outline=LINE)
        yy = y + 14
        for f in shown:
            d.text((280, yy), clip(d, f[0] + ":", font(18, True), 300), font=font(18, True), fill=TEAL)
            d.text((600, yy), clip(d, f[1], font(18), W - 660), font=font(18), fill=INK)
            yy += 30
        y += h + 20
    # inputs in two columns
    colw = 620
    col = 0
    rowmax = y
    ycur = [y, y]
    for f in inputs[:10]:
        ftype = f[2].split(" / ")[0] if " / " in f[2] else f[2]
        x = 260 + col * (colw + 40)
        val = SAMPLE.get(f[0], "")
        ycur[col] = input_box(d, x, ycur[col], colw, f[0], val, f[3], ftype)
        col = 0 if ycur[0] <= ycur[1] else 1
    y = max(ycur)
    for f in tabs[:2]:
        d.text((260, y), f[0], font=font(20, True), fill=TEAL)
        cols = cols_of(f[4]) or [f[0]]
        y = table(d, 260, y + 30, W - 290, cols[:7], rows=3)
        if y > H - 150:
            break
    bx = 260
    for i, b in enumerate(sc["buttons"][:6]):
        danger = b.lower().startswith(("reject", "decline", "return"))
        bx = button(d, bx, min(y + 6, H - 90), b, primary=(i == 0) and not danger, danger=danger)
        if not (i == 0 or danger):
            pass
    return img


def draw_login(sc):
    img, d = shell(None)
    d.rounded_rectangle([480, 190, 1120, 760], 14, outline=LINE, width=2, fill=WHITE)
    d.text((520, 220), "Sign in", font=font(40, True), fill=TEAL)
    d.text((520, 280), "Use your bank staff account (mock directory).", font=font(18), fill=GREY)
    input_box(d, 520, 330, 560, "User ID", "sales.officer", "Y", "Text")
    input_box(d, 520, 450, 560, "Password", "........", "Y", "Password")
    button(d, 520, 580, "Sign in")
    d.text((520, 650), "Demo users:", font=font(18, True), fill=INK)
    x = 520
    for n in ("Sales Officer", "Sales Supervisor", "Credit Analyst", "Approver", "Admin"):
        f = font(15)
        w = tsize(d, n, f)[0] + 20
        if x + w > 1090:
            break
        d.rounded_rectangle([x, 685, x + w, 715], 6, outline=TEAL, width=2)
        d.text((x + 10, 691), n, font=f, fill=TEAL)
        x += w + 8
    d.text((480, 160), sc["id"] + " - " + sc["name"] + "   |   Route: " + sc["route"], font=font(18), fill=GREY)
    d.rounded_rectangle([480, 780, 1120, 840], 8, fill=(253, 236, 236))
    d.text((500, 798), "Failure state: \"Invalid user ID or password\" (ref 7f3a2c1e)", font=font(18), fill=RED)
    return img


def draw_detail_checks(sc):
    img, d = shell(ROLE[sc["id"]])
    title(d, sc)
    d.rounded_rectangle([260, 180, W - 30, 280], 8, fill=LIGHT, outline=LINE)
    d.text((280, 192), "APP-2026-000042   |   Budi Example   |   60,000,000 / 24 months   |   Status: Data checking", font=font(20, True), fill=TEAL)
    d.text((280, 226), "Owner: sales.officer    Assignee: credit.analyst1    Tier: -    Risk band: -", font=font(18), fill=INK)
    d.rounded_rectangle([W - 260, 232, W - 50, 268], 6, fill=RED)
    d.text((W - 245, 238), "Adverse result", font=font(20, True), fill=WHITE)
    x = 260
    for t in ("Checks", "Documents", "Timeline", "Audit trail", "Notifications"):
        f = font(19, t == "Checks")
        w = tsize(d, t, f)[0] + 36
        d.rectangle([x, 300, x + w, 340], fill=TEAL if t == "Checks" else WHITE, outline=LINE)
        d.text((x + 18, 309), t, font=f, fill=WHITE if t == "Checks" else INK)
        x += w + 4
    checks = [("DHN", "Hit"), ("AML", "Clear"), ("Central Deduplication", "Clear"), ("ICR Internal", "Clear"),
              ("Dukcapil", "Clear"), ("NPWP", "Clear"), ("SLIK Deduplication", "Clear"), ("SLIK Rules", "Error"), ("ICR External", "Clear")]
    y = 360
    d.rectangle([260, y, W - 30, y + 34], fill=TEAL)
    for i, h in enumerate(("Check", "Result", "Time", "Reference", "Decision (per Hit)")):
        d.text((272 + i * 250, y + 7), h, font=font(17, True), fill=WHITE)
    for r, (c, res) in enumerate(checks):
        yy = y + 34 + r * 38
        d.rectangle([260, yy, W - 30, yy + 38], outline=LINE, fill=LIGHT if r % 2 else WHITE)
        d.text((272, yy + 9), c, font=font(17), fill=INK)
        col = RED if res == "Hit" else ((200, 120, 0) if res == "Error" else (30, 130, 70))
        d.text((522, yy + 9), res, font=font(17, True), fill=col)
        d.text((772, yy + 9), "10-11-2026 09:20", font=font(17), fill=INK)
        d.text((1022, yy + 9), "MOCK-%s-%04d" % (c[:3].upper(), r + 1), font=font(17), fill=INK)
        if res == "Hit":
            d.rounded_rectangle([1272, yy + 5, 1400, yy + 33], 5, outline=LINE, width=2)
            d.text((1282, yy + 9), "Proceed  v", font=font(16), fill=INK)
        if res == "Error":
            d.text((1272, yy + 9), "Retry check (1 of 3)", font=font(16), fill=TEAL)
    y = y + 34 + 9 * 38 + 24
    d.text((260, y), "Hit reason (mandatory, max 500): DHN match reviewed - same name, different birth date.", font=font(17), fill=INK)
    bx = 260
    for i, b in enumerate(("Proceed", "Reject", "Complete EDD")):
        bx = button(d, bx, y + 36, b, primary=(i != 1), danger=(i == 1))
    d.text((bx + 20, y + 48), "(Sales Supervisor sees Forward / Return when status is Submitted)", font=font(16), fill=GREY)
    return img


def draw_landing(sc):
    img, d = shell(None)
    d.rectangle([0, 0, W, 60], fill=TEAL)
    d.rounded_rectangle([420, 130, 1180, 780], 14, outline=LINE, width=2, fill=WHITE)
    d.text((460, 160), "Your Fleksi Aktif offer", font=font(36, True), fill=TEAL)
    rows = [("Applicant", "Budi Example"), ("Loan amount", "IDR 60,000,000"), ("Tenor", "24 months"),
            ("Monthly instalment", "IDR 2,824,000"), ("Annual rate", "12.0 %"), ("Valid until", "17-11-2026")]
    y = 240
    for k, v in rows:
        d.text((460, y), k, font=font(22), fill=GREY)
        d.text((800, y), v, font=font(22, True), fill=INK)
        y += 52
    d.text((460, y + 10), "Reason if you decline (optional)", font=font(17, True), fill=INK)
    d.rounded_rectangle([460, y + 40, 1140, y + 110], 6, outline=LINE, width=2)
    button(d, 460, y + 140, "Accept")
    button(d, 620, y + 140, "Decline", danger=True)
    d.rounded_rectangle([420, 810, 1180, 870], 8, fill=(253, 236, 236))
    d.text((440, 828), "Used or expired link: \"This link is no longer valid\" (no data shown)", font=font(18), fill=RED)
    d.text((420, 100), sc["id"] + " - " + sc["name"] + "   |   Route: " + sc["route"], font=font(18), fill=GREY)
    return img


def draw_screen(sc):
    if sc["id"] == "SC-01":
        return draw_login(sc)
    if sc["id"] == "SC-05":
        return draw_detail_checks(sc)
    if sc["id"] == "SC-10":
        return draw_landing(sc)
    return draw_generic(sc)


def build_all(outdir):
    os.makedirs(outdir, exist_ok=True)
    out = {}
    for sc in SCREENS:
        p = os.path.join(outdir, "%s.png" % sc["id"])
        draw_screen(sc).save(p)
        out[sc["id"]] = p
    p = os.path.join(outdir, "process.png"); diagrams.draw_process().save(p); out["process"] = p
    p = os.path.join(outdir, "lifecycle.png"); diagrams.draw_lifecycle().save(p); out["lifecycle"] = p
    return out


if __name__ == "__main__":
    import sys
    print(build_all(sys.argv[1] if len(sys.argv) > 1 else "/tmp/loan_img"))
