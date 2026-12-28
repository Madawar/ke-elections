// A small, made-up record for the timeline's tests: sample people and sample parties (SPA, SPB),
// in real places, with dates chosen to sit on either side of TODAY. Nobody here is a real holder.
import type { ElectionsData } from '@/lib/elections';
import { EMPTY_ELECTIONS } from '@/lib/elections';
import type { NominationsData } from '@/lib/nominations';
import type { PartyRecords } from '@/lib/partyRecord';
import { EMPTY_SEATS, type SeatsData } from '@/lib/seats';
import { type Unit, UnitIndex } from '@/lib/units';

export const TODAY = '2026-12-28';

const unit = (l: Unit['l'], c: number, n: string, p: number | null): Unit => ({
    l,
    c,
    n,
    p,
    b: [0, 0, 1, 1],
});
export const index = UnitIndex.fromRows([
    unit('county', 12, 'Meru', 5),
    unit('county', 3, 'Kilifi', 1),
    unit('constituency', 17, 'Magarini', 3),
    unit('constituency', 40, 'Banissa', 9),
    unit('ward', 338, 'Migwani', 71),
    unit('ward', 94, 'Sample Ward', 17),
]);

const gazette = (n: number) =>
    `https://www.iebc.or.ke/uploads/resources/${n}.pdf`;
export const seats: SeatsData = {
    ...EMPTY_SEATS,
    parties: [
        {
            abbrev: 'SPA',
            name: 'Sample Party A',
            coalition_2022: null,
            colour: null,
        },
        {
            abbrev: 'SPB',
            name: 'Sample Party B',
            coalition_2022: null,
            colour: null,
        },
    ],
    holders: [
        // Elected in 2022 and still there: not an event.
        {
            seat: 'mp',
            level: 'constituency',
            code: 40,
            name: 'Sample Sitting',
            party: 'SPA',
            basis: 'elected',
            started_on: '2022-08-09',
            source_url: gazette(1),
        },
        // One day, three by-elections.
        {
            seat: 'mca',
            level: 'ward',
            code: 94,
            name: 'Sample Ward Winner',
            party: 'SPB',
            basis: 'by_election',
            started_on: '2025-11-27',
            source_url: gazette(2),
        },
        {
            seat: 'mp',
            level: 'constituency',
            code: 17,
            name: 'Sample Seat Winner',
            party: 'SPA',
            basis: 'by_election',
            started_on: '2025-11-27',
            source_url: gazette(2),
        },
        {
            seat: 'senator',
            level: 'county',
            code: 3,
            name: 'Sample Senate Winner',
            party: null,
            basis: 'by_election',
            started_on: '2025-11-27',
            source_url: gazette(2),
        },
        // A deputy who took over.
        {
            seat: 'governor',
            level: 'county',
            code: 12,
            name: 'Sample Deputy',
            party: 'SPA',
            basis: 'succession',
            started_on: '2025-03-17',
            source_url: 'https://news.example/sworn-in',
        },
        // Not an elected seat.
        {
            seat: 'nominated_mp',
            level: 'national',
            code: 0,
            name: 'Sample Nominee',
            party: 'SPA',
            basis: 'nominated',
            started_on: '2023-01-01',
            source_url: gazette(3),
        },
    ],
    ended: [
        {
            seat: 'mp',
            level: 'constituency',
            code: 17,
            name: 'Sample Unseated',
            party: 'SPA',
            ended_on: '2024-05-31',
            source_url: gazette(1),
            reason: 'court',
            notice: 'https://news.example/court-cancels',
        },
        {
            seat: 'governor',
            level: 'county',
            code: 12,
            name: 'Sample Governor',
            party: 'IND',
            ended_on: '2025-03-14',
            source_url: gazette(1),
            reason: 'removed',
            notice: 'https://news.example/removed',
        },
        // The gazette gives no day for this vacancy: the term is ended on the day of the by-election.
        {
            seat: 'mca',
            level: 'ward',
            code: 94,
            name: 'Sample Ward Holder',
            party: 'SPA',
            ended_on: '2025-11-27',
            source_url: gazette(1),
            reason: null,
            notice: null,
        },
        {
            seat: 'mca',
            level: 'ward',
            code: 338,
            name: 'Sample Vacant',
            party: 'SPB',
            ended_on: '2026-08-06',
            source_url: gazette(1),
            reason: null,
            notice: gazette(4),
        },
    ],
    vacancies: [
        {
            seat: 'mca',
            level: 'ward',
            code: 338,
            since: '2026-08-06',
            by_election_on: '2027-01-12',
            source_url: gazette(4),
        },
    ],
};

