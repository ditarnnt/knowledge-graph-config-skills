#!/usr/bin/env python3
"""Stage 3 (G3) RTM workbook for the loan app: adds API, TC and ENT columns, TSD assumptions, questions, decisions, findings and the G3 handoff.
Builds on the stage 2 data (runs the stage 2 script up to the workbook definition). Code / UT / FT columns stay empty until their stage."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
src = (HERE / "loan_rtm_stage2.py").read_text()
ns = {"__file__": str(HERE / "loan_rtm_stage2.py"), "__name__": "stage2"}
exec(compile(src[:src.index("H = [")], "loan_rtm_stage2.py", "exec"), ns)

from xlsx_write import write_workbook                          # noqa: E402
from loan_fsd import content_core as C                          # noqa: E402
from loan_tsd import content_arch as A, content_api as P, content_gate as G   # noqa: E402
from loan_tsd import build_tsd as T                             # noqa: E402

ROOT = ns["ROOT"]
rows, fr_rows, asm, oq, dec, rf = ns["rows"], ns["fr_rows"], ns["asm"], ns["oq"], ns["dec"], ns["rf"]
by_br = ns["by_br"]

ENT_BY_F = {}
for e, fs in T.ENT_FR.items():
    for f in fs:
        ENT_BY_F.setdefault(f, []).append(e)


def srt(xs):
    return sorted(set(xs))


def tcent(f):
    return ", ".join(srt(T.TC_BY_F.get(f, []))) + (" / " + ", ".join(srt(ENT_BY_F.get(f, []))) if ENT_BY_F.get(f) else "")


# BR rows: fill API and TC / ENT; gap text
for r in rows:
    fs = by_br.get(r[0], [])
    api = srt(a for f in fs for a in T.API_BY_F.get(f[0], []))
    tc = srt(t for f in fs for t in T.TC_BY_F.get(f[0], []))
    ent = srt(e for f in fs for e in ENT_BY_F.get(f[0], []))
    r[8] = ", ".join(api)
    r[12] = ", ".join(tc + ent)
    r[13] = "Code / UT / FT pending (stages 4-6)" if api else "NO API - GAP"

for r in fr_rows:
    f = r[0].replace("LON-", "")
    r[6] = ", ".join(T.API_BY_F.get(f, []))
    r[10] = tcent(f)
    r[11] = "Code / UT / FT pending (stages 4-6)"

nf_rows = [["LON-" + n[0], n[1], ", ".join(T.TC_BY_F.get(n[0], [])), ", ".join(T.API_BY_F.get(n[0], [])) or "-", "", "", "", "Code / UT / FT pending"] for n in C.NONFUNCTIONAL]

for a in P.NEW_ASM:
    asm.append([a[0], a[1], a[2], a[3], "TSD s.10.3", "Open - needs confirmation"])
for q in P.NEW_OQ:
    oq.append([q[0], q[1], q[2], q[3], q[4], "TSD s.10.3", q[5]])

for d in dec:
    if d[0] == "DEC-004":
        d[4] = "Approved by user at G3 (detailed as DEC-015)"
for d in P.DECISIONS:
    dec.append([d[0], "2026-11-10", d[1], "TSD s.10.2", ("Approved by user at G3" if d[3].startswith("Approved") else "Designed (in TSD v1.0)")])

for r in rf:
    if r[0] == "RF-012":
        r[5] = "Closed (see RF-019)"
    if r[0] == "RF-009":
        r[5] = "Open (DEC-015)"
for g in G.FINDINGS:
    rf.append([g[0], g[1], g[2], g[3], g[4], "Open"])

api_rows = [[a[0], a[1] + " " + a[2], a[3], a[4], a[5], ", ".join("LON-" + c for c in a[6]), "", "", ""] for a in P.APIS]
int_rows = [[i[0], i[1], i[2], i[3], i[5], i[6]] for i in A.INTEGRATIONS]
ent_rows = [[e[0], e[1], e[2], ", ".join("LON-" + f for f in T.ENT_FR[e[0]])] for e in A.ENTITIES]
comp_rows = [[c[0], c[1], c[2], ", ".join("LON-" + f for f in c[4])] for c in A.COMPONENTS]

handoff_g2 = ns["handoff"]
handoff_g3 = [list(x) for x in G.handoff(len(A.COMPONENTS), len(P.APIS), len(A.ENTITIES), len(A.INTEGRATIONS), "1.0", "Approved (G3, user approval)")]
handoff_g3.append(["Gate result", "G3: Pass with findings (recommendation) - evidence: TSD s.10.4, s.10.5, sheet 'Review Findings' (RF-017..RF-023). Approved by the user at G3."])

H = ["BR", "Business requirement", "Process area", "BR status", "BRD source ref", "FR (FSD)", "SC (FSD)", "Planned FSD tests", "API (TSD)", "Code", "UT", "FT", "TC / ENT (TSD)", "Gap"]
write_workbook(ROOT / "rtm" / "RTM_loan.xlsx", [
    ("RTM", H, rows, [9, 60, 18, 24, 34, 22, 20, 18, 30, 12, 10, 10, 40, 34]),
    ("FR", ["FR", "Function", "BR", "Screens", "Rules", "Acceptance criteria tests", "API", "Code", "UT", "FT", "TC / ENT", "Gap"], fr_rows, [10, 40, 24, 16, 36, 40, 24, 10, 10, 10, 40, 30]),
    ("NFR", ["NF", "Requirement", "TC (TSD)", "API", "Code", "UT", "FT", "Gap"], nf_rows, [10, 36, 18, 12, 10, 10, 10, 30]),
    ("API", ["API", "Method path", "Purpose", "Roles", "TC", "FR / NF", "Code", "UT / IT", "FT"], api_rows, [9, 46, 60, 36, 8, 22, 10, 10, 10]),
    ("TC", ["TC", "Component", "Code location", "Functions"], comp_rows, [8, 40, 80, 40]),
    ("ENT", ["ENT", "Table", "Description", "Functions"], ent_rows, [8, 26, 50, 30]),
    ("INT", ["INT", "System", "Direction", "Port", "Used by", "FSD basis"], int_rows, [8, 32, 12, 50, 10, 24]),
    ("Assumptions", ["ID", "Assumption", "Why needed / used in", "Confirm with", "Source", "Status"], asm, [10, 70, 40, 28, 12, 30]),
    ("Open Questions", ["ID", "Question", "Affects", "Related", "Owner", "Source", "Status"], oq, [10, 70, 36, 22, 24, 12, 10]),
    ("Decision Log", ["ID", "Date", "Decision", "Basis", "Status"], dec, [10, 12, 80, 22, 30]),
    ("Review Findings", ["ID", "Severity", "Finding", "Evidence", "Recommendation", "Status"], rf, [10, 10, 70, 24, 60, 14]),
    ("Handoff G2", ["Field", "Value"], handoff_g2, [28, 110]),
    ("Handoff G3", ["Field", "Value"], handoff_g3, [28, 110]),
])
miss_api = [r[0] for r in rows if not r[8]]
print("BR rows", len(rows), "no API:", miss_api, "| FR", len(fr_rows), "API", len(api_rows), "ASM", len(asm), "OQ", len(oq), "DEC", len(dec), "RF", len(rf))
