#!/usr/bin/env python3
"""kg - query the Dev Team Knowledge Graph (traceability from requirement to code and test).

Usage (run `python3 tools/build_graph.py` first):
  python3 tools/kg.py query <text> [--app A] [--type T] [--limit N]   find items, documents, code symbols
  python3 tools/kg.py explain <ID|file>                                what it is, where it is defined, its links
  python3 tools/kg.py path <FROM> <TO>                                 shortest trace between two nodes
  python3 tools/kg.py impact <ID|file> [--depth N]                     what a change reaches (tests, code, importers)
  python3 tools/kg.py gaps [--app A] [--baseline F] [--check]          coverage gaps (CI: fail on new ones)
  python3 tools/kg.py hubs [--limit N]                                 most connected items and files
  python3 tools/kg.py wiki                                             write knowledge/graph/wiki/<app>.md
Put --json before the command for machine-readable output (e.g. kg.py --json impact X). Add --app when an ID exists in several apps.
Standard library only. The same functions back the MCP server (tools/kg_mcp.py).

Reading the results: edges are tagged "declared" (read from a document or source file) or "inferred"
(derived by a rule, e.g. the artifact chain) with a confidence 0..1. Impact follows the artifact chain
BRD -> FSD -> TSD -> code -> unit test -> functional test; it is a traceability view, not a call graph.
"""
import argparse
import collections
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GRAPH_JSON = ROOT / "knowledge" / "graph" / "graph.json"
STAGES = ["brd", "fsd", "tsd", "code", "unit-test", "unit-review"]
STAGE = {t: i for i, t in enumerate(STAGES)}
REGISTERS = {"ASM", "OQ", "DEC", "RF", "BUG"}
FR_RE = re.compile(r"(?:FR-\d+|[A-Z]{2,3}-N?F\d+)$")


class RefError(Exception):
    """A reference (ID, file) is unknown or ambiguous. The message lists candidates."""


def family(label):
    m = re.match(r"[A-Z]+", label)
    return m.group(0) if m else ""


def short(s, n=110):
    s = s or ""
    return s if len(s) <= n else s[:n - 1] + "…"


