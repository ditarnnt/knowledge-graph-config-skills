"""Helpers for the Loan functional test script (stage 6). Plain ASCII only.

A case is built with C(...). Tokens in `fsd`:  F01 = LON-F01, NF10 = LON-NF10, B05 = BRL-05, S04 = SEC-04, N01 = NFR-01.
`api` is a string of API numbers ("02 03" -> API-02, API-03). When `api` is None it is derived from the F tokens
through the TSD API table (tools/loan_tsd/content_api.py).
Note Dev is filled from the real automated tests of stage 5 (tests that cite the same FR) - it is a hint, not a result.
"""
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(TOOLS))

from loan_tsd.content_api import APIS  # noqa: E402
import loan_code_docs as _docs  # noqa: E402  (only reads the test sources; writes nothing on import)

FR_TESTS = _docs.FR_TESTS

# ---- test data conventions (documented in the Ringkasan sheet) ---------------------------------------------
# 16-digit national ID = 8 prefix digits + 3 unique digits + 3 score digits + 2 tail digits (ASM-045).
ID = {
    "A": "3171010150178000",      # Clear, score 780, band A
    "B": "3171010150270000",      # Clear, score 700, band B
    "DHN": "3171010150365081",    # DHN Hit (tail 81)
    "AML": "3171010150470088",    # AML Hit (tail 88) -> EDD
    "DUK_E": "3171010150570094",  # Dukcapil persistent Error (tail 94)
    "DUK_T": "3171010150670074",  # Dukcapil transient Error (tail 74)
    "SC_E": "3171010150770090",   # Scoring persistent Error (tail 90)
    "SC_T": "3171010150870070",   # Scoring transient Error (tail 70)
    "CB": "3171010150970010",     # Core banking fails (tail 10)
    "CEM": "3171010151070020",    # CEMTEX fails (tail 20)
    "D": "3171010151140000",      # Clear, score 400, band D
    "C": "3171010151250000",      # Clear, score 500, band C
}
STD = ("Test Applicant One; DOB 1988-05-10; phone 081234567801; test.one@example.com; "
       "address Jl. Uji Coba No. 1, Jakarta Selatan; NPWP 123456789012345; employer PT Uji Coba; position Staff; "
       "employment start 2018-01-01; income 14000000; obligations 1000000; amount 20000000; tenor 24; purpose EDUCATION")
PW = "demo password (README section 4)"

ROLE_OF = {
    "sales.01": "Sales Officer", "sales.02": "Sales Officer", "supv.001": "Sales Supervisor", "supv.002": "Sales Supervisor",
    "edd.001": "EDD Officer", "edd.002": "EDD Officer", "verif.01": "Verification Officer", "verif.02": "Verification Officer",
    "credit.01": "Credit Analyst", "credit.02": "Credit Analyst", "approver.t1": "Approver (tier 1)",
    "approver.t2": "Approver (tier 2)", "approver.t3": "Approver (tier 3)", "letter.off1": "Letter Officer",
    "letter.tl01": "Letter Team Leader", "disb.0001": "Disbursement Officer", "bizadmin": "Business Administrator",
    "useradmin": "User Administrator", "monitor.01": "Monitoring User",
}

PREFIX = {"F": "LON-F", "NF": "LON-NF", "B": "BRL-", "S": "SEC-", "N": "NFR-"}
_API_BY_FR = {}
for _a in APIS:
    for _f in _a[6]:
        _API_BY_FR.setdefault(_f, []).append(_a[0])

CASES = []


def _numbered(x):
    if isinstance(x, (list, tuple)):
        return "\n".join("%d. %s" % (i + 1, s) for i, s in enumerate(x))
    return x


def _tokens(fsd):
    out = []
    for t in fsd.split():
        m = re.match(r"^(NF|F|B|S|N)(\d{2})$", t)
        if not m:
            raise ValueError("bad token %r" % t)
        out.append(PREFIX[m.group(1)] + m.group(2))
    return out


def C(tc, module, desc, typ, prio, pre, steps, exp, data, fsd, role, api=None, note=""):
    """Register one functional test case. `tc` is TSnn-TCnnn."""
    assert re.match(r"^TS\d{2}-TC\d{3}$", tc), tc
    assert typ in ("Positive", "Negative"), tc
    assert prio in ("Tinggi", "Sedang", "Rendah"), tc
    toks = _tokens(fsd)
    if api is None:
        ids = []
        for t in toks:
            if t.startswith("LON-F"):
                for a in _API_BY_FR.get("F" + t[-2:], []):
                    if a not in ids:
                        ids.append(a)
        api_txt = ", ".join(ids)
    else:
        api_txt = ", ".join("API-" + n for n in api.split())
    # Note Dev: automated tests (stage 5) that cite the same FR; at most 3 per FR, 6 in total
    hint = []
    for t in toks:
        if t.startswith("LON-"):
            for tid in FR_TESTS.get(t, [])[:3]:
                if tid not in hint:
                    hint.append(tid)
    nd = ("Developer tests on the same FR (stage 5): " + ", ".join(hint[:6]) + ". ") if hint else ""
    CASES.append({
        "tc": tc, "module": module, "desc": desc, "type": typ, "prio": prio,
        "pre": _numbered(pre), "steps": _numbered(steps), "exp": _numbered(exp) if isinstance(exp, (list, tuple)) else exp,
        "data": data, "fsd": ", ".join(toks), "api": api_txt, "role": role,
        "note": (nd + note).strip(),
    })
