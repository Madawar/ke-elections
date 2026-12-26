# Party disputes that may matter in 2027: research notes

Compiled on 25 December 2026. Research only: nothing here is loaded into the app. It is input for a
record that shows, for each dispute, what is being decided, what each side says, and what the
Registrar of Political Parties, the Political Parties Disputes Tribunal and the courts have done,
step by step, with a source and a date on every line.

## Files

| File | Rows | What it holds |
| --- | --- | --- |
| `disputes.csv` | 11 | One row per dispute: the question in one sentence, the state, and what is not settled |
| `dispute_sides.csv` | 33 | Each side's position, in its own words where they were read |
| `dispute_steps.csv` | 75 | Dated steps: applications, letters, gazette notices, orders, rulings, statements |

`parties` uses the abbreviations in `data/sources/parties.csv`. Two of them need care:
`MP` there is Muungano Party, which the Registrar now lists as The Mwananchi Party (TMP), and
`LMM` is Linda Mwananchi Movement, which was The Equitable Party (TEP) until 4 December 2026.

`state` is `open`, `decided`, `settled` or `withdrawn`, with `state_on` the date it took that state
and `as_of` the date it was last checked. `decided` means a tribunal or court has ruled on the
question, or on the only part of it that was put to it; the notes say which.

`verified` means:

- `yes`: the ruling, letter, gazette notice or register was read, or two independent newsrooms whose
  pages were opened agree.
- `partial`: one newsroom's page was opened; or the second source was seen only as a headline or a
  search summary; or only part of the row is confirmed. The notes say which.

Nothing was filled in from memory. Wikipedia and social media posts were used only to find leads and
are not cited.

## What was included and what was not

A dispute is in the record only if it reached the Registrar, the tribunal, a court or a party organ
that took a decision. A public quarrel alone is not a dispute for this record. The one exception is
`lmm-tmp-leadership`, which is before no body: it is kept because it follows directly from the name
case and involves two registered parties that both say they will be on the 2027 ballot.

Left out on purpose: motives, predictions, and anything a newsroom printed about a person's conduct
that a court has not found. Where a petition made that kind of allegation (the DCP registration
petition did), the record says what the petitioners asked the court to do and no more.

## How it was made

1. Newsroom reports were opened and read in full for each step: Citizen Digital, The Star, The
   Standard, Kenyans.co.ke, Capital FM (as republished on allAfrica), NTV Kenya, TV47 Digital, Pulse
   Kenya, and smaller court-reporting sites (Kahawa Tungu, Uzalendo News, Law and Power Kenya, Kenya
   Today, Streamline Feed, Nairobi Leo, LiveNow Africa, Vivid Voice News, The Mount Kenya Times,
   Nairobi Wire, Nairobi News, Mwakilishi). Streamline Feed mostly summarises other newsrooms, so a
   row whose only second source is Streamline Feed was not, by that alone, marked `yes`.
2. The Registrar's register of fully registered parties as at November 2026 was downloaded and read
   (`https://orpp.or.ke/wp-content/uploads/2025/08/Fully-registered-political-parties_November_30_2026.pdf`).
   It lists The Mwananchi Party (TMP) under serial 050 with the note "Formerly Muungano Party", The
   Equitable Party (TEP) under serial 100, Amani National Congress under 062 and DCP under 103.
