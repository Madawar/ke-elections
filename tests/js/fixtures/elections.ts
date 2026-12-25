// Made-up elections in the shape of /data/elections.json and /data/nominations.json. The parties,
// people and numbers are samples; only the places' codes are real.
import type {
    Alliance,
    ElectionsData,
    GeneralElection,
    Winner,
} from '@/lib/elections';
import type { NominationsData, Nominee } from '@/lib/nominations';
import type { SeatsData } from '@/lib/seats';

const won = (parties: string[], from = 1): Record<string, Winner> =>
    Object.fromEntries(
        parties.map((p, i) => [
            String(from + i),
            [`Sample ${p} ${from + i}`, p, 0] as Winner,
        ]),
    );
const NAMES = {
    AAA: 'Sample Party A',
    BBB: 'Sample Party B',
    CCC: 'Sample Party C',
    DDD: 'Sample Party D',
    IND: 'Independent',
};
const times = (party: string, n: number) => Array<string>(n).fill(party);
const general = (date: string, mp: string[]): GeneralElection => ({
    date,
    sources: [`https://example.org/${date}`],
    parties: NAMES,
    seats: {
        governor: won(times('AAA', 47)),
        senator: won(times('BBB', 47)),
        woman_rep: won(times('AAA', 47)),
        mp: won(mp),
        mca: {},
    },
});
const alliance = (a: Partial<Alliance> & { id: string }): Alliance => ({
    name: a.id,
    short_name: a.id,
    short_name_now: null,
    kind: 'coalition_registered',
    formed: '2013-01',
    ended: null,
    election_year: null,
    candidate: null,
    notes: null,
    source_url: 'https://example.org/alliance',
    source_ref: 'Sample register',
    members: [],
    ...a,
});
const member = (party: string, joined: string, left: string | null = null) => ({
    party,
    party_name: NAMES[party as keyof typeof NAMES],
    joined,
    left,
    how_left: null,
    notes: null,
    source_url: 'https://example.org/alliance',
});

export const ELECTIONS: ElectionsData = {
    presidential: [
        {
            date: '2017-08-08',
            source_url: 'https://example.org/2017',
            source_ref: 'Sample declaration, 2017',
            candidates: [
                {
                    name: 'Sample One',
                    party: 'AAA',
                    party_name: 'Sample Party A',
                    votes: 600,
                },
                {
                    name: 'Sample Two',
                    party: 'BBB',
                    party_name: 'Sample Party B',
                    votes: 395,
                },
                {
                    name: 'Sample Three',
                    party: 'IND',
                    party_name: 'Independent',
                    votes: 5,
                },
            ],
            votes: { '1': [100, 300, 0], '47': [500, 90, 5], '0': [0, 5, 0] },
            ballots: { '1': [800, 400, 40], '47': [1000, 595, null] },
            kenya: [2000, 1000, 100],
        },
        {
            date: '2017-10-26',
            source_url: 'https://example.org/2017-10',
            source_ref: 'Sample report, 2017',
            candidates: [
                {
                    name: 'Sample One',
                    party: 'AAA',
                    party_name: 'Sample Party A',
                    votes: 900,
                },
                {
                    name: 'Sample Two',
                    party: 'BBB',
                    party_name: 'Sample Party B',
                    votes: 100,
                },
            ],
            votes: { '47': [900, 100] },
            ballots: {},
            kenya: [2000, 1000, null],
        },
    ],
    winners: [
        general('2013-03-04', [
            ...times('AAA', 6),
            ...times('BBB', 8),
            ...times('CCC', 5),
            'IND',
        ]),
        general('2017-08-08', [...times('DDD', 11), ...times('BBB', 9)]),
    ],
    contests: [
        {
            year: 2013,
            seat: 'president',
            seats: 1,
            candidates: 8,
            independents: 0,
            women: null,
            source_url: 'https://example.org/c13',
            source_ref: 'Sample table, 2013',
        },
        {
            year: 2013,
            seat: 'mp',
            seats: 290,
            candidates: 2900,
            independents: 29,
            women: null,
            source_url: 'https://example.org/c13',
            source_ref: 'Sample table, 2013',
        },
        {
            year: 2017,
            seat: 'president',
            seats: 1,
            candidates: 4,
            independents: 1,
            women: 0,
            source_url: 'https://example.org/c17',
            source_ref: 'Sample table, 2017',
        },
        {
            year: 2017,
            seat: 'mp',
            seats: 290,
            candidates: 1450,
            independents: 726,
            women: 90,
            source_url: 'https://example.org/c17',
            source_ref: 'Sample table, 2017',
        },
    ],
    alliances: [
        alliance({
            id: 'first',
            short_name: 'First',
            kind: 'electoral_pact',
            election_year: 2013,
            ended: '2016',
            members: [member('AAA', '2013'), member('CCC', '2013')],
        }),
        alliance({
            id: 'merger',
            short_name: 'DDD',
            kind: 'merger',
            formed: '2016-09',
            election_year: 2017,
            members: [member('AAA', '2016-09'), member('CCC', '2016-09')],
        }),
        alliance({
            id: 'second',
            short_name: 'Second',
            short_name_now: 'Renamed',
            formed: '2017-01-11',
            election_year: 2017,
            members: [
                member('BBB', '2017-01-11'),
                member('DDD', '2017-02', '2018-03-01'),
            ],
        }),
        alliance({
            id: 'planned',
            short_name: 'Planned',
            kind: 'electoral_pact',
            formed: '2026-08-10',
            election_year: 2027,
            members: [member('DDD', '2026-08-10')],
        }),
    ],
    events: [
        {
            date: '2026-08-10',
            kind: 'agreement',
            title: 'Sample pact announced',
            detail: null,
            parties: ['DDD'],
            source_url: 'https://www.one.example/a',
            second_source_url: 'https://two.example/a',
        },
        {
            date: '2017-01-11',
            kind: 'formed',
            title: 'Second is formed',
            detail: 'Two parties signed.',
            parties: ['BBB', 'DDD'],
            source_url: 'https://one.example/b',
            second_source_url: null,
        },
    ],
};

export const PARTIES: SeatsData['parties'] = (
    ['BBB', 'DDD', 'IND'] as const
).map((abbrev) => ({
    abbrev,
    name: NAMES[abbrev],
    coalition_2022: null,
    colour: null,
    status: null,
    source_url: null,
    former_names: [],
}));

const nominee = (n: Partial<Nominee> & { name: string }): Nominee => ({
    seat: 'president',
    level: 'national',
    code: 0,
    party: 'BBB',
    party_name: 'Sample Party B',
    status: 'declared',
    on: '2026-06-06',
    source_ref: 'Sample Times, 7 June 2026',
    source_url: 'https://one.example/n',
    second_source_url: 'https://www.two.example/n',
    notes: null,
    ...n,
});
export const NOMINATIONS: NominationsData = {
    year: 2027,
    checked_on: '2026-12-25',
    nominations: [
        nominee({ name: 'Sample Zawadi' }),
        nominee({ name: 'Sample Abdi', party: null, party_name: null }),
        nominee({
            name: 'Sample Njeri',
            party: 'IND',
            party_name: 'Independent',
        }),
        nominee({ name: 'Sample Kamau', status: 'withdrawn' }),
        nominee({
            name: 'Sample Wafula',
            seat: 'governor',
            level: 'county',
            code: 47,
            status: 'nominated',
            second_source_url: null,
        }),
    ],
};
