# Party nominations research: 2013, 2017, 2022 and the position for 2027

Compiled 25 December 2026. Research only: nothing here has been imported into the app. Every row
carries the URL it came from and a `verified` value:

- `yes`: read in the cited document, and (for 2027 declarations) in two independent reports.
- `partial`: read, but the sources disagree, the figure is not final, only one newsroom carries it, or
  part of the row rests on a search summary. The notes say which.

Nothing was filled in from memory. Empty cells mean "not published or not found", never zero.

## Files

| File | Rows | What it holds |
|---|---|---|
| `past_nominations.csv` | 26 | Party primaries in 2013 (4 rows), 2017 (3) and 2022 (19): method as described, dates, and the few counts that were published |
| `candidates_per_seat.csv` | 18 | Candidates IEBC cleared, six seats in each of three elections |
| `disputes.csv` | 13 | PPDT, IEBC Dispute Resolution Committee and High Court totals, plus one party tribunal |
| `rules_2027.csv` | 19 | IEBC review of 2027 nomination rules, and what parties have said about method and dates |
| `declared_2027.csv` | 13 | People who have said they are running for President in 2027 |
| `sources_live.md` | n/a | Which documents will exist at each stage in 2027, the law on publishing results and polls, and the recommended verification ladders and display rules |


## Main sources

IEBC (all under `https://www.iebc.or.ke/uploads/resources/`): Annual Report 2012-2013
(`bvFbkopWOj.pdf`), Post-Election Evaluation Report 2017 (`V9UUoGqVBK.pdf`), Data Report of 2017
Elections (`siEABKREDq.pdf`), Annual Report 2021-2022 (`gqNlpLUkQW.pdf`), Post-Election Evaluation
Report 2022 (`pabjKTV6Xa.pdf`), Annual Report 2022-2023 (`8tIiXFDGzt.pdf`), the 2022 statutory
timelines (`qpc6MmyBCB.pdf`), Kenya Gazette Vol. CXXIV No. 72 of 22 April 2022 with Gazette Notices
4585 to 4602 (`oL58gti6SK.pdf`), Gazette Notice 7995 of 1 July 2022 (`gtfobV5b0m.pdf`), and the
press releases of 11 November, 20 November and 18 December 2026 on nomination rules.

Observers: EU EOM final reports 2013, 2017 and 2022; Carter Center final report 2017; ORPP
Post-Election Evaluation Report 2023 (read, but it has no per-party numbers).

Newsrooms, used where no official document exists: The Star, Citizen Digital, Kenyans.co.ke,
Eastleigh Voice, Business Daily, The Standard, and Capital FM and Daily Nation as republished on
allAfrica. Wikipedia and third-party candidate trackers were used only to find leads and are cited
nowhere.

Page numbers in the CSV notes are PDF page numbers, not the numbers printed on the page.

## What the research found

1. Parties do not publish nomination statistics. No party, in any of the three elections, published
   how many people applied, how many direct tickets it gave or how many certificates it issued. Those
   three columns in `past_nominations.csv` are almost entirely empty, and that is the finding. The
   one exception is a newsroom report that ODM gave 427 direct nominations on 3 April 2017.
2. The first official, comparable document is the 2022 gazette of primary contestants. It did not
   exist in 2013. In 2017 it was Gazette Notice 3796, which was not retrieved. For 2022 it covers 17
   parties and gives a primary date for each contestant. Contestant counts in the notes were counted
   by script from the PDF text and are approximate, so they are in `notes`, not in `applicants`.
3. That gazette says "party primary" for every party and never states the method. The `method` column
   is filled only where the party or its elections board was quoted describing it (UDA and ODM in
   2022, Jubilee and ODM in 2017, and as-reported for 2013). For the other 2022 parties it is empty.
4. Jubilee has no notice in the 2022 gazette of primary contestants.
5. Disputes fell between 2017 and 2022 at the PPDT (306 to 199, EU EOM) and at the IEBC committee
   (350 to 325). Only the 2022 IEBC committee has a published outcome split: 39 allowed, 269
   dismissed, 17 withdrawn.
