"""Build winners_2013.csv / winners_2017.csv from extracted gazette records.
usage: python3 -I build.py <workdir> <reference.csv> <parties.csv> <outdir>
"""
import sys, json, re, csv, collections
W, REF, PARTIES, OUT = sys.argv[1:5]
R = json.load(open(f'{W}/records.json'))
rep17 = json.load(open(f'{W}/report17.json'))

# ---------- reference ----------
county = {}; const = {}; ward = {}
for r in csv.DictReader(open(REF, encoding='utf-8')):
    county[int(r['county_code'])] = r['county_name']
    const[int(r['const_code'])] = (int(r['county_code']), r['const_name'])
    ward[int(r['caw_code'])] = (int(r['county_code']), int(r['const_code']), r['caw_name'])
known = {r['abbrev'] for r in csv.DictReader(open(PARTIES, encoding='utf-8'))}

def norm(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())

# ---------- parties: normalised source name -> abbreviation used here ----------
PMAP = {
    'Orange Democratic Movement': 'ODM', 'The National Alliance': 'TNA', 'United Republican Party': 'URP',
    'Wiper Democratic Movement- Kenya': 'WDM-K', 'United Democratic Forum Party': 'UDF',
    'Forum for Restoration of Democracy-Kenya': 'FORD-K', 'Kenya African National Union': 'KANU',
    'Alliance Party of Kenya': 'APK', 'New Ford Kenya': 'NFK', 'Federal Party of Kenya': 'FPK', 'Ford-People': 'FORD-P',
    'National Rainbow Coalition': 'NARC', 'Chama Cha Uzalendo': 'CCU', 'Kenya National Congress': 'KNC',
    'Kenya African Democratic Union-Asili': 'KADU-ASILI', 'Maendeleo Democratic Party': 'MDP', 'Muungano Party': 'MP',
    'Narc-Kenya': 'NARC-K', 'National Rainbow Coalition-Kenya': 'NARC-K', 'Peoples Democratic Party': 'PDP',
    'The Independent Party': 'TIP', 'Grand National Union': 'GNU', 'Democratic Party of Kenya': 'DP',
    'The National Vision Party': 'NVP', 'Party of Independent Candidates of Kenya': 'PICK', 'Safina': 'SAFINA',
    'The Labour Party of Kenya': 'LPK', 'Agano Party': 'AGANO', 'Mazingira Greens Party of Kenya': 'MGPK',
    'Unity Party of Kenya': 'UPK', 'Farmers Party': 'FP', 'Kenya Social Congress': 'KSC', 'New Democrats': 'ND',
    'Peoples Party of Kenya': 'PPK', 'Progressive Party of Kenya': 'PPOK', 'Restore and Build Kenya': 'RBK',
    'United Democratic Movement': 'UDM', 'Chama Cha Mwananchi': 'CCMW', 'National Party of Kenya': 'NPK',
    'Party of Democratic Unity': 'PDU', 'Shirikisho Party of Kenya': 'SPK', 'Social Democratic Party of Kenya': 'SDP',
    'Mwangaza Party': 'MWANGAZA', 'Mzalendo Saba Saba Party': 'MSS', 'National Agenda Party of Kenya': 'NAP-K',
    'Republican Congress Party of Kenya': 'RC', 'Saba Saba Asili': 'SSA', 'Independent Candidate': 'IND',
    'Independent': 'IND', 'Jubilee Party': 'JP', 'Party of National Unity': 'PNU', 'Party for Development and Reform': 'PDR',
    'Kenya Patriots Party': 'KPP', 'Frontier Alliance Party': 'FAP', 'Economic Freedom Party': 'EFP',
    'Chama Cha Mashinani': 'CCM', 'Amani National Congress': 'ANC', 'Devolution Party of Kenya': 'DPK',
    'United Democratic Party': 'UDP', 'Diligence Development Alliance': 'DDA', 'Peoples Trust Party': 'PTP',
    'Maendeleo Chap Chap Party': 'MCCP', 'Democratic Congress': 'DC',
}
PN = {norm(k): (v, k) for k, v in PMAP.items()}
# 2017 gazette party code -> canonical name (used when the printed name is broken)
CODE17 = {}
for k in ('gov17', 'sen17', 'wr17', 'mp17', 'mca17'):
    for r in R[k]:
        pc = r['pcode'].upper() if r['pcode'].upper() == 'IND' else r['pcode'].zfill(3)
        if norm(r['pname']) in PN:
            CODE17.setdefault(pc, collections.Counter())[PN[norm(r['pname'])][1]] += 1
