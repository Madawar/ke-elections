// Fixtures for the cards made with the drawing kit: the real places, the published registers,
// census and presidential results from data/sources/, and placeholder office holders with names as
// long as the longest real one, spread over many parties so that every key is as long as it gets.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type {
    Ballots,
    CountyOutlines,
    ElectionsData,
    PresidentialElection,
} from '@/lib/elections';
import type { EndedTerm, Holder, SeatsData } from '@/lib/seats';
import type { StatsData, VoterGroups } from '@/lib/stats';
import { LONGEST_NAMES, placeholderName } from './ballotsFixtures';
import { NUMBERS_SEATS, numbersIndex } from './numbersFixtures';

export { numbersIndex as index };

const file = (path: string) =>
    readFileSync(resolve(import.meta.dirname, '../../..', path), 'utf8');
/** The rows of a CSV as objects; quoted fields may hold commas. */
function csv(path: string): Record<string, string>[] {
    const [head, ...rows] = file(path)
        .trim()
        .split(/\r?\n/)
        .map((line) =>
            [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)]
                .slice(0, -1)
                .map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"')),
        );
    return rows.map((r) =>
        Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])),
    );
}

// ---- figures -------------------------------------------------------------------------------
const sum = (a: number[], b: number[]) => a.map((n, i) => n + b[i]);
function byPlace<T extends number[]>(
    rows: Record<string, string>[],
    values: (r: Record<string, string>) => T,
) {
    const out = {
        wards: {} as Record<string, T>,
        constituencies: {} as Record<string, T>,
        counties: {} as Record<string, T>,
        kenya: null as T | null,
    };
    for (const r of rows) {
        const v = values(r);
        out.wards[r.ward_code] = v;
        const ward = numbersIndex.get('ward', Number(r.ward_code))!;
        const constituency = numbersIndex.get('constituency', ward.p!)!;
        for (const [at, code] of [
            [out.constituencies, constituency.c],
            [out.counties, constituency.p!],
        ] as const)
            at[code] = (at[code] ? sum(at[code], v) : v) as T;
        out.kenya = (out.kenya ? sum(out.kenya, v) : v) as T;
    }
    return { ...out, kenya: out.kenya! };
}
const only = (o: Record<string, number[]>) =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v[0]]));
function register(rows: Record<string, string>[]) {
    const at = byPlace(rows, (r) => [Number(r.registered_voters)]);
    return {
        as_of: rows[0].as_of,
        source_url: rows[0].source_url,
        source_ref: rows[0].source_ref,
        wards: only(at.wards),
        constituencies: only(at.constituencies),
        counties: only(at.counties),
        kenya: at.kenya[0],
    };
}
const latest = csv('data/sources/stats/registered_voters_2026_ward.csv');
const census = csv('data/sources/stats/census_2019_county.csv');
const total = (key: string) => census.reduce((n, r) => n + Number(r[key]), 0);
export const REAL_STATS: StatsData = {
    census: {
        census_date: census[0].census_date,
        source_url: census[0].source_url,
        source_ref: census[0].source_ref,
        counties: Object.fromEntries(
            census.map((r) => [
                r.county_code,
                Object.fromEntries(
                    Object.entries(r)
                        .filter(([, v]) => v !== '' && !Number.isNaN(Number(v)))
                        .map(([k, v]) => [k, Number(v)]),
                ) as never,
            ]),
        ),
        kenya: {
            population: total('population'),
            households: total('households'),
        },
    },
    voters: {
        ...register(latest),
        groups: byPlace(
            latest,
            (r) =>
                [
                    r.male_18_35,
                    r.female_18_35,
                    r.others_18_35,
                    r.male_36_plus,
                    r.female_36_plus,
                    r.others_36_plus,
                ].map(Number) as VoterGroups,
        ),
        previous: register(
            csv('data/sources/stats/registered_voters_2022_ward.csv'),
        ),
    },
};