6. For 2027, IEBC has found the nomination rules of all 105 submitting parties compliant (18
   December 2026). Neither IEBC nor ORPP has published the rules. The only party with anything on the
   record about timing is UDA ("April 2027", no day). No party has stated its method on the record in
   a document that could be read.
7. No party has issued a nomination certificate under the 2027 calendar and IEBC has registered
   nobody. Every row in `declared_2027.csv` has status `declared`.

## Governors are not included, on purpose

`declared_2027.csv` covers President only. A governor list could not be made even across 47 counties:
declarations are reported unevenly (well covered in Nairobi and a few large counties, barely at all in
others), mostly by a single local report, and often as "is eyeing the seat" with no direct statement.
A partial list would show some counties and parties and not others, which is the bias the task set
out to avoid. Governor entries should start at the gazette of primary contestants (due by 16 April
2027), which covers every county and party in one document.

## Notes on the presidential list

- Thirteen people. Ten are `yes`, three are `partial` (William Ruto, Jimi Wanjigi, Edwin Sifuna). The
  three partial rows are people widely reported as running for whom no clear first-person declaration
  with two independent reports was captured. If the app applies the two-report rule strictly, show
  only the ten.
- Even treatment was the test: the same rule was applied to the incumbent as to everyone else, which
  is why his row is `partial`.
- The list is not complete. It holds the people for whom the rule could be met with pages that could
  be opened. Nation, People Daily and Capital FM's own site refused automated access, so reports that
  exist only there were not used.
- Left out, with the reason: Okiya Omtatah (The Star, 8 December 2026: he received an exploratory
  committee's report and has not announced); Eugene Wamalwa (a conditional statement from January
  2024); Peter Salasya (one newsroom only); George Wajackoyah, Justin Muturi, Ndindi Nyoro and others
  named by trackers or commentators (no statement of their own found).
