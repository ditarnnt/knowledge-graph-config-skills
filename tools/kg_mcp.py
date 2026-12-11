#!/usr/bin/env python3
"""kg_mcp - MCP server (stdio) exposing the Dev Team Knowledge Graph to an AI assistant.

Standard library only. Newline-delimited JSON-RPC 2.0 over stdin/stdout (MCP stdio transport).
Logs go to stderr only; stdout is reserved for protocol messages.
Tools wrap the same functions as the CLI (tools/kg.py). graph.json is reloaded when it changes,
so a rebuild (python3 tools/build_graph.py) is picked up without restarting the server.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kg  # noqa: E402

PROTOCOL = "2024-11-05"
MAX_CHARS = 60000

_cache = {"mtime": None, "graph": None}


def graph():
    p = kg.GRAPH_JSON
    if not p.exists():
        raise kg.RefError(f"{p} not found. Run: python3 tools/build_graph.py")
    m = p.stat().st_mtime
    if _cache["mtime"] != m:
        _cache["graph"], _cache["mtime"] = kg.Graph.load(p), m
    return _cache["graph"]


def _s(props, required=()):
    return {"type": "object", "properties": props, "required": list(required)}


APP = {"type": "string", "description": "Application name, e.g. 'loan'. Needed when an ID exists in several apps."}

TOOLS = [
    ("graph_query", "Search requirement IDs, documents and code symbols by text. Start here when you do not know the exact ID.",
     _s({"text": {"type": "string"}, "app": APP, "type": {"type": "string", "description": "brd, fsd, tsd, code, unit-test, unit-review, rtm"},
         "limit": {"type": "integer", "default": 25}}, ["text"]),
     lambda g, a: g.query(a["text"], a.get("app"), a.get("type"), int(a.get("limit", 25)))),
    ("graph_explain", "What an ID (e.g. LON-F10) or file is: source, text, where defined, and its direct links with provenance.",
     _s({"ref": {"type": "string", "description": "Requirement ID, node id or file name"}, "app": APP}, ["ref"]),
     lambda g, a: g.explain(a["ref"], a.get("app"))),
    ("graph_path", "Shortest trace between two IDs or files (e.g. a business requirement and a test).",
     _s({"a": {"type": "string"}, "b": {"type": "string"}, "app": APP}, ["a", "b"]),
     lambda g, a: g.trace_path(a["a"], a["b"], a.get("app"))),
    ("graph_impact", "What a change reaches: upstream and downstream requirements, artifacts, code importers, tests to re-run. Use before changing a requirement or a code file.",
     _s({"ref": {"type": "string"}, "depth": {"type": "integer", "default": 3}, "app": APP}, ["ref"]),
     lambda g, a: g.impact(a["ref"], int(a.get("depth", 3)), a.get("app"))),
    ("graph_gaps", "Coverage gaps: undefined IDs, business requirements without a functional requirement, requirements without a test, APIs not cited by code.",
     _s({"app": APP}),
     lambda g, a: (lambda gaps: {"total": len(gaps), "gaps": gaps})(kg.find_gaps(g, a.get("app")))),
    ("graph_hubs", "Most connected requirements, documents and most imported code files (where a change is riskiest).",
     _s({"limit": {"type": "integer", "default": 10}}),
     lambda g, a: g.hubs(int(a.get("limit", 10)))),
    ("graph_stats", "Size of the graph, applications and edge provenance counts.",
     _s({}),
     lambda g, a: g.stats()),
]
BY_NAME = {t[0]: t for t in TOOLS}


def log(msg):
    print(f"[kg_mcp] {msg}", file=sys.stderr, flush=True)


def call_tool(name, args):
    if name not in BY_NAME:
        raise ValueError(f"unknown tool: {name}")
    try:
        text = json.dumps(BY_NAME[name][3](graph(), args or {}), indent=1, ensure_ascii=False)
        if len(text) > MAX_CHARS:
            text = text[:MAX_CHARS] + "\n... truncated. Narrow the request (app, limit, depth)."
        return {"content": [{"type": "text", "text": text}]}
    except kg.RefError as exc:
        return {"content": [{"type": "text", "text": str(exc)}], "isError": True}
    except (KeyError, TypeError, ValueError) as exc:
        return {"content": [{"type": "text", "text": f"invalid arguments: {exc}"}], "isError": True}


def handle(msg):
    method, mid = msg.get("method"), msg.get("id")
    if method == "initialize":
        return {"protocolVersion": PROTOCOL, "capabilities": {"tools": {}},
                "serverInfo": {"name": "dev-team-knowledge-graph", "version": "1.0.0"}}
    if method == "ping":
        return {}
    if method == "tools/list":
        return {"tools": [{"name": n, "description": d, "inputSchema": s} for n, d, s, _f in TOOLS]}
    if method == "tools/call":
        p = msg.get("params") or {}
        return call_tool(p.get("name"), p.get("arguments"))
    if mid is None:  # notification (e.g. notifications/initialized): no reply
        return None
    raise LookupError(f"method not found: {method}")


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            out = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "parse error"}}
            print(json.dumps(out), flush=True)
            continue
        mid = msg.get("id")
        try:
            result = handle(msg)
            if mid is None:
                continue
            out = {"jsonrpc": "2.0", "id": mid, "result": result}
        except LookupError as exc:
            out = {"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": str(exc)}}
        except ValueError as exc:
            out = {"jsonrpc": "2.0", "id": mid, "error": {"code": -32602, "message": str(exc)}}
        except Exception as exc:  # keep the server alive
            log(f"error: {exc!r}")
            out = {"jsonrpc": "2.0", "id": mid, "error": {"code": -32603, "message": str(exc)}}
        print(json.dumps(out, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
