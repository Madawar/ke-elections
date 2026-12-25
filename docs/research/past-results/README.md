# Presidential results per county, 2013 to 2022

Research for the "how the vote moved" view. Compiled 25 December 2026 from documents
downloaded that day. Every figure in the CSVs was read by script (`build.py`) from the text of
an official PDF; nothing was typed in from memory and nothing is estimated. Where a source
prints no figure the cell is blank.

## Files

| File | Rows | Content |
|---|---|---|
| `presidential_county.csv` | 1,328 | One row per candidate per county, all candidates. 2013: 384, 8 August 2017: 384, 26 October 2017: 368, 2022: 192. `county_code` 0 is the diaspora. |
| `turnout_county.csv` | 192 | Registered voters, valid votes, rejected ballots and votes cast per county (47 counties plus diaspora for each election). |
| `presidential_national.csv` | 28 | Declared national totals per candidate, with total valid, rejected, cast and registered. |
| `build.py` | | Rebuilds the three CSVs from `pdftotext -layout` output of the four source PDFs. Checks each county name against `data/reference/iebc_wards_2027_gn13771.csv` by code and stops on a mismatch. |
| `check.py` | | Reconciles county rows against the national totals and prints every difference. |

Not written: `presidential_constituency_2022.csv` (see "Missing").

## Sources used

All were downloaded and read. `confidence` is `high` on every row because every row comes from
an IEBC document; the caveats on each document are below and in the `notes` column.

| Election | Document | URL | SHA-256 of the file read (first 16 hex) |
|---|---|---|---|
| 4 March 2013 | IEBC, "4th March 2013 General Election: Election Data" (775 pages, PDF created 17 April 2014), section 6, "Summary of the Presidential Results for the March 4th 2013 General Election", PDF pp. 68 to 88: constituency rows with a "COUNTY TOTAL" row per county, a diaspora row and a grand total | https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf | 73c4f6ae9ebe917f |
| 8 August 2017 | IEBC, "Declaration of Results for Election of the President of the Republic of Kenya at the National Tallying Centre" (4 pages, results per constituency with county totals and a national total; PDF created 11 August 2017, modified 12 August 2017) | https://www.iebc.or.ke/uploads/resources/m3f8arLNjp.pdf | f1411b412d6e9aef |
| 26 October 2017 | IEBC, "Data Report of 2017 Elections" (685 pages, PDF created 25 May 2020), section 5.2, PDF pp. 22 to 26: county totals and a national total. Tables 2 and 3 (PDF p. 6) give each candidate's party for both 2017 elections | https://www.iebc.or.ke/uploads/resources/siEABKREDq.pdf | 6469ab334994c879 |
| 9 August 2022 | IEBC, "Declaration of Results for the Election of President of the Republic of Kenya at the National Tallying Centre" (3 pages, county totals; signed W. W. Chebukati, 15 August 2022) | https://www.iebc.or.ke/uploads/resources/QLTlLJx0Vr.pdf | 7c9fd9b760be9c89 |

Supporting documents, also read:

- Kenya Gazette Notice No. 9773, Vol. CXXIV No. 163, 16 August 2022, declaration of the
  President-elect and Deputy President-elect (names only, no vote figures):
  https://www.iebc.or.ke/uploads/resources/nJbSsSKxMj.pdf
- Kenya Gazette Notice No. 7995, Vol. CXXIV No. 129 "A", 1 July 2022, nominated candidates for
  the 9 August 2022 general election, First Schedule (presidential candidates, party names and
  abbreviations): https://www.iebc.or.ke/uploads/resources/gtfobV5b0m.pdf
- IEBC Annual Report 2022-2023, Annex 8, reprints the 2022 county table:
  https://www.iebc.or.ke/uploads/resources/8tIiXFDGzt.pdf. All 47 county rows are identical to
  the declaration form used here.
- IEBC chairperson's speech at the announcement of presidential results, Bomas of Kenya,
  11 August 2017 (no figures; the tally is "read from Form 34C"):
  https://www.iebc.or.ke/uploads/resources/IukcNTAE3I.pdf
- Supreme Court documents listed under "Legal status".

