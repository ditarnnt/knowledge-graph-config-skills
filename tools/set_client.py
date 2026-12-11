#!/usr/bin/env python3
"""Apply the client name (and optional logo) from knowledge/client.config.yaml to a document set.

Usage: python3 tools/set_client.py <folder-or-file> [<folder-or-file> ...]
Example: python3 tools/set_client.py knowledge/generated/loan

Replaces the placeholder in .docx/.xlsx (headers, footers, body) and in .md/.html/.txt/.json files.
Replaces the placeholder logo (alt text "Client logo") in .docx headers when `logo` is set.
Run it on generated output only; keep templates and examples neutral.
"""
import io, os, re, sys, zipfile
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXT_EXT = ('.md', '.html', '.txt', '.json')
SKIP_DIRS = {'node_modules', 'dist', '.vite'}


def load_config():
    cfg = {}
    with open(os.path.join(ROOT, 'knowledge', 'client.config.yaml'), encoding='utf8') as fh:
        for line in fh:
            m = re.match(r'^(\w+):\s*"(.*)"\s*(#.*)?$', line.strip())
            if m:
                cfg[m.group(1)] = m.group(2)
    return cfg


def logo_bytes(path, size, ext):
    from PIL import Image
    im = Image.open(path).convert('RGBA')
    canvas = Image.new('RGBA', size, (255, 255, 255, 255))
    im.thumbnail(size)
    canvas.paste(im, ((size[0] - im.width) // 2, (size[1] - im.height) // 2), im)
    out = io.BytesIO()
    if ext in ('.jpg', '.jpeg'):
        canvas.convert('RGB').save(out, 'JPEG')
    else:
        canvas.save(out, 'PNG')
    return out.getvalue()


def logo_targets(z):
    """Media parts whose picture has alt text 'Client logo' in a header/footer/document part."""
    targets = {}
    for n in z.namelist():
        if not re.match(r'word/(header|footer|document)\d*\.xml$', n):
            continue
        xml = z.read(n).decode('utf8', 'ignore')
        ids = re.findall(r'descr="Client logo".*?r:embed="([^"]+)"', xml, flags=re.S)
        rel = 'word/_rels/%s.rels' % os.path.basename(n)
        if ids and rel in z.namelist():
            rels = z.read(rel).decode()
            for rid in ids:
                m = re.search(r'Id="%s"[^>]*Target="([^"]+)"|Target="([^"]+)"[^>]*Id="%s"' % (rid, rid), rels)
                if m:
                    targets['word/' + (m.group(1) or m.group(2))] = None
    return targets


def process_office(path, old, new, logo):
    zin = zipfile.ZipFile(path)
    buf = io.BytesIO()
    zout = zipfile.ZipFile(buf, 'w')
    changed = False
    targets = logo_targets(zin) if logo and path.endswith('.docx') else {}
    for it in zin.infolist():
        data = zin.read(it.filename)
        if it.filename.endswith(('.xml', '.rels')):
            s = data.decode('utf8')
            n = s.replace(old, escape(new))
            if n != s:
                data, changed = n.encode('utf8'), True
        elif it.filename in targets:
            from PIL import Image
            size = Image.open(io.BytesIO(data)).size
            data, changed = logo_bytes(logo, size, os.path.splitext(it.filename)[1].lower()), True
        zout.writestr(it, data, compress_type=it.compress_type)
    zout.close()
    zin.close()
    if changed:
        with open(path, 'wb') as fh:
            fh.write(buf.getvalue())
    return changed


def process_text(path, old, new):
    with open(path, encoding='utf8') as fh:
        s = fh.read()
    n = s.replace(old, new)
    if n != s:
        with open(path, 'w', encoding='utf8') as fh:
            fh.write(n)
        return True
    return False


def main(argv):
    if not argv:
        sys.exit(__doc__)
    cfg = load_config()
    old, new = cfg.get('placeholder', '[Client]'), cfg.get('client_name', '[Client]')
    logo = os.path.join(ROOT, cfg['logo']) if cfg.get('logo') else ''
    if logo and not os.path.exists(logo):
        sys.exit('Logo not found: %s' % logo)
    if old == new and not logo:
        sys.exit('client_name is still the placeholder and no logo is set; edit knowledge/client.config.yaml first.')
    count = 0
    for arg in argv:
        top = os.path.abspath(arg)
        walk = [(os.path.dirname(top), [], [os.path.basename(top)])] if os.path.isfile(top) else os.walk(top)
        for d, dirs, files in walk:
            dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
            for f in files:
                p = os.path.join(d, f)
                if f.startswith('~$'):
                    continue
                if f.endswith(('.docx', '.xlsx')):
                    ok = process_office(p, old, new, logo)
                elif f.endswith(TEXT_EXT):
                    ok = process_text(p, old, new)
                else:
                    continue
                if ok:
                    count += 1
                    print('updated', os.path.relpath(p, ROOT))
    print('%d file(s) updated' % count)


if __name__ == '__main__':
    main(sys.argv[1:])
