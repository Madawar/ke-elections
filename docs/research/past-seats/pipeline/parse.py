"""Parse gazette tables from `pdftotext -tsv` word coordinates.
usage: python3 -I parse.py <tsv> <mode: top|centre> <out.json>
Emits every table row found: anchor = a line whose leftmost word is a county code.
Rows are grouped into 'runs' (tables) by kind (county / constituency / ward) and code restarts.
"""
import sys, json, re, collections

tsv, mode, out = sys.argv[1], sys.argv[2], sys.argv[3]
words = collections.defaultdict(list)  # page -> [(top,left,width,text)]
for ln in open(tsv, encoding='utf-8'):
    f = ln.rstrip('\n').split('\t')
    if f[0] != '5':
        continue
    words[int(f[1])].append((float(f[7]), float(f[6]), float(f[8]), f[11]))

def lines_of(ws):
    ws = sorted(ws)
    lines = []
    for w in ws:
        if lines and abs(w[0] - lines[-1][0]) <= 1.0:
            lines[-1][1].append(w)
        else:
            lines.append([w[0], [w]])
    for l in lines:
        l[1].sort(key=lambda w: w[1])
    return lines

HEAD = {'County', 'Code', 'Name', 'Const.', 'Const', 'Constituency', 'Ward', 'Full', 'Names', 'Surname', 'Other',
        'Party/Independent', 'Candidate', 'Party', 'Party/', 'Political', 'Abbreviation', 'Abbr.', 'Abbrv.', 'Votes',
        'Garnered', 'Indep.', '/Indep.', 'Independent', 'Governor', 'Deputy', 'CAW'}
rows = []
for page in sorted(words):
    lines = lines_of(words[page])
    anchors = []
    for i, (top, ws) in enumerate(lines):
        w0 = ws[0]
        if not (re.fullmatch(r'\d{1,3}\.?', w0[3]) and w0[1] < 90):
            continue
        cc = int(w0[3].rstrip('.'))
        if not 1 <= cc <= 47:
            continue
        toks = [w[3] for w in ws]
        kind = 'county'
        if any(re.fullmatch(r'\d{4}', t) for t in toks[1:7]):
            kind = 'ward'
        elif any(re.fullmatch(r'\d{3}', t) for t in toks[1:6]) and re.fullmatch(r'\d{2,3}', w0[3]):
            kind = 'constituency'
        anchors.append({'page': page, 'top': top, 'kind': kind, 'cc': cc, 'line': i, 'words': [list(w) for w in ws], 'extra': []})
    if not anchors:
        continue
    atops = [a['top'] for a in anchors]
    aset = {a['line'] for a in anchors}
    if mode == 'top':
        cur = None; last_top = None
        for i, (top, ws) in enumerate(lines):
            if i in aset:
                cur = next(a for a in anchors if a['line'] == i); last_top = top
                continue
            if cur is None:
                continue
            if top - last_top > 11.5:
                cur = None
                continue
            cur['extra'].append([list(w) for w in ws]); last_top = top
    else:
        for i, (top, ws) in enumerate(lines):
            if i in aset:
                continue
            tk = [w[3] for w in ws]
            if all(t in HEAD for t in tk) and ('Code' in tk or len(tk) >= 3):
                continue
            j = min(range(len(anchors)), key=lambda k: abs(atops[k] - top))
            d = top - atops[j]
            lim = 12.0
            if (top < atops[0] or top > atops[-1]):
                lim = 6.0
            if abs(d) > lim:
                continue
            anchors[j]['extra'].append([list(w) for w in ws])
    rows.extend(anchors)
json.dump(rows, open(out, 'w'))
c = collections.Counter(r['kind'] for r in rows)
print(out, dict(c))
