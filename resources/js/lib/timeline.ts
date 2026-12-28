// The Timeline: what has happened between the 2022 general election and the next one, as one dated
// list. Nothing here is new data. It is made from records the app already holds, each with its own
// source: the steps of party disputes that a court, the tribunal or the Registrar took; seats that
// fell vacant and the by-elections that filled them; alliance events; who has said they will stand;
// and IEBC's dates. Entries are ordered by date and by nothing else.
import { roughDate } from './alliances';
import { type ElectionsData, RULING_2022 } from './elections';
import { formatAsOf } from './export/format';
import { ELECTION_DAY, ELECTION_DAY_STEPS, KEY_DATES } from './handbook';
import { SEAT_LABEL } from './legend';
import { SEAT_LEVEL, type SeatKey } from './map/colouring';
import type { MapLevel } from './map/levels';
import type { NominationsData, Nominee } from './nominations';
import { type PartyRecords, STATE_LABEL, sourceOf } from './partyRecord';
import {
    type EndReason,
    type EndedTerm,
    type Holder,
    INDEPENDENT,
    type SeatsData,
} from './seats';
import type { Part } from './sources';
import type { TabPage } from './tabs';
import type { UnitIndex } from './units';

/** The day of the last general election: the timeline starts here. */
export const TERM_START = '2022-08-09';

export type TimelineKind = 'ruling' | 'seat' | 'party' | 'calendar';
export const KINDS: readonly TimelineKind[] = [
    'ruling',
    'seat',
    'party',
    'calendar',
];
export const KIND_LABEL: Record<TimelineKind, string> = {
    ruling: 'Rulings',
    seat: 'Seats',
    party: 'Parties',
    calendar: 'IEBC dates',
};
/** What each kind holds, said once under the chart. */
export const KIND_ABOUT: Record<TimelineKind, string> = {
    ruling: 'what a court, the parties’ tribunal or the Registrar of Political Parties decided',
    seat: 'seats that fell vacant, and the by-elections that filled them',
    party: 'parties and alliances formed, renamed, joined and left, and people who said they will stand',
    calendar: 'general elections and IEBC’s dates on the way to the next one',
};

interface UnitRef {
    level: MapLevel;
    code: number;
}
/** Where in the app there is more: a place, a party's page or another page. */
export interface TimelineLink {
    text: string;
    unit?: UnitRef;
    party?: string;
    page?: TabPage;
}
export interface TimelineRow {
    text: string;
    unit: UnitRef;
}
export interface TimelineItem {
    key: string;
    /** As much of the day as is known: "2026-11" or "2026-11-23". */
    date: string;
    /** The last day of something that runs over several. */
    to?: string;
    kind: TimelineKind;
    title: string;
    detail?: string;
    /** The document or reports it rests on; empty where `link` leads to them. */
    source: Part[];
    link?: TimelineLink;
    /** The seats voted for, when one entry stands for the by-elections of a day. */
    rows?: TimelineRow[];
}

export interface TimelineRecords {
    seats: SeatsData;
    index: UnitIndex;
    elections: ElectionsData | null;
    records: PartyRecords | null;
    nominations: NominationsData | null;
}

// ---- wording -------------------------------------------------------------------------------

const hostOf = (url: string) => {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url;
    }
};
/** What a link to a document is called when all we have is its address. */
const documentName = (url: string): string => {
    const host = hostOf(url);
    if (/(^|\.)iebc\.or\.ke$/.test(host)) return 'IEBC notice';
    if (/(^|\.)(gazettes\.africa|kenyalaw\.org)$/.test(host))
        return 'Kenya Gazette';
    return host;
};
/** One link for each document, in the order given; two with one name are numbered. */
function documents(urls: readonly (string | null | undefined)[]): Part[] {
    const unique = [...new Set(urls.filter((u): u is string => !!u))];
    const names = unique.map(documentName);
    const parts: Part[] = [];
    unique.forEach((url, i) => {
        const same = names.filter((n) => n === names[i]).length;
        const nth = names.slice(0, i + 1).filter((n) => n === names[i]).length;
        if (i > 0) parts.push(i === unique.length - 1 ? ' and ' : ', ');
        parts.push({ text: same > 1 ? `${names[i]} ${nth}` : names[i], url });
    });
    return parts;
}
/** Two reports, or one that says it is one, for a record that names no document. */
const reports = (url: string, second: string | null): Part[] =>
    sourceOf({
        source_ref: hostOf(url),
        source_url: url,
        second_source_url: second,
    });