CODE17 = {k: v.most_common(1)[0][0] for k, v in CODE17.items()}

def party(name, pcode=None):
    """returns (abbrev, note)"""
    n = norm(name)
    if n in PN:
        return PN[n][0], ''
    if pcode and pcode in CODE17:
        return PMAP[CODE17[pcode]], f"party name printed as '{name}'; taken from party code {pcode} ({CODE17[pcode]})"
    raise SystemExit(f'unmapped party {name!r} {pcode!r}')

def unit_note(printed, refname, what):
    if norm(printed) == norm(refname):
        return ''
    return f"{what} printed as '{printed}' (reference name '{refname}')"

HDR = ['election_date', 'seat', 'unit_level', 'unit_code', 'unit_name_in_source', 'winner_name', 'party_abbrev',
       'party_name_in_source', 'source_url', 'source_ref', 'confidence', 'notes']
U13 = 'https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf'
U17A = 'https://www.iebc.or.ke/uploads/resources/5u4mB7KjYD.pdf'
U17B = 'https://www.iebc.or.ke/uploads/resources/QtsJ82ENhg.pdf'
U17C = 'https://www.iebc.or.ke/uploads/resources/5UhuyoOCbE.pdf'
U17D = 'https://www.iebc.or.ke/uploads/resources/7I1PWWMrXj.pdf'
U17R = 'https://www.iebc.or.ke/uploads/resources/siEABKREDq.pdf'
U1718 = 'https://www.iebc.or.ke/uploads/resources/fpxLRuGnbb.pdf'
G13 = "Kenya Gazette Vol CXV No 45 (13 Mar 2013) GN {gn}, as reproduced in IEBC '4th March 2013 General Election: Election Data', PDF page {p}"

def J(*parts):
    return '; '.join(p for p in parts if p)

def mid(r):
    if '_midword' in r:
        f = [x for x in r['_midword'] if x in ('surname',)]
        if f:
            return 'surname is split across two lines in the gazette and is joined here without a space'
    return ''

rows13 = []; rows17 = []; problems = []

# ======================= 2013 =======================
for key, seat, gn, namef in (('gov13', 'governor', 3155, lambda r: r['governor']), ('sen13', 'senator', 3156, None), ('wr13', 'woman_rep', 3157, None)):
    for r in R[key]:
        c = int(r['code'])
        nm = namef(r) if namef else (r['other'] + ' ' + r['surname']).strip()
        ab, pn = party(r['party'])
        rows13.append(['2013-03-04', seat, 'county', c, r['county'], nm, ab, r['party'], U13, G13.format(gn=gn, p=r['page']), 'high',
                       J(unit_note(r['county'], county[c], 'county'), pn)])
for r in R['mp13']:
    c = int(r['ccode'])
    if const[c][0] != int(r['code']):
        problems.append(('mp13 parent mismatch', r))
    nm = (r['other'] + ' ' + r['surname']).strip()
    ab, pn = party(r['party'])
    rows13.append(['2013-03-04', 'mp', 'constituency', c, r['const'], nm, ab, r['party'], U13, G13.format(gn=3159, p=r['page']), 'high',
                   J(unit_note(r['const'], const[c][1], 'constituency'), pn)])
postponed13 = []; dropped13 = []
# Mandera: the 2013 list numbers these wards differently from 2017 and the reference (code in GN 3160 -> reference code by name)
MAND13 = {212: None, 213: 214, 214: 213, 215: 212, 216: 215}
for r in R['mca13']:
    c = int(r['wcode'])
    if ward[c][0] != int(r['code']) or ward[c][1] != int(r['ccode']):
        problems.append(('mca13 parent mismatch', {k: v for k, v in r.items() if k not in ('top',)}, ward[c]))
    if r['other'].startswith('(Postponed'):
        postponed13.append((c, r['ward'], r['page'])); continue
    nm = (r['other'] + ' ' + r['surname']).strip()
    ab, pn = party(r['party'])
    if c in MAND13:
        new = MAND13[c]
        if new is None:
            dropped13.append((c, r['ward'], nm, r['party'], r['page'])); continue
        assert norm(ward[new][2]) == norm(r['ward'])
        rows13.append(['2013-03-04', 'mca', 'ward', new, r['ward'], nm, ab, r['party'], U13, G13.format(gn=3160, p=r['page']), 'medium',
                       J(f"GN 3160 prints this ward as code {c:04d} under constituency {r['ccode']} {r['const']}; the 2017 gazette and the reference list give "
                         f"'{ward[new][2]}' code {new:04d} (constituency {ward[new][1]:03d}) and give {c:04d} to '{ward[c][2]}', so the row is filed by ward name within Mandera county",
                         mid(r), pn)])
        continue
    rows13.append(['2013-03-04', 'mca', 'ward', c, r['ward'], nm, ab, r['party'], U13, G13.format(gn=3160, p=r['page']), 'high',
                   J(unit_note(r['ward'], ward[c][2], 'ward'), mid(r), pn)])
