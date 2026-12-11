#!/usr/bin/env python3
"""POC stage timer and usage log (RFP: Token Calculation, Forecasting Plan Usage).

Writes knowledge/poc/usage-log.csv. Stdlib only. Nothing here estimates tokens:
--tokens must come from the Bob usage display or the admin portal, or stay empty.

  python3 tools/poc_log.py start  <case> <stage>
  python3 tools/poc_log.py end    <case> <stage> [--tokens N] [--bobcoins N] [--note TEXT]
  python3 tools/poc_log.py report [<case>]

<case>  = app or RFP case, e.g. my-app or rfp-qa-test-design
<stage> = e.g. fsd, tsd, code, ut, ft, rtm, or any short label
"""
import argparse
import csv
import sys
from datetime import datetime
from pathlib import Path

LOG = Path(__file__).resolve().parent.parent / "knowledge" / "poc" / "usage-log.csv"
FIELDS = ["case", "stage", "start", "end", "minutes", "tokens", "bobcoins", "note"]


def read_rows():
    if not LOG.exists():
        return []
    with LOG.open(newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def write_rows(rows):
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)


def now():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def cmd_start(args):
    rows = read_rows()
    rows.append({"case": args.case, "stage": args.stage, "start": now(), "end": "",
                 "minutes": "", "tokens": "", "bobcoins": "", "note": ""})
    write_rows(rows)
    print(f"started {args.case}/{args.stage}")


def cmd_end(args):
    rows = read_rows()
    for row in reversed(rows):
        if row["case"] == args.case and row["stage"] == args.stage and not row["end"]:
            end = datetime.now().astimezone()
            start = datetime.fromisoformat(row["start"])
            row["end"] = end.isoformat(timespec="seconds")
            row["minutes"] = f"{(end - start).total_seconds() / 60:.1f}"
            row["tokens"] = "" if args.tokens is None else str(args.tokens)
            row["bobcoins"] = "" if args.bobcoins is None else str(args.bobcoins)
            row["note"] = args.note or ""
            write_rows(rows)
            print(f"ended {args.case}/{args.stage}: {row['minutes']} min")
            return
    sys.exit(f"no open timer for {args.case}/{args.stage}")


def cmd_report(args):
    rows = [r for r in read_rows() if not args.case or r["case"] == args.case]
    if not rows:
        print("no rows")
        return
    total = 0.0
    print(f"{'case':<26}{'stage':<12}{'min':>8}{'tokens':>12}{'bobcoins':>10}  note")
    for r in rows:
        minutes = float(r["minutes"]) if r["minutes"] else 0.0
        total += minutes
        print(f"{r['case']:<26}{r['stage']:<12}{r['minutes'] or 'open':>8}{r['tokens'] or '-':>12}"
              f"{r['bobcoins'] or '-':>10}  {r['note']}")
    print(f"total minutes: {total:.1f}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("start")
    p.add_argument("case")
    p.add_argument("stage")
    p.set_defaults(fn=cmd_start)
    p = sub.add_parser("end")
    p.add_argument("case")
    p.add_argument("stage")
    p.add_argument("--tokens", type=int)
    p.add_argument("--bobcoins", type=float)
    p.add_argument("--note")
    p.set_defaults(fn=cmd_end)
    p = sub.add_parser("report")
    p.add_argument("case", nargs="?")
    p.set_defaults(fn=cmd_report)
    args = parser.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
