// Which parties stood together, election by election: the drawing on the Alliances page, and the
// same facts in words. Only memberships with a document behind them are here, so a party can be
// "in no alliance on record" where people remember one; the page says that is what it means.
import type {
    Alliance,
    AllianceEvent,
    ElectionsData,
    GeneralElection,
} from './elections';
import type { SeatsData } from './seats';

/** A party is drawn if it won at least this many MP seats at one of the elections. */
export const DRAWN_FROM = 5;

/** The first day a rough date can mean: "2016-09" → "2016-09-01". */
const firstDay = (rough: string) => `${rough}-01-01`.slice(0, 10);

/** "2017", "January 2017", "11 January 2017": as much of the date as is known. */
export function roughDate(rough: string): string {
    if (rough.length === 4) return rough;
    return new Date(`${firstDay(rough)}T00:00:00Z`).toLocaleDateString(
        'en-GB',
        {
            ...(rough.length === 10 ? { day: 'numeric' as const } : {}),
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
        },
    );
}

export interface Column {
    key: string;
    title: string;
    date: string;
    /** The last column: how things stand today, not an election. */
    now: boolean;
    groups: Group[];
}
export interface Group {
    /** Null: parties in no alliance on record. */
    alliance: Alliance | null;
    title: string;
    parties: { party: string; seats: number | null }[];
}

const seatsWon = (e: GeneralElection) => {
    const counts = new Map<string, number>();
    for (const [, party] of Object.values(e.seats.mp))
        counts.set(party, (counts.get(party) ?? 0) + 1);
    return counts;
};

/** The alliances that stood at an election, or that are registered today. */
export function alliancesAt(
    alliances: readonly Alliance[],
    date: string,
    now: boolean,
): Alliance[] {
    const year = Number(date.slice(0, 4));
    return alliances.filter((a) =>
        now
            ? a.kind === 'coalition_registered' && a.ended === null
            : (a.kind === 'coalition_registered' ||
                  a.kind === 'electoral_pact') &&
              a.election_year === year,
    );
}
/** The members of an alliance on a day. */
export const membersOn = (a: Alliance, date: string) =>
    a.members.filter(
        (m) =>
            firstDay(m.joined) <= date &&
            (m.left === null || firstDay(m.left) > date),
    );

/** Parties worth a line: by seats won, the same bar for every party. Independents are no party. */
export function drawnParties(winners: readonly GeneralElection[]): string[] {
    const best = new Map<string, number>();
    for (const e of winners)
        for (const [party, n] of seatsWon(e))
            if (party !== 'IND')
                best.set(party, Math.max(best.get(party) ?? 0, n));
    return [...best].filter(([, n]) => n >= DRAWN_FROM).map(([p]) => p);
}

export function allianceColumns(
    data: ElectionsData,
    seats: SeatsData,
    today: string,
): Column[] {
    const drawn = drawnParties(data.winners);
    const registered = new Set(seats.parties.map((p) => p.abbrev));
    const at = [
        ...data.winners.map((e) => ({
            key: e.date.slice(0, 4),
            title: e.date.slice(0, 4),
            date: e.date,
            now: false,
            won: seatsWon(e) as Map<string, number> | null,
        })),
        { key: 'now', title: 'Now', date: today, now: true, won: null },
    ];
    return at.map(({ won, ...column }) => {
        const standing = alliancesAt(data.alliances, column.date, column.now);
        const latest = seatsWon(data.winners[data.winners.length - 1]);
        const weight = (p: string) => (won ?? latest).get(p) ?? 0;
        const allianceOf = (p: string) =>
            standing.find((a) =>
                membersOn(a, column.date).some((m) => m.party === p),
            ) ?? null;
        const here = drawn.filter((p) =>
            won ? won.has(p) || allianceOf(p) : registered.has(p),
        );
        const groups = new Map<Alliance | null, string[]>();
        for (const p of here) {
            const a = allianceOf(p);
            groups.set(a, [...(groups.get(a) ?? []), p]);
        }
        const total = (ps: string[]) => ps.reduce((n, p) => n + weight(p), 0);
        return {
            ...column,
            groups: [...groups]
                // Most seats first; the parties on their own always last.
                .sort(
                    ([a, ap], [b, bp]) =>
                        Number(a === null) - Number(b === null) ||
                        total(bp) - total(ap),
                )
                .map(([alliance, parties]) => ({
                    alliance,
                    title: alliance
                        ? (column.now && alliance.short_name_now) ||
                          alliance.short_name
                        : column.now
                          ? 'None registered'
                          : 'None on record',
                    parties: parties
                        .sort(
                            (x, y) =>
                                weight(y) - weight(x) || x.localeCompare(y),
                        )
                        .map((party) => ({
                            party,
                            seats: won ? (won.get(party) ?? 0) : null,
                        })),
                })),
        };
    });
}

