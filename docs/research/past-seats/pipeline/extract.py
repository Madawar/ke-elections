"""Turn anchored rows (parse.py) into table records using fixed column lefts per table.
usage: python3 -I extract.py <workdir>
writes <workdir>/records.json
"""
import sys, json, re, collections
W = sys.argv[1]

def cells(row, cols, tail=False):
    """cols: list of (name,left). returns dict name->text (words in reading order: line top then left)."""
    names = [c[0] for c in cols]; lefts = [c[1] for c in cols]
    out = collections.defaultdict(list)
    alll = [(row['top'], row['words'])] + [(l[0][0], l) for l in row['extra']]
    alll.sort(key=lambda x: x[0])
    votes = abbr = None; abbr_left = None
    for top, ws in alll:
        ws = sorted(ws, key=lambda w: w[1])
        if tail and abs(top - row['top']) < 0.01:
            # 2017 tables: last token = votes, token before = abbreviation
            if re.fullmatch(r'[\d,\.]+', ws[-1][3]) and ws[-1][1] > lefts[-1] + 60:
                votes = ws[-1][3]; ws = ws[:-1]
            if ws[-1][1] > lefts[-1] + 55 and re.fullmatch(r"[A-Za-z][A-Za-z\-\.]*", ws[-1][3]):
                abbr = ws[-1][3]; abbr_left = ws[-1][1]; ws = ws[:-1]
        for w in ws:
            if tail and abbr_left is not None and top > row['top'] + 1 and w[1] >= abbr_left - 12 and w[1] > lefts[-1] + 55:
                abbr += w[3]
                continue
            idx = None
            for i, l in enumerate(lefts):
                if w[1] + 1.5 >= l:
                    idx = i
            if idx is None:
                idx = 0
            out[names[idx]].append((top, w[3]))
    res = {}
    for n in names:
        parts = out.get(n, [])
        # join words; a continuation line starting with a lower-case letter is a mid-word break
        s = ''
        ptop = None
        for top, t in parts:
            if s and ptop is not None and abs(top - ptop) > 1 and t[:1].islower() and n in ('surname', 'ward', 'const', 'county'):
                s += t; res.setdefault('_midword', []).append(n)
            else:
                s += (' ' if s else '') + t
            ptop = top
        res[n] = s.strip()
    if tail:
        res['abbr'] = abbr or ''; res['votes'] = votes or ''
    res['page'] = row['page']; res['top'] = row['top']
    return res

def has_left(row, x, tol=1.2):
    return any(abs(w[1] - x) <= tol for w in row['words'])

rec = collections.defaultdict(list)

# ---------- 2013 (IEBC election data book, pages 25-70 of the PDF) ----------
rows = json.load(open(f'{W}/g2013.json'))
G13 = [('code', 60), ('county', 96), ('governor', 172), ('deputy', 283), ('party', 395)]
S13 = [('code', 60), ('county', 104), ('other', 180), ('surname', 294), ('party', 361)]
WR13 = [('code', 60), ('county', 108), ('other', 200), ('surname', 291), ('party', 378)]
MP13 = [('code', 60), ('county', 94), ('ccode', 150), ('const', 182), ('other', 252), ('surname', 333), ('party', 402)]
MCA13 = [('code', 60), ('county', 89), ('ccode', 140), ('const', 168), ('wcode', 225), ('ward', 258), ('other', 318), ('surname', 384), ('party', 428)]
for r in rows:
    p = r['page']
    if 28 <= p <= 32 and r['kind'] == 'county':
        if has_left(r, 172.0, 2) and has_left(r, 96, 2):
            rec['gov13'].append(cells(r, G13))
        elif has_left(r, 104, 1.2) and (has_left(r, 180, 2) or has_left(r, 294, 2)):
            rec['sen13'].append(cells(r, S13))
        elif has_left(r, 108, 1.2) and (has_left(r, 200, 2) or has_left(r, 291, 2)):
            rec['wr13'].append(cells(r, WR13))
        else:
            rec['other13'].append(cells(r, G13))
    elif 30 <= p <= 37 and r['kind'] == 'constituency':
        rec['mp13'].append(cells(r, MP13))
    elif 35 <= p <= 70 and r['kind'] == 'ward' and r['words'][0][1] > 60:
        rec['mca13'].append(cells(r, MCA13))
    else:
        rec['other13'].append({'page': p, 'top': r['top'], 'kind': r['kind'], 'text': ' '.join(w[3] for w in r['words'])})

# ---------- 2017 ----------
rows = json.load(open(f'{W}/g2017a.json'))
G17 = [('code', 60), ('county', 87), ('surname', 125), ('other', 168.5), ('dsurname', 223), ('dother', 274), ('pcode', 355), ('pname', 389)]
S17 = [('code', 60), ('county', 88.6), ('surname', 146), ('other', 203), ('pcode', 285), ('pname', 323)]
WR17 = [('code', 60), ('county', 89.3), ('surname', 142.8), ('other', 196), ('pcode', 287), ('pname', 317.8)]
for r in rows:
    p = r['page']
    if p in (14, 15) and has_left(r, 124.8) and has_left(r, 360.0, 2.5):
        rec['gov17'].append(cells(r, G17, True))
    elif p in (15, 16) and has_left(r, 146.0, 1.0) and has_left(r, 323.3):
        rec['sen17'].append(cells(r, S17, True))
    elif p in (17, 18) and has_left(r, 317.8) and has_left(r, 292.6, 2.5):
        rec['wr17'].append(cells(r, WR17, True))
    else:
        rec['other17a'].append({'page': p, 'top': r['top'], 'kind': r['kind'], 'text': ' '.join(w[3] for w in r['words'])})
rows = json.load(open(f'{W}/g2017b.json'))
MP17 = [('code', 60), ('county', 86.7), ('ccode', 135), ('const', 167.8), ('surname', 228), ('other', 277), ('pcode', 340), ('pname', 366.3)]
MCA17 = [('code', 60), ('county', 86.2), ('ccode', 138), ('const', 162.3), ('wcode', 214), ('ward', 241), ('surname', 287.8), ('other', 326.2), ('pcode', 381), ('pname', 410.2)]
for r in rows:
    if r['kind'] == 'constituency':
        rec['mp17'].append(cells(r, MP17, True))
    elif r['kind'] == 'ward':
        rec['mca17'].append(cells(r, MCA17, True))
    else:
        rec['other17b'].append({'page': r['page'], 'top': r['top'], 'kind': r['kind'], 'text': ' '.join(w[3] for w in r['words'])})
json.dump(rec, open(f'{W}/records.json', 'w'), indent=0)
for k, v in rec.items():
    print(k, len(v))
