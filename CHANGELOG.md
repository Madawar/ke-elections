# Changelog

## 0.9.0, 28 December 2026

### Timeline, from one election to the next
- **A fourth page in Elections:** everything on record since the 2022 general election, in the order it
  happened: what courts, the parties' tribunal and the Registrar decided; seats that fell vacant and the
  by-elections that filled them; parties and alliances formed, renamed, joined and left; who has said they
  will stand; and IEBC's dates up to 10 August 2027. Each entry names its source and leads to the place,
  the party or the page that has more.
- **The five years as a chart:** a row for each kind and a bar for each month, with today marked. Press a
  month or a year to go to it. Kinds are told apart by a shape, never by a party's or a seat's colour.
- **Coming up, and not decided yet:** the list opens with what is still to come, soonest first and with the
  days left, then the disputes that a court or the tribunal has not decided.
- **Why a seat fell vacant:** the holder died, joined the Cabinet, won another seat, resigned, was removed,
  or a court cancelled the election. It is recorded for 16 seats, each with the report that says so
  (`end_reason` in the holders files, `docs/data-import.md`).
- **What it does not have:** it shows only what the records hold. Election petitions other than the 2022
  presidential one and Magarini's are not researched yet.
- Going to a dispute from a party's page could push the whole screen up on a phone, leaving a gap under the
  tabs. Only the list moves now.

### Sharing, one screen for every picture
- **Picture first:** "Share a picture" opens one screen everywhere, with the picture large and a row of the
  others for the same place. A swipe goes to the next. Each shape says where it belongs: chats, feeds,
  status or X. The headline and the text to post are under "Change the words".
- **A county in four pictures:** its seats, its leaders, its MPs and its MCAs are made in one go, to post as
  a set people swipe through.
- **New pictures of places:** two counties or constituencies side by side, with any other place picked from
  a list; every county drawn the same size; the voters and people maps; who sits in Parliament; and what
  has changed since 2022, with "was" and "now" for every seat.
- **New pictures of elections:** each presidential result since 2013, for Kenya or a county, with every
  candidate and what the court decided; and who says they are standing in 2027, by first name.
- **New pictures of the Handbook:** the key dates, the six ballot papers, and the steps at the polling station.
- **Links with a picture:** a link to a county, constituency, ward or party shows who represents it, or the
  seats it holds, in WhatsApp, Facebook and X. The server draws it, and needs PHP's GD with FreeType; without
  that, links show the site's own picture as before.
- **The table as a file:** "Download" saves the full table for a spreadsheet, as it is filtered and sorted,
  with IEBC codes, sources and dates.
- The footer of some cards with long source lines ran past the bottom edge. It now fits.

## 0.8.0, 26 December 2026

### Voters, out in the open
- **Leaders or Voters:** a switch above the map goes between who holds each seat and how many voters each
  place has: all voters, young voters, the change since 2022, and the population. These were hidden in
  the map settings under "Colour by numbers", which is gone. Each side comes back as it was left.
- **The full table:** the box that explains the map now opens a table of every place behind it. Press a
  heading to sort, search or filter it, change between counties, constituencies and wards, and press a
  place to see it on the map. It fills a phone's screen, with the names kept in view as the figures
  scroll sideways.

### Filtering, for a thumb
- **Places:** one row of buttons says what the list is narrowed to. Each opens a full list of choices from
  the bottom of the phone, with a count beside every party. More than one party can be picked, vacant seats
  can be found, and any constituency is found by typing. The list itself starts far higher up.
- **On the map:** a phone shows the parties in a strip under the map, to press as filters with the map
  still in view. The open box used to cover the map it explains.
- The phone's Back gesture closes a list or the table first, where the browser allows it.

### Plain words
- Every number view says in one line what it counts and what a darker colour or a bigger circle means:
  "40% means 40 out of every 100 voters. Darker means more young voters." The rest of the note is the source.
- Steps read "34% to 37.9%" and "Fewer than 220,000". "Interim" is now "not final", and a register that
  "grew by 15.0%" is now a number of voters that "went up by 15.0%".

### Kept copies
- Copies of the IEBC documents the app is built on are kept in `data/sources/iebc/`, with a list of where each
  came from and its checksum. Files that print people's ID numbers or private contacts are left out.