# wards absent from GN 3160 whose sole candidate is listed in the results section (section 11) of the same IEBC book
SOLE13 = json.load(open(f'{W}/sole13.json'))
for s in SOLE13:
    c = s['code']; ab, pn = party(s['party'])
    lab = "marked UNOPPOSED" if s['unopposed'] else "not marked unopposed, but no other candidate and no votes are printed"
    rows13.append(['2013-03-04', 'mca', 'ward', c, s['ward'], s['name'], ab, s['party'], U13,
                   f"IEBC '4th March 2013 General Election: Election Data', section 11 (results for Member of County Assembly), PDF page {s['page']}",
                   'high' if s['unopposed'] else 'medium',
                   J(f"ward is not in the gazetted list GN 3160; the results section lists a single candidate, {lab}; name and party are in capitals in the source",
                     unit_note(s['ward'], ward[c][2], 'ward'))])

# ======================= 2017 =======================
def nm17(r):
    return (r['other'] + ' ' + r['surname']).strip()

def xcheck(seat, code, pcode, votes):
    """compare with the candidate table in the IEBC 2017 data report; returns note"""
    cands = rep17.get(seat, {}).get(str(code))
    if not cands:
        return 'not found in the results tables of the IEBC 2017 data report'
    top = max(cands, key=lambda x: x['votes'])
    v = int(re.sub(r'\D', '', votes)) if votes else None
    if top['pcode'] == pcode and (v is None or top['votes'] == v):
        return ''
    same = [x for x in cands if x['pcode'] == pcode and x['votes'] == v]
    if top['pcode'] == pcode:
        return f"IEBC 2017 data report gives this winner {top['votes']:,} votes (gazette: {votes})"
    if same and top['votes'] == v:
        return (f"IEBC 2017 data report prints the same figure ({top['votes']:,}) for this winner and for a candidate with party code {top['pcode']}")
    if same:
        return (f"CONFLICT: IEBC 2017 data report lists this winner with the same votes but prints a higher figure for another candidate "
                f"(party code {top['pcode']}, {top['votes']:,} votes)")
    if v is not None and top['votes'] < v:
        return (f"IEBC 2017 data report does not show the gazetted figure for this ward; the highest figure in its table is "
                f"{top['votes']:,} (party code {top['pcode']})")
    return (f"CONFLICT: IEBC 2017 data report prints a higher figure for another candidate: party code {top['pcode']}, {top['votes']:,} votes "
            f"(gazette: party code {pcode}, {votes} votes)")

def conf(x, pc):
    return 'medium' if (x or '').startswith('CONFLICT') else 'high'

def pc17(r):
    return 'IND' if r['pcode'].upper() == 'IND' else r['pcode'].zfill(3)

xdiff = []
for key, seat, gn in (('gov17', 'governor', 7845), ('sen17', 'senator', 7846), ('wr17', 'woman_rep', 7847)):
    for r in R[key]:
        c = int(r['code']); pc = pc17(r); ab, pn = party(r['pname'], pc)
        x = xcheck(seat, c, pc, r['votes'])
        if x: xdiff.append((seat, c, x))
        rows17.append(['2017-08-08', seat, 'county', c, r['county'], nm17(r), ab, r['pname'], U17A,
                       f"Kenya Gazette Vol CXIX No 118 (18 Aug 2017) GN {gn}, PDF page {r['page']}; {r['votes']} votes", 'high',
                       J(f"gazette name form '{r['surname']}' (surname), '{r['other']}' (other names)", unit_note(r['county'], county[c], 'county'), mid(r), pn, x)])
