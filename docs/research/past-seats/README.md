# Seat winners at the 2013 and 2017 general elections

Research for the "how each seat's party changed" view. Compiled 25 December 2026.
Every row is the winner as declared by IEBC after that election, read from the Kenya Gazette
declaration or, where the gazette does not list the unit, from an IEBC results book. Nothing is
filled from memory. Rows that could not be traced are left out and listed under "Missing".

## Files

| File | Contents |
| --- | --- |
| `winners_2013.csv` | 1,874 rows: 47 governors, 47 senators, 47 woman reps, 290 MPs, 1,443 of 1,450 MCAs |
| `winners_2017.csv` | 1,881 rows: 47 governors, 47 senators, 47 woman reps, 290 MPs, 1,450 MCAs |
| `parties_past.csv` | 32 party abbreviations used here that are not in `data/sources/parties.csv` |
| `seat_totals.csv` | IEBC's own seats-per-party tables for both elections (10 tables, 184 lines) |
| `check.py` | row counts, one row per code, party abbreviations known, party counts against `seat_totals.csv` |
| `pipeline/` | the scripts that produced the CSVs from the downloaded PDFs, and two small hand-made inputs |

`unit_code` is the IEBC code (county 1-47, constituency 1-290, ward 1-1450) and is taken from the
code column of the source table itself, then checked against
`data/reference/iebc_wards_2027_gn13771.csv` (parent county and constituency, and the unit name).
`winner_name` is written other names first, surname last. The 2017 gazettes print surname and other
names in separate columns; the note on each 2017 row gives the gazette form. The 2013 gazette prints
the name in one cell in the order used here.

## Sources (all read in full for the tables used)

| Election | Seat | Source | URL |
| --- | --- | --- | --- |
| 2013 | governor | Kenya Gazette Vol CXV No 45, 13 Mar 2013, GN 3155 | reproduced in the IEBC book below, PDF pages 28-29 |
| 2013 | senator | same issue, GN 3156 | PDF pages 29-30 |
| 2013 | woman rep | same issue, GN 3157 | PDF pages 30-31 |
| 2013 | MP | same issue, GN 3159 | PDF pages 33-37 |
| 2013 | MCA | same issue, GN 3160 | PDF pages 37-63 |
| 2013 | MCA, 9 wards not in GN 3160 | IEBC, "4th March 2013 General Election: Election Data", section 11 | https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf |
| 2013 | party totals | same book, section 12 (printed pages 765-768) | same |
| 2017 | governor, senator, woman rep | Kenya Gazette Vol CXIX No 118, 18 Aug 2017, GN 7845, 7846, 7847 | https://www.iebc.or.ke/uploads/resources/5u4mB7KjYD.pdf |
| 2017 | no contest: Kikuyu MP, West Seme MCA | same issue, GN 7848 | same |
| 2017 | MP | Kenya Gazette Vol CXIX No 121, 22 Aug 2017, GN 8239 | https://www.iebc.or.ke/uploads/resources/QtsJ82ENhg.pdf |
| 2017 | MCA | same issue, GN 8240 | same |
| 2017 | MCA corrigenda (5 wards) | Kenya Gazette Vol CXIX No 123, 25 Aug 2017, GN 8378 | https://www.iebc.or.ke/uploads/resources/5UhuyoOCbE.pdf |
| 2017 | postponed polls of 7 Nov 2017 | Kenya Gazette Vol CXIX No 172, 20 Nov 2017, GN 11488 | https://www.iebc.or.ke/uploads/resources/7I1PWWMrXj.pdf |
| 2017 | cross-check, Bahari ward, party totals | IEBC, "Data Report of 2017 Elections" (685 pages), Tables 4-8 and sections 5.3-5.7 | https://www.iebc.or.ke/uploads/resources/siEABKREDq.pdf |
| 2017 | three later by-elections | IEBC Annual Report 2017-2018, Table 15 | https://www.iebc.or.ke/uploads/resources/fpxLRuGnbb.pdf |
| 2016 | Jubilee merger (parties_past) | The Star, 9 Sep 2016 | https://www.the-star.co.ke/news/2016-09-09-11-parties-fold-and-merge-into-jubilee-today |