## 0.7.0, 26 December 2026

### A record of every party
- A party's page now says who leads it (leader, deputies, chair, secretary general, treasurer), who it
  has for president in 2027 and with which running mate, and what it did at the elections of 2013, 2017
  and 2022. An office nobody has confirmed is left out, and one the party has not confirmed yet says so.
- **Disputes, step by step:** nine of them, from the name Linda Mwananchi and who leads what in Linda
  Mwananchi Movement and The Mwananchi Party to ODM's secretary general and ANC's merger into UDA. Each
  gives the question, every side in its own words, the dated steps and what nobody has decided, each
  with its source. The same record is on the page of every party in it.
- Parties of past elections (TNA, URP, UDF and others) have a page too, and an old abbreviation leads to
  the party's page of today. Muungano Party is The Mwananchi Party since 10 September 2026.
- Running mates are shown beside the candidates of past elections and, where one has been named, of 2027.
- Party names in the app are links, and Back returns to the page you were reading.

### What changes on the ground
- **Vacant seats** are shown as vacant, with since when, the day of the by-election and the notice: on
  the place's page, in Places, in the legend and on share cards. Migwani ward in Kitui has had no MCA
  since 6 August 2026 and votes on 12 January 2027. After that day the app says the result is not
  recorded yet, rather than announcing a vote that is over.
- **Handbook:** the day voter registration stops (13 May 2027, as IEBC plans it), where to register in the
  mass registration from 11 January, moving your vote to another place by 12 May, IEBC's other dates
  for checking your details, and the Malindi High Court ruling on the election date.
- **`php artisan watch:sources`** looks at the lists of IEBC, the Registrar of Political Parties and
  Parliament every Monday and reports what is new. It imports and publishes nothing: a person reads the
  document and updates the data. With `WATCH_MAIL_TO` set, the report is mailed.
- Senators, woman representatives and MPs were checked against Parliament's lists and the by-election
  notices, and governors against the Council of Governors' list and news reports: all 431 are right.

### The map
- Registered voters are drawn as circles, sized by the number of voters, for counties, constituencies or
  wards. Colouring by a seat can size its circles by voters too.

## 0.6.0, 25 December 2026

### Elections, a fifth section
- **2027:** the days left, the next key dates, and who is standing on each of a place's six ballot
  papers. A name is there only with proof, and says how far it has got: declared, chosen by a
  party, cleared by IEBC, elected. It opens with 12 people who have declared for president.
- **Past votes:** the presidential elections of 2013, August 2017, October 2017 and 2022, in Kenya and
  in every county: every candidate's share, a small map for each, turnout, and what the Supreme Court
  decided. For the other seats, who won each one in 2013, 2017 and 2022, and a drawing that follows
  the seats from party to party.
- **Alliances:** which parties stood together at each election and today, with a line following every
  party. Pick one to read its story, then every agreement and dated event with its source.
- **How nominations went before:** candidates per seat, those who stood without a party, primaries
  and disputes, from IEBC's reports.
- Candidates and parties are drawn alike throughout, in order of votes, seats or name.

### Sources and deploys
- **A Sources page** lists every dataset in the app with its publisher, its date and its documents, and
  every figure links to its own.
- **A deploy loads its own data:** `php artisan migrate` now imports every data file that is new or has
  changed.

### Elsewhere
- A place's panel links to how it voted before, and its parent places are links.
- The voters card in story size: a group's name is no longer smaller than the count under it.

## 0.5.0, 22 December 2026

### Four sections
- **Map, Places, Numbers and Handbook** are a bar along the bottom of a phone, and a row at the top
  of the side panel on a wide screen. Each has its own address (`?view=numbers`), and the phone's
  back gesture leaves it for the map.
- **Places** replaces the list: every county, constituency or ward, narrowed by name or code, by
  county and constituency, and by the party that holds the seat, in order of any figure.
- **Numbers** draws the register and the census for wherever the map is: the voters as 100 people,
  the places inside ranked, how the place compares with every other of its kind, one square
  kilometre dot by dot, and the average home. The 100 voters are a share card too.
