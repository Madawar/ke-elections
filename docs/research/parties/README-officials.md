# Party officials and 2027 presidential tickets: research notes

Compiled 25 December 2026. Research only: nothing here is loaded into the app. Every row carries the
page it came from, the date of that page (`as_of`) and a `verified` value. Nothing was filled in from
memory. An empty name means "not found", never "vacant", unless the notes say the party itself shows
the seat as vacant.

## Files

| File | Rows | What it holds |
| --- | --- | --- |
| `officials.csv` | 176 | Party leader, deputy party leader(s), chairperson, secretary general and treasurer of 30 parties; 116 rows name a person or a seat the party shows as vacant, 60 record an office that could not be verified |
| `tickets_2027.csv` | 12 | For each person in `data/sources/elections/nominations_2027.csv`: on what basis they are a candidate, and whether a running mate has been named |

## How it was made

The order of evidence was: Kenya Gazette notice, Registrar of Political Parties (ORPP), the party's
own website or signed notice, then two independent newsrooms. One newsroom alone is `partial`.

What was actually reachable:

- **Kenya Gazette: not readable.** Kenya Law (new.kenyalaw.org) lists the 2026 gazettes, but every
  gazette document answered automated requests with an empty page and a browser challenge. The
  challenge was not bypassed. Gazettes.Africa has closed. So **no row rests on a gazette notice read
  directly**; where a notice is mentioned, it is as reported by a newsroom, and the notes say so.
