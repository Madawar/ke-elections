# Data import

Real parties, office holders and nominations enter the database only through
`php artisan data:import`. It reads a CSV from a cited source, checks every row, and imports
either all of the rows or none of them. Nothing is typed into the database by hand, and
nothing is made up (see `CLAUDE.md`).


## On a deploy

Nothing to do by hand. `php artisan migrate` also runs `php artisan data:sync`, which imports
every file listed in `App\Console\Commands\DataSync::FILES` that is new or has changed since it
was last imported. So a deploy needs only what every Laravel deploy already runs:

```bash
php artisan migrate --force
```

- A file that has not changed is not imported again, so the "as of" date for office holders moves
  only when the data does, and a record corrected in the database stays until its file changes.
- If a file has an error nothing in it is imported, the reason is printed, and `migrate` fails, so
  the deploy stops instead of going live without its data.
- To add a data file, put it in `data/sources/` and add it to `FILES`, in import order.
- `DATA_SYNC_ON_MIGRATE=false` turns this off; `php artisan data:sync` then does it on its own.
  `migrate --pretend`, `--path` and `--database` never import. Never run `migrate:fresh` on a live
  site: it drops every table (Laravel refuses when `APP_ENV=production`).

## Commands

```bash
php artisan migrate
php artisan db:seed --class=UnitsSeeder                   # units, once (safe to re-run)

php artisan data:import parties     data/sources/parties.csv --dry-run
php artisan data:import parties     data/sources/parties.csv
php artisan data:import holders     data/sources/holders_2022.csv --dry-run
php artisan data:import holders     data/sources/holders_2022.csv
php artisan data:import nominations data/sources/elections/nominations_2027.csv
php artisan data:import census      data/sources/stats/census_2019_county.csv
php artisan data:import voters      data/sources/stats/registered_voters_2022_ward.csv
php artisan data:import voters      data/sources/stats/registered_voters_2026_ward.csv
# past elections and alliances, all in data/sources/elections/:
# presidential, turnout, winners, candidate_counts, alliances, alliance_members, alliance_events
# party_officials, presidential_tickets, party_disputes, party_dispute_sides, party_dispute_steps
```

Import the parties first, because holders and nominations look their parties up.
`--dry-run` checks the file and prints what would be created, updated or left unchanged,
but writes nothing, not even an import batch. When any row has an error, the command prints
every problem with its line number (the header is line 1), imports nothing, and exits with
code 1.

The `parties` import also takes `--colours=<path>` (see "Party colours").

## Units

`UnitsSeeder` fills `units` with 8 provinces, 47 counties, 290 constituencies and 1,450
wards. They come from `data/reference/iebc_wards_2027_gn13771.csv`, plus
`boundaries/overrides/provinces.csv` for which province each county is in. Each unit has
its parent's level and code. Re-running the seeder upserts on `(level, code)`.

Every import joins on `unit_level` + `unit_code`, the IEBC codes. Names never drive the
join.

## File formats

All dates are `YYYY-MM-DD`. Every row needs a `source_url` with an `http` or `https` URL.
The column order does not matter, but every listed column must be in the header. A column
that isn't listed is ignored, with a warning.

### parties

```
abbrev,name,status,coalition_2022,renamed_from,renamed_on,orpp_colours_text,source_url,notes[,display_colour,renamed_from_name]
```

- `abbrev`: unique, case-insensitive. `IND` is reserved for independents.
- `status`: as the ORPP register gives it, for example `fully registered`.
- `renamed_from` + `renamed_from_name` + `renamed_on`: the party's former abbreviation and name. It is stored in
  `party_aliases`, so older sources that use the old name still resolve, for example
  WDM-K → Wiper. A former abbreviation cannot also be a current party, and an alias that is
  already in the database for one party cannot be moved to another (that is an error).
- `orpp_colours_text`: the colours registered with ORPP, kept as text for reference only.
- `display_colour` (optional): `#RRGGBB`.

### holders (office holders, such as the 2022 results)

```
seat,unit_level,unit_code,unit_name_in_source,holder_name,party_abbrev,party_name_in_source,basis,started_on,ended_on,confidence,source_url,notes[,by_election_on,vacancy_source_url,end_reason]
```