class Graph:
    def __init__(self, data):
        self.nodes = {n["id"]: n for n in data["nodes"]}
        self.edges = data["edges"]
        self.out = collections.defaultdict(list)
        self.inn = collections.defaultdict(list)
        self.item_adj = collections.defaultdict(list)  # item <-> item (traces_to), both directions
        self.deg = collections.Counter()
        for e in self.edges:
            self.out[e["from"]].append(e)
            self.inn[e["to"]].append(e)
            if e["type"] not in ("belongs_to", "derives_from"):
                self.deg[e["from"]] += 1
                self.deg[e["to"]] += 1
            if e["type"] == "traces_to":
                self.item_adj[e["from"]].append((e["to"], e))
                self.item_adj[e["to"]].append((e["from"], e))

    @classmethod
    def load(cls, path=None):
        p = Path(path) if path else GRAPH_JSON
        if not p.exists():
            raise RefError(f"{p} not found. Run: python3 tools/build_graph.py")
        return cls(json.loads(p.read_text(encoding="utf-8")))

    # ---------- basics ----------
    def stage(self, nid):
        n = self.nodes[nid]
        if n["kind"] == "item":
            return None if family(n["label"]) in REGISTERS else STAGE.get(n.get("type"))
        if n["kind"] == "document":
            return STAGE.get(n.get("type"))
        return None

    def brief(self, nid):
        n = self.nodes[nid]
        d = {"id": nid, "label": n["label"], "kind": n["kind"], "type": n.get("type"), "app": n.get("app")}
        for k in ("src", "snippet", "path"):
            if n.get(k):
                d[k] = n[k]
        return d

    def resolve(self, ref, app=None):
        """Return one node id for an ID (LON-F01), node id (loan:LON-F01), file name or path fragment."""
        if ref in self.nodes:
            return ref
        low = ref.lower()
        items = [i for i, n in self.nodes.items() if n["kind"] == "item" and n["label"].lower() == low
                 and (not app or n.get("app") == app)]
        docs = []
        if not items:
            docs = [i for i, n in self.nodes.items() if n["kind"] == "document" and (not app or n.get("app") == app)
                    and (n["label"].lower() == low or n["path"].lower().endswith(low) or low in n["path"].lower())]
            if len(docs) > 1:
                exact = [i for i in docs if self.nodes[i]["label"].lower() == low or self.nodes[i]["path"].lower().endswith(low)]
                docs = exact or docs
        found = items or docs
        if not found:
            raise RefError(f"'{ref}' not found. Try: python3 tools/kg.py query {ref}")
        if len(found) > 1:
            names = ", ".join(sorted(f"{self.nodes[i].get('app')}:{self.nodes[i]['label']}" for i in found)[:8])
            raise RefError(f"'{ref}' is ambiguous ({len(found)} matches: {names}). Use --app or the full id.")
        return found[0]

    # ---------- traversal ----------
    def walk(self, start, direction, depth=3):
        """Items reached from `start` going down (+1) or up (-1) the artifact chain. Returns {id: depth}."""
        if self.stage(start) is None:
            return {}
        seen, frontier = {start: 0}, [start]
        for d in range(1, depth + 1):
            nxt = []
            for u in frontier:
                su = self.stage(u)
                for v, _e in self.item_adj.get(u, []):
                    sv = self.stage(v) if v not in seen else None
                    if v in seen or sv is None:
                        continue
                    if (sv - su) * direction > 0:
                        seen[v] = d
                        nxt.append(v)
            frontier = nxt
        seen.pop(start)
        return seen

    def linked_docs(self, item_ids, min_stage=-1):
        """Documents that define or reference any of the items, with the strongest relation."""
        docs = {}
        for iid in item_ids:
            for e in self.inn.get(iid, []):
                if e["type"] in ("defines", "references"):
                    d = self.nodes[e["from"]]
                    if d["kind"] == "document" and STAGE.get(d.get("type"), -1) > min_stage:
                        if docs.get(d["id"]) != "defines":
                            docs[d["id"]] = e["type"]
        return docs

    def importers(self, doc_ids, depth=2):
        """Code files that import (directly or via others) any of the given files. Returns {id: depth}."""
        seen = {d: 0 for d in doc_ids}
        frontier = list(doc_ids)
        for dd in range(1, depth + 1):
            nxt = []
            for u in frontier:
                for e in self.inn.get(u, []):
                    if e["type"] == "imports" and e["from"] not in seen:
                        seen[e["from"]] = dd
                        nxt.append(e["from"])
            frontier = nxt
        for d in doc_ids:
            seen.pop(d, None)
        return seen

    def group(self, ids):
        by = collections.defaultdict(list)
        for i in ids:
            n = self.nodes[i]
            by[n.get("type") or n["kind"]].append(n["label"] if n["kind"] == "item" else n["path"])
        return {t: sorted(v) for t, v in sorted(by.items(), key=lambda kv: STAGE.get(kv[0], 9))}

    # ---------- commands (return plain dicts) ----------
    def query(self, text, app=None, ntype=None, limit=25):
        toks = [t for t in re.split(r"\s+", text.lower().strip()) if t]
        if not toks:
            raise RefError("query text is empty")
        hits = []
        for nid, n in self.nodes.items():
            if n["kind"] == "application" or (app and n.get("app") != app) or (ntype and n.get("type") != ntype):
                continue
            label = n["label"].lower()
            hay = " ".join([nid, label, n.get("snippet", ""), n.get("path", ""), " ".join(n.get("symbols", [])),
                            n.get("app", ""), n.get("type", "")]).lower()
            if not all(t in hay for t in toks):
                continue
            score = (100 if label == toks[0] and len(toks) == 1 else 50 if label.startswith(toks[0]) else
                     30 if toks[0] in label else 10) + min(self.deg[nid], 40) / 10
            if any(toks[0] == s.lower() for s in n.get("symbols", [])):
                score += 40
            hits.append((score, nid))
        hits.sort(key=lambda x: (-x[0], x[1]))
        res = []
        for _s, nid in hits[:limit]:
            b = self.brief(nid)
            sym = [s for s in self.nodes[nid].get("symbols", []) if any(t in s.lower() for t in toks)]
            if sym:
                b["symbols"] = sym[:8]
            res.append(b)
        return {"query": text, "total": len(hits), "results": res}

    def explain(self, ref, app=None):
        nid = self.resolve(ref, app)
        n = self.nodes[nid]
        card = self.brief(nid)
        if n["kind"] == "item":
            defs = sorted(self.nodes[e["from"]]["path"] for e in self.inn[nid] if e["type"] == "defines")
            refs = collections.Counter(self.nodes[e["from"]].get("type") for e in self.inn[nid] if e["type"] == "references")
            card["defined_in"] = defs
            card["referenced_by_documents"] = dict(refs)
            links = []
            for v, e in self.item_adj.get(nid, []):
                links.append({"item": self.nodes[v]["label"], "type": self.nodes[v].get("type"),
                              "direction": "out" if e["from"] == nid else "in", "prov": e["prov"], "conf": e["conf"],
                              "snippet": self.nodes[v].get("snippet", "")})
            card["links"] = sorted(links, key=lambda x: (STAGE.get(x["type"], 9), x["item"]))
        else:
            card["symbols"] = n.get("symbols", [])
            card["imports"] = sorted(self.nodes[e["to"]]["path"] for e in self.out[nid] if e["type"] == "imports")
            card["imported_by"] = sorted(self.nodes[e["from"]]["path"] for e in self.inn[nid] if e["type"] == "imports")
            card["defines"] = sorted(self.nodes[e["to"]]["label"] for e in self.out[nid] if e["type"] == "defines")
            card["references"] = sorted(self.nodes[e["to"]]["label"] for e in self.out[nid] if e["type"] == "references")
        return card

    def trace_path(self, a, b, app=None):
        s, t = self.resolve(a, app), self.resolve(b, app)

        def bfs(neigh):
            prev, frontier = {s: None}, [s]
            while frontier and t not in prev:
                nxt = []
                for u in frontier:
                    for v, e in neigh(u):
                        if v not in prev:
                            prev[v] = (u, e)
                            nxt.append(v)
                frontier = nxt
            return prev if t in prev else None

        def items_only(u):
            return self.item_adj.get(u, [])

        def everything(u):
            r = []
            for e in self.out[u]:
                if e["type"] in ("traces_to", "defines", "references", "imports"):
                    r.append((e["to"], e))
            for e in self.inn[u]:
                if e["type"] in ("traces_to", "defines", "references", "imports"):
                    r.append((e["from"], e))
            return r

        prev = bfs(items_only) or bfs(everything)
        if not prev:
            return {"from": self.brief(s), "to": self.brief(t), "found": False, "steps": []}
        steps, cur = [], t
        while cur is not None:
            p = prev[cur]
            steps.append({"node": self.brief(cur), "via": None if p is None else
                          {"type": p[1]["type"], "prov": p[1]["prov"], "conf": p[1]["conf"],
                           "direction": "->" if p[1]["from"] == p[0] else "<-"}})
            cur = None if p is None else p[0]
        return {"from": self.brief(s), "to": self.brief(t), "found": True, "steps": steps[::-1]}

    def impact(self, ref, depth=3, app=None):
        nid = self.resolve(ref, app)
        n = self.nodes[nid]
        if n["kind"] == "document":
            return self._impact_doc(nid, depth)
        s0 = self.stage(nid)
        res = {"target": self.brief(nid), "depth": depth}
        if s0 is None:  # register item (ASM, OQ, DEC, RF, BUG)
            res["note"] = "Registers are not part of the artifact chain; showing direct links only."
            res["linked"] = self.group(v for v, _ in self.item_adj.get(nid, []))
            return res
        down, up = self.walk(nid, +1, depth), self.walk(nid, -1, depth)
        art = self.linked_docs([nid, *down], min_stage=s0)
        code = [d for d in art if self.nodes[d]["type"] == "code"]
        ripple = {d: k for d, k in self.importers(code, 2).items() if d not in art}
        res.update({
            "upstream": self.group(up), "downstream": self.group(down),
            "registers": sorted({self.nodes[v]["label"] for v, _ in self.item_adj.get(nid, [])
                                 if family(self.nodes[v]["label"]) in REGISTERS}),
            "artifacts": self.group(art), "code_importers": self.group(ripple),
            "counts": {"upstream": len(up), "downstream": len(down), "artifacts": len(art), "code_importers": len(ripple)}})
        return res

    def _impact_doc(self, nid, depth):
        imp = self.importers([nid], depth)
        tests = [d for d in imp if self.nodes[d]["type"] == "unit-test"]
        ids = [self.nodes[e["to"]]["label"] for e in self.out[nid] if e["type"] in ("defines", "references")]
        return {"target": self.brief(nid), "depth": depth, "importers": self.group(imp),
                "tests_to_rerun": sorted(self.nodes[d]["path"] for d in tests),
                "traces_to_requirements": sorted(set(ids)),
                "counts": {"importers": len(imp), "tests": len(tests)}}

    def hubs(self, limit=10):
        def top(pred):
            ids = sorted((i for i, n in self.nodes.items() if pred(n)), key=lambda i: (-self.deg[i], i))[:limit]
            return [{**self.brief(i), "links": self.deg[i]} for i in ids]
        return {"items": top(lambda n: n["kind"] == "item" and family(n["label"]) not in REGISTERS),
                "documents": top(lambda n: n["kind"] == "document" and n.get("type") != "code"),
                "code_files": [{**self.brief(i), "imported_by": sum(1 for e in self.inn[i] if e["type"] == "imports")}
                               for i in sorted((i for i, n in self.nodes.items() if n.get("type") == "code"),
                                               key=lambda i: (-sum(1 for e in self.inn[i] if e["type"] == "imports"), i))[:limit]]}

    def stats(self):
        by = collections.Counter(n["kind"] for n in self.nodes.values())
        prov = collections.Counter(e["prov"] for e in self.edges)
        return {"nodes": len(self.nodes), "edges": len(self.edges), "by_kind": dict(by), "edge_provenance": dict(prov),
                "apps": sorted(i for i, n in self.nodes.items() if n["kind"] == "application")}