for r in R['mp17']:
    c = int(r['ccode']); extra = ''
    if c == 171 and norm(r['const']) == norm('Kuresoi South'):
        extra = "gazette prints county code 033 and constituency code 171 against 'Kuresoi South'; 171 is Kuresoi North (listed on the next row), so the row is filed under 170 by name within Nakuru"
        c = 170
    elif const[c][0] != int(r['code']):
        problems.append(('mp17 parent mismatch', r))
    pc = pc17(r); ab, pn = party(r['pname'], pc)
    x = xcheck('mp', c, pc, r['votes'])
    if x: xdiff.append(('mp', c, x))
    rows17.append(['2017-08-08', 'mp', 'constituency', c, r['const'], nm17(r), ab, r['pname'], U17B,
                   f"Kenya Gazette Vol CXIX No 121 (22 Aug 2017) GN 8239, PDF page {r['page']}; {r['votes']} votes", 'high',
                   J(f"gazette name form '{r['surname']}' (surname), '{r['other']}' (other names)", extra, unit_note(r['const'], const[c][1], 'constituency'), mid(r), pn, x)])
# corrigenda GN 8378 (25 Aug 2017): ward -> (surname, other, party name, pcode, votes, deleted entry)
CORR = {
    463: ('Wagura', 'Justus Gaita', 'Jubilee Party', '027', '6,097', 'Kingori Samuel Gichuhi (Independent, 5,667)'),
    887: ('Langat', 'Stanley Kiptorus', 'Jubilee Party', '027', '4,305', 'Barngas Rachel Chelangat (Kenya African National Union, 4,305)'),
    1140: ('Busera', 'George Mukhayaka', 'Independent', 'IND', '1,423', 'Zakayo Nyongesa Harrison (Orange Democratic Movement, 1,379)'),
    985: ('Langat', 'Kiprono Robert', 'Chama Cha Mashinani', '054', '4,264', 'Leah Chepkoech (Jubilee Party, 3,138)'),
    1105: ('Wanyonyi', 'Martin Pepela', 'Independent', 'IND', '5,191', 'Nalyanya Catherine Samini (Independent, 4,561)'),
}
for r in R['mca17']:
    c = int(r['wcode'])
    if ward[c][0] != int(r['code']) or ward[c][1] != int(r['ccode']):
        problems.append(('mca17 parent mismatch', {k: v for k, v in r.items() if k not in ('top',)}, ward[c]))
    if c in CORR:
        s, o, pname, pc, v, old = CORR[c]
        ab, pn = party(pname, pc)
        x = xcheck('mca', c, pc, v)
        if x: xdiff.append(('mca', c, x))
        rows17.append(['2017-08-08', 'mca', 'ward', c, r['ward'], f'{o} {s}', ab, pname, U17C,
                       f"Kenya Gazette Vol CXIX No 123 (25 Aug 2017) GN 8378 (corrigenda to GN 8240); {v} votes", 'high',
                       J(f"corrigendum: GN 8240 first printed {old}; GN 8378 deletes that entry and inserts this one",
                         f"gazette name form '{s}' (surname), '{o}' (other names)",
                         "surname printed as 'Wanyony' / 'i' across two lines" if c == 1105 else '', unit_note(r['ward'], ward[c][2], 'ward'), x)])
        continue
    bleed = ''
    if not r['surname'] and norm(r['ward']).startswith(norm(ward[c][2])) and len(r['ward'].split()) > len(ward[c][2].split()):
        k = len(ward[c][2].split()); t = r['ward'].split()
        r['ward'] = ' '.join(t[:k]); r['surname'] = ' '.join(t[k:])
        bleed = 'surname is set flush against the ward name in the gazette and was separated using the reference ward name'
    if not r['surname'] or not r['other']:
        problems.append(('mca17 empty name part', {k: v for k, v in r.items() if k != 'top'}))
    pc = pc17(r); ab, pn = party(r['pname'], pc)
    x = xcheck('mca', c, pc, r['votes'])
    if x: xdiff.append(('mca', c, x))
    rows17.append(['2017-08-08', 'mca', 'ward', c, r['ward'], nm17(r), ab, r['pname'], U17B,
                   f"Kenya Gazette Vol CXIX No 121 (22 Aug 2017) GN 8240, PDF page {r['page']}; {r['votes']} votes", conf(x, pc),
                   J(f"gazette name form '{r['surname']}' (surname), '{r['other']}' (other names)", bleed, unit_note(r['ward'], ward[c][2], 'ward'), mid(r), pn, x)])
# no contest (GN 7848) and postponed elections of 7 Nov 2017 (GN 11488), read directly from the notices
rows17.append(['2017-08-08', 'mp', 'constituency', 120, 'Kikuyu', 'Anthony Kimani Ichung`Wah', 'JP', 'Jubilee Party', U17A,
               'Kenya Gazette Vol CXIX No 118 (18 Aug 2017) GN 7848 (declaration of no contest), First Schedule, PDF page 18', 'high',
               "declared elected without a contest (sole candidate), so not in GN 8239; gazette name form 'Ichung`Wah' (surname), 'Anthony Kimani' (other names)"])
