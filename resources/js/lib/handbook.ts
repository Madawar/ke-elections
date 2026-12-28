// The Handbook: how the August 2027 election works, in plain words. Every statement here is marked
// verified in docs/research/voter-guide/facts.csv, or comes from IEBC's release of 15 December 2026
// (its text is in data/sources/raw_stats/) or the documents in docs/research/monitor/. Each section names its sources; what could not be
// confirmed is left out, not hedged.
import type { SeatKey } from './units';

/** The day the laws were checked against their sources (docs/research/voter-guide/). */
export const HANDBOOK_CHECKED = '2026-11-26';
/** The day the dates and the rules for registering were (docs/research/monitor/). */
export const DATES_CHECKED = '2026-12-25';
export const ELECTION_DAY = '2027-08-10';

export interface Source {
    title: string;
    /** The articles, sections or notices relied on. */
    where?: string;
    url: string;
}
const CONSTITUTION =
    'https://www.parliament.go.ke/sites/default/files/2023-03/The_Constitution_of_Kenya_2010.pdf';
const ELECTIONS_ACT = 'https://www.iebc.or.ke/uploads/resources/G16qxyy4rA.pdf';
const REGULATIONS = 'https://www.iebc.or.ke/uploads/resources/902SFZiDqt.pdf';
const TIMETABLE = 'https://www.iebc.or.ke/uploads/resources/3MMJlcBEs1.pdf';
const RELEASE = 'https://www.iebc.or.ke/uploads/resources/5b068272ae82138e.pdf';
const REGISTRATION =
    'https://www.iebc.or.ke/uploads/resources/d0a22c5306152167.pdf';

const constitution = (where: string): Source => ({
    title: 'Constitution of Kenya, 2010',
    where,
    url: CONSTITUTION,
});
const act = (where: string): Source => ({
    title: 'Elections Act, 2011',
    where,
    url: ELECTIONS_ACT,
});
const regulations = (where: string): Source => ({
    title: 'Elections (General) Regulations, 2012',
    where,
    url: REGULATIONS,
});

// ---- key dates --------------------------------------------------------------------------
export interface KeyDate {
    /** YYYY-MM-DD; `to` for something that runs over several days. */
    from: string;
    to?: string;
    title: string;
    detail?: string;
}
export const KEY_DATES: readonly KeyDate[] = [
    {
        from: '2027-01-11',
        to: '2027-02-09',
        title: 'Voter registration in every ward',
        detail: 'IEBC’s teams move from ward to ward, every day except public holidays. There is none where a by-election is due or an election petition is being heard.',
    },
    {
        from: '2027-02-15',
        to: '2027-03-16',
        title: 'The register is audited',
        detail: 'An outside firm checks that it is accurate and complete.',
    },
    {
        from: '2027-04-26',
        to: '2027-05-25',
        title: 'Check your own details',
        detail: 'IEBC’s biometric verification: voters confirm their own entry in the register. Its letter of 24 December 2026 gives 23 April to 22 May.',
    },
    {
        from: '2027-05-08',
        title: 'Party primaries are over',
        detail: 'Parties have chosen their candidates and settled any disputes.',
    },
    {
        from: '2027-05-13',
        title: 'Voter registration stops',
        detail: 'Planned by IEBC, not yet in the Gazette. By law nobody can register in the last 60 days before the election.',
    },
    {
        from: '2027-05-29',
        to: '2027-06-11',
        title: 'Candidates hand in their papers',
        detail: 'Each seat has its own days with IEBC inside this window.',
    },
    {
        from: '2027-05-29',
        to: '2027-08-07',
        title: 'Campaigns',
        detail: 'President, MP and Senator from 29 May, MCA from 2 June, Governor from 3 June, Woman Rep from 7 June. From 7 am to 6 pm each day.',
    },
    {
        from: ELECTION_DAY,
        title: 'General election',
        detail: 'Polling stations are open from 6 am to 5 pm.',
    },
];
/** Said under the dates: a ruling that people have heard of, and the day that stands. */
export const ELECTION_DAY_NOTE =
    'The High Court in Malindi said on 7 August 2026 that the election was due that month, and suspended its order until after the next general election. IEBC set 10 August 2027 in the Gazette on 20 August.';