# ---------- gaps ----------
def find_gaps(g, app=None):
    """Coverage gaps. Each gap has a stable key, so CI can compare against a baseline."""
    gaps = []

    def add(kind, nid, detail):
        n = g.nodes[nid]
        gaps.append({"key": f"{kind}:{n.get('app')}:{n['label']}", "kind": kind, "app": n.get("app"),
                     "id": n["label"], "detail": detail})

    for nid, n in sorted(g.nodes.items()):
        if n["kind"] != "item" or (app and n.get("app") != app):
            continue
        lab, fam = n["label"], family(n["label"])
        defined = any(e["type"] == "defines" for e in g.inn[nid])
        if not defined:
            add("undefined-id", nid, "referenced but never defined in any scanned document")
            continue
        if fam == "BR":
            if not any(g.nodes[v].get("type") == "fsd" for v in g.walk(nid, +1, 2)):
                add("br-no-fr", nid, "no functional requirement traces to this business requirement")
        elif n.get("type") == "fsd" and FR_RE.match(lab):
            down = g.walk(nid, +1, 3)
            has_test = any(g.nodes[v].get("type") in ("unit-test", "unit-review") for v in down)
            if not has_test:
                has_test = any(g.nodes[d]["type"] in ("unit-test", "unit-review") for d in g.linked_docs([nid, *down]))
            if not has_test:
                add("fr-no-test", nid, "no unit test or functional test case traces to this requirement")
        elif fam == "API" and n.get("type") == "tsd":
            if not any(g.nodes[d]["type"] == "code" for d in g.linked_docs([nid])):
                add("api-no-code", nid, "no code file cites this API")
    return gaps