export const elections: ElectionsData = {
    ...EMPTY_ELECTIONS,
    presidential: [
        {
            date: '2022-08-09',
            source_url: 'https://www.iebc.or.ke/results-2022.pdf',
            source_ref:
                'IEBC, declaration of the presidential results, 15 August 2022',
            candidates: [],
            votes: {},
            ballots: {},
            kenya: null,
        },
    ],
    events: [
        {
            date: '2026-10-13',
            kind: 'ruling',
            title: 'A tribunal pauses a name',
            detail: 'The same order as in the dispute.',
            parties: ['SPA', 'SPB'],
            source_url: 'https://news.example/pause',
            second_source_url: null,
        },
        {
            date: '2026-08-10',
            kind: 'agreement',
            title: 'Two parties announce a coalition',
            detail: 'For the 2027 election.',
            parties: ['SPA', 'SPB'],
            source_url: 'https://news.example/coalition',
            second_source_url: 'https://other.example/coalition',
        },
        {
            date: '2025-03',
            kind: 'dissolved',
            title: 'A party’s dissolution is gazetted',
            detail: null,
            parties: ['SPB'],
            source_url: 'https://news.example/dissolved',
            second_source_url: null,
        },
        {
            date: '2025-02-25',
            kind: 'ruling',
            title: 'The Registrar lists every coalition',
            detail: null,
            parties: ['SPA'],
            source_url: 'https://orpp.or.ke/list.pdf',
            second_source_url: null,
        },
        // Before the 2022 election, and a year without a day: the Alliances page has these.
        {
            date: '2022',
            kind: 'ruling',
            title: 'The Registrar approves a coalition',
            detail: null,
            parties: ['SPA'],
            source_url: 'https://orpp.or.ke/old.pdf',
            second_source_url: null,
        },
        {
            date: '2017-01-11',
            kind: 'formed',
            title: 'An old coalition forms',
            detail: null,
            parties: ['SPA'],
            source_url: 'https://news.example/old',
            second_source_url: null,
        },
    ],
};

const sourced = (ref: string, url: string, second: string | null = null) => ({
    source_ref: ref,
    source_url: url,
    second_source_url: second,
});
export const records: PartyRecords = {
    checked_on: '2026-12-25',
    officials: {},
    tickets: [],
    history: {},
    others: {},
    allied: [],
    disputes: [
        {
            id: 'sample-name',
            title: 'The name Sample',
            parties: ['SPB', 'SPA'],
            state: 'appeal',
            question: 'Who may use the name?',
            not_decided: 'The Court of Appeal has not heard the appeal.',
            as_of: '2026-12-25',
            sides: [],
            steps: [
                {
                    date: '2026-06-04',
                    body: 'The applicants',
                    text: 'Three people applied for the name.',
                    ...sourced(
                        'Sample News, 24 August 2026',
                        'https://news.example/applied',
                    ),
                },
                {
                    date: '2026-06-11',
                    body: 'Registrar of Political Parties',
                    text: 'The name was refused.',
                    ...sourced(
                        'Sample News, 30 September 2026',
                        'https://news.example/refused',
                        'https://other.example/refused',
                    ),
                },
                {
                    date: '2026-10-13',
                    body: 'Political Parties Disputes Tribunal',
                    text: 'The change of name was put on hold.',
                    ...sourced(
                        'Sample News, 14 October 2026',
                        'https://news.example/hold',
                    ),
                },
                {
                    date: '2026-11',
                    body: 'High Court',
                    text: 'The court sent the matter back to the tribunal.',
                    ...sourced(
                        'Sample News, November 2026',
                        'https://news.example/sent-back',
                        'https://news.example/sent-back-2',
                    ),
                },
            ],
        },
        {
            id: 'sample-leader',
            title: 'Who leads Sample Party A',
            parties: ['SPA'],
            state: 'decided',
            question: 'Who is the leader?',
            not_decided: '',
            as_of: '2026-12-25',
            sides: [],
            steps: [
                {
                    date: '2026-09-30',
                    body: 'Court of Appeal',
                    text: 'The appeal was dismissed.',
                    ...sourced(
                        'Sample News, 30 September 2026',
                        'https://news.example/dismissed',
                        'https://other.example/dismissed',
                    ),
                },
            ],
        },
        {
            id: 'sample-two-accounts',
            title: 'Two accounts of a meeting',
            parties: ['SPA'],
            state: 'no_case',
            question: 'What was agreed?',
            not_decided: 'Nobody has gone to court.',
            as_of: '2026-12-25',
            sides: [],
            steps: [],
        },
    ],
};

export const nominations: NominationsData = {
    year: 2027,
    checked_on: '2026-12-25',
    nominations: [
        {
            seat: 'president',
            level: 'national',
            code: 0,
            name: 'Sample Hopeful',
            party: 'SPA',
            party_name: 'Sample Party A',
            status: 'declared',
            on: '2025-10-02',
            ...sourced(
                'Sample News, 2 October 2025',
                'https://news.example/declared',
                'https://other.example/declared',
            ),
            notes: null,
        },
        {
            seat: 'president',
            level: 'national',
            code: 0,
            name: 'Sample Undecided',
            party: null,
            party_name: null,
            status: 'declared',
            on: '2026-01-11',
            ...sourced(
                'Sample News, January 2026',
                'https://news.example/declared-2',
                'https://other.example/declared-2',
            ),
            notes: null,
        },
        // No day on record: the 2027 page lists it, the timeline has nowhere to put it.
        {
            seat: 'president',
            level: 'national',
            code: 0,
            name: 'Sample Undated',
            party: null,
            party_name: null,
            status: 'declared',
            on: null,
            ...sourced(
                'Sample News',
                'https://news.example/declared-3',
                'https://other.example/declared-3',
            ),
            notes: null,
        },
    ],
};
