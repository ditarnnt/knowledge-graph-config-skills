#!/usr/bin/env python3
"""Plain-text readers for .docx and .xlsx (standard library only).

Used by build_graph.py so Word / Excel documents can be ingested without conversion.
CLI:  python3 tools/office_text.py <file.docx|file.xlsx>   -> markdown-ish text on stdout
"""
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
S = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


# ---------------------------------------------------------------- docx
def _ptext(p):
    out = []
    for n in p.iter():
        if n.tag == W + "t":
            out.append(n.text or "")
        elif n.tag == W + "tab":
            out.append(" ")
        elif n.tag == W + "br":
            out.append(" ")
    return "".join(out).strip()


def _table_md(tbl):
    rows = []
    for tr in tbl.findall(W + "tr"):
        cells = []
        for tc in tr.findall(W + "tc"):
            parts = [_ptext(p) for p in tc.iter(W + "p")]
            cells.append(" / ".join(x for x in parts if x).replace("|", "/"))
        rows.append(cells)
    if not rows:
        return ""
    n = max(len(r) for r in rows)
    rows = [r + [""] * (n - len(r)) for r in rows]
    md = ["| " + " | ".join(rows[0]) + " |", "|" + "---|" * n]
    md += ["| " + " | ".join(r) + " |" for r in rows[1:]]
    return "\n".join(md)


def _walk(body, out):
    for el in body:
        if el.tag == W + "p":
            t = _ptext(el)
            if not t:
                continue
            st = el.find(f"{W}pPr/{W}pStyle")
            m = re.match(r"Heading(\d)", st.get(W + "val")) if st is not None else None
            out.append(("#" * int(m.group(1)) + " " + t) if m else t)
        elif el.tag == W + "tbl":
            out.append(_table_md(el))
        elif el.tag == W + "sdt":
            c = el.find(W + "sdtContent")
            if c is not None:
                _walk(c, out)


def docx_text(path):
    z = zipfile.ZipFile(path)
    root = ET.fromstring(z.read("word/document.xml"))
    out = []
    _walk(root.find(W + "body"), out)
    return "\n\n".join(out)


# ---------------------------------------------------------------- xlsx
def _col_index(ref):
    letters = re.match(r"[A-Z]+", ref).group(0)
    n = 0
    for ch in letters:
        n = n * 26 + (ord(ch) - 64)
    return n - 1


def xlsx_text(path):
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        root = ET.fromstring(z.read("xl/sharedStrings.xml"))
        for si in root.findall(S + "si"):
            shared.append("".join(t.text or "" for t in si.iter(S + "t")))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    rid_target = {r.get("Id"): r.get("Target") for r in rels}
    rid_attr = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
    out = []
    for sh in wb.find(S + "sheets"):
        target = rid_target[sh.get(rid_attr)].lstrip("/")
        target = target if target.startswith("xl/") else "xl/" + target
        out.append(f"# Sheet: {sh.get('name')}")
        root = ET.fromstring(z.read(target))
        for row in root.iter(S + "row"):
            cells = {}
            for c in row.findall(S + "c"):
                v = c.find(S + "v")
                if c.get("t") == "s" and v is not None:
                    val = shared[int(v.text)]
                elif c.get("t") == "inlineStr":
                    val = "".join(t.text or "" for t in c.iter(S + "t"))
                else:
                    val = v.text if v is not None and v.text else ""
                if val != "":
                    cells[_col_index(c.get("r"))] = val.replace("|", "/").replace("\n", " ")
            if cells:
                n = max(cells) + 1
                out.append("| " + " | ".join(cells.get(i, "") for i in range(n)) + " |")
    return "\n".join(out)


def office_text(path):
    p = str(path).lower()
    if p.endswith(".docx"):
        return docx_text(path)
    if p.endswith(".xlsx"):
        return xlsx_text(path)
    raise ValueError("unsupported file: " + str(path))


if __name__ == "__main__":
    print(office_text(sys.argv[1]))