The 2013 gazette itself was not reachable (new.kenyalaw.org answers 403 to this session,
archive.gazettes.africa 401, gazettes.africa has closed). The 2013 rows therefore cite the gazette
notices as IEBC reprints them, page for page, in its election data book. That is an official IEBC
document, but it is a reprint; someone with access to Kenya Law should compare one page.

## How the tables were read

`pdftotext -tsv` gives every word with its position. A row is anchored on the line that carries the
county code; words are assigned to columns by their left edge and wrapped lines are attached to
their row (2017 tables are top-aligned, 2013 tables are vertically centred). Checks built into the
pipeline: every code 1..N found, parent codes equal to the reference, unit names equal to the
reference names after removing case and punctuation, every party name known. 2017 party names are
confirmed by the gazette's party code column.

## What reconciles

Output of `python3 docs/research/past-seats/check.py`:

```
== winners_2013.csv: 1874 rows
ok   governor   rows   47/47  confidence {'high': 47}
     party totals on 2013-03-04: mine 47, official 47, 13/13 parties equal
ok   senator    rows   47/47  confidence {'high': 47}
     party totals on 2013-03-04: mine 47, official 47, 10/10 parties equal
ok   woman_rep  rows   47/47  confidence {'high': 47}
     party totals on 2013-03-04: mine 47, official 47, 5/5 parties equal
ok   mp         rows  290/290  confidence {'high': 290}
     party totals on 2013-03-04: mine 290, official 290, 21/21 parties equal
DIFF mca        rows 1443/1450  confidence {'high': 1434, 'medium': 9}
     DIFF missing codes: [216, 596, 670, 705, 1276, 1296, 1300]
     party totals on 2013-03-04: mine 1443, official 1447, 43/46 parties equal
     DIFF ODM: mine 381, official 382 (-1)
     DIFF TNA: mine 352, official 353 (-1)
     DIFF URP: mine 246, official 248 (-2)
== winners_2017.csv: 1881 rows
ok   governor   rows   47/47  confidence {'high': 47}
     party totals on 2017-08-08: mine 47, official 47, 8/8 parties equal
ok   senator    rows   47/47  confidence {'high': 47}
     party totals on 2017-08-08: mine 47, official 47, 9/9 parties equal
ok   woman_rep  rows   47/47  confidence {'high': 47}
     party totals on 2017-08-08: mine 47, official 47, 10/10 parties equal
ok   mp         rows  290/290  confidence {'high': 290}
     party totals on 2017-08-08: mine 289, official 289, 21/21 parties equal
     not in the official totals (poll held 2017-11-07): 269 Kitutu Chache South FORD-K
ok   mca        rows 1450/1450  confidence {'high': 1444, 'medium': 6}
     party totals on 2017-08-08: mine 1448, official 1448, 37/41 parties equal
     DIFF CCM: mine 12, official 11 (+1)
     DIFF IND: mine 110, official 109 (+1)
     DIFF KANU: mine 36, official 37 (-1)
     DIFF ODM: mine 338, official 339 (-1)
     not in the official totals (poll held 2017-11-07): 160 Masalani KPP
     not in the official totals (poll held 2017-11-07): 1353 Bogichora ODM
== 8 difference(s)
```

- 2013 governors, senators, woman reps and MPs: all 47/47/47/290 rows, and the count for every
  party equals IEBC's table (13, 10, 5 and 21 parties).
- 2017 governors, senators and woman reps: all rows, every party count equals IEBC's Tables 4, 5, 7.
- 2017 MPs: 289 rows for 8 August equal IEBC's Table 6 party by party (21 parties). The 290th,
  Kitutu Chache South, was voted on 7 November 2017 and is dated so in the file.