const partyOf = (abbrev: string | null): string =>
    abbrev === null || abbrev === INDEPENDENT ? 'Independent' : abbrev;
const person = (name: string, party: string | null) =>
    `${name} (${partyOf(party)})`;

const isElected = (seat: string): seat is SeatKey => seat in SEAT_LEVEL;
const ORDER: readonly SeatKey[] = [
    'governor',
    'senator',
    'woman_rep',
    'mp',
    'mca',
];

const VACANT: Record<EndReason, (seat: string) => string> = {
    died: (s) => `the ${s} died`,
    cabinet: (s) => `the ${s} joined the Cabinet`,
    other_seat: (s) => `the ${s} won another seat`,
    resigned: (s) => `the ${s} resigned`,
    court: (s) => `a court cancelled the ${s}’s election`,
    removed: (s) => `the ${s} was removed from office`,
};

/** A body whose step decides something: a court, the tribunal, the Registrar. */
const DECIDES = /\b(Court|Tribunal|Registrar)\b/;

const list = (words: string[]): string =>
    words.length < 2
        ? words.join('')
        : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

// ---- the entries ---------------------------------------------------------------------------

function seatItems(
    { seats, index }: TimelineRecords,
    today: string,
): TimelineItem[] {
    const place = (level: MapLevel, code: number) => {
        const unit = index.get(level, code);
        if (!unit) return `${level} ${code}`;
        return level === 'ward' ? `${unit.n} ward` : unit.n;
    };
    const ref = (level: string, code: number): UnitRef => ({
        level: level as MapLevel,
        code,
    });
    const items: TimelineItem[] = [];
    const arrivals = seats.holders.filter(
        (h): h is Holder & { seat: SeatKey } =>
            isElected(h.seat) && h.basis !== 'elected',
    );

    // Seats that fell vacant. Where the gazette gives no day for it, the term is ended on the day
    // of the by-election: that is no date to print.
    for (const term of seats.ended ?? []) {
        if (!isElected(term.seat)) continue;
        const filledThatDay = arrivals.some(
            (h) =>
                h.seat === term.seat &&
                h.code === term.code &&
                h.started_on === term.ended_on,
        );
        if (filledThatDay && !term.reason) continue;
        items.push(vacancy(term, place(SEAT_LEVEL[term.seat], term.code)));
    }

    // By-elections, the ones of a day together; and a deputy who took over.
    const days = new Map<string, (Holder & { seat: SeatKey })[]>();
    for (const h of arrivals) {
        if (h.basis === 'by_election') {
            days.set(h.started_on, [...(days.get(h.started_on) ?? []), h]);
        } else if (h.basis === 'succession') {
            const where = place(SEAT_LEVEL[h.seat], h.code);
            items.push({
                key: `succession:${h.seat}:${h.code}:${h.started_on}`,
                date: h.started_on,
                kind: 'seat',
                title: `${where}: the Deputy ${SEAT_LABEL[h.seat]} became ${SEAT_LABEL[h.seat]}`,
                detail: `${person(h.name, h.party)} took over.`,
                source: documents([h.source_url]),
                link: { text: where, unit: ref(h.level, h.code) },
            });
        }
    }
    for (const [date, winners] of days) {
        winners.sort(
            (a, b) =>
                ORDER.indexOf(a.seat) - ORDER.indexOf(b.seat) ||
                a.code - b.code,
        );
        const source = documents(winners.map((h) => h.source_url));
        if (winners.length === 1) {
            const [h] = winners;
            const where = place(SEAT_LEVEL[h.seat], h.code);
            items.push({
                key: `by-election:${date}`,
                date,
                kind: 'seat',
                title: `${where}: by-election for ${SEAT_LABEL[h.seat]}`,
                detail: `${person(h.name, h.party)} won.`,
                source,
                link: { text: where, unit: ref(h.level, h.code) },
            });
            continue;
        }
        const counts = ORDER.map((seat) => ({
            seat,
            n: winners.filter((h) => h.seat === seat).length,
        })).filter(({ n }) => n > 0);
        items.push({
            key: `by-election:${date}`,
            date,
            kind: 'seat',
            title: `By-elections in ${winners.length} seats`,
            detail: `${list(counts.map(({ seat, n }) => `${n} ${SEAT_LABEL[seat]}${n === 1 ? '' : 's'}`))} were elected.`,
            source,
            rows: winners.map((h) => ({
                text: `${place(SEAT_LEVEL[h.seat], h.code)}, ${SEAT_LABEL[h.seat]}: ${person(h.name, h.party)}`,
                unit: ref(h.level, h.code),
            })),
        });
    }

    // By-elections that have a day and no result on record.
    for (const v of seats.vacancies ?? []) {
        if (!v.by_election_on) continue;
        const where = place(v.level, v.code);
        items.push({
            key: `vote:${v.seat}:${v.code}`,
            date: v.by_election_on,
            kind: 'seat',
            title: `${where}: by-election for ${SEAT_LABEL[v.seat]}`,
            detail:
                v.by_election_on < today
                    ? 'The result is not recorded here yet.'
                    : `The seat has been vacant since ${formatAsOf(v.since)}.`,
            source: documents([v.source_url]),
            link: { text: where, unit: ref(v.level, v.code) },
        });
    }
    return items;
}