Party names: 2022 from Gazette Notice 7995 (with its abbreviations AZIMIO, UDA, AGANO, RPK);
2017 from tables 2 and 3 of the Data Report of 2017 Elections, with `party_abbrev` filled only
where the party name matches a row of `data/sources/parties.csv` (JP, ODM, UDP) or the candidate
is independent (IND); Thirdway Alliance Kenya and Alliance For Real Change have no abbreviation
in the source, so it is blank. 2013: the IEBC election data report names a party only for the
winner (section 12.1, "The National Alliance"); the other seven candidates' parties were not
found in an official document that could be opened, so those cells are blank.

## What reconciles and what does not

Output of `python3 check.py` on the committed CSVs (25 December 2026):

```
== 2013-03-04
  turnout rows: 47 of 47 counties, plus diaspora (code 0)
  candidate rows: 47 of 47 counties, 8 candidates
  OK   MOHAMED ABDUBA DIDA: counties 52,842 + diaspora 6 = 52,848 = declared
  OK   MARTHA WANGARI KARUA: counties 43,850 + diaspora 31 = 43,881 = declared
  OK   PETER KENNETH: counties 72,708 + diaspora 78 = 72,786 = declared
  OK   UHURU KENYATTA: counties 6,172,482 + diaspora 951 = 6,173,433 = declared
  OK   JAMES LEGILISHO KIYIAPI: counties 40,991 + diaspora 7 = 40,998 = declared
  OK   MUSALIA MUDAVADI: counties 483,961 + diaspora 20 = 483,981 = declared
  OK   PAUL KIBUGI MUITE: counties 12,579 + diaspora 1 = 12,580 = declared
  OK   RAILA ODINGA: counties 5,339,322 + diaspora 1,224 = 5,340,546 = declared
  OK   valid_votes: rows sum to 12,221,053; declared 12,221,053
  OK   rejected: rows sum to 108,975; declared 108,975
  OK   votes_cast: rows sum to 12,330,028; declared 12,330,028
  DIFF registered: rows sum to 14,352,533; declared 14,352,545; difference -12
  OK   declared candidates sum to declared total valid votes 12,221,053
== 2017-08-08
  turnout rows: 47 of 47 counties, plus diaspora (code 0)
  candidate rows: 47 of 47 counties, 8 candidates
  OK   JOHN EKURU LONGOGGY AUKOT: counties 27,303 + diaspora 8 = 27,311 = declared
  OK   MOHAMED ABDUBA DIDA: counties 38,088 + diaspora 5 = 38,093 = declared
  OK   SHAKHALAGA KHWA JIRONGO: counties 11,705 + diaspora 0 = 11,705 = declared
  OK   JAPHETH KAVINGA KALUYU: counties 16,482 + diaspora 0 = 16,482 = declared
  DIFF UHURU KENYATTA: counties 8,201,760 + diaspora 1,504 = 8,203,264; declared 8,203,290; difference -26
  OK   MICHAEL WAINAINA MWAURA: counties 13,253 + diaspora 4 = 13,257 = declared
  OK   JOSEPH WILLIAM NTHIGA NYAGAH: counties 42,257 + diaspora 2 = 42,259 = declared
  DIFF RAILA ODINGA: counties 6,760,882 + diaspora 1,321 = 6,762,203; declared 6,762,224; difference -21
  DIFF valid_votes: rows sum to 15,114,574; declared 15,114,622; difference -48
  OK   rejected: rows sum to 81,685 (1 rows blank); declared 81,685
  --   votes_cast: not printed in the source
  DIFF registered: rows sum to 19,611,457; declared 19,611,423; difference +34
  DIFF declared candidates sum to 15,114,621; declared total valid votes 15,114,622; difference -1
== 2017-10-26
  turnout rows: 47 of 47 counties, plus diaspora (code 0)
  candidate rows: 45 of 47 counties, 8 candidates
  no candidate votes published for county codes [41, 43] (see notes in turnout_county.csv)
  OK   JOHN EKURU LONGOGGY AUKOT: counties 21,314 + diaspora 19 = 21,333 = declared
  OK   MOHAMED ABDUBA DIDA: counties 14,096 + diaspora 11 = 14,107 = declared
  OK   SHAKHALAGA KHWA JIRONGO: counties 3,832 + diaspora 0 = 3,832 = declared
  OK   JAPHETH KAVINGA KALUYU: counties 8,261 + diaspora 0 = 8,261 = declared
  OK   UHURU KENYATTA: counties 7,482,597 + diaspora 1,298 = 7,483,895 = declared
  OK   MICHAEL WAINAINA MWAURA: counties 6,005 + diaspora 2 = 6,007 = declared
  OK   JOSEPH WILLIAM NTHIGA NYAGAH: counties 5,553 + diaspora 1 = 5,554 = declared
  OK   RAILA ODINGA: counties 73,208 + diaspora 20 = 73,228 = declared
  OK   valid_votes: rows sum to 7,616,217 (2 rows blank); declared 7,616,217
  OK   rejected: rows sum to 37,713 (2 rows blank); declared 37,713
  --   votes_cast: not printed in the source
  OK   registered: rows sum to 19,611,423; declared 19,611,423
  OK   declared candidates sum to declared total valid votes 7,616,217
== 2022-08-09
  turnout rows: 47 of 47 counties, plus diaspora (code 0)
  candidate rows: 47 of 47 counties, 4 candidates
  county 3: candidates sum to 285,486, source prints valid votes 285,496 (difference -10)
  county 24: candidates sum to 173,605, source prints valid votes 173,705 (difference -100)
  OK   ODINGA RAILA: counties 6,939,203 + diaspora 3,727 = 6,942,930 = declared
  OK   RUTO WILLIAM SAMOEI: counties 7,173,951 + diaspora 2,190 = 7,176,141 = declared
  OK   WAIHIGA DAVID MWAURE: counties 31,956 + diaspora 31 = 31,987 = declared
  OK   WAJACKOYAH GEORGE LUCHIRI: counties 61,929 + diaspora 40 = 61,969 = declared
  OK   valid_votes: rows sum to 14,213,137; declared 14,213,137
  OK   rejected: rows sum to 113,614; declared 113,614
  --   votes_cast: not printed in the source
  OK   registered: rows sum to 22,120,458; declared 22,120,458
  DIFF declared candidates sum to 14,213,027; declared total valid votes 14,213,137; difference -110

10 differences printed above; 0 structural errors
```