// ---- past presidential results -----------------------------------------------------------
const turnout = csv('data/sources/elections/presidential_turnout.csv');
const place = (code: string) => (code === 'all' ? 'all' : String(Number(code)));
function presidential(): PresidentialElection[] {
    const rows = csv('data/sources/elections/presidential_county.csv');
    const dates = [...new Set(rows.map((r) => r.election_date))].sort();
    return dates.map((date) => {
        const here = rows.filter((r) => r.election_date === date);
        const candidates = here
            .filter((r) => r.county_code === 'all')
            .map((r) => ({
                name: r.candidate,
                party: r.party_abbrev,
                party_name: r.party_name_in_source,
                votes: Number(r.votes),
            }))
            .sort((a, b) => b.votes - a.votes);
        const votes: Record<string, number[]> = {};
        for (const r of here.filter((r) => r.county_code !== 'all'))
            (votes[place(r.county_code)] ??= candidates.map(() => 0))[
                candidates.findIndex((c) => c.name === r.candidate)
            ] = Number(r.votes);
        const n = (v: string | undefined) => (v ? Number(v) : null);
        const ballots = Object.fromEntries(
            turnout
                .filter((r) => r.election_date === date)
                .map((r) => [
                    place(r.county_code),
                    [
                        n(r.registered_voters),
                        n(r.valid_votes),
                        n(r.rejected_ballots ?? r.rejected_votes),
                    ] as Ballots,
                ]),
        );
        return {
            date,
            source_url: here[0].source_url,
            source_ref: here[0].source_ref,
            candidates,
            votes,
            ballots,
            kenya: ballots.all ?? null,
        };
    });
}
export const REAL_ELECTIONS: ElectionsData = {
    presidential: presidential(),
    winners: [],
    alliances: [],
    events: [],
    contests: [],
} as unknown as ElectionsData;
export const REAL_OUTLINES: CountyOutlines = JSON.parse(
    file('public/boundaries/county-outlines.json'),
);

// ---- office holders ------------------------------------------------------------------------
const PARTIES = NUMBERS_SEATS.parties.map((p) => p.abbrev).slice(0, 15);
const name = (seat: keyof typeof LONGEST_NAMES) =>
    placeholderName(...LONGEST_NAMES[seat]);
const holder = (
    seat: keyof typeof LONGEST_NAMES,
    level: Holder['level'],
    code: number,
): Holder => ({
    seat,
    level,
    code,
    name: name(seat),
    party: PARTIES[(code * 7) % PARTIES.length],
    basis: 'elected',
    started_on: '2022-08-25',
    source_url: 'https://www.iebc.or.ke/uploads/resources/sample.pdf',
});
const at = (level: 'county' | 'constituency' | 'ward') =>
    numbersIndex.all().filter((u) => u.l === level);
/** Six seats that changed hands in every county, the most one has on the live data being four. */
const ENDED: EndedTerm[] = at('county').flatMap((u) => {
    const c = numbersIndex.children('county', u.c)[0];
    const wards = numbersIndex.children('constituency', c.c);
    const term = (
        seat: keyof typeof LONGEST_NAMES,
        level: 'county' | 'constituency' | 'ward',
        code: number,
    ): EndedTerm => ({
        seat,
        level,
        code,
        name: name(seat),
        party: PARTIES[(code * 5) % PARTIES.length],
        ended_on: '2025-09-27',
        source_url: 'https://www.iebc.or.ke/uploads/resources/sample.pdf',
    });
    return [
        term('governor', 'county', u.c),
        term('senator', 'county', u.c),
        term('mp', 'constituency', c.c),
        ...wards.slice(0, 3).map((w) => term('mca', 'ward', w.c)),
    ];
});
/** Every elected seat held, each by the next party in turn. */
export const MIXED_SEATS: SeatsData = {
    ...NUMBERS_SEATS,
    holders: [
        ...at('county').flatMap((u) => [
            holder('governor', 'county', u.c),
            holder('senator', 'county', u.c),
            holder('woman_rep', 'county', u.c),
        ]),
        ...at('constituency').map((u) => holder('mp', 'constituency', u.c)),
        ...at('ward').map((u) => holder('mca', 'ward', u.c)),
        ...NUMBERS_SEATS.holders.filter((h) => h.level === 'national'),
    ],
    ended: ENDED,
};
