"""Parse candidate rows from the IEBC 2017 data report (pdftotext -layout) -> work/report17.json
usage: python3 -I report17.py <report.txt> <out.json>"""
import sys, re, json, collections
L = open(sys.argv[1], encoding='utf-8').read().split('\n')
secs = {'mp': (1397, 7150), 'woman_rep': (7150, 7656), 'senator': (7656, 8134), 'governor': (8134, 8665), 'mca': (8665, len(L))}
out = collections.defaultdict(lambda: collections.defaultdict(list))
PC = re.compile(r'^(\d{1,3}|IND|Ind)$')
for seat, (a, b) in secs.items():
    for i in range(a, b):
        ln = L[i]
        t = ln.split()
        if len(t) < 6 or not re.fullmatch(r'[\d,\.]+', t[-1]):
            continue
        votes = int(re.sub(r'[,\.]', '', t[-1]))
        unit = None; pcode = None
        if seat == 'mca':
            m = [k for k, x in enumerate(t[:-1]) if re.fullmatch(r'\d{4}', x) and k >= 4]
            if not m: continue
            unit = int(t[m[0]]); rest = t[m[0] + 1:-1]
            pc = [x for x in rest if PC.match(x)]
            if not pc: continue
            pcode = pc[0]
        elif seat == 'mp':
            if not re.fullmatch(r'\d{1,2}', t[0]): continue
            k = next((k for k in range(1, 6) if re.fullmatch(r'\d{1,3}', t[k])), None)
            if k is None: continue
            unit = int(t[k]); rest = t[k + 1:-1]
            pc = [x for x in rest if PC.match(x)]
            if not pc: continue
            pcode = pc[-1]
        else:
            if not re.fullmatch(r'\d+', t[0]): continue
            ks = [k for k in range(2, len(t) - 1) if re.fullmatch(r'\d{3}', t[k])]
            if not ks: continue
            unit = int(t[ks[0]]); rest = t[ks[0] + 1:-1]
            pc = [x for x in rest if PC.match(x)]
            if not pc: continue
            pcode = pc[0] if not re.fullmatch(r'\d{3}', pc[0]) or len(pc) == 1 else pc[0]
        pcode = 'IND' if pcode.upper() == 'IND' else str(int(pcode)).zfill(3)
        out[seat][unit].append({'votes': votes, 'pcode': pcode, 'line': ' '.join(t), 'ln': i + 1})
json.dump(out, open(sys.argv[2], 'w'))
for s in out: print(s, 'units', len(out[s]), 'candidates', sum(len(v) for v in out[s].values()))
