# Roadmap and open decisions

Last updated 2026-12-26, when v0.8.0 (leaders or voters above the map, the full table, filters made for
phones, plain words, and kept copies of IEBC's documents) was released. This is the committed record of what comes next.
Local execution ledgers are gitignored and deleted when a feature finishes.

## Done on develop
- **Phase 1 data and map:** boundaries, units, the 2022 office holders, the map, the PWA and share
  images. See `2026-11-26-phase-1-progress.md`.
- **People search and focus mode**
  (`docs/superpowers/plans/2026-11-26-people-search-focus.md`, Tasks 1, 2 and 3A):
  - Search politicians by name.
  - Selecting a unit shows only that unit, with "Show surroundings", centring, and zoom-out that
    steps up a level.
  - Cased borders and border hierarchy in colour views.
  - A bar-chart legend with percentages, scoped to the selection.
  - Multi-select party highlight.
- **Social export of party views**
  (`docs/superpowers/plans/2026-11-26-social-export.md`, Tasks 1, 1b and 1c):
  - "Share this view" cards in square, portrait, story and X sizes, with captions, the share
    sheet and compact deep links (`?seat=&parties=`, `parties=other`).
  - Independents as their own group everywhere. "Other parties" means uncoloured parties only,
    and every coloured party gets a legend row.
  - Seat-mix bars, per-constituency mix rows, and a "who holds what" list. Single-seat cards show
    the holder.

- **Releases:** v0.1.0 and v0.1.1 (worker fix) on 27 Nov 2026, live at https://ke-elections.madawar.app
  (Forge, deployed from `main`).
- **Map controls** (`2026-11-27-map-controls.md`, Tasks 1–4, v0.2.0):
  - Seat chips on the map, and one-tap drill-down.
  - Seat view follows the focus level.
  - Back button and phone back, with the outside-tap hint.
  - Party profiles scoped to a county or constituency, with a party card.
  - Onboarding tour and tips.
- **Leaders and MP outlines** (`2026-11-27-map-controls.md`, Tasks 5–6 with the owner's additions,
  v0.3.0). Rulings, review outcomes and parked minors are in `2026-11-27-leaders-progress.md`.
  - "Who represents <unit>" in the panel and "Leaders here" in the legend, both from
    `leadersFor()` in `lib/leaders.ts`.
  - The striped "County seats" view.
  - MP outlines over MCA wards, with "MP: <ABBREV>" under constituency names and two lists in
    the legend.
  - Leaders cards for a county, a constituency and a ward; a leaders strip and bigger maps on
    the "Share this view" cards.
- **Share formats 1, 5, 6 and 8** (`2026-11-27-share-formats.md`, v0.4.0). Rulings, review
  outcomes and parked minors are in `2026-11-27-share-formats-progress.md`.
  - One registry of card kinds in `lib/export/shareView.ts`: a new card is one entry (its
    component, sizes, map slots, headline rule, caption). The dialog's "Card" choice lists what
    the place offers.
  - "By the numbers" (square, story) and "Kenya, five ways" (square, story) from any national
    seat view, including "County seats".
  - "Top 10 counties" for one party or the independents on MP or MCA seats (square, story), from
    the national view with that group highlighted, or from the party's profile.
  - "Who represents this ward" (portrait, story): five ballot papers with three locator maps. It
    replaces the ward's "Leaders of <ward>" card.

- **Elections section** (v0.6.0), ready for the 2027 nominations and results. The research, with what
  could not be verified, is in `docs/research/{past-results,past-seats,alliances,nominations}`.
  - **To do as 2027 goes on:** recheck `nominations_2027.csv` at least at each key date. Add the other
    five seats from the gazette of primary contestants (due by 16 April 2027), not from news reports:
    they cover the 47 counties too unevenly to be fair.
  - **Before August 2027:** results as they come in, form by form. The research recommends a ladder of
    proof for them (`docs/research/nominations/sources_live.md`): no "leading", no projections, no
    winner before IEBC's declaring form.

- **A record of every party** (v0.7.0): officials, presidential candidates with their running
  mates, earlier elections, and disputes step by step, on each party's page. Research in
  `docs/research/parties`.
  - **To do as 2027 goes on:** recheck the officials, running mates and disputes with the nominations, and
    after every party conference or tribunal ruling. The Registrar publishes no list of officials.
    Changes of officials are gazetted for 7 days of objections, and no such notice could be read
    directly: if somebody can open them, use them as the source.
- **Vacant seats and a watch on official pages** (v0.7.0): `php artisan watch:sources`, every Monday
  where the scheduler runs. What it cannot see (governors, wards, court rulings) and the dates to come
  back on are in `docs/research/monitor/README.md`.
  - **To do on 12 January 2027:** import Migwani's new MCA once the winner is gazetted.
- **Leaders or voters, the full table and filters made for phones** (v0.8.0): the number views moved out
  of the map settings, the legend opens a sortable table, and every legend and note is in plain words.
  - **Kept copies:** IEBC's documents are in `data/sources/iebc/`; add each new one that is cited.
- **Timeline** (built after v0.8.0, not released yet): the fourth page of Elections, `?view=timeline`.
  It holds no data of its own: `lib/timeline.ts` makes one dated list from the dispute steps, the holders
  (ended terms, by-elections, successions, vacancies), the alliance events, the nominations and the
  Handbook's key dates. A new kind of record is one more function there.
  - **Why a seat fell vacant** is `end_reason` in the holders files, with the report in
    `vacancy_source_url`. Fill both in when a term is ended.
  - **Left:** election petitions for the other seats, 2022 to now, are not researched. Kenya Law refuses
    automated reading, so it needs a person or the gazetted outcomes. Also a share card of the chart.

## Queue, in order (owner priorities as of 2026-11-27)
1. **All eight share formats.** The owner said, 2026-11-27: "I loved all."
   - **Done in v0.4.0:** formats 1, 5, 6 and 8 (`2026-11-27-share-formats.md`).
   - **Built after v0.8.0, not released yet:** 4 (equal-size county tiles), 7 (side by side), 3 (county carousel,
     slides 1–4) and 2 (what changed since 2022), so all eight exist. With them came one share screen
     for every card, cards for the voters maps, Parliament, past presidential results, the 2027 race and the
     Handbook, link pictures drawn on the server (`app/Support/LinkPicture.php`), and the table as a CSV.
     - **A new card is one file** in `lib/export/sheets/`, made with the drawing kit (`lib/export/sheet.ts`).
       `tests/js/export/sheets.test.ts` lays it out for every place and shape.
     - **Which cards a place offers** is decided in `lib/export/shareLists.ts` only.
     - **Left:** carousel slide 5, and a card of the census figures.
   - **Mock-ups:** https://claude.ai/artifact/MGTqRFYdds6L2ZTqriusnj
   - **Order:**
     - After the leaders branch, because format 1 reuses `leadersFor()`: 1 (who represents this
       ward), 5 (Kenya, five ways), 6 (by the numbers), 8 (top 10 counties for a chosen group).
     - Then: 4 (equal-size county tiles; check the tile layout by hand), 7 (side by side; needs a
       "compare with" picker), 3 (county carousel, slides 1–4).
     - With the by-election history work in the pocketbook phase: 2 (what changed since 2022) and
       carousel slide 5. Both need a terms/changes endpoint.
   - **Neutrality rules from the mock-ups:**
     - Order by seat, count, date or code. Break ties by code, and say so on the card.
     - The group in the top-10 format is always the user's pick, and its headline is a template.
     - Write "was" and "now" as words.
     - Use seat colours only for edges and strips.
- ~~Social export: still infographics~~ **Done.** The numeric (census and voters) views are
   added once the pocketbook data lands.
2. **Voter guide, "How elections work".** English first, then a reviewed Kiswahili version.
   - Built on the infographic card system, so each section can export as a carousel or story.
   - Draft content, for the **owner to review before the build**, is in
     `docs/research/voter-guide/` (`guide-en.md`, `slides-en.md`, `facts.csv`: 128 facts, 118
     verified, 7 partial, 3 unverified).
   - **Built as the Handbook section and released in v0.5.0, its words still waiting for the
     owner's review:**
     `resources/js/lib/handbook.ts`. Only verified facts are in it. Left out as partial or
     unverified: SMS to 70000, the day registration closes, the name KIEMS, the number of
     marginalised-group seats, when governors are sworn in, the 10 May 2027 by-election cut-off
     and the MCA by-election deadline. The Kiswahili version and the carousel are left.
- ~~Task 3B map controls~~ **Done in v0.2.0.** The spec is in `2026-11-26-people-search-focus.md`, Task 3, items
   (b), (c) and (g). It goes on its own branch:
   - (b) Seat chips on top of the map; the owner chose this placement.
   - (g) A back button, the browser and phone back gesture, and the new outside-tap rule (no-op,
     or select a neighbour when surroundings are shown), with a hint card.
   - (c) Onboarding tips.
   - **Drill-down tapping.** The owner noted on 2026-11-26 that "selecting Machakos, I end up
     clicking constituencies".
     - A tap picks the level from the current focus, not from the zoom:
       - With nothing focused, a tap selects the **county** under the finger, at any zoom.
       - With a county focused, a tap inside it selects that **constituency**.
       - With a constituency focused, a tap inside it selects that **ward**.
       - With a ward focused, a tap inside it does nothing.
     - This replaces the zoom-based level picking in `useMap`'s click handler.
     - Stepping up stays as it is: the back button, browser and phone back, zoom-out, and
       breadcrumbs.
     - Hover tooltips follow the same rule, so they name the unit a tap would select.
     - Update the onboarding tip and the outside-tap hint wording to match, e.g. "Tap a county,
       then tap again to go deeper."
     - Tests: unit-test `tapTarget(focus, featuresUnderPoint)` for each case.
4. **Pocketbook data.**
   - **Done, released in v0.5.0:**
     - KNBS 2019 census per county (population by sex, households, average household size,
       land area, density) from Volume I Tables 2.2–2.4, and IEBC 2022 registered voters per
       ward, which add up exactly to IEBC's constituency, county and national totals.
       Source PDFs are in `data/sources/raw_stats/`; `scripts/data/extract-stats.mjs` makes and
       checks the CSVs; `data:import census` and `data:import voters`; `GET /data/stats.json`.
     - "Population" (by county) and "Registered voters" (counties for Kenya, then the units
       inside the focus) colour views, first under "Colour by numbers" in the map settings, now under "Voters" above the map, with a
       stepped key, its source and date, and the figure in the hover tooltip.
     - "<unit> in numbers" in the unit panel: voters for every unit, the census for counties.
   - **Also in v0.5.0:**
     - IEBC's register as at 8 December 2026 per ward, by sex and age band, beside 2022's;
       `scripts/data/extract-register-2026.mjs` makes and checks the CSV. It is interim: import the
       next one the same way after registration ends on 9 February 2027, and the certified one
       after the audit.
     - Two more colour views: the change since 2022, and the share of voters aged 18 to 35.
     - The Places, Numbers and Handbook sections, and offline use after one visit.
   - **Open questions for the owner:**
     - Steps are national fifths for the level, so every Nairobi constituency (all over
       113,000 voters) is in the top step. Scale within the focused county instead?
     - Census ward and constituency figures: KNBS publishes none (Volume II is by sub-county,
       division, location and sub-location), so the census stays county-level.
     - The 2022 register's "as of" is 23 June 2022, the date IEBC produced the PDFs (metadata).
     - Central Imenti's ward changes since 2022 (from -46.5% to +78.9%) are in IEBC's own two
       PDFs and look like registration centres filed under another ward; see
       `data/sources/README.md`.
   - **Left:**
     - Unit areas for constituencies and wards (no official table found yet).
     - Pocketbook cards per level (the 100 voters card is one).
   - The **by-election model and data fixes** (below).
   - **Past results, pending the owner's yes:**
     - 2022 presidential totals per constituency from Form 34B, reconciled to Form 34C.
     - Turnout.
     - 2013 ward-level presidential results from the data we have.
     - Other seats later, through the admin table.
   - **"Who does what":** one diagram per seat, built once and used in three places. The owner
     said "I don't want the UI to get bloated. It's at the sweet spot now."
     - **The seats:** Governor, **Senator**, Woman Rep, MP and MCA. The owner asked for Senators
       not to be forgotten.
     - **Each diagram shows:**
       - Who does the work, who checks them, and what the seat can't do.
       - Real holders for the place.
       - Ballot-colour boxes, and arrows labelled with what they mean ("approves budget",
         "oversees", "decides removal").
       - A Constitution-first citation and an "as of" date.
     - **Place 1, the map:** only a text link, "What this seat does", under each holder in the unit
       panel. It opens the diagram in the bottom sheet. No new chips, layers or buttons.
     - **Place 2, the pocketbook:** a "Who does what" page with "pick a problem" and "pick a seat"
       views, using the same diagrams.
     - **Place 3, export:** a share card with the same diagram, for example "Your MCA vs your
       Governor".
     - **Research:** `docs/research/roles/` (104 facts, 75 verified).
     - **Before release, check by hand:** the 6 unverified facts, the NG-CDF judgments
       (Kenya Law blocked automated reading), the Supreme Court ruling of 25 Sep 2026
       ([2026] KESC 62), and the current editions of the Acts.
     - **Mzalendo:** links only, through a reviewed `data/sources/links/mzalendo.csv` keyed by
       codes. That's about 1 day of checking, for 399 of 416 rows matched. There's no licence to
       reuse its numbers, and no attendance data exists to show.
5. **Numeric-view infographics:** the Numbers section and its 100 voters card are done. A top-10
   bar chart and a census card to share are left.
6. **Animated video export.** Plan: `2026-11-26-social-export.md`, Task 2. The spike proved:
   - **Use WebCodecs `VideoEncoder`** (H.264 `avc1.640028`, 1080×1920, 30 fps, timestamps from
     the frame index, a faststart MP4). It gave exactly 210 frames, 7.0 s and 2.1 MB with sharp
     text.
   - MediaRecorder dropped to about 21 fps with uneven timing, so it's a fallback only.
   - Check `mp4-muxer` against Mediabunny.
   - Ward lines need to be at least 1–1.5 px in video.
   - Keep text out of the TikTok and Reels UI zones: about the bottom 400 px and the right 120 px.
   - Independent must not share Other's grey.
   - Centre the map.
7. **Docker setup like `../salon-app`:**
   - A published, trimmed PHP 8.5 runtime under `docker/8.5` with its own image name
     (`ke-elections/app`). Salon also tags `sail-8.5/app`.
   - Containers for Vite HMR, MySQL 8.4 with a memory cap, Redis with a queue worker and the
     scheduler, Mailpit, and Playwright.
   - No fixed container names, and ports offset so both projects can run at once.
8. **Admin backend:** Filament at `/admin`, the office-holder review table, data-check tabs,
   CSV import and export, and audit with rollback. See the spec section "Admin data review table".
   The owner registers and is then made admin.
9. **Social login and public accounts:**
   - Socialite with Google, Facebook and X, plus email.
   - Signed-in public users can follow places and people and suggest corrections, which go to a
     verifier queue.
   - Sanctum later, if a mobile API is needed. Passport isn't needed.
10. **Candidate pages** when 2027 nominations open (party pages are done). See the spec section "Party
    pages, candidate pages and nominations". Look at Kiongozi Online first.
11. **Optional:** one-tap coalition buttons (Kenya Kwanza, Azimio) in the party highlight.

## Owner answers (2026-11-26)
- **Pocketbook context trigger:** the **middle of the screen**. The context is the unit under the
  centre of the visible map at the current zoom level, updated on `moveend`. A tap still focuses.
- **The by-elections the owner meant:** **Ol Kalou** (Jubilee to DCP, 16 Jul 2026) and
  **Mbeere**: Mbeere North MP (DP to UDA, 27 Nov 2025) and its wards Muminji and Evurore (to UDA,
  26 Feb 2026). All are in the data, and they're the reference cases for "changed hands since
  2022".

## Open questions for the owner
- **Share formats (v0.4.0), to judge by eye:**
  - The top-10 story map is small (280 × 341); a bigger one means smaller rows.
  - The five-ways story is three maps across with the sixth cell empty and the key under the
    grid (the plan said two across; those maps were 171 × 208).
  - The ward card's MP and MCA maps are small on the story (about 120 px tall).
  - A listed county as small as Mombasa barely shows on the top-10 map. Give it a ring?
  - The ward card's locator marks are ink, not the seat's ballot colour as in the mock-up, so a
    green or beige fill cannot read as a party.
- **"Towns: © OpenStreetMap contributors" on cards:** every card with a map prints it, but card
  maps draw no town labels. Dropping it changes the footer of every map card.
- **Leaders strip on other cards:** only MCA cards for a county or a constituency carry it. Should
  Governor, Senator, Woman Rep and MP cards carry it too? (`cardLeaders` in
  `lib/export/viewState.ts`; see the ruling in `2026-11-27-leaders-progress.md`.)
- Past results work (step 4): yes or no, and in that order?
- None-mode inner borders inside a focused unit are now heavier (plan item (e)). Is that OK, given
  the owner liked "boundaries only"?

## Data fixes found by the by-election research
- **Mathira MP's name:** our data has "Eric Mwangi Kahugu", but Parliament's list has "Meangi". Check
  the gazette before changing it. (`docs/research/by-elections/`)
- Done: Migwani ward 338 is vacant (GN 15266, by-election on 12 Jan 2027, GN 18639 to 18642), and David
  Ndakwa's term in West Kabras ends when they were elected MP for Malava.
- **Outgoing holders' `ended_on` equals the poll date,** which hides the vacancy. Use the real
  vacancy dates, for example Porro 28 Dec 2025 and Endo 27 Jan 2026, plus an "upper bound" flag.
- Done: GN 11216 and GN 15266 are kept and listed in `data/sources/iebc/index.csv`. The Elgeyo
  Marakwet senator note should still cite GN 143.
- **Proposed model:**
  - `office_holders` gains `end_reason` and `ended_on_is_upper_bound`.
  - A new `by_elections` table: vacancy date and cause, status, poll date, gazette refs, and
    links to the outgoing and incoming terms.
  - `nominations.by_election_id`.
- **Rule:** under Art. 101(4)–(5) there's no parliamentary by-election in the 3 months before
  10 Aug 2027.

## Corrections from the voter-guide research
- The 28-day petition window for seats other than President counts from **IEBC's declaration**,
  not from gazettement (Art. 87(2), Elections Act s.76(1)(a)).
- Nomination windows and campaign start dates differ by seat; see `facts.csv`.
- The Senate notice says "Saturday, 25th June", but 25 Jun 2027 is a Friday.

## Parked minor findings (fix when touching the code)
- **Share formats (v0.4.0):** see "Parked minor findings" in
  `2026-11-27-share-formats-progress.md`.
- **Leaders and MP outlines (v0.3.0):** see "Parked minor findings" in
  `2026-11-27-leaders-progress.md`. Also left from that branch: bigger maps on the party card and
  the "Share image" card.
- **Map controls (v0.2.0).** The final review decided these can wait:
  - **Seat chips:**
    - The Map button's badge counts the chip choice.
    - Muted chips use `role=radio`; consider `role=button`.
    - Party highlights pruned by an automatic seat switch aren't restored when stepping out.
    - Phones show "None" off-screen when MP or MCA is active.
    - There's no contrast test for faded chips.
  - **Hover:** runs 3 `queryRenderedFeatures` calls per mousemove. Query only the focus level and
    the next one.
  - **History:**
    - The pending-pop queue isn't keyed to a path.
    - A zoom that jumps two levels leaves a duplicate entry.
    - After a reload, the app's Back button pushes an entry instead of going back.
    - The popstate gate has no listener-order guard test against an Inertia upgrade.
    - A swallowed popstate drops the query string.
  - **Outside-tap hint:** inside taps and pans don't dismiss it.
  - **Party profile:**
    - Zooming out closes the profile.
    - "Show on map" closes it on desktop.
    - The tab title drops the scope after `router.replace`.
    - A ward `?in=` isn't resolved to its constituency.
    - The vacancy wording ("Not held by X" for a vacant seat) needs fixing when the by-election
      model lands.
    - The percentage for "Total elected seats" at county scope is dominated by MCAs.
    - Add a `coalition_source_url` data column; until then only Azimio and Kenya Kwanza show.
  - **Party card:** the empty bands in square and portrait sizes.
  - **Legend:** at 320 px, windows 1100–1199 px wide lose the focused unit's clearance.
  - **Onboarding:**
    - Tips steal focus.
    - The legend fallback should use the "below" side.
    - The docked phone tip has no pointer.
    - `goto()` races on a double Next.
    - The location guard is a source-text test.
  - **Tests:**
    - Flaky `vi.waitFor` timeouts in the colourSync and partyPage tests under parallel load.
    - The no-WebGL test relies on a `__noWebGL` mock global.
  - **Ops:**
    - Production `APP_URL` should be `https://`.
    - The unused MySQL user `ke_elections` on the server should be removed.
- **Social export:**
  - A scoped deep link with `parties=other` expands against the national uncoloured set, so a
    county link can highlight a small party from outside that county. Expand it within the link's
    unit scope instead.
  - In the light theme, the faded grey is close to Other grey when Other parties is highlighted.
  - The national MCA square card drops its callouts (12 rows).
  - Story maps are smaller because of the TikTok and Reels safe zone.
  - The holder block's "Source" repeats the footer.
  - The Mathare MP square leaves empty space around a small map.
  - Unit row counts ("N wards") count only held seats. They need to become vacancy-aware with the
    by-election model.
  - The hemicycle legend sorts "Other parties" above Independent.
  - In dark tritan vision, the gap between Independent and UDA is ΔE 4.9.
  - The selected-unit outline is faint over the Independent colour.
  - `ShareViewDialog`'s restore through `applySharedView` isn't tested end to end.
- **Search:** picking the same person twice doesn't re-scroll.
- **Nominated picks:** a pick with a null party shows no message.
- **Accessibility:** the "Show surroundings" switch's hint should use `aria-describedby`.
- **Performance and cleanup:**
  - The style is built twice per focus change.
  - The search cache needs a comment.
  - `ownMove` isn't re-armed on an interrupted move.
  - Tap-drag and double-click zoom aren't centre-anchored.
  - `setPadding` only takes effect on the next camera move.
- **Labels and borders:**
  - Duplicate constituency and ward labels around zoom 10 in Nairobi.
  - Thin ward lines between same-coloured wards inside a focus.
  - A focused ward's interior is darker than a focused constituency's (the selected tint).
- **Legend:**
  - The percent denominator excludes vacant seats.
  - It floats mid-screen on phones when the sheet is low.
- **Data loading:** a failed ward load stays silent, though it degrades gracefully to the parent
  constituency.
- **Formatting:** `vp check` reports unformatted files in 44 existing paths.
