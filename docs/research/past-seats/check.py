#!/usr/bin/env python3
"""Checks winners_2013.csv and winners_2017.csv.

  python3 docs/research/past-seats/check.py

1. Row counts per seat (47 governors, 47 senators, 47 woman reps, 290 MPs, 1,450 MCAs) and every
   IEBC code present exactly once, with the unit level that belongs to the seat.
2. Every party abbreviation is either in data/sources/parties.csv or in parties_past.csv (or IND).
3. Seats per party equal the official totals in seat_totals.csv. Rows whose election_date is not the
   general election day (postponed polls) are counted separately, because the official tables
   only count the general election day.
Prints every difference; the ones that remain are explained in README.md. Exit code is 1 when there is any.
"""
import collections
import csv
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SEATS = {'governor': ('county', 47), 'senator': ('county', 47), 'woman_rep': ('county', 47),
         'mp': ('constituency', 290), 'mca': ('ward', 1450)}
HEADER = ['election_date', 'seat', 'unit_level', 'unit_code', 'unit_name_in_source', 'winner_name', 'party_abbrev',
          'party_name_in_source', 'source_url', 'source_ref', 'confidence', 'notes']
GENERAL = {'winners_2013.csv': '2013-03-04', 'winners_2017.csv': '2017-08-08'}


def read(path):
    with open(path, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def main():
    diffs = 0
    known = {r['abbrev'] for r in read(ROOT / 'data/sources/parties.csv')}
    past = {r['abbrev'] for r in read(HERE / 'parties_past.csv')}
    overlap = sorted(known & past)
    if overlap:
        diffs += 1
        print(f'DIFF parties_past.csv repeats abbreviations already in parties.csv: {overlap}')
    totals = collections.defaultdict(dict)
    for r in read(HERE / 'seat_totals.csv'):
        totals[(r['election_date'], r['seat'])][r['party_abbrev']] = int(r['seats'])

    for fn, day in GENERAL.items():
        rows = read(HERE / fn)
        print(f'== {fn}: {len(rows)} rows')
        if rows and list(rows[0].keys()) != HEADER:
            diffs += 1
            print('DIFF header is not the agreed header')
        for seat, (level, n) in SEATS.items():
            mine = [r for r in rows if r['seat'] == seat]
            codes = collections.Counter(int(r['unit_code']) for r in mine)
            missing = sorted(set(range(1, n + 1)) - set(codes))
            extra = sorted(c for c in codes if not 1 <= c <= n)
            dups = sorted(c for c, k in codes.items() if k > 1)
            bad_level = [r['unit_code'] for r in mine if r['unit_level'] != level]
            blank = [r['unit_code'] for r in mine if not r['winner_name'].strip() or not r['party_abbrev'].strip()
                     or not r['source_url'].strip() or r['confidence'] not in ('high', 'medium', 'low')]
            conf = collections.Counter(r['confidence'] for r in mine)
            status = 'ok' if len(mine) == n and not (missing or extra or dups or bad_level or blank) else 'DIFF'
            print(f'{status:4} {seat:10} rows {len(mine):4}/{n}  confidence {dict(sorted(conf.items()))}')
            for label, items in (('missing codes', missing), ('codes out of range', extra), ('codes more than once', dups),
                                 ('wrong unit_level', bad_level), ('blank name/party/source or bad confidence', blank)):
                if items:
                    diffs += 1
                    print(f'     DIFF {label}: {items}')
            unknown = sorted({r['party_abbrev'] for r in mine} - known - past - {'IND'})
            if unknown:
                diffs += 1
                print(f'     DIFF party abbreviations in neither parties file: {unknown}')
            # party totals
            on_day = collections.Counter(r['party_abbrev'] for r in mine if r['election_date'] == day)
            later = [r for r in mine if r['election_date'] != day]
            official = totals.get((day, seat))
            if official is None:
                diffs += 1
                print('     DIFF no official totals for this seat')
                continue
            parties = sorted(set(on_day) | set(official))
            bad = [(p, on_day.get(p, 0), official.get(p, 0)) for p in parties if on_day.get(p, 0) != official.get(p, 0)]
            print(f'     party totals on {day}: mine {sum(on_day.values())}, official {sum(official.values())}, '
                  f'{len(parties) - len(bad)}/{len(parties)} parties equal')
            for p, a, b in bad:
                diffs += 1
                print(f'     DIFF {p}: mine {a}, official {b} ({a - b:+d})')
            for r in later:
                print(f'     not in the official totals (poll held {r["election_date"]}): {r["unit_code"]} '
                      f'{r["unit_name_in_source"]} {r["party_abbrev"]}')
    print(f'== {diffs} difference(s)')
    return diffs


if __name__ == '__main__':
    sys.exit(1 if main() else 0)