Reading the output:

**4 March 2013.** All eight candidates, valid votes, rejected ballots and votes cast reconcile
exactly: 47 county rows plus diaspora equal the grand total. Registered voters: the county rows
plus diaspora sum to 14,352,533, the grand total row prints 14,352,545, a difference of 12. The
Supreme Court judgment records both figures and IEBC's explanation that the lower one left out
12 voters from Soy Constituency, Uasin Gishu (paras 44 and 45 of the judgment cited below). The
registered column in this table is the biometric register; the same report's first table (PDF
pp. 6 to 8) lists a further 36,236 voters on a non-biometric register, who are not in these
figures. Within the report, the constituency rows add up to each county row for every vote
column; for registered voters they differ from the county row in five counties (Nyeri +1,
Kiambu +1, Uasin Gishu +12, Nakuru -1, Narok -1, constituencies minus county row).
The Supreme Court judgment (para 6) quotes the 9 March 2013 announcement as 6,173,433 votes
"out of a total of 12,338,667"; the IEBC report read here prints votes cast as 12,330,028, a
difference of 8,639. The CSVs carry the IEBC report's figures.

**8 August 2017.** The 47 county rows plus diaspora in the declaration form do not add up to
that form's own national total row for two candidates: Uhuru Kenyatta 8,203,264 against
8,203,290 declared (26 fewer) and Raila Odinga 6,762,203 against 6,762,224 declared (21
fewer). The other six candidates reconcile exactly. Valid votes: rows sum to 15,114,574 against
15,114,622 (48 fewer); the eight candidates in the national row sum to 15,114,621, one fewer
than the printed total. Registered voters: rows sum to 19,611,457 against 19,611,423 (34
more). Rejected ballots reconcile (81,685), though several constituency rows in the form leave
the rejected cell blank. Within the form:

- the Nyando constituency row (Kisumu) has registered voters only and no votes, and the Kisumu
  county total (378,903 valid) is the sum of the other six constituencies;
