#!/usr/bin/env python3
"""Build the knowledge graph from knowledge/examples and knowledge/generated.

Usage: python3 tools/build_graph.py
Outputs: knowledge/graph/graph.json, graph.md (Mermaid), graph.html (interactive) and
         knowledge/graph/wiki/<app>.md (overview per application, via tools/kg.py)

Reads .md/.txt/code files and, via tools/office_text.py, .docx and .xlsx files.
Every edge carries a provenance tag ("declared" = read from the source, "inferred" = derived by a rule)
and a confidence between 0 and 1. Code files get file-level `imports` edges and an `symbols` list.
Standard library only.
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from office_text import office_text  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent / "knowledge"
SOURCES = ["examples", "generated"]
TYPES = ["brd", "fsd", "tsd", "code", "unit-test", "unit-review"]  # unit-review = functional test script + review findings
SCAN_TYPES = TYPES + ["rtm"]  # rtm = RTM workbook: defines the ASM / OQ / DEC / RF registers
CHAIN = TYPES  # brd <- fsd <- tsd <- code <- unit-test <- unit-review
STAGE = {t: i for i, t in enumerate(TYPES)}

# ID families. Playbook IDs plus the reference-app (help-desk) variants.
ID_PATTERN = (r"(?:(?:BR|FR|US|BRL|SC|TC|API|ENT|INT|UT|IT|CT|ASM|OQ|DEC|RF|BUG)(?:-[A-Z]{2,3})?-\d+"
              r"|[A-Z]{2,3}-N?F\d+|TS\d+-TC\d+)")
ID_RE = re.compile(r"\b" + ID_PATTERN + r"\b")
LEAD_ID_RE = re.compile(r"^(" + ID_PATTERN + r")(?:\s.*)?$")
EXACT_ID_RE = re.compile(r"^" + ID_PATTERN + r"$")
DEF_RE = re.compile(r"^\s*(?:#{1,6}\s*|[-*]\s*|\*\*)?(" + ID_PATTERN + r")\b(.*)$")
COMMENT_DEF_RE = re.compile(r"(?:#|//)\s*(" + ID_PATTERN + r")\b(.*)$")
# A defect is "defined" where it is logged: "Logged as BUG-HD-001" or "Failed: TS09-TC008 (BUG-HD-001)"
BUG_DEF_RE = re.compile(r"(?:Logged as|Failed:[^|()]*\()\s*(BUG(?:-[A-Z]{2,3})?-\d+)")

# which artifact an ID family belongs to (used for node colour)
FAMILY_TYPE = {"BR": "brd", "ASM": "brd", "OQ": "brd",
               "FR": "fsd", "US": "fsd", "BRL": "fsd", "SC": "fsd", "HD": "fsd",
               "TC": "tsd", "API": "tsd", "ENT": "tsd", "INT": "tsd", "DEC": "tsd",
               "UT": "unit-test", "IT": "unit-test", "CT": "unit-test",
               "TS": "unit-review", "RF": "unit-review", "BUG": "unit-review"}
NEEDS_TRACE = {"FR", "TC", "UT", "IT", "CT", "TS"}
REGISTERS = {"ASM", "OQ", "DEC", "RF", "BUG"}

# provenance: (tag, confidence)
PROV = {"belongs_to": ("declared", 1.0), "defines": ("declared", 0.95), "traces_to": ("declared", 0.85),
        "references": ("declared", 0.7), "imports": ("declared", 0.9)}
PROV_DERIVES_DECLARED = ("declared", 1.0)
PROV_DERIVES_INFERRED = ("inferred", 0.5)

TEXT_EXT = {".md", ".txt", ".py", ".java", ".js", ".jsx", ".ts", ".tsx", ".go", ".cs", ".sql",
            ".yaml", ".yml", ".xml", ".kt", ".php", ".rb", ".docx", ".xlsx"}
CODE_SRC_EXT = (".ts", ".tsx", ".js", ".jsx")
SKIP_DIRS = {"node_modules", "dist", "build", ".git", "evidence"}
MAX_LIST = 15

IMPORT_RES = [re.compile(r"""(?:^|\n)\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]"""),
              re.compile(r"""(?:^|\n)\s*import\s*['"]([^'"]+)['"]"""),
              re.compile(r"""\b(?:require|import)\(\s*['"]([^'"]+)['"]\s*\)""")]
EXPORT_RE = re.compile(r"^\s*export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?"
                       r"(?:function\*?|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)", re.M)
EXPORT_LIST_RE = re.compile(r"^\s*export\s*\{([^}]*)\}", re.M)


def family(item):
    return re.match(r"[A-Z]+", item).group(0)


def parse_front_matter(text):
    """Read a `---` block, optionally wrapped in comment markers (# // *)."""
    m = re.search(r"---\s*\n(.*?)\n\s*(?:#|//)?\s*---", text, re.S)
    meta = {}
    if m and text.lstrip()[:12].lstrip("#/* ").startswith("---"):
        for line in m.group(1).splitlines():
            line = re.sub(r"^\s*(?:#|//|\*)\s?", "", line)
            if ":" not in line:
                continue
            k, v = line.split(":", 1)
            v = v.strip()
            if v.startswith("[") and v.endswith("]"):
                v = [x.strip() for x in v[1:-1].split(",") if x.strip()]
            meta[k.strip()] = v
    return meta


def snippet_of(line):
    """Readable one-line text of a defining line (table rows lose their pipes)."""
    s = line.strip()
    if s.startswith("|"):
        s = re.sub(r"\s*\|\s*", " | ", s.strip("|").strip())
    return re.sub(r"\s+", " ", s)[:200]


def scan_ids(text, allow_comment_defs):
    """Return (defined, referenced, traces, where).
    traces = {(from_item, to_item)}; where = {item: (line_number, snippet)} for the defining line."""
    defined, referenced, traces, where = set(), set(), set(), {}
    for no, line in enumerate(text.splitlines(), 1):
        line_ids = [m.group(0) for m in ID_RE.finditer(line)]
        if not line_ids:
            continue
        for bm in BUG_DEF_RE.finditer(line):
            bug = bm.group(1)
            defined.add(bug)
            where.setdefault(bug, (no, snippet_of(line)))
            for o in line_ids:
                if o != bug:
                    traces.add((bug, o))
                    referenced.add(o)
        item = None
        if line.lstrip().startswith("|"):
            # table row: the most specific exact-ID cell among the first 5 cells is the defined item
            cells = [c.strip() for c in line.strip().strip("|").split("|")][:5]
            lead = [m.group(1) for m in (LEAD_ID_RE.match(c) for c in cells) if m]
            if lead:
                # a row that starts with a register ID (ASM, OQ, DEC, RF, BUG) defines that register entry
                item = lead[0] if family(lead[0]) in REGISTERS else \
                    next((x for x in lead if "-TC" in x and x.startswith("TS")), lead[0])
        else:
            dm = DEF_RE.match(line) or (COMMENT_DEF_RE.search(line) if allow_comment_defs else None)
            if dm:
                item = dm.group(1)
        if item:
            defined.add(item)
            where.setdefault(item, (no, snippet_of(line)))
            for o in line_ids:
                if o != item:
                    traces.add((item, o))
                    referenced.add(o)
        else:
            referenced.update(line_ids)
    return defined, referenced, traces, where


def parse_code(text):
    """File-level facts of a JS/TS file: import specifiers and exported symbol names."""
    specs = []
    for rx in IMPORT_RES:
        specs.extend(rx.findall(text))
    symbols = set(EXPORT_RE.findall(text))
    for m in EXPORT_LIST_RE.finditer(text):
        for part in m.group(1).split(","):
            name = part.strip().split(" as ")[-1].strip()
            if re.fullmatch(r"[A-Za-z_$][\w$]*", name):
                symbols.add(name)
    return sorted(set(specs)), sorted(symbols)


def resolve_import(from_path, spec, path_to_doc):
    """Resolve a relative import specifier to a scanned document id (or None)."""
    if not spec.startswith("."):
        return None
    base = (from_path.parent / spec).resolve()
    cands = [base]
    if base.suffix in (".js", ".jsx", ".mjs"):
        cands += [base.with_suffix(e) for e in (".ts", ".tsx")]
    cands += [Path(str(base) + e) for e in CODE_SRC_EXT] + [base / ("index" + e) for e in CODE_SRC_EXT]
    for c in cands:
        if str(c) in path_to_doc:
            return path_to_doc[str(c)]
    return None


def main():
    nodes, edges, docs, skipped_code = {}, {}, [], 0
    path_to_doc, pending_imports = {}, []

    def add_node(nid, **kw):
        nodes.setdefault(nid, {"id": nid, **kw})

    def add_edge(a, b, kind, prov=None):
        p = prov or PROV[kind]
        old = edges.get((a, b, kind))
        if old is None or p[1] > old[1]:
            edges[(a, b, kind)] = p

    for src in SOURCES:
        base = ROOT / src
        if not base.exists():
            continue
        for path in sorted(base.rglob("*")):
            if (not path.is_file() or path.suffix.lower() not in TEXT_EXT
                    or path.name.startswith(("~$", ".")) or SKIP_DIRS & set(path.parts)):
                continue
            rel = path.relative_to(base).parts
            if len(rel) < 3 or rel[1] not in SCAN_TYPES:
                continue
            ext = path.suffix.lower()
            is_office = ext in (".docx", ".xlsx")
            try:
                text = office_text(path) if is_office else path.read_text(encoding="utf-8", errors="replace")
            except Exception as exc:  # unreadable office file
                print(f"WARNING cannot read {path.relative_to(ROOT.parent)}: {exc}")
                continue
            meta = parse_front_matter(text) if not is_office else {}
            app = meta.get("app") or rel[0]
            dtype = meta.get("type") or rel[1]
            is_src_code = (rel[1] == "code" and ext in CODE_SRC_EXT
                           and ".config." not in path.name and not path.name.endswith(".d.ts"))
            is_test_file = dtype == "code" and ("tests" in rel or ".test." in path.name)
            if is_test_file:
                dtype = "unit-test"
            defined, referenced, traces, where = scan_ids(text, allow_comment_defs=(dtype == "unit-test"))
            if dtype == "code" and not (defined or referenced) and not is_src_code:
                skipped_code += 1
                continue
            sub = re.sub(r"[^\w-]+", "-", "/".join(rel[2:]).rsplit(".", 1)[0]).strip("-")
            did = meta.get("id") or f"{app}-{dtype}-{sub}"
            relpath = str(path.relative_to(ROOT.parent))
            add_node(app, kind="application", label=app, origin=src)
            add_node(did, kind="document", type=dtype, app=app, path=relpath, label=path.name)
            add_edge(did, app, "belongs_to")
            if is_src_code:
                specs, symbols = parse_code(text)
                if symbols:
                    nodes[did]["symbols"] = symbols[:60]
                path_to_doc[str(path.resolve())] = did
                pending_imports.append((did, path.resolve(), specs))
            parents = meta.get("derives_from", [])
            parents = parents if isinstance(parents, list) else [parents]
            for p in parents:
                if p:
                    add_edge(did, p, "derives_from", PROV_DERIVES_DECLARED)
            rank = STAGE.get(dtype, 9)
            for item in defined:
                nid = f"{app}:{item}"
                add_node(nid, kind="item", label=item, app=app, type=FAMILY_TYPE.get(family(item), dtype))
                n = nodes[nid]
                if rank < n.get("_rank", 99):  # the earliest artifact that defines an item owns it
                    n["_rank"] = rank
                    n["type"] = FAMILY_TYPE.get(family(item), dtype)
                    ln, snip = where[item]
                    n["src"] = relpath if is_office else f"{relpath}:{ln}"
                    n["snippet"] = snip
                add_edge(did, nid, "defines")
            for item in referenced - defined:
                add_node(f"{app}:{item}", kind="item", label=item, app=app, type=FAMILY_TYPE.get(family(item), dtype))
                add_edge(did, f"{app}:{item}", "references")
            for a, b in traces:
                add_edge(f"{app}:{a}", f"{app}:{b}", "traces_to")
            docs.append({"id": did, "app": app, "type": dtype, "explicit": bool(parents and parents[0])})

    for did, fpath, specs in pending_imports:
        for spec in specs:
            target = resolve_import(fpath, spec, path_to_doc)
            if target and target != did:
                add_edge(did, target, "imports")

    # Infer derives_from by the artifact chain when a document does not declare it
    for d in docs:
        if d["explicit"]:
            continue
        idx = CHAIN.index(d["type"]) if d["type"] in CHAIN else 0
        for prev in reversed(CHAIN[:idx]):
            targets = [o["id"] for o in docs if o["app"] == d["app"] and o["type"] == prev]
            if targets:
                for t in targets:
                    add_edge(d["id"], t, "derives_from", PROV_DERIVES_INFERRED)
                break

    dangling = [e for e in edges if e[1] not in nodes]
    edges = {e: p for e, p in edges.items() if e[1] in nodes}

    defined_ids = {t for _, t, k in edges if k == "defines"}
    orphans = sorted(n["id"] for n in nodes.values() if n["kind"] == "item" and n["id"] not in defined_ids)
    untraced = sorted(n["id"] for n in nodes.values()
                      if n["kind"] == "item" and family(n["label"]) in NEEDS_TRACE and n["id"] in defined_ids
                      and not any(s == n["id"] and k == "traces_to" for s, _, k in edges))

    out = ROOT / "graph"
    out.mkdir(exist_ok=True)
    graph = {"nodes": [{k: v for k, v in n.items() if not k.startswith("_")} for n in nodes.values()],
             "edges": [{"from": a, "to": b, "type": k, "prov": edges[(a, b, k)][0], "conf": edges[(a, b, k)][1]}
                       for a, b, k in sorted(edges)]}
    (out / "graph.json").write_text(json.dumps(graph, indent=2), encoding="utf-8")

    def mid(s):
        return re.sub(r"\W", "_", s)

    # Mermaid view: documents and applications only plus derives_from links (items would be unreadable at scale)
    lines = ["# Knowledge Graph", "", "Generated by `tools/build_graph.py`. Do not edit.",
             "Open `graph.html` for the full interactive view.", "", "```mermaid", "graph LR"]
    for n in nodes.values():
        if n["kind"] not in ("item",) and n.get("type") != "code" and n.get("type") != "unit-test":
            lines.append(f'  {mid(n["id"])}["{n["label"].replace(chr(34), chr(39))}"]')
    shown = {mid(n["id"]) for n in nodes.values() if n["kind"] != "item" and n.get("type") not in ("code", "unit-test")}
    for a, b, k in sorted(edges):
        if k == "derives_from" and mid(a) in shown and mid(b) in shown:
            lines.append(f"  {mid(a)} -->|{k}| {mid(b)}")
    lines.append("```")
    (out / "graph.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    template = (Path(__file__).resolve().parent / "graph_template.html").read_text(encoding="utf-8")
    data = json.dumps(graph).replace("</", "<\\/")
    (out / "graph.html").write_text(template.replace("__GRAPH_DATA__", data), encoding="utf-8")

    import kg  # noqa: E402  (wiki pages and the gap summary use the same graph model as the CLI)
    g = kg.Graph(graph)
    kg.write_wiki(g, out / "wiki")

    items = sum(1 for n in nodes.values() if n["kind"] == "item")
    print(f"documents: {len(docs)}  items: {items}  nodes: {len(nodes)}  edges: {len(edges)}"
          f"  (code files without IDs skipped: {skipped_code})")
    for label, lst in (("derives_from targets not found", sorted({e[1] for e in dangling})),
                       ("referenced but never defined", orphans),
                       ("defined but with no trace to another item", untraced)):
        if lst:
            more = f" ... +{len(lst) - MAX_LIST} more" if len(lst) > MAX_LIST else ""
            print(f"{label} ({len(lst)}): {lst[:MAX_LIST]}{more}")
    gaps = kg.find_gaps(g)
    print(f"coverage gaps: {len(gaps)}  (python3 tools/kg.py gaps)")


if __name__ == "__main__":
    main()
