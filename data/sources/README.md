# Sourced data

Facts the map shows, as CSV files that go through `php artisan data:import` (see
`docs/data-import.md`). Every row carries a `source_url`. Nothing here is invented; anything that
could not be confirmed is marked `confidence` medium or low with a note.

| File | What | Sources |
|---|---|---|
| `parties.csv` | Every party that won a seat in 2022 or since, with 2022 coalition, renames and ORPP colour text | ORPP register of fully registered parties (October 2026), ORPP coalition notices, Kenya Gazette |
| `holders/national_assembly.csv` | 290 MPs, 47 Woman Reps and 12 nominated MPs, elected 2022, with every by-election and change since | IEBC gazette notices 9950/9951, 10533–10535, 10537, 10710, 10083 and by-election declarations; cross-checked against parliament.go.ke member lists (Oct 2022 and 12 Aug 2026) |
| `holders/mca.csv` | 1,450 MCAs elected 2022 (including the 29 Aug and 8 Dec 2022 postponed polls) and 23 ward by-elections since. Migwani (338) has been vacant since 6 August 2026: `by_election_on` and `vacancy_source_url` say what comes next | IEBC gazette notices in `raw_mca/` (GN 9956 with corrigenda 10534 and 10711, 10535, 15569, 143, 15732, 17611 with corrigenda 17612 and 17614, 3105, 7394); printed code errors fixed by ward name within the constituency and noted per row |
| `stats/census_2019_county.csv` | KNBS 2019 census per county: population by sex, households, average household size, land area, density (census night 24/25 Aug 2019) | KNBS, 2019 Kenya Population and Housing Census Volume I (Nov 2019), Tables 2.2, 2.3 and 2.4; PDF in `raw_stats/` |
| `stats/registered_voters_2022_ward.csv` | IEBC register of voters for the 2022 general election, per ward (22,102,532 voters in 1,450 wards) | IEBC, registered voters per county assembly ward, constituency and county (PDFs produced 23 Jun 2022, in `raw_stats/`) |
| `stats/registered_voters_2026_ward.csv` | IEBC interim register as at 8 Dec 2026, per ward, by sex and age band (18 to 35; 36 and over): 25,425,975 voters in 1,450 wards | IEBC, voter registration statistics by county assembly ward (PDF published 17 Dec 2026); its text is in `raw_stats/iebc-2026-12-08-register-by-ward.txt` |
| `stats/registered_voters_outside_wards.csv` | The voters in the same register who are in no ward: 9,943 abroad and 6,831 in prisons, making the national 25,442,749 | IEBC press release and annexes, 15 Dec 2026; its text is in `raw_stats/iebc-2026-12-15-press-release-register.txt` |
| `holders/county_seats.csv` | 47 governors, 47 senators and 20 nominated senators, with changes since | IEBC gazette notices 9949, 9955, 10535, 10537; parliament.go.ke Senate list; Council of Governors (cog.go.ke) |

Holder names are given-name first, in the gazette's spelling; where Parliament spells a name
differently the row's `notes` say so. Parties are recorded as the party a person was elected or
nominated on, not later alignment.

The census and 2022 register files are made from the PDFs in `raw_stats/` by
`node scripts/data/extract-stats.mjs`, which checks them as it goes: county names against the
gazette list by code, sexes against totals, density against population and area, and every ward
against IEBC's own constituency, county and national totals (all match exactly). The register's
`as_of` is the date IEBC produced the PDFs (their metadata), since the documents carry no date.
The national register of 22,120,458 also has 10,443 diaspora and 7,483 prison voters, who are in
no ward; their PDFs are in `raw_stats/` for reference but are not imported.

The December 2026 register files are made by `node scripts/data/extract-register-2026.mjs` from the
text of two IEBC PDFs (`pdftotext -layout`, in `raw_stats/`; the PDFs themselves are in `iebc/`):