- **Handbook** has the key dates to 10 August 2027, the six ballot papers, and what happens before,
  on and after election day, each part with its sources. The "About" page is at the end of it.

### Data
- **KNBS 2019 census for every county:** people by sex, households, average household size, land area
  and people per square kilometre. KNBS publishes no figures by constituency or ward.
- **IEBC's 2022 register** for every ward, adding up to its constituency, county and national totals.
- **IEBC's register of 8 December 2026** for every ward, by sex and age band, beside the 2022 one:
  25,425,975 voters in wards, 15.0% more than in 2022. It is an interim register.
- **New map colourings:** population, registered voters, the change in voters since 2022, and the
  share of voters aged 18 to 35.

### Scrolling and zooming
- **The sheet on a phone** can be read at half height (its content did not scroll there before),
  moves with the finger from anywhere on it, goes where it is flicked, and finds each place where
  it was left scrolled.
- **Zooming** stays under the fingers or the pointer. Zooming back out until the whole
  place fits puts it in the middle.

### Offline
- **One visit is enough:** the map, every place, its leaders and figures, and the handbook then open
  with no connection, including places never opened before.
- **Install** from the Handbook, with shortcuts to the sections from the app's icon.

## 0.4.0, 27 November 2026

### Four new share cards
- **By the numbers:** the 1,881 elected seats below the President, seat by seat, with the three
  parties that hold the most of each and a thin bar of all of them. Square and story.
- **Kenya, five ways:** the same map five times, once for each seat, with one key of party
  colours in order of seats held across all five. Square and story.
- **Top 10 counties:** where one party, or the independents, hold the most MP or MCA seats, as a
  ranked bar chart with a small map of those counties. Its headline is fixed, so it stays
  neutral. Ties are listed by IEBC county code, and the card says so. Square and story.
- **Who represents this ward:** five ballot papers for one ward, Governor, Senator, Woman Rep,
  MP and MCA, each with the holder's name, party and when they took the seat, and small maps
  that place the ward in its constituency and county. Portrait and story. It replaces the ward's
  "Leaders of" card.

### Where to find them
- **All of Kenya, any seat view:** "Share this view" now has a "Card" choice with "This view",
  "Five seats" and "By the numbers". The "County seats" view offers the last two.
- **Top 10 counties:** shown in that choice on the MP or MCA view when exactly one party, or the
  independents, is highlighted, and next to the party card on a party's profile.
- **A ward:** "Share leaders" opens "Who represents", and "Share this view" lists both cards.
- **Sizes:** each card lists only the sizes it comes in, and the size you last picked is kept
  for the cards that have it.

### Fixes
- **Long ward names in headlines:** a name such as Shinoyi-Shikomari-Esumeyia now breaks after
  a hyphen instead of being cut short.
- **Share dialog:** switching card or colours while a map is still drawing no longer shows
  another card's map in the preview, and closing the dialog stops the drawing.
- **"By the numbers" credits** only the gazette notice its counts come from, as it has no map.

## 0.3.0, 27 November 2026

### Who represents a place
- **"Who represents" in the panel:** a ward lists its MCA, its MP, then the county's Governor,
  Senator and Woman Rep; a constituency starts at its MP; a county shows its three. Seats held
  above the place say where, such as "Nairobi City, county-wide".
- **MCAs of a constituency:** one line of party counts that opens the list of wards. A name takes
  you to its ward, and each one links to its source.
- **"Leaders here" in the legend:** the same people, at the top of the legend box. It follows the
  place you are looking at and folds to one line. A name points at that person in the panel.
- **No approved holder:** the seat keeps its row and says "No approved data yet".

### County seats
- **A seventh chip, "County seats":** every county is striped by the parties of its Governor,
  Senator and Woman Rep, always in that order. One party for all three gives a solid fill.
- **Its legend** counts the county seats each party holds across all three, and tapping a party
  fades the other parties' stripes.

### MPs and MCAs together
- **MP outlines:** in the MCA view each constituency is outlined in its MP's party colour, over the
  ward colours, with "MP: ODM" under the constituency's name.
- **Two lists in the legend:** "MPs (outline)" and "MCAs (fill)", each with its own counts and its
  own highlight.
