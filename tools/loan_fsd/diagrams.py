"""Process-flow and status-lifecycle diagrams (PIL). Elbow connectors, no crossings."""
import math
from PIL import Image, ImageDraw

from .content_core import STATUSES

TEAL = (0, 83, 93)
LIGHT = (230, 242, 243)
GREY = (120, 130, 135)
LINE = (166, 185, 188)
RED = (192, 57, 43)
WHITE = (255, 255, 255)
INK = (30, 40, 45)


def _font(sz, bold=False):
    from PIL import ImageFont
    return ImageFont.truetype("/System/Library/Fonts/Supplemental/" + ("Arial Bold.ttf" if bold else "Arial.ttf"), sz)


def _wrap(d, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


def box(d, x, y, w, h, text, fill=WHITE, outline=TEAL, bold=False, sz=17):
    d.rounded_rectangle([x, y, x + w, y + h], 10, fill=fill, outline=outline, width=2)
    f = _font(sz, bold)
    lines = _wrap(d, text, f, w - 14)
    yy = y + (h - len(lines) * (sz + 4)) // 2
    for ln in lines:
        d.text((x + (w - d.textlength(ln, font=f)) // 2, yy), ln, font=f, fill=INK)
        yy += sz + 4


def head(d, x2, y2, ang, col):
    for s in (-0.45, 0.45):
        d.line([x2, y2, x2 - 13 * math.cos(ang + s), y2 - 13 * math.sin(ang + s)], fill=col, width=3)


def line_arrow(d, pts, col=TEAL):
    for a, b in zip(pts, pts[1:]):
        d.line([a, b], fill=col, width=3)
    (x1, y1), (x2, y2) = pts[-2], pts[-1]
    head(d, x2, y2, math.atan2(y2 - y1, x2 - x1), col)


def draw_process(W=1900, H=900):
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    d.text((30, 18), "Fleksi Aktif New Booking - end-to-end process (who does what)", font=_font(28, True), fill=TEAL)
    lanes = ["Applicant", "Sales Officer / Supervisor", "System (mock adapters)", "Credit Analyst / EDD / Verification", "Approver", "Officer / Team Leader / Disbursement"]
    lh, top = 118, 70
    for i, n in enumerate(lanes):
        y = top + i * lh
        d.rectangle([20, y, W - 20, y + lh], outline=LINE, fill=LIGHT if i % 2 == 0 else WHITE)
        d.text((30, y + 6), n, font=_font(16, True), fill=TEAL)
    steps = [
        (1, "Upload leads; start application"), (1, "Enter data, upload documents, submit"), (1, "Supervisor: forward or return"),
        (2, "Run 4 internal and 5 external checks"), (3, "Decide each Hit; EDD on AML Hit"), (3, "Verification, TOB, limit, score"),
        (4, "Approve, reject or return by tier"), (5, "SKK review: Officer, Team Leader"), (0, "Open link: accept or decline"),
        (2, "Generate PK and insurance letter"), (5, "PK review; COP; requirements"), (5, "Disburse"),
        (2, "Loan account, CEMTEX, notify, audit"),
    ]
    bw, bh, step, x0 = 124, 72, 142, 40
    pos = []
    for i, (lane, text) in enumerate(steps):
        x = x0 + i * step
        y = top + lane * lh + 38
        box(d, x, y, bw, bh, text, sz=14)
        d.text((x + 4, y - 15), str(i + 1), font=_font(13, True), fill=TEAL)
        pos.append((x, y))
    for (xa, ya), (xb, yb) in zip(pos, pos[1:]):
        if abs(ya - yb) < 2:
            line_arrow(d, [(xa + bw, ya + bh // 2), (xb, yb + bh // 2)])
        else:
            xm = xa + bw + (xb - xa - bw) // 2
            line_arrow(d, [(xa + bw, ya + bh // 2), (xm, ya + bh // 2), (xm, yb + bh // 2), (xb, yb + bh // 2)])
    d.text((30, H - 40), "Negative exits not drawn: Reject (checks, verification, TOB, approval) -> recontest once; Decline or Expire by the applicant. Illustrative diagram.", font=_font(15), fill=GREY)
    return img


def draw_lifecycle(W=1600, H=1000):
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    d.text((30, 18), "Application status lifecycle", font=_font(28, True), fill=TEAL)
    label = {c: l for c, l, _, _ in STATUSES}
    grid = {
        "RETURNED": (1, 0),
        "DRAFT": (0, 1), "SUBMITTED": (1, 1), "DATA_CHECK": (2, 1), "VERIFICATION": (3, 1), "CREDIT": (4, 1),
        "APPROVAL": (4, 2), "SKK_REVIEW": (3, 2), "OFFER_SENT": (2, 2), "PK_REVIEW": (1, 2),
        "PRE_DISB": (1, 3), "DISBURSED": (0, 3), "DECLINED": (2, 3), "EXPIRED": (3, 3),
        "REJECTED": (1, 4), "RECONTEST": (2, 4),
    }
    bw, bh = 220, 70
    cx = lambda c: 60 + c * 300
    cy = lambda r: 80 + r * 190
    bad = ("REJECTED", "DECLINED", "EXPIRED")
    for k, (c, r) in grid.items():
        fill = (253, 236, 236) if k in bad else ((225, 240, 228) if k == "DISBURSED" else LIGHT)
        box(d, cx(c), cy(r), bw, bh, label[k], fill=fill, outline=RED if k in bad else TEAL, bold=True, sz=20)

    def mid(k, side):
        c, r = grid[k]
        x, y = cx(c), cy(r)
        return {"l": (x, y + bh // 2), "r": (x + bw, y + bh // 2), "t": (x + bw // 2, y), "b": (x + bw // 2, y + bh)}[side]

    def h_arrow(a, b, dy=0):
        (x1, y1), (x2, y2) = mid(a, "r" if grid[a][0] < grid[b][0] else "l"), mid(b, "l" if grid[a][0] < grid[b][0] else "r")
        line_arrow(d, [(x1, y1 + dy), (x2, y2 + dy)])

    def v_arrow(a, b, dx=0):
        (x1, y1), (x2, y2) = mid(a, "b" if grid[a][1] < grid[b][1] else "t"), mid(b, "t" if grid[a][1] < grid[b][1] else "b")
        line_arrow(d, [(x1 + dx, y1), (x2 + dx, y2)])

    for a, b in (("DRAFT", "SUBMITTED"), ("SUBMITTED", "DATA_CHECK"), ("DATA_CHECK", "VERIFICATION"), ("VERIFICATION", "CREDIT"),
                 ("APPROVAL", "SKK_REVIEW"), ("SKK_REVIEW", "OFFER_SENT"), ("OFFER_SENT", "PK_REVIEW"), ("PRE_DISB", "DISBURSED")):
        h_arrow(a, b)
    h_arrow("REJECTED", "RECONTEST", -10)
    h_arrow("RECONTEST", "REJECTED", 10)
    v_arrow("SUBMITTED", "RETURNED", -14)
    v_arrow("RETURNED", "SUBMITTED", 14)
    v_arrow("CREDIT", "APPROVAL", -14)
    v_arrow("APPROVAL", "CREDIT", 14)
    v_arrow("PK_REVIEW", "PRE_DISB")
    v_arrow("OFFER_SENT", "DECLINED")
    x1, y1 = mid("OFFER_SENT", "b")
    x2, y2 = mid("EXPIRED", "t")
    ym = cy(2) + bh + 40
    line_arrow(d, [(x1 + 60, y1), (x1 + 60, ym), (x2, ym), (x2, y2)])
    red = _font(15, True)
    d.text((cx(2) - 20, cy(1) + bh + 8), "Reject -> Rejected", font=red, fill=RED)
    d.text((cx(3) - 20, cy(1) + bh + 8), "Reject -> Rejected", font=red, fill=RED)
    d.text((cx(4) + 20, cy(1) - 24), "Reject -> Rejected", font=red, fill=RED)
    d.text((cx(4) + 20, cy(2) + bh + 8), "Reject -> Rejected", font=red, fill=RED)
    d.text((cx(1) + bw // 2 + 24, cy(0) + bh + 40), "Return / resubmit", font=_font(15), fill=GREY)
    d.text((cx(4) - 90, cy(1) + bh + 55), "Return for clarification", font=_font(15), fill=GREY)
    d.text((cx(1) - 20, cy(4) + bh + 14), "Rejected from: Data checking, Verification, Credit assessment, Approval.", font=_font(16), fill=INK)
    d.text((cx(1) - 20, cy(4) + bh + 38), "Recontest (once): Accept returns to the status it was rejected from; Decline keeps Rejected.", font=_font(16), fill=INK)
    d.text((30, H - 30), "Terminal: Disbursed, Declined, Expired. Illustrative diagram.", font=_font(15), fill=GREY)
    return img