- James Orengo is in this file but **not in the app's list** (`data/sources/elections/nominations_2027.csv`),
  because his own statements since conflict: he said in August 2026 that he was running, backed Fred
  Matiang'i's bid on 15 November (Capital FM via allAfrica, https://allafrica.com/stories/202611160112.html),
  and on 15 December, asked if he would be the Liberal Democratic Party's candidate, said "Yes, that is
  true… Ultimately, there is a process" (The Star,
  https://www.the-star.co.ke/news/2026-12-15-orengo-backs-gachagua-on-delaying-opposition-flagbearer-choice).
  Add him when a second report confirms where he stands.
- The three `partial` rows were settled on 25 December 2026 with a second report each, and are in the
  app: William Ruto (The Standard, 10 August 2026, quotes him seeking "a second chance from the
  electorate"), Jimi Wanjigi (The Standard, 20 June 2026: "he will contest the presidency") and Edwin
  Sifuna (Citizen Digital and The Standard, 27 September 2026: named by the Linda Mwananchi movement).
- The opposition grouping reported as the "United Alternative Government" had not named a joint
  candidate by 25 December 2026. Several people in the list have said they would stand aside for one.
  ODM had not said whether it will field a candidate.
- Eligibility is not decided for anyone. IEBC said in November 2026 that it had made no determination
  on any candidate and that registration had not started. Do not show any eligibility judgment.
- `party_abbrev` uses the keys in `data/sources/parties.csv`. It is empty where the party is not in
  that file (United Green Movement, People's Prosperity Party, Linda Mwananchi Movement) or where the
  person named none; the party name is then in the notes. Two keys are stale: `NARC-K` is now the
  People's Liberation Party and `WDM-K` is the Wiper Patriotic Front.
- Dates are the day of the statement where a report gives it, otherwise the day of the first report;
  the notes say which.

## Where the sources disagree

| Subject | Figures | Where |
|---|---|---|
| Candidates, 2022 | 16,098 / 16,105 / 16,106 / 16,108 | EU EOM and IEBC newsletter; PEE 2022 Table 29; Table 20 and Annual Report 2022-23; PEE 2022 text |
| MCA candidates, 2022 | 9,200 party + 3,798 independent, or 9,197 + 3,801 | PEE 2022 Table 20; Annual Report 2022-23 Table 21 |
| Woman Rep party candidates, 2022 | 293 or 292 | Same two tables (the second does not add up to its own total) |
| Women candidates, 2022 | Table 25 men + women do not equal Table 20 totals for four seats | PEE 2022 |
| Candidates, 2017 | 14,523 / 14,542 / 14,552 | Data Report and observers; sum of PEE 2017 Table 5; IEBC newsletter |
| Independents, 2017 | 4,002 or 4,781 | IEBC Data Report; EU EOM 2017 |
| Independents, 2013 | 159 or 237 | Sum of IEBC Table 7; EU EOM 2013 |
| MCA candidates, 2013 | 9,886 printed; parts sum to 9,887 | IEBC Annual Report 2012-13 Table 7 |
| PPDT primaries cases, 2017 | "over 306" or 300 | EU EOM 2017; Carter Center 2017 |
| Appeals from PPDT to High Court, 2017 | 117 or 100 | EU EOM 2017; Carter Center 2017 |
| IEBC committee cases, 2017 | 350 or 250 | IEBC PEE 2017; Carter Center 2017 |
| IEBC committee cases, 2013 | 206 or 207 | IEBC Annual Report 2012-13; EU EOM 2013 |
| IEBC committee cases, 2022 | 325 or 324 | Annual Report 2021-22 and EU EOM; PEE 2022 text |
| ODM direct tickets, 2017 | 427 (read) or about 850 (seen in a search result only) | Daily Nation via allAfrica |

Where figures conflict the CSV uses IEBC's most detailed table and the row is marked `partial`. For
2017 `party_candidates` is left empty, because IEBC's seat table (14,542) and its independents table
(from a 14,523 total) cannot be subtracted from one another honestly.

## Gaps

- Kenya Law (new.kenyalaw.org) returned an empty page to every automated request. Not read: the Maina
  Kiai judgment, the full Publication of Electoral Opinion Polls Act (section 7 is known only from a
  search snippet), PPDT judgments, and the current text of the Elections Act (the copy read is IEBC's
  Revised Edition 2019; a 2026 amendment Bill was not read).
- PPDT totals come from observers. No Judiciary or PPDT report with filed, allowed and dismissed counts
  was retrieved for any year. The PPDT figure for 2013 (30) is an interim count.
- IEBC's 2022 Pre-Election Dispute Report and Case Digest are scanned images with no text layer; no
  OCR tool was available.
- Not retrieved: Gazette Notice 3796 of 2017 (primary aspirants), the 2017 and 2013 gazettes of
  nominated candidates, the 2022 gazette of independents, the Carter Center 2013 final report, ELOG
  reports (the site refused access), any 2027 edition of the Media Council guidelines.
- Party sources are thin. No party website yielded nomination rules, results or statistics. The UDA
  statement of 17 November 2026 is quoted from two small outlets that reproduce it; the statement was
  not found on the party's own site. The UDA internal dispute numbers for 2022 rest on one newsroom.
- 2013 party rows rest on one newsroom (Business Daily) plus the EU EOM's general description. Party
  abbreviations TNA and URP are not in `data/sources/parties.csv`.
- Smaller parties that won seats in 2013 and 2017 have no rows: nothing party-specific could be
  traced. The `ALL` row for each year holds what applied to every party.
- `rules_2027.csv` has rows for 17 parties (the larger ones already in `data/sources/parties.csv`),
  each checked by name in both IEBC schedules; the other 88 parties are covered by the `ALL` row and the
  two press releases. Amani National Congress is in neither IEBC list; the reason was not established.
- The Standard pages were read through a fetch tool that summarises, so quotes from The Standard
  (Gachagua, Orengo) should be checked against the page before being shown to the public.
- Which counter on forms.iebc.or.ke belongs to which position was not confirmed, and reuse terms for
  IEBC documents were not found (see `sources_live.md` section 3).

## Before any of this is shown in the app

- `declared` is not a status in the nominations import (`docs/data-import.md` allows nominated,
  withdrawn, disqualified, elected, lost). Do not import `declared_2027.csv` as nominations.
- The 2022 gazette of primary contestants prints national ID numbers and years of birth. None were
  copied here and none should be stored.
- Recheck `declared_2027.csv` before use: people withdraw, change party or join a joint ticket, and
  this list is a snapshot of 25 December 2026.