3. Kenya Law (`new.kenyalaw.org`, which redirects to `kenyalaw.org`) was searched. Its document
   pages could not be opened from this session (the site answers automated requests with a
   challenge), but its search index returns the title, citation, date and short extracts of each
   document. Three Kenya Gazette notices and one High Court ruling are cited on that basis:
   - Kenya Gazette Vol. CXXVIII No. 152, 28 August 2026, p. 57: "Muungano Party (MP) intends to
     change its party name to The Mwananchi Party (TMP)".
   - Kenya Gazette Vol. CXXVIII No. 182, 16 October 2026, p. 50: "The Equitable Party (TEP) intends
     to change it party name ... to Linda Mwananchi".
   - Kenya Gazette Vol. CXXVIII No. 207, 20 November 2026, p. 45: "Coalition Party (AZIMIO) intends
     to change its party name and abbreviation".
   - Khamala v National Executive Committee of the Equitable Party & 4 others & another,
     Miscellaneous Application E220 of 2026, [2026] KEHC 18475 (KLR), 16 November 2026. Extracts
     confirm the parties, that Edwin Watenya Sifuna is the interested party, that the application
     concerned a tribunal ruling of 12 November 2026, and that costs were "in the cause". The
     court's final orders were not in the extracts.
   Someone with a browser should open these four pages and confirm the wording before import.
4. The tribunal's own judgments in the 2026 cases were looked for on Kenya Law and not found. The
   newest tribunal decisions the search returned were from July 2025.

Pages that refused automated access and were therefore not used as opened sources: Daily Nation
(`nation.africa`), People Daily, Eastleigh Voice, The Kenya Times, Capital FM's own site, Court
Helicopter and Ghetto Radio. Where one of these is named in a note, it was seen as a headline or a
search summary only.

## Case 1: Linda Mwananchi and The Mwananchi Party

The record splits it into three disputes because three different questions are being decided, by
different bodies:

- `linda-mwananchi-name`: could the Registrar refuse the name Linda Mwananchi Movement? Decided by
  the tribunal on 30 September 2026.
- `lmm-tmp-leadership`: what was agreed about who leads the party, and how the two parties share
  the 2027 tickets. Before no body. Open.
- `tep-rename`: did The Equitable Party lawfully become Linda Mwananchi Movement? The Registrar
  gave effect to the change on 4 December 2026; a member's complaint at the tribunal had no
  reported outcome by 25 December 2026.

### Two corrections to what was assumed at the start

- **There is no letter of 4 August 2026.** The letter Babu Owino published is the Registrar's
  letter of 10 September 2026, which he published on 24 September 2026. 4 August 2026 is the date
  on which, in his words, "the Linda Mwananchi principals went to the Office of the Registrar of
  Political Parties". Three newsrooms that carried his statement agree on these dates.
- **The interim orders are of 25 August 2026**, a Tuesday, made after a hearing held online.

### Which name was protected for whom on 25 August 2026

Five reports were read (Citizen Digital, Kenyans.co.ke, TV47 Digital, Pulse Kenya, and a search
summary of the Daily Nation). They agree on three things:

1. Until the appeal was decided, the Registrar could not reserve or register "Linda Mwananchi", or
   a similar name, for any other person or body. This is the protection the applicants (Caroli
   Omondi, Pauline Njoroge and Faith Odhiambo) had asked for.
2. The orders were by consent of the parties and were not a decision on who owns the name.
3. Two processes already under way at the Registrar's office were left to continue: LINDA's
   reservation and registration, and "The Mwananchi Party".

They differ on the third point's wording. Citizen Digital and Pulse Kenya say the tribunal "allowed"
Edwin Sifuna's team "to reserve 'The Mwananchi Party'". TV47 Digital says "the restriction does not
apply to LINDA or the Mwananchi Party", so both could go on with processes already under way.
The gazette notice three days later shows whose process it was: Muungano Party's change of name to
The Mwananchi Party. Babu Owino was at that time one of the Linda Mwananchi group's leaders and was
at the Registrar's office with them on 4 August.

So the record says: the name Linda Mwananchi was protected for the applicants against all others;
the pending processes for LINDA and for The Mwananchi Party were allowed to continue. It does not
say that the tribunal gave The Mwananchi Party's name to Edwin Sifuna's team, or that it gave it to
Babu Owino, because the order itself was not read and the reports do not say who the parties to the
consent were. **This stays unsettled until the order is read.**

### Other things in Case 1 that are not settled