- 2017 MCAs: 1,448 rows for 8 August against 1,448 in Table 8; 37 of 41 parties equal.
- 2013 MCAs: 43 of 46 parties equal; the shortfall of 4 seats is exactly the 4 wards left out
  that had a winner (see "Missing").
- Second check for 2017: each gazetted winner was compared with the candidate tables of the IEBC
  2017 data report (party code and votes of the candidate with the most votes; names were not
  compared). Party code and votes agree for 46 of 47 governors, 47 of 47 senators, 45 of 47 woman
  reps, 280 of 288 MPs and 1,424 of 1,446 MCAs. In 22 more rows the party agrees and only the
  vote figure differs (noted on the row).

## What does not reconcile

1. **2017 MCA party counts, 4 parties off by one** (CCM +1, IND +1, KANU -1, ODM -1). The gap is
   arithmetically the same as three of the five corrections in GN 8378: Ilkerin (KANU to JP),
   Busibwabo (ODM to IND) and Mutarakwa (JP to CCM). IEBC's Table 8 equals the first printing of
   GN 8240 with only the Kiriita correction applied. This file follows the corrigendum, which is
   the later legal notice. That reading of Table 8 is an inference from the numbers, not something
   IEBC states.
2. **Five 2017 wards where the IEBC data report prints a higher figure for a different candidate**
   than the one gazetted: Mutonguni (346), and in Bungoma Mihuu (1104), Maraka (1106), Misikhu
   (1107), Sitikho (1108). The gazetted winner is kept, confidence is `medium`, and the note starts
   with `CONFLICT`. The data report was withdrawn once by IEBC for errors (reported by The Elephant,
   not checked further), so the gazette is preferred, but these five deserve a second source.
3. **Six more 2017 wards where the report cannot confirm the gazette**: Turbi (230), Matulo (1109),
   Bokoli (1110) and Bunyala Central (1152), where the report's table shows no figure as high as
   the gazetted one; Abothuguchi Central (286), where the report prints the same figure for two
   candidates; Bunyala North (1153), not found in the report's tables by the parser. Left at `high`
   because nothing contradicts the gazette.
4. **Mandera East and Lafey wards, 2013.** GN 3160 numbers five wards differently from the 2017
   gazette and the reference list: 0212 Bulla Mpya, 0213 Khalalio, 0214 Neboi, 0215 Township, 0216
   Libehia (under Lafey). The reference has 212 Township, 213 Neboi, 214 Khalalio, 215 Libehia, 216
   Sala. The four wards whose names match are filed by name within the county (confidence `medium`,
   explained on each row); the same person won Khalalio in both years, which supports this. "Bulla
   Mpya" has no match and is left out.
5. **Kuresoi South MP, 2017.** GN 8239 prints county code 033 and constituency code 171 on that
   row; 171 is Kuresoi North, which is the next row. Filed under 170 by name.
6. **Vote figures** differ between the gazette and the data report for 22 winners with the same
   party (for example Matuga MP: 4,815 in the gazette, 17,133 in the report). Votes are only in
   `source_ref`, as printed in the gazette.

## Missing

- **2013 MCAs, 7 wards.**
  - 670 Angata Nanyokie, 1296 Gokeharaka/Getambwega, 1300 Nyabasi West: printed as "(Postponed)"
    in GN 3160. IEBC's own total is 1,447 because 3 ward elections were not held on 4 March. The
    later results were not traced.
  - 596 Karai and 705 Kipsomba: not in GN 3160; the results section says only "UNOPPOSED", with no
    name.
  - 1276 Wasimbete: not in GN 3160; the results section names Roland Asiga, unopposed, with no
    party.
  - 216 (reference name Sala): the 2013 list has no ward of that name; see point 4. The 2013 row
    "0212 Bulla Mpya, Robow Mohamed Hassan, United Republican Party" is the one left out.
  - The no-contest notice that would name these winners is in the Kenya Gazette of 1 March 2013
    (Vol CXV No 35), which could not be opened.
