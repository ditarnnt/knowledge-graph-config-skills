"""Collects all functional test cases and runs the coverage self-check (stage 6). Plain ASCII only."""
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(TOOLS))

from loan_ft import common  # noqa: E402
from loan_ft import cases_a, cases_b, cases_c  # noqa: E402,F401
from loan_fsd import build_fsd as _fsd  # noqa: E402
from loan_fsd.content_core import FUNCTIONS, RULES, NONFUNCTIONAL  # noqa: E402
from loan_fsd.content_screens import SCENARIOS  # noqa: E402

CASES = common.CASES
SCEN = {s[0]: s[1] for s in SCENARIOS}


def check():
    problems = []
    ids = [c["tc"] for c in CASES]
    if len(ids) != len(set(ids)):
        problems.append("duplicate case ids: %s" % sorted({i for i in ids if ids.count(i) > 1}))
    pre = set(_fsd.TEST_ID.values())
    missing_pre = sorted(pre - set(ids))
    if missing_pre:
        problems.append("pre-assigned ids not used: %s" % missing_pre)
    text_fsd = " ".join(c["fsd"] for c in CASES)
    for f in FUNCTIONS:
        if "LON-" + f[0].replace("F", "F") not in text_fsd and ("LON-" + f[0]) not in text_fsd:
            problems.append("FR not covered: %s" % f[0])
    for i in range(1, len(RULES) + 1):
        if "BRL-%02d" % i not in text_fsd:
            problems.append("BRL not covered: BRL-%02d" % i)
    for n in NONFUNCTIONAL:
        if "LON-" + n[0] not in text_fsd:
            problems.append("NF not covered: %s" % n[0])
    for s in range(1, 15):
        if "SEC-%02d" % s not in text_fsd:
            problems.append("SEC not covered: SEC-%02d" % s)
    for i in range(1, 11):
        if "NFR-%02d" % i not in text_fsd:
            problems.append("NFR not covered: NFR-%02d" % i)
    for c in CASES:
        for k in ("fsd", "api", "role", "pre", "steps", "exp"):
            if not c[k]:
                problems.append("%s: empty %s" % (c["tc"], k))
        if c["tc"][:4] not in SCEN:
            problems.append("%s: unknown scenario" % c["tc"])
    # numbering inside each scenario must be gap free
    by = {}
    for c in CASES:
        by.setdefault(c["tc"][:4], []).append(int(c["tc"][-3:]))
    for ts, nums in by.items():
        if sorted(nums) != list(range(1, len(nums) + 1)):
            problems.append("%s numbering has gaps: %s" % (ts, sorted(nums)))
    return problems


def ordered():
    return sorted(CASES, key=lambda c: (c["tc"][:4], int(c["tc"][-3:])))


if __name__ == "__main__":
    probs = check()
    print("cases:", len(CASES))
    per = {}
    for c in CASES:
        per[c["tc"][:4]] = per.get(c["tc"][:4], 0) + 1
    print(per)
    print("positive:", sum(c["type"] == "Positive" for c in CASES), "negative:", sum(c["type"] == "Negative" for c in CASES))
    print("problems:", len(probs))
    for p in probs:
        print(" -", p)