function vacancy(term: EndedTerm, where: string): TimelineItem {
    const seat = SEAT_LABEL[term.seat];
    return {
        key: `vacant:${term.seat}:${term.code}:${term.ended_on}`,
        date: term.ended_on,
        kind: term.reason === 'court' ? 'ruling' : 'seat',
        title: `${where}: ${term.reason ? VACANT[term.reason](seat) : `the ${seat}’s seat fell vacant`}`,
        detail: `${person(term.name, term.party)} held the seat.`,
        source: documents([term.notice]),
        link: {
            text: where,
            unit: { level: SEAT_LEVEL[term.seat], code: term.code },
        },
    };
}

function disputeItems(records: PartyRecords | null): TimelineItem[] {
    return (records?.disputes ?? []).flatMap((d) =>
        d.steps.flatMap((step, i): TimelineItem[] =>
            DECIDES.test(step.body) && step.date >= TERM_START
                ? [
                      {
                          key: `step:${d.id}:${i}`,
                          date: step.date,
                          kind: 'ruling',
                          title: `${step.body}: ${d.title}`,
                          detail: step.text,
                          source: sourceOf(step),
                          link: {
                              text: 'The whole dispute',
                              party: d.parties[0],
                          },
                      },
                  ]
                : [],
        ),
    );
}

/** Alliance events since the election, without those a dispute's step tells on the same day. */
function eventItems(
    elections: ElectionsData | null,
    records: PartyRecords | null,
): TimelineItem[] {
    const told = (records?.disputes ?? []).flatMap((d) =>
        d.steps
            .filter((s) => DECIDES.test(s.body))
            .map((s) => ({ date: s.date, parties: d.parties })),
    );
    return (elections?.events ?? [])
        .filter(
            (e) =>
                e.date.length > 4 &&
                e.date >= TERM_START.slice(0, e.date.length) &&
                (e.date.length < 10 || e.date >= TERM_START) &&
                !told.some(
                    (t) =>
                        t.date === e.date &&
                        t.parties.some((p) => e.parties.includes(p)),
                ),
        )
        .map((e) => ({
            key: `event:${e.date}:${e.title}`,
            date: e.date,
            kind:
                e.kind === 'ruling' ? ('ruling' as const) : ('party' as const),
            title: e.title,
            ...(e.detail ? { detail: e.detail } : {}),
            source: reports(e.source_url, e.second_source_url),
        }));
}