# ---------- wiki ----------
def render_wiki(g, app):
    items = [n for n in g.nodes.values() if n["kind"] == "item" and n.get("app") == app]
    docs = [n for n in g.nodes.values() if n["kind"] == "document" and n.get("app") == app]
    gaps = find_gaps(g, app)
    L = [f"# {app} - overview", "", "Generated by `tools/kg.py` (via `tools/build_graph.py`). Do not edit.", ""]
    L += ["## Documents", "", "| Type | Count | Files |", "|---|---|---|"]
    for t in STAGES + ["rtm"]:
        ds = sorted(d["path"] for d in docs if d.get("type") == t)
        if ds:
            files = "; ".join(p.split("/", 3)[-1] for p in ds) if t not in ("code", "unit-test") else f"{len(ds)} files"
            L.append(f"| {t} | {len(ds)} | {files} |")
    L += ["", "## Items by family", "", "| Family | Count |", "|---|---|"]
    for f, c in sorted(collections.Counter(family(n["label"]) for n in items).items()):
        L.append(f"| {f} | {c} |")

    def cov(total, bad):
        return f"{total - bad}/{total}" + (f" ({(total - bad) * 100 // total}%)" if total else "")
    brs = [n for n in items if family(n["label"]) == "BR"]
    frs = [n for n in items if n.get("type") == "fsd" and FR_RE.match(n["label"])]
    apis = [n for n in items if family(n["label"]) == "API"]
    cnt = collections.Counter(x["kind"] for x in gaps)
    L += ["", "## Coverage", "", "| Check | Covered |", "|---|---|",
          f"| Business requirements with a functional requirement | {cov(len(brs), cnt['br-no-fr'])} |",
          f"| Functional requirements with a test | {cov(len(frs), cnt['fr-no-test'])} |",
          f"| APIs cited by code | {cov(len(apis), cnt['api-no-code'])} |",
          f"| IDs referenced but never defined | {cnt['undefined-id']} |"]
    L += ["", "## Gaps", ""]
    if gaps:
        for x in gaps[:60]:
            L.append(f"- `{x['kind']}` **{x['id']}**: {x['detail']}")
        if len(gaps) > 60:
            L.append(f"- ... and {len(gaps) - 60} more (`python3 tools/kg.py gaps --app {app}`)")
    else:
        L.append("None.")
    reg = collections.Counter(family(n["label"]) for n in items if family(n["label"]) in REGISTERS)
    L += ["", "## Registers", "", ", ".join(f"{k}: {v}" for k, v in sorted(reg.items())) or "none", ""]
    hubs = sorted((n for n in items if family(n["label"]) not in REGISTERS), key=lambda n: (-g.deg[n["id"]], n["id"]))[:10]
    L += ["## Most connected items", "", "| Item | Type | Links | Text |", "|---|---|---|---|"]
    for n in hubs:
        L.append(f"| {n['label']} | {n.get('type')} | {g.deg[n['id']]} | {short(n.get('snippet', ''), 90).replace('|', '/')} |")
    code = [n for n in docs if n.get("type") == "code"]
    if code:
        imp = sorted(code, key=lambda n: (-sum(1 for e in g.inn[n["id"]] if e["type"] == "imports"), n["id"]))[:8]
        L += ["", "## Most imported code files", "", "| File | Imported by |", "|---|---|"]
        for n in imp:
            L.append(f"| {n['path'].split('/code/', 1)[-1]} | {sum(1 for e in g.inn[n['id']] if e['type'] == 'imports')} |")
    return "\n".join(L) + "\n"


