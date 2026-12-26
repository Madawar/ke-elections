# What changes before 10 August 2027

Checked on 25 December 2026. Three lists:

- `holder_changes.csv`: every change of governor, senator, woman representative or MP since January
  2023, the nominated members of Parliament, and the wards where our file needs attention or comment.
- `changes.csv`: what has changed since 1 January 2025 and matters for 2027.
- `watchlist.csv`: what to keep an eye on, how often, and whether a machine can notice it.

## Result

- Governors, senators, woman representatives and MPs: all 431 elected seats in `data/sources/holders/`
  name the right person today.
- One seat was wrong: Migwani ward (338) has had no MCA since 6 August 2026. Corrected the same day.
- The Handbook left out the day IEBC plans to stop registration (13 May 2027), and its advice on where to
  register was older than the notice of 14 December 2026. Both corrected the same day.

## How it was checked

1. Our three holder files against the members' pages of the Senate (7 pages, 67 senators) and the
   National Assembly (36 pages, 351 entries), by county and constituency, and against Parliament's
   party list of 12 August 2026.
2. All by-election notices in IEBC's gazette list since January 2023 (GN 143, 15732, 17611, 17612,
   17614, 3105, 7394, 11216, 15266 and 18639 to 18642), read as PDF.
3. Governors against the Council of Governors' list and news searches for removals, deaths and
   resignations. Attempts to remove the governors of Kericho, Isiolo and Nyamira failed in the Senate.
4. IEBC's timetable (GN 13497 to 13503), operation plan (June 2026), registration notice (GN 19474),
   release of 15 December 2026 and letter of 24 December 2026, against `resources/js/lib/handbook.ts`.
5. Units are joined by IEBC code. "yes" in `verified` means an official document, or two separate
   newsrooms. "partial" means less than that; the notes say what is missing.

## Where the sources disagree

- **Biometric verification.** The operation plan (item 4.21) and the release of 15 December 2026 say
  26 April to 25 May 2027. The letter of 24 December says 23 April to 22 May. A gazette notice is
  planned for 26 April. Both versions include 26 April to 22 May.
- **Last day to register.** The Elections Act (section 5) stops registration 60 days before the election.
  The operation plan (items 4.3 and 4.18) stops it on 13 May 2027. The plan is earlier than the
  timetable gazetted in August, and some of its other dates have moved by a day. No gazette notice yet.
- **Moving a vote.** The Elections Act (section 7) asks for 90 days' notice, which makes 12 May 2027
  the last day. IEBC has not announced a date.
- **Migwani.** GN 18640 and 18642 print ward 0339, county 016 and constituency 069. The right codes
  are 0338, 015 and 068, as in the station list of GN 18639.
- **Migwani candidates.** Some reports name three candidates. GN 18642 names six; we use the gazette.
- **Presidential results ruling of 22 September 2026.** Headlines differ on which result is final.
  `changes.csv` keeps to what IEBC's letter and Citizen Digital both report.
- **Parliament's lists lag.** The members' page has no entry for Isiolo South and old "Vacant" entries
  for Garissa Township and Kandara; the August party list still has two members who had died. Never
  correct our file from them alone.
- **Eric Mwangi Kahugu (Mathira, 96)** appears as "Eric Wamumbi" on Parliament's page. Same seat and
  party; our spelling follows GN 9950.

## What could not be checked

- The judgments themselves. Kenya Law asks automated readers not to use its pages, so rulings are cited
  through IEBC's letter and news reports. A person should read them before the app relies on one.
- Whether the election-date ruling of 7 August 2026 was appealed, whether the Elections (Amendment)
  (No. 2) Bill, 2024 came out of mediation, and the procurement board's decision on the election
  technology contract.
- Ward vacancies that have not reached the IEBC gazette. County assemblies have no common page, and
  news searches found only nominated MCAs who died in late 2026.
- The day West Kabras, Muminji and Evurore fell vacant. For most past MCAs our `ended_on` is the
  by-election day, as their notes say. The app does not show past MCAs.
- Dates for registering abroad and in prisons, and the timetable of kits by ward: not published yet.
- Election petitions pending against any sitting member: none found, but court lists were not readable.

## Keeping it current

Once a month until March 2027, then once a week:

1. Run `php artisan watch:sources` (weekly by itself where the scheduler runs). It lists what is new on the
   pages in `config/watch.php`: IEBC, the Registrar of Political Parties and Parliament's members. Open
   each document before changing anything. It cannot see a file replaced under the same address, the text of
   a page without links, or the sites named at the end of this file.
2. Search the news for a governor, senator, woman representative, MP or MCA who died, resigned, was removed
   or lost a petition. This is the only way to catch a governor or a ward early.
3. After each by-election, wait for the "declaration of persons elected" notice, then end the old
   term in `data/sources/holders/` and add the new row. End a term on the day the seat fell vacant.
4. Add a row to `changes.csv`, and correct the row in `holder_changes.csv` if it is about a seat.
5. Keep a copy of any IEBC document you cite: see "Copies of IEBC's documents" in `data/sources/README.md`.

Fixed dates to come back on: about 20 January 2027 (Migwani result), 10 February (end of the
registration drive), 25 February (boundaries judgment), 16 April (names for the primaries), 26 April
(verification notice), 28 June (cleared candidates), 8 July (polling stations).

These sites ask automated readers, or Claude in particular, to stay out: new.kenyalaw.org (judgments
and use by AI), cog.go.ke, nation.africa, kenyans.co.ke, eastleighvoice.co.ke, hivileo.co.ke. No
script should poll them. One page each of cog.go.ke, new.kenyalaw.org and hivileo.co.ke had been
opened before the rule was read; nothing here rests on them alone.