rows17.append(['2017-08-08', 'mca', 'ward', 1202, 'West Seme', 'George Abaja Othuthu', 'ODM', 'Orange Democratic Movement', U17A,
               'Kenya Gazette Vol CXIX No 118 (18 Aug 2017) GN 7848 (declaration of no contest), Second Schedule, PDF page 18', 'high',
               "declared elected without a contest (sole candidate), so not in GN 8240; gazette name form 'Othuthu' (surname), 'George Abaja' (other names)"])
rows17.append(['2017-11-07', 'mp', 'constituency', 269, 'Kitutu Chache South', 'Richard Momoima Onyonka', 'FORD-K', 'Forum For Restoration of Democracy-Kenya', U17D,
               'Kenya Gazette Vol CXIX No 172 (20 Nov 2017) GN 11488, Schedule I; 10,122 votes', 'high',
               "no election on 8 Aug 2017 because a candidate died; this is the postponed election held on 7 Nov 2017 (the gazette calls it a by-election); gazette name form 'Onyonka' (surname), 'Richard Momoima' (other names)"])
rows17.append(['2017-11-07', 'mca', 'ward', 160, 'Masalani', 'Abubakar Mohamed Shide', 'KPP', 'Kenya Patriots Party', U17D,
               'Kenya Gazette Vol CXIX No 172 (20 Nov 2017) GN 11488, Second Schedule; 2,922 votes', 'high',
               "no election on 8 Aug 2017 because a candidate died; this is the postponed election held on 7 Nov 2017 (the gazette calls it a by-election); gazette name form 'Shide' (surname), 'Abubakar Mohamed' (other names)"])
rows17.append(['2017-11-07', 'mca', 'ward', 1353, 'Bogichora', 'George Morara Abuga', 'ODM', 'Orange Democratic Movement', U17D,
               'Kenya Gazette Vol CXIX No 172 (20 Nov 2017) GN 11488, Second Schedule; 3,574 votes', 'high',
               "no election on 8 Aug 2017 because a candidate died; this is the postponed election held on 7 Nov 2017 (the gazette calls it a by-election); gazette name form 'Abuga' (surname), 'George Morara' (other names)"])
# ward 110 Bahari (Lamu West) is not printed in GN 8240: taken from the IEBC data report when it is unambiguous
EXTRA17 = json.load(open(f'{W}/extra17.json'))
for e in EXTRA17:
    rows17.append(e)

# later events documented in official papers that were read (not a complete list)
LATER17 = {('mp', 70): "a by-election followed on 26 Mar 2018, reason given as 'Death' (IEBC Annual Report 2017-2018, Table 15, https://www.iebc.or.ke/uploads/resources/fpxLRuGnbb.pdf)",
           ('mca', 477): "a by-election followed on 18 Apr 2018, reason given as 'Death' (IEBC Annual Report 2017-2018, Table 15, https://www.iebc.or.ke/uploads/resources/fpxLRuGnbb.pdf)",
           ('mca', 33): "a by-election followed on 18 Apr 2018, reason given as 'Petition' (IEBC Annual Report 2017-2018, Table 15, https://www.iebc.or.ke/uploads/resources/fpxLRuGnbb.pdf)"}
for r in rows17:
    k = (r[1], r[3])
    if k in LATER17:
        r[11] = J(r[11], LATER17[k])

order = {'governor': 0, 'senator': 1, 'woman_rep': 2, 'mp': 3, 'mca': 4}
for rows, fn in ((rows13, 'winners_2013.csv'), (rows17, 'winners_2017.csv')):
    rows.sort(key=lambda r: (order[r[1]], r[3]))
    with open(f'{OUT}/{fn}', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(HDR); w.writerows(rows)
    print(fn, len(rows), dict(collections.Counter(r[1] for r in rows)))
used = collections.Counter(r[6] for r in rows13 + rows17)
print('abbrevs not in parties.csv:', sorted(a for a in used if a not in known and a != 'IND'))
print('postponed 2013 rows in GN 3160:', postponed13)
print('2013 rows left out (code cannot be traced):', dropped13)
print('problems:', len(problems))
for p in problems: print('  ', p)
print('2017 cross-check differences:', len(xdiff))
for x in xdiff: print('  ', x)
json.dump({'postponed13': postponed13, 'xdiff': xdiff}, open(f'{W}/buildinfo.json', 'w'))