def write_wiki(g, outdir):
    outdir = Path(outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    apps = sorted(i for i, n in g.nodes.items() if n["kind"] == "application")
    for app in apps:
        (outdir / f"{app}.md").write_text(render_wiki(g, app), encoding="utf-8")
    idx = ["# Knowledge graph wiki", "", "Generated by `tools/kg.py`. Do not edit.", ""]
    idx += [f"- [{a}]({a}.md)" for a in apps]
    (outdir / "index.md").write_text("\n".join(idx) + "\n", encoding="utf-8")
    return apps


# ---------- CLI ----------
def _grp(d, limit=12, indent="  "):
    out = []
    for t, v in d.items():
        more = f" ... +{len(v) - limit}" if len(v) > limit else ""
        out.append(f"{indent}{t} ({len(v)}): {', '.join(v[:limit])}{more}")
    return out or [f"{indent}none"]


def render(cmd, r):
    L = []
    if cmd == "query":
        L.append(f"{r['total']} match(es) for '{r['query']}'" + (f", showing {len(r['results'])}" if r["total"] > len(r["results"]) else ""))
        for b in r["results"]:
            where = b.get("src") or b.get("path", "")
            L.append(f"  {b['label']:<22} [{b['type']}] {b['app']}  {where}")
            if b.get("symbols"):
                L.append(f"      symbols: {', '.join(b['symbols'])}")
            if b.get("snippet"):
                L.append(f"      {short(b['snippet'])}")
    elif cmd == "explain":
        L.append(f"{r['label']}  [{r['kind']}/{r['type']}]  app: {r['app']}")
        if r.get("src") or r.get("path"):
            L.append(f"  source: {r.get('src') or r['path']}")
        if r.get("snippet"):
            L.append(f"  text:   {short(r['snippet'], 160)}")
        if r["kind"] == "item":
            L.append(f"  defined in: {', '.join(r['defined_in']) or 'NOWHERE (undefined)'}")
            L.append(f"  referenced by documents: {r['referenced_by_documents'] or 'none'}")
            L.append(f"  links ({len(r['links'])}):")
            for x in r["links"][:30]:
                arrow = "->" if x["direction"] == "out" else "<-"
                L.append(f"    {arrow} {x['item']:<16} [{x['type']}] {x['prov']} {x['conf']}  {short(x['snippet'], 60)}")
            if len(r["links"]) > 30:
                L.append(f"    ... +{len(r['links']) - 30} more")
        else:
            for k in ("symbols", "imports", "imported_by", "defines", "references"):
                v = r.get(k) or []
                L.append(f"  {k} ({len(v)}): {', '.join(v[:15])}{' ...' if len(v) > 15 else ''}")
    elif cmd == "path":
        if not r["found"]:
            L.append(f"No trace found between {r['from']['label']} and {r['to']['label']}.")
        for i, s in enumerate(r["steps"]):
            v = s["via"]
            L.append(f"  {'   ' if i == 0 else '-> '}{s['node']['label']} [{s['node']['type']}]"
                     + (f"   via {v['type']} ({v['prov']} {v['conf']})" if v else ""))
    elif cmd == "impact":
        t = r["target"]
        L.append(f"Impact of {t['label']} [{t['type']}] ({t['app']})  depth {r['depth']}")
        if t["kind"] == "document":
            L.append(f"  imported by {r['counts']['importers']} file(s):"); L += _grp(r["importers"])
            L.append(f"  tests to re-run ({len(r['tests_to_rerun'])}): {', '.join(p.split('/code/')[-1] for p in r['tests_to_rerun'][:12])}")
            L.append(f"  requirements it cites: {', '.join(r['traces_to_requirements'][:20]) or 'none'}")
        elif "note" in r:
            L.append(f"  {r['note']}"); L += _grp(r["linked"])
        else:
            L.append(f"  upstream ({r['counts']['upstream']}):"); L += _grp(r["upstream"])
            L.append(f"  downstream ({r['counts']['downstream']}):"); L += _grp(r["downstream"])
            L.append(f"  artifacts that cite it or what follows ({r['counts']['artifacts']}):"); L += _grp(r["artifacts"], 8)
            L.append(f"  code that imports those code files ({r['counts']['code_importers']}):"); L += _grp(r["code_importers"], 8)
            L.append(f"  registers: {', '.join(r['registers']) or 'none'}")
    elif cmd == "hubs":
        for title, key, extra in (("Most connected items", "items", "links"), ("Most connected documents", "documents", "links"),
                                  ("Most imported code files", "code_files", "imported_by")):
            L.append(title)
            for b in r[key]:
                name = b["path"].split("/code/")[-1] if key == "code_files" else b["label"]
                L.append(f"  {short(name, 52):<52} {b.get(extra):>4}  [{b['type']}] {b['app']}")
    return "\n".join(L)


def main(argv=None):
    ap = argparse.ArgumentParser(prog="kg", description="Query the Dev Team Knowledge Graph.")
    ap.add_argument("--graph", help="path to graph.json (default knowledge/graph/graph.json)")
    ap.add_argument("--json", action="store_true", help="machine-readable output")
    sub = ap.add_subparsers(dest="cmd", required=True)
    q = sub.add_parser("query"); q.add_argument("text", nargs="+"); q.add_argument("--app"); q.add_argument("--type"); q.add_argument("--limit", type=int, default=25)
    for name in ("explain", "impact"):
        p = sub.add_parser(name); p.add_argument("ref"); p.add_argument("--app")
        if name == "impact":
            p.add_argument("--depth", type=int, default=3)
    p = sub.add_parser("path"); p.add_argument("a"); p.add_argument("b"); p.add_argument("--app")
    p = sub.add_parser("hubs"); p.add_argument("--limit", type=int, default=10)
    p = sub.add_parser("gaps"); p.add_argument("--app"); p.add_argument("--baseline"); p.add_argument("--write-baseline")
    p.add_argument("--check", action="store_true", help="exit 1 if there are gaps not in the baseline")
    sub.add_parser("wiki")
    a = ap.parse_args(argv)
    try:
        g = Graph.load(a.graph)
        if a.cmd == "query":
            r = g.query(" ".join(a.text), a.app, a.type, a.limit)
        elif a.cmd == "explain":
            r = g.explain(a.ref, a.app)
        elif a.cmd == "impact":
            r = g.impact(a.ref, a.depth, a.app)
        elif a.cmd == "path":
            r = g.trace_path(a.a, a.b, a.app)
        elif a.cmd == "hubs":
            r = g.hubs(a.limit)
        elif a.cmd == "wiki":
            apps = write_wiki(g, ROOT / "knowledge" / "graph" / "wiki")
            print("wrote knowledge/graph/wiki/: " + ", ".join(apps + ["index"]))
            return 0
        else:
            return run_gaps(g, a)
    except RefError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(r, indent=2) if a.json else render(a.cmd, r))
    return 0


