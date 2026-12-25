// What is on record about a party beside its seats, from /data/parties.json: its officials, its
// candidates for president and their running mates, the seats it won before, and what has been
// disputed. Every row carries the document it comes from; the rules are in docs/data-import.md.
import { roughDate } from './alliances';
import { formatAsOf } from './export/format';
import type { Nominee } from './nominations';
import type { Part } from './sources';

export type Standing =
    | 'current'
    | 'acting'
    | 'designate'
    | 'contested'
    | 'former';
interface Sourced {
    source_ref: string;
    source_url: string;
    second_source_url: string | null;
}
export interface Official extends Sourced {
    office: string;
    /** The party's own word for the office. */
    title: string;
    name: string;
    standing: Standing;
    /** As much of the date as is known: "2026", "2026-12" or "2026-12-01". */
    from: string | null;
    until: string | null;
    notes: string | null;
}
export interface Ticket extends Sourced {
    /** The day of the election. */
    date: string;
    candidate: string;
    running_mate: string;
    status: 'stood' | 'named_by_party' | 'named_by_candidate' | 'cleared';
    on: string | null;
    notes: string | null;
}
export interface PastElection {
    date: string;
    /** The party's name in the results, when they print one. */
    name?: string;
    /** Its candidate for president, with the share of the valid votes. */
    candidate?: string;
    votes?: number;
    share?: number | null;
    seats: Partial<Record<string, number>>;
}
export type DisputeState =
    | 'open'
    | 'appeal'
    | 'decided'
    | 'withdrawn'
    | 'no_case';
export interface DisputeStep extends Sourced {
    date: string;
    body: string;
    text: string;
}
export interface Dispute {
    id: string;
    title: string;
    parties: string[];
    state: DisputeState;
    question: string;
    not_decided: string;
    as_of: string;
    sides: (Sourced & { side: string; position: string })[];
    /** Oldest first. */
    steps: DisputeStep[];
}
export interface PartyRecords {
    /** The day the officials, running mates and disputes were last checked. */
    checked_on: string;
    officials: Record<string, Official[]>;
    tickets: Ticket[];
    history: Record<string, PastElection[]>;
    disputes: Dispute[];
    /** Parties of past elections and alliances that are not among the app's parties. */
    others: Record<string, string>;
    /** The parties the Alliances page has something about. */
    allied: string[];
}

export async function loadPartyRecords(
    url = '/data/parties.json',
): Promise<PartyRecords> {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return await res.json();
}

/** A party that is only in our record of past elections and alliances, by any spelling of its abbreviation. */
export function otherParty(
    records: PartyRecords | null,
    abbrev: string,
): { abbrev: string; name: string } | null {
    const key = abbrev.toLowerCase();
    const found = Object.entries(records?.others ?? {}).find(
        ([a]) => a.toLowerCase() === key,
    );
    return found ? { abbrev: found[0], name: found[1] } : null;
}

export const STATE_LABEL: Record<DisputeState, string> = {
    open: 'Open',
    appeal: 'Under appeal',
    decided: 'Decided',
    withdrawn: 'Withdrawn',
    no_case: 'Two accounts, no case',
};
const SETTLED: readonly DisputeState[] = ['decided', 'withdrawn'];
export const isSettled = (d: Dispute) => SETTLED.includes(d.state);

/** The disputes a party is in: those still open first, then by their latest step. */
export const disputesOf = (records: PartyRecords, abbrev: string): Dispute[] =>
    records.disputes
        .filter((d) => d.parties.includes(abbrev))
        .sort((a, b) => Number(isSettled(a)) - Number(isSettled(b)));

export const lastStep = (d: Dispute): DisputeStep | undefined =>
    d.steps[d.steps.length - 1];

/** Sites that publish the document itself: one of these is proof enough. */
const OFFICIAL = /(^|\.)(orpp\.or\.ke|iebc\.or\.ke|kenyalaw\.org|go\.ke)$/;
const hostOf = (url: string) => {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url;
    }
};
/** "The Star, 18 June 2026 and citizen.digital"; what rests on one newsroom says so. */
export function sourceOf(s: Sourced): Part[] {
    const first: Part = { text: s.source_ref, url: s.source_url };
    const host = hostOf(s.source_url);
    if (!s.second_source_url)
        return OFFICIAL.test(host) ? [first] : [first, ' (one report)'];
    const second = hostOf(s.second_source_url);
    return second === host && !OFFICIAL.test(host)
        ? [
              first,
              ' and ',
              { text: 'another of its reports', url: s.second_source_url },
              ' (one newsroom)',
          ]
        : [first, ' and ', { text: second, url: s.second_source_url }];
}

/** The office, with what is not settled about who holds it: "Party Leader, not yet confirmed". */
export function officeText(o: Official): string {
    if (o.standing === 'designate') return `${o.title}, not yet confirmed`;
    if (o.standing === 'contested') return `${o.title}, disputed`;
    return o.title;
}
const MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
];
/** "Dec 2026", "2026": short enough to stand at the end of a row. */
export function shortDate(rough: string | null): string {
    if (!rough) return '';
    const [year, month] = rough.split('-');
    return month ? `${MONTHS[Number(month) - 1]} ${year}` : year;
}