- **ORPP: no list of party officials is published.** The register of November 2026 gives names,
  symbols, colours and addresses of parties, not officials. One ORPP notice of provisional
  registration (People's Prosperity Party, founding members) was read.
- **Party websites and party notices** were the best evidence found, for 15 parties: UDA, ODM, Wiper
  Patriotic Front, DCP, Ford Kenya, UDM, KANU, Maendeleo Chap Chap, Safina, UGM, Ukweli Party,
  Democratic Party, The Service Party, PNU and UPA. Jubilee publishes its notices as images; three were
  read. These pages are mostly undated: `as_of` is then the day the page was read, and the notes say so.
  An undated page can be out of date (see UPA below).
- **Newsrooms** opened: The Star, The Standard, Citizen Digital, Kenyans.co.ke, Capital FM (as
  republished on allAfrica), Africa Check (on allAfrica), Streamline Feed. Nation, People Daily,
  The Kenya Times and capitalfm.africa refused automated access, so reports that exist only there
  were not used. Wikipedia was used to find leads and is cited nowhere.

`verified`:

- `yes`: the party's own page or notice was read, or two independent newsrooms whose pages were opened agree.
- `partial`: one newsroom, or one non-official source, or part of the row (usually a date) rests on
  one report; the notes say which. Rows with an empty name are also `partial`.

`standing` has one value more than the brief asked for:

- `current`, `former`, `acting`, `contested` as asked;
- **`designate`**: the person has been named or proposed for the office and the party itself says
  the step that would confirm them (a delegates' conference, or the word "designate" on its own page)
  is still to come. Used for Linda Mwananchi Movement, The Mwananchi Party and Wiper's deputy party
  leader. Showing these people as `current` would say more than the sources do.

`office_in_source` keeps the party's own title. Three parties do not have the offices in our list:

- **KANU** has no party leader; the National Chairman heads the party, and its deputies are vice
  chairpersons. The same person appears under `party_leader` and `chairperson`.
- **Ukweli Party** elects a Chairperson as its top office (newsrooms call him party leader), with a
  deputy chairperson.
- **UGM** has paired "co-" offices: two co-party leaders, two co-secretaries general, two co-treasurers.

Names are as the source prints them, without honorifics. No identity numbers, phone numbers, personal
emails or home addresses were recorded. Removals and resignations are recorded as dated facts; the
reasons parties or individuals gave for them are left out.

## Abbreviations

All abbreviations are the keys in `data/sources/parties.csv`, with one exception:

- **`LDP` (Liberal Democratic Party) is not in `parties.csv`.** It is serial 069 in the ORPP register of
  November 2026 (certificate dated 1 November 2016) and
  was reported on 1 December 2026 as newly admitted to The Ukombozi Alliance. Add it before importing
  its row.

Keys that no longer match the registered name: `WDM-K` is Wiper Patriotic Front (WPF), `NARC-K` is
People's Liberation Party (PLP), `MP` is The Mwananchi Party (TMP), `LMM` was The Equitable Party (TEP)
until 4 December 2026.

## What could not be verified

- **CCK, NARC, KUP:** nothing readable; five empty rows each.
- **CCM, DEP, CCU, LDP:** one or two offices from a single non-official source; the rest empty.
- **PAA, PPP, People's Liberation Party, DAP-K:** only the leader (and for PAA the secretary general,
  for DAP-K the deputy leaders) could be read. PLP's secretary general reportedly changed in October
  2026; the only report refused access, so no name is recorded.
- **Treasurers** are the weakest column: missing for Jubilee, Ford Kenya, UDM, ANC, DAP-K, Safina,
  The Mwananchi Party and all the parties above.
- **Chairpersons** missing for Ford Kenya, Maendeleo Chap Chap (the page shows only a deputy) and
  Safina (the page exists; the name was not captured).
- **Start dates** are empty for most current holders. They were filled only where a party notice or an
  opened report gives the day or month. An empty `from_date` does not mean "always".
- **Jubilee after 3 December 2026:** the conference agenda included election and ratification of
  national officials. No list of the results was found, so the chairperson and secretary general are
  as of January and 3 December 2026, and the deputy party leader and treasurer are empty.
- **Whether the Registrar has recorded the changes.** For Linda Mwananchi Movement, The Mwananchi
  Party, DCP's secretary general, DAP-K's deputy leaders and Wiper's deputy leader, the party has
  announced the change; no gazette notice was read, and the party's announcement is not the register.

## Conflicts between sources, and offices in dispute

| Party | What conflicts | How it is recorded |
| --- | --- | --- |
| ODM | Edwin Sifuna was removed as secretary general by the National Executive Committee on 11 February 2026; he challenged it; the Registrar wrote on 9 July 2026 that the removal was lawful, and his lawyer disputed the letter | Sifuna `former` (until 11 February 2026), Catherine Omanyo `acting`; the dispute is in the notes. The end of any tribunal case was not found |
| ANC | Dissolved in March 2025, restored by the High Court on 22 January 2026, judgment under appeal. The petitioner calls himself interim party leader; the pre-dissolution officials now hold UDA offices and are appealing | All ANC rows are `contested` and `partial` |
| Linda Mwananchi Movement and The Mwananchi Party | Two different registered parties, both tied to the "Linda Mwananchi" name in 2026. The Mwananchi Party is the former Muungano Party (name effective 10 September 2026); Linda Mwananchi Movement is the former Equitable Party (name effective 4 December 2026). Each has a slate of *proposed* officials | `designate` rows for both; see below |
| The Mwananchi Party | An image of a gazette notice naming Babu Owino leader was shown by Africa Check to be altered | Not used. The real Gazette Notice 9787 of 26 June 2026 (Muungano Party officials) was not read |
| UPA | The party website shows one set of officials; Streamline Feed, citing an April 2023 delegates' conference and a gazette notice, gives another, with Amos Nyaribo as leader | Website rows `contested` and `partial`; leader from Streamline Feed, `partial` |
| UGM | The party page shows two co-party leaders; a search summary mentions a January 2026 gazette notice with a different incoming leader | Party page used; the conflict is in the notes |
| DCP | Kenyans.co.ke spells the former secretary general Obanga, the party page Obaga | Party spelling used |
| Democratic Party | A search summary named a different national chairman from a 2025 report | Party page used |
| Ford Kenya | Search summaries gave three different names for the chairman | No name recorded |
| Jubilee | The party's notice lists Kioni's January 2026 office as "Deputy Party Leader (Operations)"; a file on the party site named `Jubilee_Party_Special_NDC_resolution.jpg` is in fact a notice about constitutional amendments | No party document of the 3 December 2026 endorsement was found |

### Linda Mwananchi Movement and The Mwananchi Party

Kept as dated facts, because the two are easy to confuse and the relationship is likely to matter:

- 28 August 2026: gazette notice (No. 13935, as reported) that Muungano Party intends to become The Mwananchi Party.
- 10 September 2026: the Registrar notifies the party that the name has taken effect (party statement of 24 September, reported by Kenyans.co.ke and Citizen Digital).
- 27 September 2026: the Linda Mwananchi movement names Edwin Sifuna its presidential candidate.
- 4 October 2026: The Equitable Party is unveiled with Edwin Sifuna as leader; 30 October: he proposes a slate of officials; 13 November: its delegates' conference adopts the name Linda Mwananchi Movement; 4 December: the Registrar confirms the name.
- 6 November 2026: Babu Owino names Kivutha Kibwana patron of The Mwananchi Party; 1 December: a slate of interim officials is announced with Babu Owino as party leader; the party says it will field no presidential candidate, backs Edwin Sifuna, and will ask for the running-mate slot in a joint opposition ticket; 13 December: public launch.

What each side says about how the split came about is in the reports cited and is not repeated here.

## 2027 tickets

- **Only one running mate is on the record, and not from the candidate.** UDA's secretary general said
  on 27 February 2026 that Kithure Kindiki is the party's running mate for 2027. William Ruto has not
  announced it and no resolution of a UDA organ was found, so the row is `named_by_party` and
  `partial`. ODM politicians' call for Wycliffe Oparanya is `suggested_by_others` and is in the notes only.
- **Eleven candidates have named nobody** (checked 25 December 2026). This is a negative finding from
  searches, so those rows are `partial` on the running-mate question even where the candidacy is `yes`.
- **Party organs:** Wiper's National Delegates Convention endorsed Kalonzo Musyoka on 10 October 2025
  and Jubilee's Special National Delegates Conference endorsed Fred Matiang'i on 3 December 2026. No
  organ decision was found for the other ten. Neither endorsement is a nomination under the 2027
  election calendar: IEBC has registered nobody.
- **Nobody new** was found to have declared since the list in `nominations_2027.csv` was made. James
  Orengo is still left out for the reason given in `docs/research/nominations/README.md`.
- Polls were not used.

## Keeping it current

1. **Read the Kenya Gazette by hand.** Changes of party officials are published under section 20 of
   the Political Parties Act, usually on Fridays, with seven days for objections. Open
   <https://new.kenyalaw.org/gazettes/2026> (and `/2027`) in a browser and search each issue for
   "Political Parties Act". A notice of *intended* change is not yet a change: record it as
   `designate` until the Registrar confirms, or 7 days pass with no objection reported.
2. Notices to look for first: Gazette Notice 9787 of 26 June 2026 (Muungano Party officials); the
   notices for DCP's secretary general, Linda Mwananchi Movement's and The Mwananchi Party's officials,
   and Jubilee's officials after 3 December 2026; the UGM notice of January 2026; UPA.
3. Ask ORPP for the current officials of a party when a row is `contested`; the office answers such
   requests and the register is the legal record.
4. Re-read the party pages listed in `source_url` monthly until August 2027; change `as_of` only when
   the page was actually re-read.
5. When an office changes hands, keep the old row: set `until_date` and `standing` to `former`, and add
   a new row. Do not overwrite.
6. For tickets: IEBC's calendar is the test. Parties must submit names after primaries (gazette of
   primary contestants due by 16 April 2027); a running mate becomes a fact when the candidate names
   one or IEBC registers the pair. Until then use `suggested_by_others` for anything said on a
   candidate's behalf.
7. Run the checks again after any edit: every row has the 15 (or 12) columns, dates match their
   precision, abbreviations exist in `data/sources/parties.csv`, and every URL opens.