const GAZETTE_ELECTION_DAY: Source = {
    title: 'Kenya Gazette, 20 August 2026',
    where: 'notices 13497 to 13503',
    url: TIMETABLE,
};
const RULING_REPORT: Source = {
    title: 'Citizen Digital, 7 August 2026',
    where: 'the High Court’s ruling',
    url: 'https://citizen.digital/article/confusion-after-court-rules-kenyas-general-election-should-be-held-next-tuesday-n387883',
};
/** The two steps that ELECTION_DAY_NOTE tells of, each with its own source (the Timeline lists them). */
export const ELECTION_DAY_STEPS: readonly {
    on: string;
    court: boolean;
    title: string;
    detail: string;
    source: Source;
}[] = [
    {
        on: '2026-08-07',
        court: true,
        title: 'High Court in Malindi: the date of the general election',
        detail: 'The court said the election was due in August 2026, and suspended its order until after the next general election.',
        source: RULING_REPORT,
    },
    {
        on: '2026-08-20',
        court: false,
        title: 'IEBC sets 10 August 2027 as election day',
        detail: 'In the Kenya Gazette, notices 13497 to 13503.',
        source: GAZETTE_ELECTION_DAY,
    },
];
export const KEY_DATE_SOURCES: readonly Source[] = [
    {
        title: 'IEBC press release, 15 December 2026',
        where: 'registration, audit and verification',
        url: RELEASE,
    },
    {
        title: 'Kenya Gazette, 14 December 2026',
        where: 'notice 19474, registration',
        url: REGISTRATION,
    },
    {
        title: 'IEBC letter, 24 December 2026',
        where: 'page 6, verification',
        url: 'https://www.iebc.or.ke/uploads/resources/015f5cff7aee058f.pdf',
    },
    {
        title: 'IEBC Election Operation Plan 2025–2027',
        where: 'item 4.18, the day registration stops',
        url: 'https://www.iebc.or.ke/uploads/resources/tpFfOlBLRh.pdf',
    },
    act('section 5'),
    GAZETTE_ELECTION_DAY,
    RULING_REPORT,
];

/** Whole days from one date to another (both YYYY-MM-DD), whatever the clocks do in between. */
export function daysBetween(from: string, to: string): number {
    const day = (s: string) => {
        const [y, m, d] = s.split('-').map(Number);
        return Date.UTC(y, m - 1, d) / 86_400_000;
    };
    return day(to) - day(from);
}
export { todayInKenya } from './today';

export type DateStatus = 'past' | 'now' | 'ahead';
export function statusOf(date: KeyDate, today: string): DateStatus {
    if ((date.to ?? date.from) < today) return 'past';
    return date.from <= today ? 'now' : 'ahead';
}
const inDays = (n: number) => (n === 1 ? 'tomorrow' : `in ${n} days`);
/** "in 20 days", "on now, 12 days left", "today", "done". */
export function whenLabel(date: KeyDate, today: string): string {
    const status = statusOf(date, today);
    if (status === 'past') return 'done';
    if (status === 'ahead') return inDays(daysBetween(today, date.from));
    const left = date.to ? daysBetween(today, date.to) : 0;
    if (left === 0) return date.to ? 'last day' : 'today';
    return `on now, ${left} ${left === 1 ? 'day' : 'days'} left`;
}
const long = (iso: string, year: boolean) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        ...(year ? { year: 'numeric' as const } : {}),
        timeZone: 'UTC',
    });
/** "11 January to 9 February 2027", "10 August 2027". */
export const spanLabel = ({ from, to }: KeyDate): string =>
    to ? `${long(from, false)} to ${long(to, true)}` : long(from, true);