| seat | unit_level | unit_code |
|---|---|---|
| governor, senator, woman_rep | county | 1–47 |
| mp | constituency | 1–290 |
| mca | ward | 1–1450 |
| nominated_mca | county | 1–47 |
| nominated_mp, nominated_senator | national | 0 |

- `party_abbrev`: a party abbreviation or alias. Use `IND` for an independent, which is
  stored as `party_id = null`. Nominated seats are party-list seats, so they cannot be `IND`.
- `basis`: `elected` or `by_election` for elected seats, `nominated` for nominated seats.
  Governors can also have `succession`, which records a deputy governor who took over the
  seat (Constitution Art. 182).
- `ended_on`: leave it empty for a sitting holder. If you fill it in, it must be on or after
  `started_on`.
- **A vacant seat:** end the last term on the day the seat fell vacant and add no new row. The app then
  says "Vacant since" that day. `vacancy_source_url` is the notice of the vacancy, and
  `by_election_on` the day of the by-election once it is gazetted. When that day has passed the app
  says that the result is not recorded yet, until the winner's row is imported.
- **Why a term ended early (`end_reason`, optional, elected seats only):** `died`, `cabinet` (joined the
  Cabinet), `other_seat` (won another seat), `resigned`, `court` (a court cancelled the election) or
  `removed` (removed from office). Give it only where a report says so, and put that report in
  `vacancy_source_url`. Leave it empty when no report gives the reason; the app then says only that the
  seat fell vacant. The Timeline page shows it.
- `confidence`: `high`, `medium` or `low`.
- `unit_name_in_source` and `party_name_in_source`: copied from the source, for the
  reviewer. If the unit name doesn't loosely match the gazette name, you get a WARNING but
  the row still imports. The check ignores case and punctuation, and the words "ward",
  "county", "constituency" and "city".

### nominations (2027 and later)

```
election_year,seat,unit_level,unit_code,unit_name_in_source,candidate_name,party_abbrev,status,status_on,source_url,source_ref,second_source_url,notes
```

The file is **the whole list** for the election years in it: a row taken out of it is removed from
the app (and the removal is audited). A file with only its header is valid: nobody is recorded yet.
The seat and unit rules are the same as for holders; the president is `president,national,0`.

Each `status` needs its own proof. `status_on` is the day the document gives, and `source_ref`
names it in the words readers will see ("The Star, 7 June 2026"):

| status | the proof |
|---|---|
| `declared` | The person, or their party, said publicly that they are standing. Two reports from different sites (`source_url` and `second_source_url`). |
| `nominated` | The party's own published list, certificate or resolution, not a report of one. |
| `cleared` | IEBC's list of candidates in the Kenya Gazette. |
| `withdrawn`, `disqualified` | The notice, ruling or statement that says so. Keep the person on the list. |
| `elected`, `lost` | IEBC's declaration of the result. |

- Never use a poll, a poster, a tracker site or an unnamed source. If a person's own statements
  conflict, leave them out until a second report settles it, and write down why in
  `docs/research/nominations/README.md`.
- Apply the same rule to everyone, the people in office included. The app lists people by name.
- `party_abbrev` may be blank only for `declared`: they have not said which party. That is not `IND`.
- A party can have several `declared` people for a seat, but one it has `nominated` or that is `cleared`.
- `notes` are shown to readers. Leave them blank unless a fact is needed to read the entry.
- Never copy ID numbers, birth dates or phone numbers from a gazette.
- After checking the list, even if nothing changed, set `nominations_checked_on` in
  `config/data.php`: the page prints it as "Last checked".

### Past elections and alliances

The files in `data/sources/elections/` are written by `node scripts/data/build-elections.mjs` from
the research in `docs/research/`. Correct the research or the script, not the file. Each file is a
whole list, like the nominations.