- the Turkana West row (166, 73, 78, 72, 12,612, 83, 359, 36,197; valid 49,640) is identical
  to the Matungulu row (Machakos) on the same form, and the Turkana county total includes it.

The IEBC Data Report of 2017 Elections (section 5.1, PDF pp. 18 and 19) reprints this county
table with the same figures for 44 counties and the same national total row, and three
differences: Turkana is printed as 643, 91, 79, 290, 58,744, 79, 379, 71,063, valid 131,368
(the form used here: 695, 149, 132, 166, 62,611, 146, 677, 96,336, valid 160,912); Kisumu's
valid votes are printed as 439,419 with unchanged candidate figures that sum to 378,903; and
one Uasin Gishu cell is not a number. The CSVs carry the declaration form's figures, and the
Turkana and Kisumu rows carry a note. Neither set of county rows adds up to the declared
national totals, so county shares for this election should be shown with that caveat.

**26 October 2017.** All eight candidates, valid votes, rejected ballots and registered voters
reconcile exactly to the national total row. Siaya (41) and Homa Bay (43) have registered
voters only: the source prints no votes for them, so they have a turnout row with blank votes
and no candidate rows. Kisumu (42) shows 899 valid votes and Migori (44) 33,390. A footnote
under the national total reads: "Posting errors were noted in Original Form 34 B against
Original Form 34 A thereby giving a variance of 273 votes. It will be noted that the overall
total Valid Votes cast for all candidates was 7,616,217 as opposed to a total of 7,615,944".
The Supreme Court judgment (para 1) gives the same declared figures: 7,483,895 out of
7,616,217 valid votes.

**9 August 2022.** All four candidates, rejected ballots and registered voters reconcile
exactly. The printed total valid votes (14,213,137) is 110 more than the sum of the four
candidates (14,213,027); the whole difference is in two county rows of the form: Kilifi (3)
prints 285,496 valid against candidates summing to 285,486 (10), and West Pokot (24) prints
173,705 against 173,605 (100). The candidate figures match the Supreme Court judgment (para 1).

## Missing

- **Votes cast** is printed only in the 2013 source. For 2017 and 2022 the forms give valid
  votes and rejected ballots; `votes_cast` is left blank rather than computed.
- **Prisons** are not shown separately in any of the four sources.
- **Party of seven of the eight 2013 candidates** (see "Sources used").
- **A second, independent official copy of the 26 October 2017 county table.** No stand-alone
  Form 34C for that election was found on www.iebc.or.ke; the only official source found is the
  Data Report of 2017 Elections. News reports say IEBC published that report on 16 May 2020 and
  withdrew it the next day over errors (for example
  https://www.citizen.digital/news/iebc-pulls-down-2017-general-election-report-following-public-uproar-over-errors-332950,
  found by search, not opened); the file read here was created on 25 May 2020. Its 8 August
  table differs from the declaration form as described above, so its 26 October table, although
  it reconciles exactly, rests on one document.
- **Gazette notices for the 2013 and 2017 declarations** were not opened (the 2013 notice is
  reproduced without vote figures in the 2013 report; archive.gazettes.africa and
  new.kenyalaw.org did not serve the files). The 2022 notice was read and has no vote figures.
- **`presidential_constituency_2022.csv` was not written.** No official tabulation of the 2022
  presidential result per constituency was found; the official record is the 291 scanned Forms
  34B on https://forms.iebc.or.ke/, which would have to be transcribed one by one. Tables on
  news and blog sites were not used because they could not be traced to the forms.
- Constituency-level presidential tables do exist in the sources used for 4 March 2013 (all 290
  rows, which add up to the county rows) and 8 August 2017 (with the gaps listed above); they
  were not exported.

## Legal status

- **4 March 2013.** IEBC declared Uhuru Kenyatta President-elect on 9 March 2013. Three
  petitions were consolidated as Raila Odinga v IEBC and others, Supreme Court Petition No. 5
  of 2013 (with Nos. 3 and 4). The order of the court, dated 30 March 2013 and reproduced in
  the IEBC 2013 election data report (section 13, PDF p. 771), held that the President-elect and
  Deputy President-elect "were validly elected" and dismissed Petitions Nos. 5 and 4; the full
  judgment repeats the orders at para 312.
  https://supremecourt.judiciary.go.ke/wp-content/uploads/2026/07/Raila-Odinga-Vs-IEBC-3-Others-SC-Presidential-Election-Petition-No.-5-of-2013-as-consolidated-with-Petition-3-4-of-2013-Judgment-on-30th-March-2013-Concural-1.pdf