// ---- the six ballots --------------------------------------------------------------------
export interface Ballot {
    seat: SeatKey | 'president';
    title: string;
    job: string;
    elected: string;
}
export const BALLOTS: readonly Ballot[] = [
    {
        seat: 'president',
        title: 'President',
        job: 'Head of State and Government',
        elected: '1, by the whole country',
    },
    {
        seat: 'governor',
        title: 'Governor',
        job: 'Runs the county government',
        elected: '47, one for each county',
    },
    {
        seat: 'senator',
        title: 'Senator',
        job: 'Speaks for the county and protects its interests in the Senate',
        elected: '47, one for each county',
    },
    {
        seat: 'woman_rep',
        title: 'Woman Representative',
        job: 'Sits in the National Assembly, elected by the whole county',
        elected: '47, one for each county',
    },
    {
        seat: 'mp',
        title: 'Member of the National Assembly (MP)',
        job: 'Represents the constituency, makes national laws and shares out national revenue',
        elected: '290, one for each constituency',
    },
    {
        seat: 'mca',
        title: 'Member of the County Assembly (MCA)',
        job: 'Represents the ward, makes county laws and oversees the county government',
        elected: '1,450, one for each ward',
    },
];

// ---- the chapters -----------------------------------------------------------------------
export interface Chapter {
    id: string;
    title: string;
    /** Set for a chapter that is a run of steps, done in this order. */
    steps?: readonly string[];
    points?: readonly { lead: string; text: string; url?: string }[];
    /** Where each seat's result is settled, station first. */
    route?: readonly { place: string; text: string }[];
    sources: readonly Source[];
}
export const CHAPTERS: readonly Chapter[] = [
    {
        id: 'register',
        title: 'Register, and check you are registered',
        points: [
            {
                lead: 'Who can',
                text: 'Any Kenyan citizen aged 18 or over who has not been declared of unsound mind or convicted of an election offence in the last five years.',
            },
            {
                lead: 'What to bring',
                text: 'Your national ID card or a valid Kenyan passport.',
            },
            {
                lead: 'Where',
                text: 'An IEBC constituency office, a Huduma Centre, or IEBC’s centre at Anniversary Towers in Nairobi. From 11 January to 9 February 2027 also in the wards, and at universities and colleges. You can register at one centre only.',
            },
            {
                lead: 'Move or correct it',
                text: 'To vote somewhere else, go to the IEBC constituency office of that place. By law IEBC must be told at least 90 days before the election, which is by 12 May 2027. To correct your details, go to the office where you registered.',
            },
            {
                lead: 'Check it',
                text: 'At verify.iebc.or.ke, with your ID or passport number and your year of birth.',
                url: 'https://verify.iebc.or.ke/',
            },
        ],
        sources: [
            constitution('Article 83'),
            {
                title: 'Kenya Gazette, 14 September 2026',
                where: 'notice 14652',
                url: 'https://www.iebc.or.ke/uploads/resources/LGk6BYlrxe.pdf',
            },
            {
                title: 'Kenya Gazette, 14 December 2026',
                where: 'notice 19474',
                url: REGISTRATION,
            },
            act('section 7'),
            {
                title: 'IEBC, 365 days to the general election',
                url: 'https://www.iebc.or.ke/news/?365_Days_to_the_2027_General_Election',
            },
            {
                title: 'IEBC voter verification',
                url: 'https://verify.iebc.or.ke/',
            },
        ],
    },
    {
        id: 'election-day',
        title: 'At the polling station',
        steps: [
            'Bring the same ID card or passport you registered with. Anyone in the queue at 5 pm still votes.',
            'Your fingerprint is checked. If that fails, officials look for you in the printed register while the candidates’ agents watch.',
            'You are given all six ballot papers together.',
            'Mark each paper beside your choice, with a tick, a cross or a thumbprint.',
            'Put each paper in the box whose lid is the same colour. Your finger is inked.',
        ],
        points: [
            {
                lead: 'If you need help',
                text: 'If you have a disability, or cannot read or write, bring a helper aged 18 or over who is not a candidate or an agent. Otherwise the presiding officer helps you while the agents watch.',
            },
            {
                lead: 'Who watches',
                text: 'One agent for each candidate or party, with accredited observers and journalists.',
            },
        ],
        sources: [
            regulations('regulations 62, 66, 69, 70 and 72'),
            act('sections 30, 44 and 44A'),
        ],
    },
    {
        id: 'results',
        title: 'How your vote becomes a result',
        route: [
            {
                place: 'Polling station',
                text: 'Votes are counted here, in front of the agents: President, MP, MCA, Senator, Woman Rep, then Governor. The signed results are put up at the entrance for anyone to read.',
            },
            {
                place: 'Constituency tallying centre',
                text: 'The stations are added up. The MP and the MCAs are declared.',
            },
            {
                place: 'County tallying centre',
                text: 'The constituencies are added up. The Governor, Senator and Woman Rep are declared.',
            },
            {
                place: 'National tallying centre',
                text: 'IEBC’s chairperson declares the President, within 7 days of the election.',
            },
        ],
        points: [
            {
                lead: 'If the figures differ',
                text: 'The result declared at the polling station is the one that counts.',
            },
            {
                lead: 'See the forms',
                text: 'Scanned result forms are at forms.iebc.or.ke, from 2022 and the by-elections since.',
                url: 'https://forms.iebc.or.ke/',
            },
        ],
        sources: [
            regulations('regulations 75, 76, 79, 82, 83 and 87'),
            act('section 39'),
            constitution('Article 138(10)'),
            { title: 'IEBC result forms', url: 'https://forms.iebc.or.ke/' },
        ],
    },
    {
        id: 'winning',
        title: 'Winning, and going to court',
        points: [
            {
                lead: 'To become President',
                text: 'More than half of all votes cast, and at least a quarter of the votes in more than half of the counties. If nobody has that, there is a second vote within 30 days.',
            },
            {
                lead: 'Challenging the President’s election',
                text: 'At the Supreme Court, within 7 days of the declaration. The court decides within 14 days, and its decision is final.',
            },
            {
                lead: 'Challenging any other seat',
                text: 'Within 28 days of the declaration: at the High Court for a Governor, Senator, Woman Rep or MP, and at a magistrate’s court for an MCA.',
            },
        ],
        sources: [
            constitution('Articles 87, 105, 138 and 140'),
            act('sections 75 and 76'),
        ],
    },
    {
        id: 'nominated',
        title: 'Members nobody voted for by name',
        points: [
            {
                lead: 'National Assembly',
                text: '12 nominated MPs.',
            },
            {
                lead: 'Senate',
                text: '20 nominated senators: 16 women, two young people and two people with disabilities.',
            },
            {
                lead: 'County assemblies',
                text: 'Enough members that no more than two thirds are of the same gender, with others for marginalised groups.',
            },
            {
                lead: 'How they are chosen',
                text: 'From lists the parties give IEBC before the election, shared out by the elected seats each party wins.',
            },
        ],
        sources: [
            constitution('Articles 90, 97, 98 and 177'),
            act('sections 34 to 37'),
        ],
    },
    {
        id: 'vacancy',
        title: 'When a seat falls empty',
        points: [
            {
                lead: 'Senator, Woman Rep or MP',
                text: 'A by-election within 90 days, unless a general election is less than three months away.',
            },
            {
                lead: 'Governor',
                text: 'The deputy governor takes over for the rest of the term.',
            },
            {
                lead: 'MCA',
                text: 'The assembly’s speaker tells IEBC within 21 days, and IEBC sets the date of the by-election.',
            },
            {
                lead: 'Nominated member',
                text: 'The next person of the same gender on the party’s list.',
            },
        ],
        sources: [
            constitution('Articles 101 and 182'),
            act('sections 16, 19 and 37'),
        ],
    },
];
export const BALLOT_SOURCES: readonly Source[] = [
    constitution('Articles 95 to 98, 131, 177, 179, 180 and 185'),
    {
        title: 'IEBC, ballot paper and ballot box lid colours',
        url: 'https://www.iebc.or.ke/news/?Ballot_Paper_and_Ballot_Box_Lid_Colour_for_the_6_Elective_Positions',
    },
    {
        title: 'Kenya Gazette, 26 August 2026',
        where: 'notice 13771, the list of 1,450 wards',
        url: 'https://www.iebc.or.ke/uploads/resources/LR79g5OZJn.pdf',
    },
];