| PDF | Published | SHA-256 |
|---|---|---|
| [Statistics by ward](https://www.iebc.or.ke/uploads/resources/ea094a75621fc8d8.pdf) | 17 Dec 2026 | `890f6979092f3085ec487b4cdd0b50cd47222ea9e6e25dea10fe363f30753938` |
| [Press release, county and constituency annexes](https://www.iebc.or.ke/uploads/resources/5b068272ae82138e.pdf) | 15 Dec 2026 | `9b848587789a0204cf182e06e2cd280344cf0e5d52881171b2f19b82f3f1bb9f` |

The script adds up every sex and age group of the 1,450 wards and writes nothing unless each one
matches IEBC's own figures for all 290 constituencies, all 47 counties and Kenya. Things to know
about this register:
- It is **interim**. Registration resumes on 11 January 2027 and the register will be audited, so
  the final one for August 2027 will differ. Import it as a new file when it is published.
- Change since 2022 is a difference between two registers. It includes voters who moved their
  registration from one ward to another, not only new voters.
- Central Imenti's wards (285 to 288) changed by between −46.5% and +78.9%, while the
  constituency grew 8.7%. That is what IEBC published, so it is kept as it is: it looks like
  registration centres being filed under a different ward, not people leaving.

Past elections and alliances (`elections/`) are written by `node scripts/data/build-elections.mjs` from
the research files, each with its own README on how it was made and checked: `docs/research/past-results`
(presidential votes by county), `past-seats` (winners of 2013 and 2017), `alliances` and `nominations`.
`elections/nominations_2027.csv`, `elections/presidential_tickets.csv` (running mates) and `parties/`
(officials and disputes) are kept by hand; their rules are in `docs/data-import.md`.

## Copies of IEBC's documents

IEBC moves and removes files, so a copy of each document this project cites is kept in `iebc/` (older
ones in `raw_mca/` and `raw_stats/`). `iebc/index.csv` lists all of them: the copy, the title, when it was
published, where it came from, the day it was downloaded, and its size and SHA-256 as IEBC serves it.
`pages` says `all` for a whole file, or which pages were kept, and `note` says why. Two kinds are left out:

- **Anything that prints people's ID numbers, private phone numbers, emails or home addresses.** This
  repository is public. The Gazette of 22 April 2022 (contestants of the 2022 primaries) is not kept at
  all, and three other documents are kept without the pages concerned.
- **Files over 10 MB:** three scans are only listed, and two long reports are kept as the pages used.

To add one: download it, look through it for private details (`pdftotext -layout file.pdf - | less`), save it
as `iebc/<date>-<what it is>.pdf`, and add its row. `tests/js/iebcFiles.test.ts` fails when a cited IEBC file is
not in the list, or when a copy has changed. The copies are for reference: the app links to IEBC's own
address, and `data:sync` does not read them. IEBC's terms for reusing its documents are not clear; they
stay IEBC's.

Known gaps:
- Seven wards have no confirmed winner for 2013 (216, 596, 670, 705, 1276, 1296 and 1300), and other
  ward results of medium confidence are left out. The app says "No confirmed record".
- Presidential results are by county only. IEBC's county tables for 2017 and 2022 do not add up
  exactly to the totals it declared; both are kept as published.
- An alliance or membership known from one newsroom only is left out of the app and listed in
  `docs/research/alliances/README.md`.
- `LMM` for the Linda Mwananchi Movement is our abbreviation: the register of November 2026 still has
  the party's old name, The Equitable Party (TEP).
- MCA by-elections between January 2023 and October 2025 may be missing: the IEBC gazette list shows none in that period.
- For a by-election, the previous holder's `ended_on` is the by-election date (an upper bound), since the gazettes don't give the vacancy date.
  Two rows differ: Migwani (338) ends on the day the Speaker declared the seat vacant (GN 15266), and West Kabras (1002)
  on 27 November 2025, when its MCA was elected MP for Malava; no source states the exact day he left the ward.
- After the Migwani by-election of 12 January 2027, add the winner's row from the declaration in the Gazette. Until
  then the app says the by-election was held and its result is not recorded yet.
- One nominated MP seat (ANC) is vacant pending a court case over ANC's dissolution.
- Wiper is keyed `WDM-K` (its 2022 name); it is now Wiper Patriotic Front (WPF).
- Party display colours (`party_colours.csv`) are defaults for the ten parties with the most
  seats, derived from each party's ORPP-registered colours and adjusted so they stay distinct and
  keep map labels legible (checked by `tests/js/party-colours.test.ts`). Every other party, and
  independents, show as neutral grey "Other". Edit the file and re-run the parties import to
  change them.