- **"Reserve" or "reconsider" on 30 September 2026.** Citizen Digital says the tribunal ordered the
  Registrar to reserve the name within seven days. The Standard, NTV Kenya and Kenyans.co.ke say it
  ordered him to reconsider the application within seven days; The Star says "act on the
  application". The Registrar reserved the name the next day, so the result is the same.
- **The abbreviation.** The Star and Citizen Digital write "LLM" in their reports of the judgment;
  the Registrar's letter of 1 October 2026 and all later documents say "LMM".
- **When The Mwananchi Party's name was first applied for or reserved.** One search summary gave
  3 August 2026, attributed to the tribunal's judgment. No opened page supports it, and it is not
  in the record. Babu Owino says he obtained a party "early this year" at a fourth attempt and that
  it predates the group's party; the Registrar's register dates Muungano Party's certificate to
  24 May 2012. When and how he joined or took over Muungano Party was not found in a document.
  The party called him "party leader-designate" on 1 December 2026; whether the Registrar has
  recorded him as party leader was not found.
- **What was agreed about leadership.** Babu Owino says the agreement was "Sifuna was to be the
  presidential candidate and I was to be the party leader". Edwin Sifuna says the agreement was
  "that we would settle on one party and all of us would join it", and that the group then chose
  him for both roles. No written agreement has been published. The only joint text found is the
  statement of 27 September 2026, read here in one newsroom's report, which says Edwin Sifuna "will
  be the leader and presidential candidate" and that Babu Owino will be backed for Nairobi governor
  "through the Mwananchi Party ticket". It does not say who leads which party, and each side can
  read it its own way.
