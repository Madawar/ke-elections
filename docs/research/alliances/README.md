# Party alliances in Kenya, 2002 to December 2026: research notes

Research for a neutral page that shows which parties were in which alliance, and when, as dated
facts with sources. Compiled on 25 December 2026. Nothing here is loaded into the app; it is input
for a later, reviewed import.

## Files

| File | Rows | What it holds |
| --- | --- | --- |
| `alliances.csv` | 26 | One row per coalition, merger, announced pact or government arrangement |
| `memberships.csv` | 111 | One row per party per alliance, with joining and leaving dates where they are on record |
| `events.csv` | 68 | Dated one-sentence facts, each with one or two sources |
| `status_2027.csv` | 23 | What each party, or the Registrar, has said on the record about 2027 |

Dates carry a precision (`day`, `month`, `year`). A blank date means the date was not found; it does
not mean "still a member" or "never left" unless the notes say so.

`verified` means:

- `yes`: an official document was read (Registrar of Political Parties, a court listing, an
  election observation mission's final report, the signed text of an agreement), or two independent
  newsrooms whose articles were opened agree.
- `partial`: one newsroom's article was opened, or a second source was seen only as a headline or a
  search summary, or only part of the row is confirmed (the notes say which part).
- `no`: reported, but no page that could be opened supports it. These rows are kept only where
  leaving them out would hide a known gap or a conflict between official records.

Wikipedia was used to find sources and is not cited.

## Two things a reader of the CSVs must know

1. **The Ukombozi Alliance is Azimio under a new name, not a new coalition.** It is one row,
   `azimio-2022`. The entity registered on 21 April 2022 as Azimio la Umoja One Kenya Coalition
   Party (register serial 101) announced the name The Ukombozi Alliance (TUA) on 1 December 2026 and
   received a certificate from the Registrar on 15 December 2026. The list of 15 parties in
   `memberships.csv` comes from the coalition's own statement, as reported by two newsrooms. No
   Registrar document listing TUA's constituent parties was found, and the register dated
   30 November 2026 still shows the old name.
2. **The 2026 Kenya Kwanza and ODM coalition is announced, not registered.** `uda-odm-2027` is an
   `electoral_pact`. No signed agreement and no deposit with the Registrar had been reported by
   25 December 2026. The Registrar's deadlines are 12 April 2027 for a coalition political party and
   9 May 2027 for a pre-election coalition.

## The state of play on 25 December 2026

- The Registrar's last published statement of coalition membership is dated 25 February 2025. It
  lists three registered coalitions: Azimio (21 constituent parties, 5 exited), Kenya Kwanza
  Alliance (15) and Taifa Democratic Coalition (3).
- ODM ceased to be a member of Azimio on 10 June 2026, by the Registrar's confirmation, and on
  10 August 2026 announced with Kenya Kwanza a resolution to form a coalition for 2027.
- Azimio changed its name to The Ukombozi Alliance in December 2026 and says it has 15 constituent
  parties, among them Wiper Patriotic Front, Jubilee Party, KANU and DAP-K.
- The Democracy for the Citizens Party said on 7 December 2026 that it will not join a coalition
  party. Linda Mwananchi Movement, the new name of The Equitable Party since 4 December 2026, has
  not declared an alliance.
- Parties that have named a 2027 presidential candidate on the record: Jubilee Party (Fred
  Matiang'i, 3 December 2026) and United Green Movement (David Maraga, 2 October 2025). No joint
  candidate has been named by The Ukombozi Alliance or by the parties that call themselves the
  United Opposition.

## Sources

Official documents that were read:

- Office of the Registrar of Political Parties (ORPP), *Notification of the Status of Coalitions as
  at 25th day of February 2025*, issued under High Court Petition E080 of 2025.
  <https://orpp.or.ke/wp-content/uploads/2025/02/0000376484-01_OFFICE-OF-THE-REGISTRAR-OF-POLITICAL-PARTIES-ORPP.pdf>
- ORPP, *Post-Election Evaluation Report*, May 2023, section 4.1 and tables 4 and 5.
  <https://orpp.or.ke/wp-content/uploads/2023/10/ORPP_POST_ELECTION_EVALUATION_REPORT_2023.pdf>
- ORPP, register of fully registered political parties as at November 2026 (110 parties) and list of
  provisionally registered parties (34).
  <https://orpp.or.ke/wp-content/uploads/2025/08/Fully-registered-political-parties_November_30_2026.pdf>,
  <https://orpp.or.ke/wp-content/uploads/2025/07/EXTERNAL-UPDATED-PROVISIONAL-PARTIES-November_30_2026.pdf>
- ORPP, *Salient processes and timelines for the 10th August 2027 General Election*, 15 September 2026.
  <https://orpp.or.ke/wp-content/uploads/2026/09/SALIENT-PROCESSES-AND-TIMELINES-FOR-THE-10TH-AUGUST-2027-GENERAL-ELECTION-15th-Sept-2026.pdf>
- ORPP web pages and news posts: coalitions page, "First coalition political party registered in new
  law" (2022), "Coalitions agreements deposited for scrutiny" (2022), the Wiper change-of-name post
  (1 August 2025), and the Registrar's interview note (11 November 2026).
- *Acting Together for Kenya: Agreement on the Principles of Partnership of the Coalition
  Government*, 28 February 2008. <https://pax.peaceagreements.org/media/documents/ag693_56b8935e8bba7.pdf>
- EU Election Observation Mission final reports for 2007, 2013, 2017 and 2022, and the Carter
  Center final report for 2017. These are observers' accounts, not Kenyan state records. Only their
  statements of who was allied with whom, and when, were used; their assessments were not.
- Kenya Law search listings, for case names, numbers, citations and dates only:
  *Mutoro v Mudavadi & 4 others; United Democratic Alliance (Interested Party)*, Constitutional
  Petition E141 of 2025, [2026] KEHC 426 (KLR), 22 January 2026; *National Assembly of Kenya v Njiru
  & 41 others*, [2025] KECA 494 (KLR), 21 March 2025.

Newsrooms whose articles were opened: The Star, The Standard, Citizen Digital, Capital FM (through
allAfrica), Kenyans.co.ke, Pulse Kenya, TV47, K24, Radio Kaya, YNews, Streamline Feed, Mail &
Guardian and Voice of America. Each row names the article.

Not reachable from this environment: the text of Kenya Law judgments and of the Kenya Gazette
(the site answers with a browser challenge; `archive.gazettes.africa` answers 401), Nation,
The EastAfrican, People Daily and capitalfm.co.ke (403). Where a Nation or People Daily article is
given as a second source, it was seen as a headline or search summary only, and the row is
`partial` or `no`.

## What is disputed

Each item gives the positions as stated by those who hold them.

1. **Whether ANC merged with UDA, and whether ANC exists.**
   - ANC's leader, Musalia Mudavadi, called the step a merger with UDA in March 2025
     (The Star, 15 March 2025), and the Registrar gazetted ANC's dissolution that month.
   - The High Court on 22 January 2026 declared the dissolution unlawful and unconstitutional,
     declared the gazette notice null and void, and ordered the Registrar to show ANC as existing
     ([2026] KEHC 426 (KLR); TV47 and Capital FM, 22 January 2026).
   - UDA's deputy party leader said: "There was no merger. What happened was a voluntary
     dissolution" (Streamline Feed, 23 January 2026; one outlet).
   - The Registrar's register as at November 2026 lists ANC as fully registered. Whether an appeal
     was filed was not found.
2. **Which parties belong to Kenya Kwanza Alliance.** The ORPP web page lists 18 parties, including
   UDM, Maendeleo Chap Chap and PAA. The Registrar's signed notification of 25 February 2025 lists
   15 and says UDM, Maendeleo Chap Chap and PAA are "not members of any Coalition". The same web
   page still lists NARC-Kenya under Azimio, which the notification says exited on 6 December 2024.
   The signed notification is treated here as the better record; the web page appears not to have
   been updated.
3. **What the High Court decided on 7 February 2025 about the National Assembly majority.** UDA's
   secretary general said the court quashed the Speaker's communication of 6 October 2022 because
   it was not based on the Registrar's information, and "never declared the Azimio Coalition as the
   Majority Party" (Kenyans.co.ke, 13 February 2025). Other newsrooms headlined the ruling as ending
   Kenya Kwanza's majority status (NTV, Nation; not opened). The judgment text could not be opened.
4. **Azimio's leadership in February 2026.** A joint session chaired by Uhuru Kenyatta named Kalonzo
   Musyoka party leader on 2 February 2026 (Kenyans.co.ke says 3 February). ODM wrote to the
   Registrar that its party leader "was neither informed nor involved". The Registrar called the
   changes "intended changes, until all objections by aggrieved individual parties are addressed"
   (The Star, 12 February 2026). Kalonzo Musyoka said State House had blocked the gazette notice;
   that is his claim and no other source for it was found.
5. **Whether The Ukombozi Alliance was "registered".** Kalonzo Musyoka said the coalition "received
   the certificate of registration". The Registrar's office described the certificates handed over
   on 15 December 2026 as certificates of change of particulars under section 20 of the Political
   Parties Act (as quoted by Streamline Feed). The name was also contested at the Political Parties
   Disputes Tribunal by a petitioner citing an earlier application for "Ukombozi People's Party";
   the Tribunal stopped the process on 13 October 2026 and lifted its orders on 29 October 2026.
6. **KANU's alignment.** President Ruto announced on 10 October 2025 that KANU would work with UDA.
   The Ukombozi Alliance's statement of 1 December 2026 names KANU as a constituent party. Headlines
   report Gideon Moi of KANU saying in 2026 that the 2025 understanding was not honoured, and UDA
   saying it stands; those articles were not opened.
7. **When the Democratic Party's exit from Kenya Kwanza took effect.** The party said its agreement
   needs 30 days' written notice, given on 7 March 2025. A Registrar statement that the exit is
   complete was not found, and the ORPP web page still lists DP under Kenya Kwanza.
8. **Two dates.** The Star dates ODM's resolution to leave Azimio to 11 February 2026 in one report
   and quotes ODM's own letter dating it to 12 February in another.

## What could not be verified

- The founding parties and founding date of NARC in 2002, and KANU's 2002 merger partners. The
  observer reports read confirm NARC's existence, its candidate and its opponent only.
- The exact dates on which the 2013 coalition agreements (Jubilee, CORD, Amani, Eagle) and the 2017
  NASA agreement were deposited with the Registrar; Ford Kenya's membership of CORD; and the other
  parties reported in Jubilee (2013).
- Full names of six of the eleven parties reported to have dissolved into Jubilee Party in 2016
  (printed as abbreviations in the one article opened), and the gazette notice itself.
- The end dates of the PNU coalition, the 2008 coalition government, CORD, Amani, Eagle and One
  Kenya Alliance, and KANU's reported membership of One Kenya Alliance.
- The final outcome of the 2020 tribunal case on the Jubilee and KANU agreement, and whether the
  Jubilee and Wiper agreement of June 2020 was deposited.
- The Kenya Gazette notice number and day for ANC's dissolution (reported as No. 3449 of
  7 March 2025).
- Any Registrar list of The Ukombozi Alliance's constituent parties, and the present status of the
  ten 2022 Azimio parties that the December 2026 statement does not name (UPIA, UPA, KUP, MDG, KRP,
  NLP, PTP, UPF, LPK, PGP).
- The dates on which DP and DEP joined The Ukombozi Alliance, and when Muungano Party became
  The Mwananchi Party.
- Whether UDA and ODM have agreed that a written coalition agreement is required, and any party
  resolution naming William Ruto, Kalonzo Musyoka, Rigathi Gachagua, Edwin Sifuna, Martha Karua or
  Eugene Wamalwa as a 2027 presidential candidate. Newsrooms report each as an aspirant.
- Reports that PAA will not field candidates in 2027, and that a "Mwananchi Party" was provisionally
  cleared by the Tribunal in August 2026. Seen in search summaries only and left out.
- A reported second removal of ODM's former secretary general in June 2026 (one unopened source).

`status_2027.csv` records statements that were found. A party that is not in the file has not been
shown to have no position.

## Terms to avoid, and what to write instead

| Avoid | Why | Write instead |
| --- | --- | --- |
| "the handshake" as a plain noun | A nickname that supporters and critics load differently | "the cooperation announced by Uhuru Kenyatta and Raila Odinga on 9 March 2018", adding once that it is widely called the handshake |
| "broad-based government" | The government's own name for it | "the UDA and ODM framework agreement of 7 March 2025"; quote the phrase only with its speaker |
| "ruling party", "regime", "the system", "deep state" | Carry approval or disapproval | "UDA", "Kenya Kwanza Alliance", "the national government" |
| "the opposition" for a fixed list of parties | Membership is contested, and ODM is in the Cabinet while outside Kenya Kwanza | Name the parties |
| "United Opposition", "United Alternative Government" | Self-descriptions with no registered form | In quotation marks, attributed, with "not registered" |
| "Ruto's UDA", "Raila men", "Sifuna-linked party", "Uhuru's Jubilee" | Treat parties as personal property | The party's registered name; people by full name and office |
| "Baba", "Hustler", "dynasty", "kingpin" | Campaign nicknames and labels | Full names |
| "rebel", "defector", "decamped", "turncoat" | Judge the person who moved | "left", "joined", "was removed as", with date and source |
| "takeover", "hijack", "purge" | Take a side in a leadership dispute | "named new officials", "removed from office", then each side's stated position |
| "dead", "collapsed", "swallowed", "folded", "natural death" | Verdicts | "dissolved", "exit took effect on", "merged", only where a Registrar or court record says so |
| "blow to", "win for", "setback", "defies" | Scorekeeping | State what was decided and by whom |
| "merger" for ANC and UDA, unqualified | The parties and the court describe it differently | "the dissolution of ANC, gazetted in March 2025 and declared unlawful by the High Court on 22 January 2026" |
| "registered" for The Ukombozi Alliance, unqualified | It is a change of name of an existing registration | "changed its name; certificate issued 15 December 2026" |
| "nullified Kenya Kwanza's majority" | The order's meaning is disputed | "quashed the Speaker's communication of 6 October 2022" |
| "Mt Kenya", "Luo Nyanza", "Ukambani bloc", "tyranny of numbers" | Describe voters by ethnicity | Counties and constituencies by name |
| "flagbearer" | Campaign idiom | "presidential candidate", or "has said he or she will seek the nomination" |
| "pact", "deal", "marriage" | Imply motive | The document's own title, or "agreement", with whether it was deposited with the Registrar |

Party names change. Use the name in force at the date shown and give the current name once:
NARC-Kenya became People's Liberation Party (in use by February 2025); Wiper Democratic Movement
became Wiper Patriotic Front (30 June 2025); The Equitable Party became Linda Mwananchi Movement
(4 December 2026); Muungano Party became The Mwananchi Party (date not found); National Democratic
Movement became Kenya Moja Movement Party (31 May 2024); UDA was formerly the Party for Development
and Reforms.