- **9 other 2013 wards are not in GN 3160** and are taken from the results section of the same
  book, where a single candidate is listed: 206, 210, 1163, 1279 are marked UNOPPOSED (`high`);
  196, 198, 200, 1214, 1253 are not marked but show one candidate and no votes (`medium`). With
  them the total reaches IEBC's 1,447 less the 4 above.
- **Bahari ward (110), 2017** is not printed in GN 8240 and is not in the corrigenda. The row comes
  from the data report (candidate with the most votes, `medium`). IEBC's party total for that party
  is only reached with this ward.
- **Court nullifications and by-elections after each election were not researched.** Only three
  are noted, because an IEBC document read for other reasons lists them (Kitui West MP, Ruguru and
  Kinondo wards, 2018). No 2013-2017 by-election or petition outcome is noted. The 2013 annual
  report read here lists only by-elections before March 2013. This is the largest gap against the
  brief; the rows are the declarations, not the final holders.
- **Deputy governors** are in both gazettes (and parsed by the pipeline) but are not in the files.
- **Party histories.** `parties_past.csv` gives a successor only for the ten parties The Star
  reported as folding into Jubilee Party on 9 Sep 2016 (one newsroom source) and for PDR, which
  `data/sources/parties.csv` already records as renamed to UDA. The rest are "not traced". Three
  abbreviations are placeholders made up here (CCMW, MWANGAZA, SSA) because no official one was
  found; each wins one or two 2013 ward seats.

## Party abbreviations

Abbreviations follow `data/sources/parties.csv` where the party is there, even when the source
prints another form: the gazettes print MUUNGANO (here MP), FORD-KENYA (FORD-K), NARC-KENYA
(NARC-K), NAPK (NAP-K). Matching to `parties.csv` is by party name, so a 2013 or 2017 party is
assumed to be the same organisation as the party of that name registered today; this was not
checked against the Registrar's records. `party_name_in_source` keeps the name as printed.
The 2013 gazette prints no abbreviations at all; those come from the 2017 IEBC documents where the
party still existed, otherwise from the newsroom source in `parties_past.csv`.

## Reproducing

```bash
S=/tmp/past-seats && mkdir -p $S/dl $S/tsv $S/work && cd $S
curl -o dl/ge2013data.pdf "https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf"
for id in 5u4mB7KjYD QtsJ82ENhg siEABKREDq; do curl -o dl/$id.pdf https://www.iebc.or.ke/uploads/resources/$id.pdf; done
pdftotext -tsv -f 25 -l 70 dl/ge2013data.pdf tsv/g2013.tsv
pdftotext -tsv dl/5u4mB7KjYD.pdf tsv/g2017a.tsv
pdftotext -tsv dl/QtsJ82ENhg.pdf tsv/g2017b.tsv
pdftotext -layout dl/siEABKREDq.pdf work/report17.txt
P=<repo>/docs/research/past-seats/pipeline
python3 -I $P/parse.py tsv/g2013.tsv centre work/g2013.json
python3 -I $P/parse.py tsv/g2017a.tsv top work/g2017a.json
python3 -I $P/parse.py tsv/g2017b.tsv top work/g2017b.json
python3 -I $P/extract.py work
python3 -I $P/report17.py work/report17.txt work/report17.json
cp $P/sole13.json $P/extra17.json work/
python3 -I $P/build.py work <repo>/data/reference/iebc_wards_2027_gn13771.csv <repo>/data/sources/parties.csv <repo>/docs/research/past-seats
```

`sole13.json` (9 unopposed 2013 wards) and `extra17.json` (Bahari) were typed from the pages
cited in their rows. The corrigenda, the two no-contest rows and the three 7 November 2017 rows are
typed into `build.py` from GN 8378, GN 7848 and GN 11488. The line ranges of the report sections in
`report17.py` and the page ranges in `extract.py` are fixed for these exact PDFs.
