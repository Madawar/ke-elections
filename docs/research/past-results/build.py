#!/usr/bin/env python3
"""Builds the three CSVs in this folder from the text of the official PDFs.

Usage (the PDFs are untrusted downloads, so run isolated):
  for each PDF listed in README.md:  pdftotext -layout <file>.pdf <name>.txt
  python3 -I build.py <dir with the .txt files> <iebc_wards_2027_gn13771.csv> <output dir>

Expected text files: 2013_report.txt, 2017_decl.txt, 2017_report.txt, 2022_34c.txt
Nothing is typed in by hand: every vote figure is read from the source text.
"""
import csv, re, sys

DL, REF, OUT = sys.argv[1], sys.argv[2], sys.argv[3]

U13 = 'https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf'
U17A = 'https://www.iebc.or.ke/uploads/resources/m3f8arLNjp.pdf'
U17R = 'https://www.iebc.or.ke/uploads/resources/siEABKREDq.pdf'
U22 = 'https://www.iebc.or.ke/uploads/resources/QLTlLJx0Vr.pdf'
R13 = 'IEBC, "4th March 2013 General Election: Election Data", section 6 "Summary of the Presidential Results for the March 4th 2013 General Election"'
R17A = 'IEBC, "Declaration of Results for Election of the President of the Republic of Kenya at the National Tallying Centre" (8 August 2017 results by constituency with county totals; PDF created 11 Aug 2017)'
R17O = 'IEBC, "Data Report of 2017 Elections" (PDF created 25 May 2020), section 5.2 "Results of the 26th October 2017 Fresh Presidential Election"'
R22 = 'IEBC, "Declaration of Results for the Election of President of the Republic of Kenya at the National Tallying Centre" (Form 34C county summary, signed 15 August 2022)'

ref = {}
for r in csv.DictReader(open(REF, encoding='utf-8')):
    ref[int(r['county_code'])] = r['county_name']

def pages(name):
    """list of (pdf_page_number, line)"""
    out = []
    for pno, page in enumerate(open(f'{DL}/{name}', encoding='utf-8', errors='replace').read().split('\f'), 1):
        for line in page.split('\n'):
            out.append((pno, line))
    return out

def nums(s):
    out = []
    for t in s.split():
        t = t.replace(',', '')
        if t == '-': out.append(None)
        elif re.fullmatch(r'\d+', t): out.append(int(t))
        else: return None
    return out

def norm(n):
    return re.sub(r'[^a-z]', '', n.lower().replace('county', '').replace('city', ''))

def check_name(code, name):
    if norm(ref[code]) != norm(name):
        sys.exit(f'county name mismatch: code {code} is {ref[code]!r} in the reference, source says {name!r}')

# candidate, party abbrev, party name in source, note on party
P_GAZ22 = 'party and abbreviation as in Kenya Gazette Notice No. 7995 of 1 July 2022 (https://www.iebc.or.ke/uploads/resources/gtfobV5b0m.pdf)'
P_17 = 'party as in IEBC Data Report of 2017 Elections, tables 2 and 3 (https://www.iebc.or.ke/uploads/resources/siEABKREDq.pdf)'
P_17M = P_17 + '; abbreviation matched by party name to data/sources/parties.csv'
P_13N = 'party not stated in the source read; left blank'
C13 = [('MOHAMED ABDUBA DIDA', '', '', P_13N), ('MARTHA WANGARI KARUA', '', '', P_13N),
       ('PETER KENNETH', '', '', P_13N),
       ('UHURU KENYATTA', '', 'The National Alliance', 'party as in the same report, section 12.1; no abbreviation given there'),
       ('JAMES LEGILISHO KIYIAPI', '', '', P_13N), ('MUSALIA MUDAVADI', '', '', P_13N),
       ('PAUL KIBUGI MUITE', '', '', P_13N), ('RAILA ODINGA', '', '', P_13N)]
