"""Render one result card (PNG) per test from the Vitest JSON evidence of the loan app."""
import json, os, re, datetime
from PIL import Image, ImageDraw, ImageFont

EV = 'knowledge/generated/loan/code/evidence/unit-test/'
OUT = '.bob/tmp/loan_ut_cards/'
FONT = '/System/Library/Fonts/Menlo.ttc'
NODE = open(EV + 'environment.txt').read().split()[0]


def load():
    rows = []
    for f in ('vitest-backend.json', 'vitest-frontend.json'):
        d = json.load(open(EV + f))
        for tr in d['testResults']:
            rel = tr['name'].split('/code/')[1]
            ts = datetime.datetime.utcfromtimestamp(tr['startTime'] / 1000).strftime('%Y-%m-%d %H:%M:%S')
            for a in tr['assertionResults']:
                m = re.match(r'((?:UT|IT|CT)-LON-\d{3})\s+(.*)', a['title'])
                if not m:
                    continue
                rows.append(dict(id=m.group(1), text=m.group(2), status=a['status'], ms=a['duration'],
                                 file=rel, suite=' > '.join(a['ancestorTitles']), ts=ts))
    return rows


def ms_text(ms):
    return '%d ms' % round(ms) if ms >= 10 else ('%.1f ms' % ms if ms >= 0.1 else '<0.1 ms')


def card(r):
    W, H = 860, 196
    im = Image.new('RGB', (W, H), (15, 27, 29))
    d = ImageDraw.Draw(im)
    big = ImageFont.truetype(FONT, 34, index=1)
    mid = ImageFont.truetype(FONT, 26)
    sm = ImageFont.truetype(FONT, 22)
    ok = r['status'] == 'passed'
    col = (77, 208, 100) if ok else (240, 84, 84)
    d.text((28, 28), ('\u2713 PASSED' if ok else '\u2717 FAILED'), font=big, fill=col)
    x = 28 + d.textlength('\u2713 PASSED ', font=big)
    d.text((x, 28), r['id'], font=big, fill=(240, 244, 244))
    x += d.textlength(r['id'] + ' ', font=big)
    d.text((x, 34), ms_text(r['ms']), font=mid, fill=(150, 160, 160))
    d.text((28, 90), r['file'], font=mid, fill=(150, 225, 235))
    d.text((28, 138), 'Vitest 3.2.7 \u00b7 Node %s \u00b7 %s UTC' % (NODE, r['ts']), font=sm, fill=(150, 160, 160))
    return im.quantize(colors=32)


if __name__ == '__main__':
    rows = load()
    for r in rows:
        card(r).save(OUT + r['id'] + '.png', optimize=True)
    print(len(rows), 'cards')