- **8 August 2017.** IEBC announced the result on 11 August 2017. On 1 September 2017 the
  Supreme Court, by a majority of four to two, declared that the election "was not conducted in
  accordance with the Constitution and the applicable law rendering the declared result
  invalid, null and void" and ordered a fresh election within 60 days (Raila Amolo Odinga and
  another v IEBC and others, Presidential Election Petition No. 1 of 2017, determination,
  para 3). The figures for this election are therefore the declared figures of an annulled
  result; every row for this date says so in `notes`.
  https://supremecourt.judiciary.go.ke/wp-content/uploads/2026/06/Raila-Amolo-Odinga-v-Independent-Electoral-and-Boundaries-Commission-Supreme-Court-Election-Petition-No.-1-of-2017-Determination-of-Petition-Without-Reasons-1st-September-2017-1.pdf
- **26 October 2017.** The fresh election was declared on 30 October 2017. Voting did not take
  place in 25 constituencies where it was postponed (judgment, paras 104 and 105, as stated by
  IEBC). Raila Odinga notified IEBC on 10 October 2017 that he was withdrawing, and his name
  remained on the ballot paper (judgment, paras 32 and 55, as stated by the parties). On 20 November 2017 the Supreme Court unanimously
  dismissed both petitions and upheld the election (John Harun Mwau and others v IEBC and
  others, Presidential Election Petitions Nos. 2 and 4 of 2017, determination para 4; reasons
  delivered 11 December 2017).
  https://supremecourt.judiciary.go.ke/wp-content/uploads/2026/06/Harun-Mwau-vs-IEBC-and-3-others-SC-Presidential-Petition-no.-2-of-2017Determination-of-petition-without-reasons-20th-November-2017.pdf
  and
  https://supremecourt.judiciary.go.ke/wp-content/uploads/2026/07/Hon.-John-Harun-Mwau-vs-Independent-Electoral-and-Boundaries-Commission-2-Others-SC-Petition-No.-2-and-4-of-2017-11th-December-2017-Judgment-.pdf
- **9 August 2022.** Declared on 15 August 2022 and gazetted on 16 August 2022 (Gazette Notice
  No. 9773). On 5 September 2022 the Supreme Court unanimously dismissed the consolidated
  petitions and declared the election of the President-elect valid (Raila Odinga and others v
  William Ruto, IEBC and others, Presidential Election Petition No. E005 of 2022, consolidated,
  final orders).
  https://supremecourt.judiciary.go.ke/wp-content/uploads/2026/07/Raila-Odinga-Martha-Karua-v-William-Ruto-IEBC-SC-Presidential-Election-Petition-No.-E005-of-2022-Consolidated-with-E001–E004-E007-E008-Judgment-5-September-2022-Concurral.pdf

## Rebuilding

```bash
mkdir -p /tmp/past-results && cd /tmp/past-results
curl -L -o 2013.pdf "https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf"
curl -L -o 2017_decl.pdf https://www.iebc.or.ke/uploads/resources/m3f8arLNjp.pdf
curl -L -o 2017_report.pdf https://www.iebc.or.ke/uploads/resources/siEABKREDq.pdf
curl -L -o 2022_34c.pdf https://www.iebc.or.ke/uploads/resources/QLTlLJx0Vr.pdf
pdftotext -layout 2013.pdf 2013_report.txt
pdftotext -layout 2017_decl.pdf 2017_decl.txt
pdftotext -layout 2017_report.pdf 2017_report.txt
pdftotext -layout 2022_34c.pdf 2022_34c.txt
cd -   # repo root
python3 -I docs/research/past-results/build.py /tmp/past-results data/reference/iebc_wards_2027_gn13771.csv docs/research/past-results
python3 docs/research/past-results/check.py
```

County names in the sources are kept as printed (`county_name_in_source`); joins are on
`county_code` only.