C17 = [('JOHN EKURU LONGOGGY AUKOT', '', 'Thirdway Alliance Kenya', P_17 + '; no abbreviation given'),
       ('MOHAMED ABDUBA DIDA', '', 'Alliance For Real Change', P_17 + '; no abbreviation given'),
       ('SHAKHALAGA KHWA JIRONGO', 'UDP', 'United Democratic Party', P_17M),
       ('JAPHETH KAVINGA KALUYU', 'IND', 'Independent', P_17),
       ('UHURU KENYATTA', 'JP', 'Jubilee Party', P_17M),
       ('MICHAEL WAINAINA MWAURA', 'IND', 'Independent', P_17),
       ('JOSEPH WILLIAM NTHIGA NYAGAH', 'IND', 'Independent', P_17),
       ('RAILA ODINGA', 'ODM', 'Orange Democratic Movement', P_17M)]
C22 = [('ODINGA RAILA', 'AZIMIO', 'Azimio la Umoja One Kenya Coalition Party', P_GAZ22),
       ('RUTO WILLIAM SAMOEI', 'UDA', 'United Democratic Alliance', P_GAZ22),
       ('WAIHIGA DAVID MWAURE', 'AGANO', 'Agano Party', P_GAZ22),
       ('WAJACKOYAH GEORGE LUCHIRI', 'RPK', 'Roots Party of Kenya', P_GAZ22)]

pres, turn, nat = [], [], []

def emit(date, code, name, cands, votes, url, sref, conf, note):
    for (cand, ab, pname, pnote), v in zip(cands, votes):
        n = '; '.join(x for x in (note, pnote) if x)
        pres.append([date, code, name, cand, ab, pname, '' if v is None else v, url, sref, conf, n])

def emit_nat(date, cands, votes, valid, rejected, cast, registered, url, sref, note):
    for (cand, ab, pname, pnote), v in zip(cands, votes):
        nat.append([date, cand, ab, pname, v, valid, rejected, cast, registered, url, sref, 'high', note])

# ---------------------------------------------------------------- 4 March 2013
D = '2013-03-04'
L = pages('2013_report.txt')
start = next(i for i, (p, l) in enumerate(L) if 'SUMMARY OF THE PRESIDENTIAL RESULTS FOR THE MARCH 4TH 2013' in l)
cur = None; n13 = 0
for p, l in L[start:]:
    m = re.search(r'^\s*(.*?)\s*(?:COUNTY)?\s*-\s*CODE\s+(\d{3})\s*$', l)
    if m: cur = (int(m.group(2)), m.group(1).strip()); continue
    m = re.match(r'^\s*COUNTY TOTAL\s+(.*)$', l)
    if m and cur:
        n = nums(' '.join(m.group(1).split()[:12])); assert n and len(n) == 12, l
        code, name = cur; check_name(code, name); n13 += 1
        emit(D, code, name, C13, n[:8], U13, f'{R13}, PDF p. {p}, row "COUNTY TOTAL" under "{name} - CODE {code:03d}"', 'high', '')
        note = 'registered = biometric register as printed in this table'
        if sum(n[:8]) != n[8]: note += f'; candidate votes in the row sum to {sum(n[:8])}, valid votes printed {n[8]}'
        if n[8] + n[9] != n[10]: note += f'; valid + rejected = {n[8]+n[9]}, votes cast printed {n[10]}'
        turn.append([D, code, n[11], n[8], n[9], n[10], U13, f'{R13}, PDF p. {p}, row "COUNTY TOTAL"', 'high', note])
        cur = None; continue
    m = re.match(r'^\s*DIASPORA\s+([\d, ]+)\s+\d+%', l)
    if m and n13 == 47:
        n = nums(m.group(1)); n13 += 1
        emit(D, 0, 'DIASPORA', C13, n[:8], U13, f'{R13}, PDF p. {p}, row "DIASPORA"', 'high', 'diaspora, not a county (county_code 0)')
        turn.append([D, 0, n[11], n[8], n[9], n[10], U13, f'{R13}, PDF p. {p}, row "DIASPORA"', 'high', 'diaspora, not a county (county_code 0)'])
    m = re.match(r'^\s*GRAND TOTAL\s+([\d, ]+)\s+\d+%', l)
    if m:
        n = nums(m.group(1))
        emit_nat(D, C13, n[:8], n[8], n[9], n[10], n[11], U13, f'{R13}, PDF p. {p}, row "GRAND TOTAL" and the list of candidates below it',
                 'declared 9 March 2013; petitions dismissed by the Supreme Court on 30 March 2013; totals as published by IEBC in this report, including diaspora')
        break