export interface OfficialsList {
    now: Official[];
    before: Official[];
    /** Nobody on the list is confirmed: said once, above it, and not in every row. */
    unconfirmed: boolean;
    /** What to know about some of them, each said once; `who` when it is about one person only. */
    notes: { who: string | null; text: string }[];
    /** Each document once, with the offices it is the source for when there are several. */
    sources: Part[];
}
export function officialsOf(
    records: PartyRecords,
    abbrev: string,
): OfficialsList {
    const all = records.officials[abbrev] ?? [];
    const now = all.filter((o) => o.standing !== 'former');
    const documents = new Map<string, Official[]>();
    for (const o of now) {
        const key = `${o.source_url} ${o.source_ref}`;
        documents.set(key, [...(documents.get(key) ?? []), o]);
    }
    const sources: Part[] = [];
    for (const [i, of] of [...documents.values()].entries()) {
        const { source_ref, source_url, second_source_url } = of[0];
        sources.push(i ? '; ' : 'Source: ', {
            text: source_ref,
            url: source_url,
        });
        // The party's own page stands alone; a report has a second one beside it.
        if (second_source_url)
            sources.push(' and ', {
                text: hostOf(second_source_url),
                url: second_source_url,
            });
        if (documents.size > 1)
            sources.push(
                ` (${[...new Set(of.map((o) => OFFICE_WORD[o.office] ?? o.title))].join(', ')})`,
            );
    }
    if (sources.length) sources.push('.');
    return {
        now,
        before: all.filter((o) => o.standing === 'former'),
        unconfirmed:
            now.length > 0 && now.every((o) => o.standing === 'designate'),
        notes: [
            ...new Set(now.map((o) => o.notes).filter((n) => n !== null)),
        ].map((text) => {
            const about = now.filter((o) => o.notes === text);
            return { who: about.length === 1 ? about[0].name : null, text };
        }),
        sources,
    };
}
const OFFICE_WORD: Record<string, string> = {
    party_leader: 'leader',
    deputy_party_leader: 'deputies',
    chairperson: 'chair',
    secretary_general: 'secretary general',
    treasurer: 'treasurer',
};

/** Who stood beside a candidate for president at an election. */
export const runningMate = (
    records: PartyRecords | null,
    date: string,
    candidate: string,
): Ticket | undefined =>
    records?.tickets.find((t) => t.date === date && t.candidate === candidate);

/** "Running mate: Kithure Kindiki, named by the party on 27 February 2026." */
export function runningMateText(
    records: PartyRecords | null,
    nominee: Pick<Nominee, 'name'>,
    electionDay: string,
): string {
    const t = runningMate(records, electionDay, nominee.name);
    if (!t) return 'Running mate: not recorded yet.';
    const how = {
        stood: '',
        cleared: ', cleared by IEBC',
        named_by_party: ', named by the party',
        named_by_candidate: ', named by the candidate',
    }[t.status];
    return `Running mate: ${t.running_mate}${how}${t.on ? ` on ${formatAsOf(t.on)}` : ''}.`;
}

/** What to know about a vote before reading its share; Past votes has the judgments themselves. */
const VOTE_NOTE: Record<string, string> = {
    '2017-08-08': 'The Supreme Court annulled this result.',
};
const CANDIDATE_NOTE: Record<string, string> = {
    '2017-10-26 Raila Odinga':
        'Raila Odinga had told IEBC of withdrawing, and the name stayed on the ballot.',
};
/** "26 October 2017, the repeat for president". */
export const electionTitle = (date: string): string =>
    `${formatAsOf(date)}${date === '2017-10-26' ? ', the repeat for president' : ''}`;
/** "For president: Raila Odinga, with Kalonzo Musyoka. 44.7% of the votes. The Supreme Court …" */
export function candidacyText(records: PartyRecords, e: PastElection): string {
    if (!e.candidate) return '';
    const mate = runningMate(records, e.date, e.candidate)?.running_mate;
    return [
        `For president: ${e.candidate}${mate ? `, with ${mate}` : ''}.`,
        e.share == null ? '' : `${e.share.toFixed(1)}% of the votes.`,
        VOTE_NOTE[e.date] ?? CANDIDATE_NOTE[`${e.date} ${e.candidate}`] ?? '',
    ]
        .filter(Boolean)
        .join(' ');
}

const SEAT_WORD: readonly [string, string, string][] = [
    ['governor', 'governor', 'governors'],
    ['senator', 'senator', 'senators'],
    ['woman_rep', 'woman rep', 'woman reps'],
    ['mp', 'MP', 'MPs'],
    ['mca', 'MCA', 'MCAs'],
];
/** "20 governors, 22 senators, 21 woman reps, 119 MPs and 517 MCAs"; empty when it won none. */
export function seatsWon(e: PastElection): string {
    const parts = SEAT_WORD.flatMap(([seat, one, many]) => {
        const n = e.seats[seat] ?? 0;
        return n
            ? [`${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`]
            : [];
    });
    return parts.length > 1
        ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
        : (parts[0] ?? '');
}

export { roughDate };