const STANDING: Partial<
    Record<Nominee['status'], (n: Nominee, office: string) => string>
> = {
    declared: (n, office) => `${n.name} announced a run for ${office}`,
    nominated: (n, office) =>
        `${n.party_name ?? 'A party'} nominated ${n.name} for ${office}`,
    cleared: (n, office) => `IEBC cleared ${n.name} to stand for ${office}`,
    withdrawn: (n, office) => `${n.name} withdrew from the race for ${office}`,
};
function standingItems(
    nominations: NominationsData | null,
    index: UnitIndex,
): TimelineItem[] {
    return (nominations?.nominations ?? []).flatMap((n): TimelineItem[] => {
        const title = STANDING[n.status];
        if (!n.on || !title) return [];
        const office =
            n.seat === 'president'
                ? 'president'
                : `${SEAT_LABEL[n.seat]} of ${index.get(SEAT_LEVEL[n.seat], n.code)?.n ?? n.code}`;
        return [
            {
                key: `standing:${n.name}:${n.status}:${n.on}`,
                date: n.on,
                kind: 'party',
                title: title(n, office),
                ...(n.status === 'declared'
                    ? {
                          detail: n.party_name
                              ? `For ${n.party_name}.`
                              : 'No party named yet.',
                      }
                    : {}),
                source: n.source_ref
                    ? sourceOf({ ...n, source_ref: n.source_ref })
                    : reports(n.source_url, n.second_source_url),
                link: { text: 'Who is standing', page: 'elections' },
            },
        ];
    });
}

function calendarItems(elections: ElectionsData | null): TimelineItem[] {
    const last = elections?.presidential.find((e) => e.date === TERM_START);
    return [
        {
            key: 'election:2022',
            date: TERM_START,
            kind: 'calendar',
            title: 'General election',
            detail: 'Kenya voted for a President and for every Governor, Senator, Woman Rep, MP and MCA.',
            source: last
                ? [{ text: last.source_ref, url: last.source_url }]
                : [],
            link: { text: 'How Kenya voted', page: 'votes' },
        },
        {
            key: 'ruling:2022',
            date: '2022-09-05',
            kind: 'ruling',
            title: 'Supreme Court: the presidential election',
            detail: 'The court upheld the result.',
            source: [{ text: 'The judgment', url: RULING_2022 }],
            link: { text: 'How Kenya voted', page: 'votes' },
        },
        ...ELECTION_DAY_STEPS.map((step): TimelineItem => ({
            key: `election-day:${step.on}`,
            date: step.on,
            kind: step.court ? 'ruling' : 'calendar',
            title: step.title,
            detail: step.detail,
            source: sourceOf({
                source_ref: step.source.title,
                source_url: step.source.url,
                second_source_url: null,
            }),
        })),
        // Numbered, so two that start on one day stay in the Handbook's order.
        ...KEY_DATES.map((d, i): TimelineItem => ({
            key: `date:${String(i).padStart(2, '0')}`,
            date: d.from,
            ...(d.to ? { to: d.to } : {}),
            kind: 'calendar',
            title: d.title,
            ...(d.detail ? { detail: d.detail } : {}),
            source: [],
            link: { text: 'Sources for IEBC’s dates', page: 'handbook' },
        })),
    ];
}

/** Calendar entries lead their day, so the list opens and closes on a general election. */
const TIE: readonly TimelineKind[] = ['calendar', 'ruling', 'seat', 'party'];