assert n13 == 48

# ------------------------------------------------------------- 8 August 2017
D = '2017-08-08'
code = 0
for p, l in pages('2017_decl.txt'):
    if '%' in l or re.match(r'^\s*\d{3}\s', l): continue
    m = re.match(r"^\s*([A-Z][A-Z'/\- ]+?)\s{2,}([\d,\- ]+)$", l)
    if not m: continue
    n = nums(m.group(2)); name = m.group(1).strip()
    if not n or len(n) != 11: continue
    sref = f'{R17A}, PDF p. {p}, county total row "{name}"'
    if name == 'NATIONAL TOTAL':
        emit_nat(D, C17, n[1:9], n[9], n[10], '', n[0], U17A, f'{R17A}, PDF p. {p}, row "NATIONAL TOTAL"',
                 'declared 11 August 2017; annulled by the Supreme Court on 1 September 2017 (Presidential Election Petition No. 1 of 2017); the eight candidates printed in this row sum to 15,114,621, total valid votes printed 15,114,622; votes cast not printed')
        continue
    base = 'result annulled by the Supreme Court on 1 September 2017'
    if name == 'DIASPORA':
        emit(D, 0, name, C17, n[1:9], U17A, sref, 'high', base + '; diaspora, not a county (county_code 0); a dash in the source is left blank')
        turn.append([D, 0, n[0], n[9], '' if n[10] is None else n[10], '', U17A, sref, 'high', base + '; diaspora; rejected printed as a dash; votes cast not printed'])
        continue
    code += 1; check_name(code, name)
    extra = ''
    if code == 23: extra = '; in this source the Turkana West constituency row repeats the figures of the Matungulu row and the county total includes it; the IEBC Data Report of 2017 Elections prints different Turkana figures (see README)'
    if code == 42: extra = '; in this source the Nyando constituency row has no votes and the county total excludes Nyando (see README)'
    emit(D, code, name, C17, n[1:9], U17A, sref, 'high', base + extra)
    note = base + '; votes cast not printed in the source' + extra
    if sum(n[1:9]) != n[9]: note += f'; candidate votes sum to {sum(n[1:9])}, valid votes printed {n[9]}'
    turn.append([D, code, n[0], n[9], n[10], '', U17A, sref, 'high', note])
assert code == 47