| kind | file | one row per |
|---|---|---|
| `presidential` | `presidential_county.csv` | candidate and county (`0` abroad, `all` as IEBC declared for Kenya) |
| `turnout` | `presidential_turnout.csv` | county: registered, valid, rejected; blank where IEBC prints none |
| `winners` | `past_winners.csv` | seat won in 2013 or 2017 (2022's winners are in `holders`) |
| `candidate_counts` | `candidate_counts.csv` | election and kind of seat: how many IEBC cleared to stand |
| `alliances` | `alliances.csv` | agreement: a coalition, an electoral pact, a merger or a deal to govern |
| `alliance_members` | `alliance_members.csv` | party in an agreement, with when it joined and left |
| `alliance_events` | `alliance_events.csv` | dated event, with its source |

A date in the alliance files comes with a precision (`day`, `month` or `year`), and the app prints
no more of it than that. Parties of the past are written as the source names them, because TNA and
URP, for example, are not in the register of today.

### The record of each party

What a party's page shows beside its seats. The files are kept by hand, and each one is the whole
list, like the nominations. What was found and what was left out is in `docs/research/parties/`.
After checking them, even if nothing changed, set `parties_checked_on` in `config/data.php`.

| kind | file | one row per |
|---|---|---|
| `party_officials` | `parties/officials.csv` | party, office and person |
| `presidential_tickets` | `elections/presidential_tickets.csv` | election and candidate for president, with the running mate |
| `party_disputes` | `parties/disputes.csv` | dispute: the question, its state and what is not decided |
| `party_dispute_sides` | `parties/dispute_sides.csv` | what one side says |
| `party_dispute_steps` | `parties/dispute_steps.csv` | dated step, oldest first |

- **Officials:** `party_leader`, `deputy_party_leader`, `chairperson`, `secretary_general` or
  `treasurer`, with the party's own word in `title`. The proof is the party's own page, or two
  newsrooms. `standing` is `current`, `acting`, `designate` (the party says a step to confirm it is
  still to come), `contested` or `former`; for `designate` and `contested` the notes say why, in words
  the page can show. When an office changes hands, set the old row to `former` with its `until_date`
  and add a new one.
- **Running mates:** `status` is `stood` for an election that was held, else `named_by_party`,
  `named_by_candidate` or `cleared` (IEBC's list), with the date. The candidate must already be in the
  results or the nominations, by the same name. A running mate somebody only expects is not recorded.
- **Disputes:** only what a tribunal, a court, the Registrar or both sides have made public. `parties`
  lists every party in it, separated by `;`: the same record is shown on the page of each. `state` is
  `open`, `appeal`, `decided`, `withdrawn` or `no_case` (two accounts that nobody has been asked to
  decide between). There are at least two sides, each in its own words with its own source, or a row
  that says no statement was found. A step gives who acted, the date and what they did, without
  adjectives. Words such as "won", "rebels" and "faction" are not used, and neither are allegations
  about anyone's conduct. People who are not politicians are described, not named.
- A step with no second source is shown as "one report", unless the document is the Registrar's,
  IEBC's, a court's or another public body's own.

**When a party changes its name:** edit its row in `parties.csv` (new `abbrev` and `name`), and put the
old abbreviation in `renamed_from`, the old name in `renamed_from_name` and the date in `renamed_on`. The import keeps the party's record,
with everyone elected for it, and `/party/{old}` leads to the new page.

### census (KNBS census, per county)

```
county_code,county_name,population,male,female,intersex,household_population,households,average_household_size,land_area_sq_km,density_per_sq_km,census_date,source_url,source_ref
```

One file is one census and must hold all 47 counties, each once. Numbers are plain digits
(`1208333`, not `1,208,333`); the household size and land area take one decimal place. The
import checks that male + female + intersex is the population, that the household population
is not larger than the population, and that the density is population / land area, give or
take KNBS's rounding to a whole number. `county_name` is only compared with the gazette name
(a warning when it looks different); the code is what joins. `source_ref` names the
publication and its tables. The natural key is `county_code` + `census_date`.

`household_population` and `households` come from KNBS's household table, which leaves out the
special population (travellers, people in institutions, hotels and lodges), so the household
population is smaller than the population. Both are as KNBS printed them.

The census is county-level only. KNBS publishes no table for wards or constituencies, and
figures are never worked out from sub-counties.

### voters (IEBC register of voters, per ward)

```
ward_code,ward_name,registered_voters,as_of,source_url,source_ref
```

A register that IEBC gives by sex and age band also has these six columns, all of them or none:

```
male_18_35,female_18_35,others_18_35,male_36_plus,female_36_plus,others_36_plus
```

In each row the six must add up to `registered_voters`.

One file is one register (`as_of`) and must hold all 1,450 wards, each once, because the
constituency, county and Kenya figures are sums of the wards and are never stored. The natural
key is `ward_code` + `as_of`. Voters registered abroad (diaspora) and in prisons are in no ward,
so they are not in the file and not in the Kenya sum.

Registers are kept side by side by `as_of`: importing a newer one leaves the older one in place,
and the app shows the newest with the change since the one before it.

The files in `data/sources/stats/` are made from the PDFs in `data/sources/raw_stats/` by
`node scripts/data/extract-stats.mjs` (needs `pdftotext`). It checks every row against the
reference ward list, and that the wards add up exactly to IEBC's own per-constituency,
per-county and printed totals, and writes nothing when a check fails. The December 2026 register
has its own script, `scripts/data/extract-register-2026.mjs`, with the same checks per sex and age
group.

## Validation rules (errors)

- The unit code must exist in `units` for that level. `national` + `0` is allowed only for
  nominated MPs and Senators.
- The seat must match the level, as in the table above.
- The party must exist in `parties` or `party_aliases`, or be `IND`. Nominated seats
  (`nominated_mp`, `nominated_senator`, `nominated_mca`) cannot be `IND`, for holders and
  nominations alike.
- `source_url` is required and must be an http(s) URL.
- Dates must be real `YYYY-MM-DD` dates, and `ended_on` can't be before `started_on`.
- Holders: an elected seat and unit can have at most one current holder (`ended_on` empty).
  This counts the holders already in the database as well as the file. To record a
  by-election, put the outgoing holder's row in the same file with `ended_on` filled in.
- Holders: at most 12 current `nominated_mp` (Art. 97(1)(c)) and 20 current
  `nominated_senator` (16 women, 2 youth, 2 PWD; Art. 98(1)(b)-(d)), again counting the
  database as well as the file. `nominated_mca` has no cap yet (it depends on each county
  assembly).
- Nominations: an elected seat and unit can have at most one `elected` candidate per year, and a
  party at most one candidate it has nominated.
- No duplicate rows on the natural key (below).

## Re-imports, batches and audits

A party that has office holders or nominations cannot be deleted (the foreign keys are
`ON DELETE RESTRICT`), so a deleted party never turns its holders into independents.

Each record is upserted on its natural key:

| kind | natural key |
|---|---|
| parties | `abbrev` (aliases: `alias`) |
| holders | seat + unit_level + unit_code + holder_name + started_on |
| nominations | election_year + seat + unit_level + unit_code + candidate_name |
| presidential, turnout | election_date + county_code (+ candidate) |
| winners | election_date + seat + unit_code |
| candidate_counts | election_year + seat |
| alliances, alliance_members, alliance_events | id; id + party + joined_on; date + title |
| party_officials | party + office + person_name |
| presidential_tickets | election_date + candidate |
| party_disputes, party_dispute_sides, party_dispute_steps | id; id + side; id + place in the list |

The keys ignore case. If you import the same file again, nothing changes: every row is
reported as unchanged and no audit rows are written. If a row changes, the record is
updated in place. Rows that are missing from a new parties, holders, census or voters file are
**not** deleted; to end a term, set its `ended_on`. The files that are whole lists (nominations,
past elections, alliances, party records) are different: what is no longer in them is removed, and the import
prints each removal.

Each import that is applied creates an `import_batches` row (kind, file, sha256, row count,
created/updated/unchanged counts, imported_at). Every record it creates or updates gets that
`import_batch_id`. The import also writes one row to `audits` (append-only) for each change,
with event `created`, `updated` or `deleted` and the record's `old` and `new` values as JSON.

## Party colours

Parties have no colour unless one is given, and the UI shows a party without a colour as
grey "Other". When `data/sources/party_colours.csv` (`abbrev,colour`, with colours as
`#RRGGBB`) exists, the parties import applies it, and it takes precedence over a row's
`display_colour`. Use `--colours=<path>` to read a different file.

## Public endpoint

`GET /data/seats.json` is public, read-only and cacheable (`Cache-Control: public,
max-age=300` with an ETag). It sends no cookies. It returns:

```json
{
  "as_of": "2026-11-26",
  "data_as_of": "2025-12-06",
  "parties": [{"abbrev": "...", "name": "...", "coalition_2022": "...", "colour": "#rrggbb"}],
  "holders": [{"seat": "mp", "level": "constituency", "code": 1, "name": "...", "party": "...",
               "basis": "elected", "started_on": "2022-09-08", "source_url": "...", "confidence": "high"}],
  "totals": {"mp": {"<abbrev>": 0}},
  "chambers": {"national_assembly": {"<abbrev>": 0}, "senate": {"<abbrev>": 0}}
}
```

- `as_of`: the date of the latest parties or holders import (when the data was loaded), or
  `null` if there hasn't been one.
- `data_as_of`: the date the data describes: the latest `started_on` or `ended_on` among all
  office holders, or `null` when there are none.
- `holders`: current terms only.
- `vacancies`: elected seats whose last term has ended with nobody recorded after it:
  `{"seat", "level", "code", "since", "by_election_on", "source_url"}`.
- `ended`: every term in an elected seat that ended since the general election, oldest first:
  `{"seat", "level", "code", "name", "party", "ended_on", "source_url", "reason", "notice"}`. `reason` is
  the row's `end_reason` and `notice` its `vacancy_source_url`; both are `null` where none is given.
- Independents are counted under `IND`, which is added to `parties` when an independent
  holds a seat.
- `totals`: has an entry for every seat type.
- National Assembly = `mp` + `woman_rep` + `nominated_mp`. Senate = `senator` +
  `nominated_senator`. The Speakers are not counted.

`GET /data/stats.json` is public and cacheable in the same way. It returns the latest census
and the latest register, or `null` for one that has not been imported:

```json
{
  "census": {"census_date": "2019-08-24", "source_url": "...", "source_ref": "...",
             "counties": {"47": {"population": 0, "male": 0, "female": 0, "intersex": 0,
                                 "households": 0, "household_population": 0,
                                 "average_household_size": 2.9, "land_area_sq_km": 703.9,
                                 "density_per_sq_km": 0}},
             "kenya": {"population": 0, "households": 0}},
  "voters": {"as_of": "2026-12-08", "source_url": "...", "source_ref": "...",
             "wards": {"1": 0}, "constituencies": {"1": 0}, "counties": {"1": 0}, "kenya": 0,
             "groups": {"wards": {"1": [0, 0, 0, 0, 0, 0]}, "constituencies": {}, "counties": {},
                        "kenya": [0, 0, 0, 0, 0, 0]},
             "previous": {"as_of": "2022-06-23", "source_url": "...", "source_ref": "...",
                          "wards": {"1": 0}, "constituencies": {}, "counties": {}, "kenya": 0}}
}
```

`groups` lists male, female and others aged 18 to 35, then the same aged 36 and over; it is `null`
for a register without the breakdown. `previous` is the register before the latest, or `null`.

Keys are IEBC codes. The census `kenya` figures are county sums, which match KNBS's Kenya rows
exactly; land area is not summed, because the rounded county areas add up to 0.2 sq km more
than KNBS's Kenya figure.

`GET /data/elections.json` returns `presidential` (votes by county for every candidate), `winners`
(2013, 2017 and 2022), `contests` (how many stood), `alliances` with their members, and `events`.
`GET /data/nominations.json` returns the year, `checked_on` and the people on the list.
`GET /data/parties.json` returns `checked_on`, `officials` and `history` (earlier elections) by party,
`tickets`, `disputes` with their sides and steps, `others` (parties that are only in past results) and
`allied` (parties the Alliances page has something about). Everything is under a party's abbreviation of
today. All three are public and cacheable, and the app keeps a copy for use offline.

## 2027: nominations, then winners

The 2027 data goes through the same command and the same checks:

1. Keep `data/sources/elections/nominations_2027.csv` up to date and deploy: `declared`, then
   `nominated`, then `cleared` once IEBC gazettes the candidates. As things change, set rows to
   `withdrawn` or `disqualified`. Each change is audited.
2. After the results, set each candidate's status to `elected` or `lost` in the
   nominations file and import it again.
3. To start the new terms, import a `holders` file with the 2027 winners. It must contain
   both:
   - the outgoing 2022 rows with `ended_on` filled in;
   - the new rows with `started_on` filled in and `ended_on` empty.

   The one-current-holder rule rejects a file that leaves both the 2022 and the 2027 holder
   current.