/** The party a party became part of between two days, if a merger still stands: TNA → JP. */
export function mergedInto(
    alliances: readonly Alliance[],
    party: string,
    from: string,
    to: string,
): string | null {
    const merger = alliances.find(
        (a) =>
            a.kind === 'merger' &&
            a.ended === null &&
            firstDay(a.formed) > from &&
            firstDay(a.formed) <= to &&
            a.members.some((m) => m.party === party),
    );
    return merger?.short_name ?? null;
}

export interface DrawnNode {
    party: string;
    seats: number | null;
    y: number;
}
export interface DrawnColumn {
    key: string;
    title: string;
    now: boolean;
    titles: {
        text: string;
        y: number;
        alliance: Alliance | null;
        height: number;
    }[];
    nodes: DrawnNode[];
}
export interface Thread {
    from: string;
    to: string;
    column: number;
    y1: number;
    y2: number;
}

const NODE = 30;
const TITLE = 34;
const GAP = 10;
/** Where everything goes, in CSS pixels down the drawing; across is the component's business. */
export function layoutColumns(
    columns: readonly Column[],
    alliances: readonly Alliance[],
): { columns: DrawnColumn[]; threads: Thread[]; height: number } {
    const drawn = columns.map((c): DrawnColumn => {
        let y = 0;
        const titles: DrawnColumn['titles'] = [];
        const nodes: DrawnNode[] = [];
        for (const g of c.groups) {
            const top = y;
            y += TITLE;
            for (const p of g.parties) {
                nodes.push({ ...p, y: y + NODE / 2 });
                y += NODE;
            }
            titles.push({
                text: g.title,
                y: top,
                alliance: g.alliance,
                height: y - top,
            });
            y += GAP;
        }
        return { key: c.key, title: c.title, now: c.now, titles, nodes };
    });
    const threads: Thread[] = [];
    for (let i = 0; i + 1 < drawn.length; i++) {
        const next = new Map(drawn[i + 1].nodes.map((n) => [n.party, n.y]));
        for (const n of drawn[i].nodes) {
            const to = next.has(n.party)
                ? n.party
                : mergedInto(
                      alliances,
                      n.party,
                      columns[i].date,
                      columns[i + 1].date,
                  );
            const y2 = to === null ? undefined : next.get(to);
            if (to !== null && y2 !== undefined)
                threads.push({ from: n.party, to, column: i, y1: n.y, y2 });
        }
    }
    const height = Math.max(
        0,
        ...drawn.map((c) => {
            const last = c.titles[c.titles.length - 1];
            return last ? last.y + last.height : 0;
        }),
    );
    return { columns: drawn, threads, height };
}

/** Everything a party's threads touch: the party itself, what it became and what merged into it. */
export function kinOf(threads: readonly Thread[], party: string): Set<string> {
    const kin = new Set([party]);
    for (const t of threads) {
        if (t.from === party) kin.add(t.to);
        if (t.to === party) kin.add(t.from);
    }
    return kin;
}

export const eventsFor = (
    events: readonly AllianceEvent[],
    party: string | null,
): AllianceEvent[] =>
    party ? events.filter((e) => e.parties.includes(party)) : [...events];
