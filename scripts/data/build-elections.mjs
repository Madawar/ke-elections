// Make the app's election files (data/sources/elections/) from the research in docs/research/.
//
//   node scripts/data/build-elections.mjs
//
// The research files keep every row as its document prints it, with what is doubtful about it. The
// app's files keep only what can be shown: names written one way in every election, one party name
// and abbreviation per candidate, and the declared national total (county_code "all") beside the
// county rows, because the two do not always add up and the declared total is the official one.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../../..');
const research = (f) => resolve(root, 'docs/research', f);

/** RFC 4180, with quoted fields. */
function readCsv(path) {
    const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [''];
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"' && text[i + 1] === '"') row[row.length - 1] += text[++i];
            else if (c === '"') quoted = false;
            else row[row.length - 1] += c;
        } else if (c === '"') quoted = true;
        else if (c === ',') row.push('');
        else if (c === '\n') {
            rows.push(row);
            row = [''];
        } else if (c !== '\r') row[row.length - 1] += c;
    }
    if (row.length > 1 || row[0]) rows.push(row);
    const [header, ...body] = rows;
    return body.map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
}
const cell = (v) => (/[",\n]/.test(String(v ?? '')) ? `"${String(v).replaceAll('"', '""')}"` : String(v ?? ''));
function writeCsv(file, header, rows) {
    const path = resolve(root, 'data/sources/elections', file);
    writeFileSync(path, `${[header, ...rows.map((r) => header.map((h) => cell(r[h])))].map((r) => r.join(',')).join('\n')}\n`);
    console.log(`${file}: ${rows.length} rows`);
}

// ---- presidential votes -------------------------------------------------------------------

// Each candidate as the document prints them, the name used here, and their party at that
// election. 2013: the EU observers' final report (section on registration of candidates); 2017:
// IEBC Data Report, tables 2 and 3; 2022: Gazette Notice 7995.
const CANDIDATES = {
    '2013-03-04': {
        'MOHAMED ABDUBA DIDA': ['Mohamed Abduba Dida', 'ARC', 'Alliance for Real Change'],
        'MARTHA WANGARI KARUA': ['Martha Karua', 'NARC-K', 'National Rainbow Coalition – Kenya'],
        'PETER KENNETH': ['Peter Kenneth', 'KNC', 'Kenya National Congress'],
        'UHURU KENYATTA': ['Uhuru Kenyatta', 'TNA', 'The National Alliance'],
        'JAMES LEGILISHO KIYIAPI': ['James Legilisho Kiyiapi', 'RBK', 'Restore and Build Kenya'],
        'MUSALIA MUDAVADI': ['Musalia Mudavadi', 'UDF', 'United Democratic Forum Party'],
        'PAUL KIBUGI MUITE': ['Paul Kibugi Muite', 'SAFINA', 'Safina Party'],
        'RAILA ODINGA': ['Raila Odinga', 'ODM', 'Orange Democratic Movement'],
    },
    2017: {
        'JOHN EKURU LONGOGGY AUKOT': ['Ekuru Aukot', 'TAK', 'Thirdway Alliance Kenya'],
        'MOHAMED ABDUBA DIDA': ['Mohamed Abduba Dida', 'ARC', 'Alliance for Real Change'],
        'SHAKHALAGA KHWA JIRONGO': ['Shakhalaga Khwa Jirongo', 'UDP', 'United Democratic Party'],
        'JAPHETH KAVINGA KALUYU': ['Japheth Kavinga Kaluyu', 'IND', 'Independent'],
        'UHURU KENYATTA': ['Uhuru Kenyatta', 'JP', 'Jubilee Party'],
        'MICHAEL WAINAINA MWAURA': ['Michael Wainaina Mwaura', 'IND', 'Independent'],
        'JOSEPH WILLIAM NTHIGA NYAGAH': ['Joseph Nyagah', 'IND', 'Independent'],
        'RAILA ODINGA': ['Raila Odinga', 'ODM', 'Orange Democratic Movement'],
    },
    '2022-08-09': {
        'ODINGA RAILA': ['Raila Odinga', 'AZIMIO', 'Azimio la Umoja One Kenya Coalition Party'],
        'RUTO WILLIAM SAMOEI': ['William Ruto', 'UDA', 'United Democratic Alliance'],
        'WAIHIGA DAVID MWAURE': ['David Mwaure Waihiga', 'AGANO', 'Agano Party'],
        'WAJACKOYAH GEORGE LUCHIRI': ['George Luchiri Wajackoyah', 'RPK', 'Roots Party of Kenya'],
    },
};
const REF = {
    '2013-03-04': 'IEBC, 2013 general election data, section 6',
    '2017-08-08': 'IEBC, declaration of the presidential results, 11 August 2017',
    '2017-10-26': 'IEBC, data report of the 2017 elections, section 5.2',
    '2022-08-09': 'IEBC, declaration of the presidential results, 15 August 2022',
};
const candidate = (r) => {
    const of = CANDIDATES[r.election_date] ?? CANDIDATES[r.election_date.slice(0, 4)];
    const found = of?.[r.candidate];
    if (!found) throw new Error(`${r.election_date}: no name for ${r.candidate}`);
    return { candidate: found[0], party_abbrev: found[1], party_name_in_source: found[2] };
};

const national = readCsv(research('past-results/presidential_national.csv'));
const counties = readCsv(research('past-results/presidential_county.csv'));
writeCsv(
    'presidential_county.csv',
    ['election_date', 'county_code', 'county_name_in_source', 'candidate', 'party_abbrev', 'party_name_in_source', 'votes', 'source_url', 'source_ref'],
    [
        ...national.map((r) => ({ ...r, county_code: 'all', county_name_in_source: 'Kenya, as declared' })),
        // A dash in the document (two candidates, abroad, August 2017): no votes recorded there.
        ...counties.map((r) => ({ ...r, votes: r.votes === '' ? '0' : r.votes })),
    ].map((r) => ({ ...r, ...candidate(r), source_ref: REF[r.election_date] })),
);

const declared = new Map(national.map((r) => [r.election_date, r]));
writeCsv(
    'presidential_turnout.csv',
    ['election_date', 'county_code', 'registered', 'valid_votes', 'rejected', 'source_url', 'source_ref'],
    [
        ...[...declared.values()].map((r) => ({
            ...r,
            county_code: 'all',
            registered: r.total_registered,
            valid_votes: r.total_valid_votes,
            rejected: r.total_rejected,
        })),
        ...readCsv(research('past-results/turnout_county.csv')),
    ].map((r) => ({ ...r, source_ref: REF[r.election_date] })),
);

// ---- who won each seat --------------------------------------------------------------------

// A general election's file holds everyone it elected: a poll put off for a few weeks (2017: a
// candidate had died) belongs to it, and the note says when it was held.
const GENERAL = { 2013: '2013-03-04', 2017: '2017-08-08' };
{
    const winners = [2013, 2017].flatMap((year) =>
        // Only winners an official declaration settles: a few ward results that IEBC's own documents
        // disagree on, or never gazetted, are left out, and the app says it has no record of them.
        readCsv(research(`past-seats/winners_${year}.csv`)).filter((r) => r.confidence === 'high').map((r) => ({
            ...r,
            election_date: GENERAL[year],
            // "independent", "INDEPENDENT CANDIDATE", …: the source's own ways to say it.
            party_name_in_source: r.party_abbrev === 'IND' ? 'Independent' : r.party_name_in_source,
            source_ref: r.source_ref.split(';')[0],
            notes: [
                r.election_date === GENERAL[year] ? '' : 'The poll was postponed to 7 November 2017.',
                ...(r.notes.match(/by-election held \d+ \w+ \d{4}/) ?? []).map((n) => `A ${n.replace(' held', ' followed on')}.`),
            ].filter(Boolean).join(' '),
        })),
    );
    // One spelling of each party's name.
    const names = new Map([
        ...readCsv(resolve(root, 'data/sources/parties.csv')).map((p) => [p.abbrev, p.name]),
        ...readCsv(research('past-seats/parties_past.csv')).map((p) => [p.abbrev, p.name]),
        // Renamed since: the name it stood under then.
        ['NARC-K', 'National Rainbow Coalition – Kenya'],
        ['WDM-K', 'Wiper Democratic Movement – Kenya'],
        ['MP', 'Muungano Party'],
        ['IND', 'Independent'],
    ]);
    for (const w of winners) {
        const name = names.get(w.party_abbrev);
        if (!name) throw new Error(`No name for the party ${w.party_abbrev}`);
        w.party_name_in_source = name;
    }
    writeCsv(
        'past_winners.csv',
        ['election_date', 'seat', 'unit_level', 'unit_code', 'unit_name_in_source', 'winner_name', 'party_abbrev', 'party_name_in_source', 'source_url', 'source_ref', 'notes'],
        winners,
    );
}

// ---- how many stood ------------------------------------------------------------------------
// Everyone IEBC cleared, party candidates and independents, by kind of seat.
writeCsv(
    'candidate_counts.csv',
    ['election_year', 'seat', 'seats', 'candidates', 'independents', 'women', 'source_url', 'source_ref', 'notes'],
    readCsv(research('nominations/candidates_per_seat.csv')).map((r) => ({
        ...r,
        source_ref:
            {
                2013: 'IEBC, Annual Report 2012–2013, table 7',
                2017: 'IEBC, Post-Election Evaluation Report 2017, table 5, and Data Report 2017, table 1',
                2022: 'IEBC, Post-Election Evaluation Report 2022, tables 20 and 25',
            }[r.election_year],
        notes: r.verified === 'yes' ? '' : 'IEBC’s own tables differ by a few candidates.',
    })),
);

// ---- alliances ----------------------------------------------------------------------------

/** "2016-09" with precision "month" → "2016-09-01": the files hold whole dates and how far to trust them. */
const wholeDates = (row) => {
    for (const f of ['formed_on', 'ended_on', 'joined_on', 'left_on', 'date'])
        if (row[f]) row[f] = (row[f] + '-01-01').slice(0, 10);
    return row;
};
/** Abbreviations as the results spell them. */
// The Equitable Party (TEP) is the Linda Mwananchi Movement since 4 December 2026, and Muungano
// Party (MP) is The Mwananchi Party since 10 September 2026.
const ABBREV = { 'New FORD-K': 'NFK', 'FORD-People': 'FORD-P', TEP: 'LMM', MP: 'TMP' };

// What each alliance on the page is, in our words. An agreement known from one newsroom only, or
// that the Registrar turned down, is left to the research notes. `kind` is overridden where the
// research could not confirm that the 2013 agreements were registered.
const IFES = {
    source_url: 'https://www.electionguide.org/elections/id/540',
    source_ref: 'IFES Election Guide, Kenya, March 2013',
};
const CITIZEN_2016 = {
    source_url: 'https://citizen.digital/article/jubilee-party-officially-unveiled-ahead-of-2017-polls-n228904',
    source_ref: 'Citizen Digital, 10 September 2016, and The Star, 9 September 2016',
};
const REGISTRATION_2013 = 'Named as an alliance by the EU observers. When it was registered was not confirmed.';
const ALLIANCES = {
    'pnu-2007': { notes: 'Founded in August 2007 for Mwai Kibaki’s re-election, both as a party and as an alliance of others. When the alliance ended was not confirmed.' },
    'grand-coalition-2008': {
        name: 'Coalition government of 2008',
        short_name: 'Coalition government',
        notes: 'The agreement that ended the crisis after the 2007 election. It created the office of Prime Minister.',
    },
    'jubilee-2013': { kind: 'electoral_pact', notes: `${REGISTRATION_2013} Its parties merged into the Jubilee Party in 2016.` },
    'cord-2013': { kind: 'electoral_pact', name: 'Coalition for Reforms and Democracy', notes: `${REGISTRATION_2013} Its parties went on into NASA.` },
    'amani-2013': { kind: 'electoral_pact', notes: REGISTRATION_2013 },
    'eagle-2013': { kind: 'electoral_pact', notes: REGISTRATION_2013 },
    'jubilee-party-2016': {
        name: 'Merger into the Jubilee Party',
        notes: 'The Star reported that eleven parties dissolved into it on 8 September 2016. Listed here are those that Citizen Digital also names; The Star adds Ford People, UDF, New Ford Kenya and United Party of Kenya.',
    },
    'nasa-2017': { notes: 'Announced in October 2016 and launched on 11 January 2017. The Registrar’s letter saying it was dissolved is dated 26 August 2021.' },
    'azimio-2022': {
        name: 'Azimio la Umoja One Kenya, now The Ukombozi Alliance',
        short_name: 'Azimio',
        short_name_now: 'Ukombozi',
        notes: 'A party made up of parties, registered with 26. It changed its name to The Ukombozi Alliance in December 2026; it is the same registration. The coalition says that the Democratic Party, Devolution Empowerment Party, Liberal Democratic Party, Farmers Party and Kenya Moja Movement are now in it too. The Registrar has not published that, so they are not listed here.',
    },
    'kenya-kwanza-2022': { short_name: 'Kenya Kwanza', notes: 'Registered with 11 parties before the 2022 election; four more joined on 5 September 2022.' },
    'tdc-2022': { short_name: 'Taifa Democratic', notes: 'Formed after the 2022 election.' },
    'uda-anc-2025': {
        name: 'Dissolution of ANC into UDA',
        notes: 'The Registrar gazetted the dissolution of ANC in March 2025. On 22 January 2026 the High Court declared it unlawful, and ANC is on the register. Whether it was a merger is disputed: ANC’s leader called it one, and a UDA leader said there was none.',
    },
    'uda-odm-2025': {
        name: 'Framework agreement between Kenya Kwanza and ODM',
        short_name: 'UDA and ODM, 2025',
        notes: 'An agreement to work together, signed on 7 March 2025. It is not a coalition registered with the Registrar.',
    },
    'uda-odm-2027': {
        name: 'Coalition announced by Kenya Kwanza and ODM',
        short_name: 'Kenya Kwanza and ODM',
        // Newsrooms name one; no party resolution or deposited agreement does.
        presidential_candidate: '',
        notes: 'Announced on 10 August 2026. No signed agreement had been deposited with the Registrar by 25 December 2026; the last day for one is 9 May 2027.',
    },
};
const alliances = readCsv(research('alliances/alliances.csv')).filter((a) => a.id in ALLIANCES);
writeCsv(
    'alliances.csv',
    ['id', 'name', 'short_name', 'short_name_now', 'kind', 'formed_on', 'formed_on_precision', 'ended_on', 'ended_on_precision', 'election_year', 'presidential_candidate', 'source_url', 'source_ref', 'notes'],
    alliances.map((a) => wholeDates({ ...a, ...ALLIANCES[a.id] })),
);

// Members: those the research marks verified, and the ones settled since, with their document.
const MERGED = 'Dissolved to form the Jubilee Party';
const SETTLED = {
    'cord-2013 FORD-K': { ...IFES, notes: 'Named as the Forum for the Restoration of Democracy (FORD).' },
    'jubilee-party-2016 TNA': { ...CITIZEN_2016, notes: MERGED },
    'jubilee-party-2016 URP': { ...CITIZEN_2016, notes: MERGED },
    'jubilee-party-2016 APK': { ...CITIZEN_2016, party_name: 'Alliance Party of Kenya', notes: MERGED },
    'jubilee-party-2016 JAP': { ...CITIZEN_2016, party_name: 'Jubilee Alliance Party', notes: MERGED },
    'jubilee-party-2016 RC': { ...CITIZEN_2016, party_name: 'Republican Congress Party of Kenya', notes: MERGED },
    'jubilee-party-2016 TIP': { ...CITIZEN_2016, party_name: 'The Independent Party', notes: MERGED },
    'jubilee-party-2016 GNU': { ...CITIZEN_2016, party_name: 'Grand National Union', notes: MERGED },
    'kenya-kwanza-2022 DP': { how_left: 'gave notice on 7 March 2025; the Registrar has not published that the exit is complete', notes: '' },
    'nasa-2017 CCM': { joined_on: '2017', joined_on_precision: 'year', notes: 'Named in the Registrar’s letter of 2021 as a party to the agreement; when it joined was not confirmed.' },
};
const members = readCsv(research('alliances/memberships.csv'))
    .filter((m) => m.alliance_id in ALLIANCES)
    .filter((m) => m.verified === 'yes' || `${m.alliance_id} ${m.party_abbrev}` in SETTLED)
    .map((m) => ({ ...m, notes: '', ...SETTLED[`${m.alliance_id} ${m.party_abbrev}`] }));
members.push({
    alliance_id: 'jubilee-2013', party_abbrev: 'NARC', party_name: 'National Rainbow Coalition',
    joined_on: '2013-01', joined_on_precision: 'month', left_on: '', left_on_precision: '', how_left: '', notes: '', ...IFES,
});
writeCsv(
    'alliance_members.csv',
    ['alliance_id', 'party_abbrev', 'party_name', 'joined_on', 'joined_on_precision', 'left_on', 'left_on_precision', 'how_left', 'source_url', 'source_ref', 'notes'],
    members.map((m) => wholeDates({ ...m, party_abbrev: ABBREV[m.party_abbrev] ?? m.party_abbrev })),
);

// Events: verified ones only, in plain words where the research quotes at length.
const EVENTS = JSON.parse(readFileSync(research('alliances/event_wording.json'), 'utf8'));
const events = readCsv(research('alliances/events.csv')).filter((e) => e.verified === 'yes' && EVENTS[`${e.date} ${e.title}`] !== null);
const unknown = Object.keys(EVENTS).filter((k) => !events.some((e) => `${e.date} ${e.title}` === k) && EVENTS[k] !== null);
if (unknown.length) throw new Error(`No such event: ${unknown.join('; ')}`);
writeCsv(
    'alliance_events.csv',
    ['date', 'date_precision', 'title', 'detail', 'parties', 'kind', 'source_url', 'second_source_url'],
    events.map((e) =>
        wholeDates({
            ...e,
            ...EVENTS[`${e.date} ${e.title}`],
            parties: e.parties.split(';').map((p) => ABBREV[p] ?? p).join(';'),
        }),
    ),
);