- **When The Equitable Party took the new name.** Three dates are in circulation: 30 October 2026
  (the party presented the Linda Mwananchi Movement and its officials), 13 November 2026 (the
  delegates conference adopted the name; Kenyans.co.ke and Citizen Digital wrote that day that the
  party "was rebranded"), and 4 December 2026 (the Registrar's notice that the change "has taken
  effect"). In law the date is 4 December 2026.
- **The member's case.** The High Court ruling of 16 November 2026 exists on Kenya Law; its outcome
  is from Streamline Feed and a People Daily headline. One site (Uzalendo News, headline only)
  reported that the tribunal complaint was withdrawn; Citizen Digital reported ten days later that
  the party was asking the tribunal to dismiss it, and a hearing was set for 1 December 2026. No
  report of that hearing was found.
- **PPDTC/E020/2026.** LINDA's letter of 18 October 2026 names this as a second pending tribunal
  case. What it is, who filed it and where it stands were not found.
- **LINDA's own registration.** The tribunal found on 30 September 2026 that LINDA is neither
  provisionally nor fully registered. It is not in the Registrar's November 2026 register of fully
  registered parties. Whether it has since been provisionally registered was not checked.
- **The 90-day reservation** of the name Linda Mwananchi Movement from 1 October 2026 would run to
  about 30 December 2026. It was made for the three applicants, not for The Equitable Party. No
  report explains how the reserved name passed to the party; the Registrar accepted the party's
  change of name to it.
- **Nairobi governor.** The Linda Mwananchi Movement's secretary general said on 23 December 2026
  that the party will not put up a candidate and supports Babu Owino. No statement on this from
  Edwin Sifuna himself was found. A post on X in November 2026 said the party had named a different
  candidate; no newsroom report of that was found and it is not recorded.
- **President.** Edwin Sifuna is the Linda Mwananchi Movement's leader and says he is its
  presidential candidate. Babu Owino says The Mwananchi Party will not field a presidential
  candidate, will support the opposition's single candidate, and "If it is Sifuna, I will support
  him". On 1 December 2026 he said the party would ask for the running-mate position.

### The fairness test applied to Case 1

The test: could a supporter of either side read the three Case 1 disputes and say they are unfair or
incomplete?

- Both principals have one row of the same shape in `dispute_sides.csv` for the leadership question:
  a statement of what he says was agreed, in his own words, and one further sentence on his present
  position, each from two newsrooms. Each party's officials have one further row of the same shape.
- A first draft gave Edwin Sifuna's account of how the party was chosen less room than Babu Owino's
  account of the agreement. The step of 19 November 2026 now carries his statement that five leaders
  offered their parties and lawyers assessed them.
- The word "fallout" and the words each side used about the other in headlines are not used. The
  record says "said" throughout.
- A supporter of Babu Owino could say the record should state that his party came first. It records
  that he says so, and gives the documents: Muungano Party's certificate is dated 24 May 2012, its
  change of name took effect on 10 September 2026, and The Equitable Party's took effect on
  4 December 2026. It does not say which "came first", because that depends on what is being
  counted.
- A supporter of Edwin Sifuna could say the record should state that the group chose him as party
  leader. It records that he says so and that the 27 September 2026 statement calls him "leader and
  presidential candidate". It does not say the question is closed, because Babu Owino says a
  different arrangement had been agreed before that.
- What neither supporter gets is a finding on who is right. There is no document to support one.

## The other disputes

| id | State on 25 December 2026 | What is still open |
| --- | --- | --- |
| `odm-sg-sifuna` | decided, 10 September 2026 | Whether an appeal was filed |
| `odm-officials-2026` | decided, 26 March 2026 (interim applications only) | What became of the complaints themselves |
| `anc-uda-merger` | open: appeal at the Court of Appeal | The appeal; whether any stay is in force |
| `ukombozi-name` | decided, 29 October 2026 (interim orders lifted) | Whether the complaint was finally determined |
| `jubilee-sg-2026` | decided, 11 September 2026 | Who the Registrar now records as secretary general |
| `jubilee-leadership` | decided, 12 June 2025 | Any appeal; read in one newsroom only |
| `dcp-registration` | decided, July 2026 (sent to the tribunal, not decided on the merits) | Whether a tribunal case follows |
| `ford-k-leader-speaker` | open: appeal at the Court of Appeal | The appeal |

Found but not recorded, because no page that supports it could be opened: the High Court's ruling of
28 April 2025 on the removal of UDA's secretary general (People Daily, search summary only), and a
member's complaint in March 2026 about ODM's deputy party leader post (headlines only).

## What the app shows

`data/sources/parties/` was written from these files on 25 December 2026 and is kept by hand from then on.
Left out of the app: `odm-officials-2026`, because the outcome of the complaints is not known, and
`jubilee-leadership`, because it rests on one newsroom's report. The points in the next section have been
dealt with in the app's files.

## Where the app's data differed

Written before the files were updated.


- `data/sources/parties.csv`, row `MP`: still "Muungano Party", with colours "Black engulfed by green
  and white", no `renamed_from` and no `renamed_on`. The Registrar's register as at November 2026
  lists serial 050 as The Mwananchi Party, abbreviation TMP, symbol a motorcycle, colours turquoise
  blue, black and white, slogan Tuinuke Pamoja, "Formerly Muungano Party". The change took effect on
  10 September 2026. The row's `source_url` also points to a file name
  (`Fully-registered-political-parties-November-2026.pdf`) that differs from the one that was
  downloaded for this research.
- `docs/research/alliances/events.csv`, row of 30 September 2026: marked `partial` and "The Pulse
  page was not opened". The ruling is now confirmed by four opened newsroom reports and by the
  Registrar's letter of 1 October 2026 as quoted; it can be `yes`. The row's party is `TEP`, but the
  name was reserved for three applicants, not for The Equitable Party, which was presented as the
  group's party four days later.
- `events.csv` and `data/sources/elections/alliance_events.csv`, rows of 13 October 2026 (TEP) and
  4 December 2026: consistent with this research. The Kenya Gazette notice of 16 October 2026 can be
  added as a source.
- `events.csv` and `alliance_events.csv`, row of 1 December 2026: lists The Mwananchi Party among
  The Ukombozi Alliance's 12 constituent parties, from the coalition's own statement. Two days
  later the party's patron, asked about calls for the party to join the alliance, answered that the
  party looks forward to "one opposition coalition"; Kenyans.co.ke headed its report "TMP Dismiss
  Calls to Join Kalonzo's Alliance". On 23 December 2026 the Linda Mwananchi Movement's secretary
  general said Babu Owino "remains part of the Ukombozi Alliance". Muungano Party has been
  listed by the Registrar as a member of Azimio since 2022; whether The Mwananchi Party regards itself as a
  member now is not settled, and no notice of withdrawal was found.
- `data/sources/elections/nominations_2027.csv` gives Edwin Sifuna's declaration date as
  27 September 2026 and `docs/research/nominations/declared_2027.csv` as 4 October 2026. Both dates
  are real events (the retreat statement and the party's presentation); the two files should agree
  on which one they mean.
- `events.csv`, row of 11 February 2026 (ODM removes its secretary general): correct as a party
  resolution, but the tribunal declared that resolution invalid, to the extent that it removed him
  without a fair hearing, on 18 June 2026. The removal that stands is the one of 22 June 2026,
  which the Registrar recorded in July 2026. The app's sentence "The same meeting removed Edwin
  Sifuna as ODM's secretary general" needs that qualification.
- `parties.csv`, row `ANC`: "fully registered" agrees with the Registrar's November 2026 register.
  Any text in the app that says ANC was dissolved into UDA should say that the High Court set the
  dissolution aside on 22 January 2026 and that an appeal is pending.

## Statements most likely to be challenged

1. That the 25 August 2026 orders let The Mwananchi Party's process "continue" without saying for
   whom. Supporters of either side may say the order was in their favour. The order was not read.
2. The one-sentence question for `lmm-tmp-leadership`. Babu Owino's side may say the question is
   whether an agreement was broken; Edwin Sifuna's side may say there is no dispute at all, since he
   says relations have not broken down and Babu Owino says he supports him for president.
3. Listing `lmm-tmp-leadership` as a dispute at all, when no body is deciding it.
4. `tep-rename` given as `open`. The party may say the Registrar's notice of 4 December 2026 closed
   it; the complainant's case had no reported outcome.
5. `odm-sg-sifuna` given as `decided` on one newsroom's report of the 10 September 2026 ruling.
6. `ukombozi-name` and `odm-officials-2026` given as `decided` when only interim applications are
   known to have been decided.
7. The description of LINDA as "not a registered party". It is the tribunal's finding, not this
   record's; LINDA's leader says it has been in the registration process since November 2024.
8. Any spelling of a name: the reports differ on several, among them Moitalel or Koitalel ole Kenta.

## What to watch, and where new rulings appear

- **Political Parties Disputes Tribunal.** Judgments are published on Kenya Law, months late:
  `https://new.kenyalaw.org/judgments/KEPPDT/`. The quickest reports of a ruling are from the court
  reporters of The Standard, The Star, Citizen Digital and Capital FM, usually the same day.
- **High Court and Court of Appeal.** `https://new.kenyalaw.org/judgments/KEHC/` and `/KECA/`;
  search by party name. The weekly cause lists on the same site show hearing dates.
- **Registrar of Political Parties.** Changes of name, officials, symbols and coalition membership
  are notified in the Kenya Gazette on Fridays (`https://new.kenyalaw.org/gazettes/`), and the
  register is republished at `https://orpp.or.ke/` every month or two.
- **Dates in the law.** The Registrar's deadlines given in `docs/research/alliances/README.md`:
  12 April 2027 for a coalition political party and 9 May 2027 for a pre-election coalition. Whether
  the Linda Mwananchi Movement and The Mwananchi Party deposit an agreement, together or with
  others, is the next document that would settle part of `lmm-tmp-leadership`.
- **To do first with a browser:** open the four Kenya Law pages listed above; look for the
  tribunal's orders of 25 August 2026 and judgment of 30 September 2026 in PPDTA/E001/2026; find
  what happened at the tribunal on 1 December 2026 in the member's complaint against The Equitable
  Party; identify PPDTC/E020/2026.
