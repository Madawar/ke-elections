#!/usr/bin/env python3
"""Reconciles the county CSVs in this folder against the declared national totals.

Run:  python3 check.py     (reads the CSVs next to this file, prints every difference)
Exit status is 0 when the structure is sound (47 county codes per election, no
duplicates, no unknown codes); differences in the sources are printed, not hidden.
"""
import csv, os, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
def read(n):
    with open(os.path.join(HERE, n), encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))
def num(s): return int(s) if s != '' else None
def fmt(n): return '(blank)' if n is None else f'{n:,}'

pres, turn, nat = read('presidential_county.csv'), read('turnout_county.csv'), read('presidential_national.csv')
bad = 0; diffs = 0
for d in sorted({r['election_date'] for r in nat}):
    print(f'== {d}')
    T = {int(r['county_code']): r for r in turn if r['election_date'] == d}
    P = defaultdict(dict)
    for r in pres:
        if r['election_date'] == d:
            c = int(r['county_code'])
            if r['candidate'] in P[c]: print(f'  STRUCTURE: duplicate row {c} {r["candidate"]}'); bad += 1
            P[c][r['candidate']] = num(r['votes'])
    N = [r for r in nat if r['election_date'] == d]
    cands = [r['candidate'] for r in N]
    counties_t = sorted(c for c in T if 1 <= c <= 47)
    counties_p = sorted(c for c in P if 1 <= c <= 47)
    print(f'  turnout rows: {len(counties_t)} of 47 counties' + (', plus diaspora (code 0)' if 0 in T else ''))
    print(f'  candidate rows: {len(counties_p)} of 47 counties, {len(cands)} candidates')
    if len(counties_t) != 47 or len(T) != len([r for r in turn if r['election_date'] == d]) or any(c < 0 or c > 47 for c in list(T) + list(P)):
        print('  STRUCTURE: turnout does not have exactly one row for each county code 1-47'); bad += 1
    missing = [c for c in range(1, 48) if c not in P]
    if missing: print(f'  no candidate votes published for county codes {missing} (see notes in turnout_county.csv)'); diffs += 1
    for c in sorted(P):
        if set(P[c]) != set(cands): print(f'  STRUCTURE: county {c} candidate set differs from the national list'); bad += 1
        t = T.get(c); vals = [v for v in P[c].values() if v is not None]
        if t and num(t['valid_votes']) is not None and sum(vals) != num(t['valid_votes']):
            print(f'  county {c}: candidates sum to {sum(vals):,}, source prints valid votes {num(t["valid_votes"]):,} (difference {sum(vals)-num(t["valid_votes"]):+,})'); diffs += 1
        if t and all(num(t[k]) is not None for k in ('valid_votes', 'rejected', 'votes_cast')) and num(t['valid_votes']) + num(t['rejected']) != num(t['votes_cast']):
            print(f'  county {c}: valid + rejected = {num(t["valid_votes"])+num(t["rejected"]):,}, source prints votes cast {num(t["votes_cast"]):,}'); diffs += 1
    for r in N:
        s47 = sum(P[c].get(r['candidate']) or 0 for c in counties_p)
        s = s47 + (P[0].get(r['candidate']) or 0 if 0 in P else 0)
        dec = int(r['votes'])
        if s == dec: print(f'  OK   {r["candidate"]}: counties {s47:,} + diaspora {s-s47:,} = {s:,} = declared')
        else: print(f'  DIFF {r["candidate"]}: counties {s47:,} + diaspora {s-s47:,} = {s:,}; declared {dec:,}; difference {s-dec:+,}'); diffs += 1
    csum = sum(int(r['votes']) for r in N)
    for key, col in (('total_valid_votes', 'valid_votes'), ('total_rejected', 'rejected'), ('total_votes_cast', 'votes_cast'), ('total_registered', 'registered')):
        dec = num(N[0][key]); vals = [num(T[c][col]) for c in T]
        have = [v for v in vals if v is not None]
        if dec is None and not have: print(f'  --   {col}: not printed in the source'); continue
        s = sum(have); blank = len(vals) - len(have)
        tag = 'OK  ' if s == dec else 'DIFF'
        if s != dec: diffs += 1
        print(f'  {tag} {col}: rows sum to {s:,}' + (f' ({blank} rows blank)' if blank else '') + f'; declared {fmt(dec)}' + ('' if s == dec or dec is None else f'; difference {s-dec:+,}'))
    dv = num(N[0]['total_valid_votes'])
    if csum == dv: print(f'  OK   declared candidates sum to declared total valid votes {dv:,}')
    else: print(f'  DIFF declared candidates sum to {csum:,}; declared total valid votes {dv:,}; difference {csum-dv:+,}'); diffs += 1
print(f'\n{diffs} differences printed above; {bad} structural errors')
sys.exit(1 if bad else 0)