# ------------------------------------------------------------ 26 October 2017
D = '2017-10-26'
L = pages('2017_report.txt')
start = next(i for i, (p, l) in enumerate(L) if re.match(r'^5\.2 RESULTS OF THE 26TH OCTOBER 2017', l))
code = 0
for p, l in L[start:]:
    m = re.match(r'^\s*(.+?) COUNTY TOTAL\s*([\d, ]*)$', l)
    if m:
        n = nums(m.group(2)); name = m.group(1).strip()
        sref = f'{R17O}, PDF p. {p}, row "{name} COUNTY TOTAL"'
        if name == 'DIASPORA':
            emit(D, 0, name, C17, n[1:9], U17R, sref, 'high', 'diaspora, not a county (county_code 0)')
            turn.append([D, 0, n[0], n[9], n[10], '', U17R, sref, 'high', 'diaspora; votes cast not printed'])
            continue
        code += 1; check_name(code, name)
        if len(n) == 1:
            note = 'no votes printed for this county in the source (only registered voters); no rows written to presidential_county.csv'
            turn.append([D, code, n[0], '', '', '', U17R, sref, 'high', note])
            continue
        assert len(n) == 11, l
        emit(D, code, name, C17, n[1:9], U17R, sref, 'high', '')
        note = 'votes cast not printed in the source'
        if sum(n[1:9]) != n[9]: note += f'; candidate votes sum to {sum(n[1:9])}, valid votes printed {n[9]}'
        turn.append([D, code, n[0], n[9], n[10], '', U17R, sref, 'high', note])
    m = re.match(r'^\s*NATIONAL TOTAL\s+([\d, ]+)$', l)
    if m:
        n = nums(m.group(1))
        emit_nat(D, C17, n[1:9], n[9], n[10], '', n[0], U17R, f'{R17O}, PDF p. {p}, row "NATIONAL TOTAL" and "Aggregate Results"',
                 'declared 30 October 2017; upheld by the Supreme Court on 20 November 2017; a footnote in the source reports a variance of 273 votes between Forms 34B and Forms 34A (7,616,217 against 7,615,944); votes cast not printed')
        break
assert code == 47

# -------------------------------------------------------------- 9 August 2022
D = '2022-08-09'
c22 = 0
for p, l in pages('2022_34c.txt'):
    m = re.match(r'^\s*(\d{3})\s+(.+?) COUNTY TOTAL\s+([\d, ]+)$', l)
    if m:
        code = int(m.group(1)); name = m.group(2).strip(); n = nums(m.group(3)); check_name(code, name); c22 += 1
        sref = f'{R22}, PDF p. {p}, row "{code:03d} {name} COUNTY TOTAL"'
        emit(D, code, name, C22, n[1:5], U22, sref, 'high', '')
        note = 'votes cast not printed; valid + rejected = %d' % (n[5] + n[6])
        if sum(n[1:5]) != n[5]: note += f'; candidate votes sum to {sum(n[1:5])}, valid votes printed {n[5]}'
        turn.append([D, code, n[0], n[5], n[6], '', U22, sref, 'high', note])
    m = re.match(r'^\s*DIASPORA COUNTY TOTAL\s+([\d, ]+)$', l)
    if m:
        n = nums(m.group(1)); sref = f'{R22}, PDF p. {p}, row "DIASPORA COUNTY TOTAL"'
        emit(D, 0, 'DIASPORA', C22, n[1:5], U22, sref, 'high', 'diaspora, not a county (county_code 0)')
        turn.append([D, 0, n[0], n[5], n[6], '', U22, sref, 'high', 'diaspora; votes cast not printed; valid + rejected = %d' % (n[5] + n[6])])
    m = re.match(r'^\s*NATIONAL TOTAL\s+([\d, ]+)$', l)
    if m and not any(r[0] == D for r in nat):
        n = nums(m.group(1))
        emit_nat(D, C22, n[1:5], n[5], n[6], '', n[0], U22, f'{R22}, PDF p. {p}, row "NATIONAL TOTAL" and "Aggregate Results"',
                 'declared 15 August 2022; upheld by the Supreme Court on 5 September 2022; the printed total valid votes (14,213,137) is 110 more than the sum of the four candidates (14,213,027); votes cast not printed')
assert c22 == 47

def write(name, header, rows):
    with open(f'{OUT}/{name}', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(header); w.writerows(rows)
    print(name, len(rows), 'rows')

write('presidential_county.csv', 'election_date,county_code,county_name_in_source,candidate,party_abbrev,party_name_in_source,votes,source_url,source_ref,confidence,notes'.split(','), pres)
write('turnout_county.csv', 'election_date,county_code,registered,valid_votes,rejected,votes_cast,source_url,source_ref,confidence,notes'.split(','), turn)
write('presidential_national.csv', 'election_date,candidate,party_abbrev,party_name_in_source,votes,total_valid_votes,total_rejected,total_votes_cast,total_registered,source_url,source_ref,confidence,notes'.split(','), nat)