- **"Show MPs as outlines"** in Map settings turns the outlines off.
- **MCA names on the map:** the selected ward's label names its MCA, and so does the tooltip of a
  ward under the pointer.

### Sharing
- **Leaders cards:** "County leaders in <county>" with the striped map, and "Leaders of <place>"
  for a constituency or a ward, in all four sizes. Use "Share leaders" in the panel, or the "Card"
  choice in the share dialog.
- **Leaders on MCA cards:** a county's or constituency's MCA card names the Governor, Senator and
  Woman Rep, and a constituency's starts with its MP. A county's card counts its MPs by party.
- **Bigger maps:** about a quarter bigger on MCA cards for a county or a constituency and about
  15% on the other "Share this view" cards, where the card has the room. Long lists shorten to
  "and N more". A small urban constituency now fills its space on the card.

### Fixes
- **Seat chips at 1280 to 1535px wide:** they sit under the search bar, so none scrolls out of
  view.
- **Legend:** it no longer runs under the chips and the Back button, and its source line names
  every source behind what the box shows.

## 0.2.0, 27 November 2026

### Map controls
- **Seat chips:** None, Governor, Senator, Woman Rep, MP and MCA sit on the map, under the search
  bar on phones and beside it on desktop.
- **Seat view follows the level:**
  - Inside a constituency the map switches to MCA, so its wards are coloured.
  - The county-wide seats (Governor, Senator, Woman Rep) show as "County-wide", and tapping one
    takes you back to the county.
- **One tap per level:** each tap goes one level deeper, from county to constituency to ward,
  whatever the zoom.
- **Back:**
  - A Back button that names where it goes.
  - The browser and phone back gesture step out one level. Back from all of Kenya leaves the site.
- **Outside taps:**
  - A tap outside the selected area does nothing, and a short hint offers "Back" or "Show
    surroundings".
  - With surroundings shown, a tap picks the neighbouring area.

### Parties
- **Party profiles:** open one from the legend, a seat or search. It shows the Governor, Senator,
  Woman Rep, MP and MCA seats held, for all of Kenya or for the county or constituency you are in.
  Each seat has a "Show on map" button.
- **Party card:** a shareable card in four sizes. Each party has its own link, such as `/party/uda`.

### Help
- **First-visit tour:** six steps covering search, tapping the map, seat chips, the legend, your
  location and sharing.
- **One-time tips** at the moment they help.
- **"How to use this map"** in About.

### Fixes
- **Bottom sheet:** the List, About and Done buttons in its header now respond to taps on phones,
  and a click on its handle resizes the sheet.
- **Saved seat view:** your choice is only remembered when you make it yourself.

## 0.1.1, 27 November 2026

- **Fix:** the map stayed blank on servers that send `.mjs` files with the wrong type. MapLibre's
  worker is now built as a `.js` file.

## 0.1.0, 27 November 2026

The first public release of Kenya Electoral Map: a neutral, phone-first map of Kenya's 47 counties,
290 constituencies and 1,450 wards, with the people who hold each elected seat now.

### Map
- **Boundaries:** IEBC 2012 delimitation, with codes from Kenya Gazette Notice 13771 (2026).
  Thirteen ward polygons come from the American Red Cross (HDX). Former provinces and towns from
  OpenStreetMap are also shown.
- **Colour views:** the map can be coloured by Governor, Senator, Woman Rep, MP or MCA, using the
  IEBC ballot colours for each seat. Borders stay readable in every colour view.
- **Focus mode:** selecting a county, constituency or ward shows only that area, with an option to
  show the surroundings. Zooming out steps up one level at a time.
- **Search:** find a place or a politician by name.
- **Legend:** bar charts with percentages for the selected area, and a party highlight that can
  pick several parties at once.

### Data
- **Office holders:** everyone elected in 2022, updated for by-elections and other changes since,
  up to 16 July 2026. Each holder carries their source: IEBC gazette notices and parliament.go.ke,
  with news reports where those are cited.
- **Independents:** shown as their own group everywhere.

### Sharing
- **Share this view:** images in square, portrait, story and X sizes, each with a caption, the
  source, the "as of" date and a link back to the same view.

### Installing
- **Phone app:** the site installs as an app on phones, and the boundary files are cached for
  offline use.
