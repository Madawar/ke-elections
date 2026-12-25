import csv, sys
out = sys.argv[1]
U13 = 'https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf'
U17 = 'https://www.iebc.or.ke/uploads/resources/siEABKREDq.pdf'
R13 = "IEBC '4th March 2013 General Election: Election Data', section {s} (printed page {p})"
R17 = "IEBC 'Data Report of 2017 Elections', Table {t} (page {p} of 685)"
T = []
def add(date, seat, url, ref, s):
    for item in s.split(','):
        a, n = item.strip().rsplit(' ', 1)
        T.append([date, seat, a, int(n), url, ref])
add('2013-03-04', 'mp', U13, R13.format(s='12.2', p=765), 'ODM 78, TNA 72, URP 62, WDM-K 19, UDF 11, FORD-K 10, KANU 6, APK 5, IND 4, NFK 4, FPK 3, FORD-P 3, NARC 3, CCU 2, KNC 2, KADU-ASILI 1, MDP 1, MP 1, NARC-K 1, PDP 1, TIP 1')
add('2013-03-04', 'woman_rep', U13, R13.format(s='12.3', p=766), 'ODM 15, TNA 14, URP 10, WDM-K 6, NFK 2')
add('2013-03-04', 'senator', U13, R13.format(s='12.4', p=766), 'ODM 11, TNA 11, URP 9, FORD-K 4, WDM-K 4, APK 2, KANU 2, UDF 2, FPK 1, NARC 1')
add('2013-03-04', 'governor', U13, R13.format(s='12.5', p=766), 'ODM 16, URP 10, TNA 8, WDM-K 4, APK 1, FORD-K 1, GNU 1, KANU 1, MP 1, NFK 1, PDP 1, PPK 1, UDF 1')
add('2013-03-04', 'mca', U13, R13.format(s='12.6', p='767-768'), 'ODM 382, TNA 353, URP 248, WDM-K 81, UDF 55, FORD-K 41, NFK 25, KANU 23, APK 21, GNU 17, KNC 17, NARC-K 17, CCU 13, FPK 12, MP 11, DP 10, NARC 10, PDP 10, NVP 10, FORD-P 9, PICK 7, SAFINA 7, TIP 7, LPK 6, AGANO 5, KADU-ASILI 5, MGPK 4, UPK 4, FP 3, KSC 3, ND 3, PPK 3, PPOK 3, RBK 3, UDM 3, CCMW 2, NPK 2, PDU 2, SPK 2, SDP 2, IND 1, MWANGAZA 1, MSS 1, NAP-K 1, RC 1, SSA 1')
add('2017-08-08', 'senator', U17, R17.format(t=4, p='6-7'), 'ANC 2, CCU 1, FORD-K 1, IND 1, JP 24, KANU 2, ODM 13, PDR 1, WDM-K 2')
add('2017-08-08', 'governor', U17, R17.format(t=5, p=7), 'FORD-K 2, IND 2, JP 25, KANU 1, MCCP 1, NARC 1, ODM 13, WDM-K 2')
add('2017-08-08', 'mp', U17, R17.format(t=6, p=8), 'ANC 12, CCM 2, CCU 1, DP 1, EFP 4, FORD-K 10, FAP 1, IND 13, JP 140, KANU 8, KNC 2, KPP 2, MCCP 3, MP 1, NAP-K 1, ND 1, ODM 62, PDR 3, PNU 1, PDP 2, WDM-K 19')
add('2017-08-08', 'woman_rep', U17, R17.format(t=7, p=8), 'ANC 1, EFP 1, FORD-K 1, IND 1, JP 25, KANU 2, MCCP 1, ODM 11, PDR 1, WDM-K 3')
add('2017-08-08', 'mca', U17, R17.format(t=8, p=9), 'JP 582, ODM 339, IND 109, WDM-K 84, ANC 47, FORD-K 46, KANU 37, PNU 27, MCCP 22, EFP 17, PDR 14, NARC-K 13, NARC 12, CCM 11, MP 11, KPP 8, PPOK 7, PDP 6, FAP 5, KADU-ASILI 5, UDP 5, DP 4, LPK 4, FPK 3, KNC 3, KSC 3, NVP 3, DC 2, MGPK 2, ND 2, PICK 2, PTP 2, SDP 2, AGANO 1, CCU 1, DPK 1, DDA 1, PDU 2, PPK 1, RBK 1, SAFINA 1')
with open(out, 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['election_date', 'seat', 'party_abbrev', 'seats', 'source_url', 'source_ref']); w.writerows(T)
import collections
c = collections.Counter()
for r in T: c[(r[0], r[1])] += r[3]
print(dict(c))
