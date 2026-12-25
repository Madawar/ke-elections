import csv, sys
out = sys.argv[1]
U13 = 'https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf'
U17 = 'https://www.iebc.or.ke/uploads/resources/siEABKREDq.pdf'
G17 = 'https://www.iebc.or.ke/uploads/resources/QtsJ82ENhg.pdf'
STAR = 'https://www.the-star.co.ke/news/2016-09-09-11-parties-fold-and-merge-into-jubilee-today'
JP = 'reported as dissolved on 9 Sep 2016 to merge into Jubilee Party (JP); one newsroom source, gazette notice of dissolution not read'
m = "name as printed in the 2013 gazette declarations (IEBC 2013 election data book); abbreviation as used by The Star, which gives only abbreviations, so the match of abbreviation to name is by initials"
o17 = "name and abbreviation as printed by IEBC in the 2017 gazette declarations and the 2017 data report (party code {c})"
rows = [
 ['TNA', 'The National Alliance', JP, STAR, m],
 ['URP', 'United Republican Party', JP, STAR, m],
 ['UDF', 'United Democratic Forum Party', JP, STAR, m + "; a Kenya Gazette notice of 10 Aug 2016 is reported to use UDFP"],
 ['APK', 'Alliance Party of Kenya', JP, STAR, m],
 ['NFK', 'New Ford Kenya', JP, STAR, m],
 ['GNU', 'Grand National Union', JP, STAR, m],
 ['TIP', 'The Independent Party', JP, STAR, m],
 ['UPK', 'Unity Party of Kenya', JP, STAR, m],
 ['RC', 'Republican Congress Party of Kenya', JP, STAR, m],
 ['FORD-P', 'Ford-People', JP, STAR, "name as printed in the 2013 gazette declarations; The Star writes 'Ford People'; FORD-P is the short form printed beside candidates in the results section of the IEBC 2013 election data book"],
 ['PDR', 'Party for Development and Reform', 'renamed United Democratic Alliance (UDA); see renamed_from in data/sources/parties.csv', G17, o17.format(c='015') + '; rename not researched here, taken from the project parties file'],
 ['EFP', 'Economic Freedom Party', 'not traced', G17, o17.format(c='048')],
 ['KPP', 'Kenya Patriots Party', 'not traced', G17, o17.format(c='031')],
 ['FAP', 'Frontier Alliance Party', 'not traced', G17, o17.format(c='046')],
 ['ND', 'New Democrats', 'not traced', G17, o17.format(c='040') + '; won seats in 2013 and 2017'],
 ['NVP', 'The National Vision Party', 'not traced', G17, o17.format(c='002') + '; won seats in 2013 and 2017'],
 ['LPK', 'The Labour Party of Kenya', 'not traced', G17, o17.format(c='003') + '; won seats in 2013 and 2017'],
 ['RBK', 'Restore and Build Kenya', 'not traced', G17, o17.format(c='008') + '; won seats in 2013 and 2017'],
 ['MGPK', 'Mazingira Greens Party of Kenya', 'not traced', G17, o17.format(c='010') + '; won seats in 2013 and 2017'],
 ['AGANO', 'Agano Party', 'not traced', G17, o17.format(c='017') + '; won seats in 2013 and 2017'],
 ['PPK', 'Peoples Party of Kenya', 'not traced', G17, o17.format(c='022') + '; won seats in 2013 and 2017'],
 ['SDP', 'Social Democratic Party of Kenya', 'not traced', G17, o17.format(c='032') + '; won seats in 2013 and 2017'],
 ['PDU', 'Party of Democratic Unity', 'not traced', G17, o17.format(c='044') + '; won seats in 2013 and 2017'],
 ['DPK', 'Devolution Party of Kenya', 'not traced', G17, o17.format(c='063')],
 ['DDA', 'Diligence Development Alliance', 'not traced', G17, o17.format(c='065')],
 ['DC', 'Democratic Congress', 'not traced', G17, o17.format(c='068')],
 ['FP', 'Farmers Party', 'not traced', U17, "won 3 ward seats in 2013 (name from the 2013 gazette); abbreviation FP as printed in the IEBC 2017 data report candidate tables (party code 047)"],
 ['NPK', 'National Party of Kenya', 'not traced', U17, "won 2 ward seats in 2013 (name from the 2013 gazette); abbreviation NPK as printed in the IEBC 2017 data report candidate tables (party code 051)"],
 ['MSS', 'Mzalendo Saba Saba Party', 'not traced', U17, "won 1 ward seat in 2013 (name from the 2013 gazette); abbreviation MSS as printed in the IEBC 2017 data report candidate tables (party code 052)"],
 ['CCMW', 'Chama Cha Mwananchi', 'not traced', U13, "won 2 ward seats in 2013; PLACEHOLDER abbreviation made up here because no official abbreviation was found and CCM is already Chama Cha Mashinani"],
 ['MWANGAZA', 'Mwangaza Party', 'not traced', U13, "won 1 ward seat in 2013; PLACEHOLDER abbreviation made up here, no official abbreviation found; the 2017 report lists a 'Chama Mwangaza Daima' (CMD, party code 005) but no link between the two was traced"],
 ['SSA', 'Saba Saba Asili', 'not traced', U13, "won 1 ward seat in 2013; PLACEHOLDER abbreviation made up here, no official abbreviation found"],
]
with open(out, 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['abbrev', 'name', 'successor_or_status', 'source_url', 'notes']); w.writerows(rows)
print(len(rows))