def run_gaps(g, a):
    gaps = find_gaps(g, a.app)
    if a.write_baseline:
        Path(a.write_baseline).write_text(json.dumps(sorted(x["key"] for x in gaps), indent=2) + "\n", encoding="utf-8")
        print(f"baseline written: {len(gaps)} gap(s) -> {a.write_baseline}")
        return 0
    known = set(json.loads(Path(a.baseline).read_text(encoding="utf-8"))) if a.baseline and Path(a.baseline).exists() else set()
    new = [x for x in gaps if x["key"] not in known]
    if a.json:
        print(json.dumps({"total": len(gaps), "new": len(new), "gaps": gaps}, indent=2))
    else:
        by = collections.defaultdict(list)
        for x in gaps:
            by[(x["app"], x["kind"])].append(x)
        print(f"{len(gaps)} gap(s)" + (f", {len(new)} new vs baseline" if a.baseline else ""))
        for (app, kind), xs in sorted(by.items()):
            flag = "" if all(x["key"] in known for x in xs) else "  [NEW]"
            print(f"  {app} / {kind} ({len(xs)}){flag}: {', '.join(x['id'] for x in xs[:12])}{' ...' if len(xs) > 12 else ''}")
        if a.check and new:
            print("New gaps:", file=sys.stderr)
            for x in new:
                print(f"  {x['key']}  {x['detail']}", file=sys.stderr)
    return 1 if (a.check and new) else 0


if __name__ == "__main__":
    sys.exit(main())