/** Every entry since the 2022 general election, oldest first. */
export function buildTimeline(
    all: TimelineRecords,
    today: string,
): TimelineItem[] {
    return [
        ...calendarItems(all.elections),
        ...disputeItems(all.records),
        ...eventItems(all.elections, all.records),
        ...seatItems(all, today),
        ...standingItems(all.nominations, all.index),
    ].sort(
        (a, b) =>
            a.date.localeCompare(b.date) ||
            TIE.indexOf(a.kind) - TIE.indexOf(b.kind) ||
            a.key.localeCompare(b.key),
    );
}

// ---- how it is laid out --------------------------------------------------------------------

export interface TimelineMonth {
    /** "2026-11" */
    key: string;
    /** "November 2026" */
    title: string;
    /** Newest first. */
    items: TimelineItem[];
}

/** What is still to come, soonest first; and what has happened, by month, newest first. */
export function splitTimeline(
    items: readonly TimelineItem[],
    today: string,
): { ahead: TimelineItem[]; months: TimelineMonth[] } {
    const isAhead = (i: TimelineItem) => {
        const last = i.to ?? i.date;
        return last.length < 10
            ? last > today.slice(0, last.length)
            : last >= today;
    };
    const months: TimelineMonth[] = [];
    for (const item of [...items].reverse()) {
        if (isAhead(item)) continue;
        const key = item.date.slice(0, 7);
        if (months[months.length - 1]?.key !== key)
            months.push({ key, title: roughDate(key), items: [] });
        months[months.length - 1].items.push(item);
    }
    return { ahead: items.filter(isAhead), months };
}

export interface Strip {
    /** Every month from the last general election to the next: "2022-08" … "2027-08". */
    months: string[];
    /** Entries in each month, by kind. */
    counts: Record<TimelineKind, number[]>;
    /** The most entries of one kind in one month. */
    max: number;
    /** Where today is, in months from the first: 52.9 is late in the fifty-third. */
    today: number;
    /** Each January, by the index of its month. */
    years: { label: string; at: number }[];
}

/** The five years as a chart: how many entries of each kind every month has. */
export function stripOf(items: readonly TimelineItem[], today: string): Strip {
    const months: string[] = [];
    const [endYear, endMonth] = ELECTION_DAY.split('-').map(Number);
    for (
        let [y, m] = TERM_START.split('-').map(Number);
        y < endYear || (y === endYear && m <= endMonth);
        m === 12 ? (y++, (m = 1)) : m++
    )
        months.push(`${y}-${String(m).padStart(2, '0')}`);

    const counts = Object.fromEntries(
        KINDS.map((k) => [k, months.map(() => 0)]),
    ) as Record<TimelineKind, number[]>;
    for (const item of items) {
        const at = months.indexOf(item.date.slice(0, 7));
        if (at >= 0) counts[item.kind][at]++;
    }

    const [y, m, d] = today.split('-').map(Number);
    const at = months.indexOf(today.slice(0, 7));
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
        months,
        counts,
        max: Math.max(0, ...KINDS.flatMap((k) => counts[k])),
        today:
            at >= 0
                ? at + (d - 1) / days
                : today < TERM_START
                  ? 0
                  : months.length,
        years: months.flatMap((month, i) =>
            month.endsWith('-01') ? [{ label: month.slice(0, 4), at: i }] : [],
        ),
    };
}

export interface OpenCase {
    id: string;
    title: string;
    /** "Open", "Under appeal". */
    state: string;
    /** What has not been decided. */
    text: string;
    asOf: string;
    /** The party whose page tells the whole dispute. */
    party: string;
}

/** The disputes somebody still has to decide. Two accounts with no case are not waiting on anyone. */
export const openCases = (records: PartyRecords | null): OpenCase[] =>
    (records?.disputes ?? [])
        .filter((d) => d.state === 'open' || d.state === 'appeal')
        .map((d) => ({
            id: d.id,
            title: d.title,
            state: STATE_LABEL[d.state],
            text: d.not_decided,
            asOf: d.as_of,
            party: d.parties[0],
        }));
