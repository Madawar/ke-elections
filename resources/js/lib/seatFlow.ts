// "Where each seat went": the seats of one kind at each general election as a bar cut up by party,
// and ribbons between the bars carrying each seat from the party that won it to the party that won
// it next. Time runs down the page, so it fits a phone and is read by scrolling.
import type { GeneralElection } from './elections';
import type { SeatKey } from './map/colouring';
import { OTHER } from './map/theme';
import { type SeatsData, INDEPENDENT, partyColours } from './seats';

/** Seats of every party under the 3% line, and of parties with no colour, together. */
export const OTHERS = 'others';
/** Seats with no confirmed winner that year. */
export const UNKNOWN = 'unknown';
/** A party has a block of its own from this share of the seats in that election. */
const OWN_BLOCK = 0.03;

/**
 * The two largest parties of 2013 that no longer exist. Both merged into the Jubilee Party in
 * 2016, so they are drawn in shades of its red. Checked for colour-blind readers beside their
 * neighbours; like every party colour here they only tell parties apart.
 */
const PAST_COLOURS: Record<string, string> = {
    TNA: '#A8283C',
    URP: '#D4657F',
};

export function flowColours(seats: SeatsData): (party: string) => string {
    const colours = partyColours(seats);
    return (party) =>
        PAST_COLOURS[party] ??
        (party === OTHERS || party === UNKNOWN
            ? OTHER
            : (colours.get(party) ?? OTHER));
}

export interface FlowBlock {
    party: string;
    seats: number;
    /** From 0 to 1 across the bar. */
    from: number;
    to: number;
    /** The parties inside "others", most seats first. */
    members: { party: string; seats: number }[];
}
export interface FlowRibbon {
    /** Index of the election the ribbon leaves. */
    row: number;
    a: string;
    b: string;
    seats: number;
    codes: number[];
    /** The span it takes of the block it leaves and of the block it reaches, from 0 to 1. */
    top: [number, number];
    bottom: [number, number];
}
export interface SeatFlow {
    years: string[];
    total: number;
    rows: FlowBlock[][];
    ribbons: FlowRibbon[];
    /** Seats won by a different party than the time before, for each pair of elections. */
    changed: number[];
}

/** The flow of one kind of seat over some units (every one of Kenya's, or those in a county). */
export function seatFlow(
    winners: readonly GeneralElection[],
    seat: SeatKey,
    codes: readonly number[],
): SeatFlow {
    const total = codes.length;
    const partyAt = winners.map(
        (e) =>
            new Map(codes.map((c) => [c, e.seats[seat]?.[c]?.[1] ?? UNKNOWN])),
    );
    // Which block each party is in, election by election.
    const rows: FlowBlock[][] = [];
    const blockOf: Map<string, string>[] = [];
    for (const parties of partyAt) {
        const counts = new Map<string, number>();
        for (const p of parties.values())
            counts.set(p, (counts.get(p) ?? 0) + 1);
        const own = (p: string, n: number) =>
            p === INDEPENDENT || n / total >= OWN_BLOCK;
        const blocks = new Map<string, FlowBlock>();
        const where = new Map<string, string>();
        for (const [party, seats] of [...counts].sort(
            (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
        )) {
            const key =
                party === UNKNOWN
                    ? UNKNOWN
                    : own(party, seats)
                      ? party
                      : OTHERS;
            where.set(party, key);
            const block = blocks.get(key) ?? {
                party: key,
                seats: 0,
                from: 0,
                to: 0,
                members: [],
            };
            block.seats += seats;
            block.members.push({ party, seats });
            blocks.set(key, block);
        }
        const rank = (b: FlowBlock) =>
            b.party === UNKNOWN ? 2 : b.party === OTHERS ? 1 : 0;
        const row = [...blocks.values()].sort(
            (a, b) =>
                rank(a) - rank(b) ||
                b.seats - a.seats ||
                a.party.localeCompare(b.party),
        );
        let at = 0;
        for (const b of row) {
            b.from = at / total;
            at += b.seats;
            b.to = at / total;
        }
        rows.push(row);
        blockOf.push(where);
    }

    const ribbons: FlowRibbon[] = [];
    const changed: number[] = [];
    for (let r = 0; r + 1 < rows.length; r++) {
        const pairs = new Map<string, number[]>();
        let moved = 0;
        for (const code of codes) {
            const [was, is] = [
                partyAt[r].get(code)!,
                partyAt[r + 1].get(code)!,
            ];
            if (was !== is && was !== UNKNOWN && is !== UNKNOWN) moved++;
            const key = `${blockOf[r].get(was)}|${blockOf[r + 1].get(is)}`;
            pairs.set(key, [...(pairs.get(key) ?? []), code]);
        }
        changed.push(moved);
        // Ribbons leave a block in the order of the blocks they reach, and the other way round, so
        // those of one block never cross each other.
        const used = {
            top: new Map(rows[r].map((b) => [b.party, b.from])),
            bottom: new Map(rows[r + 1].map((b) => [b.party, b.from])),
        };
        const list = [...pairs].map(([key, of]) => {
            const [a, b] = key.split('|');
            return { a, b, of };
        });
        const order = (row: FlowBlock[], party: string) =>
            row.findIndex((b) => b.party === party);
        const span = (
            side: Map<string, number>,
            party: string,
            n: number,
        ): [number, number] => {
            const from = side.get(party)!;
            side.set(party, from + n / total);
            return [from, from + n / total];
        };
        const tops = new Map<string, [number, number]>();
        for (const f of [...list].sort(
            (x, y) => order(rows[r + 1], x.b) - order(rows[r + 1], y.b),
        ))
            tops.set(`${f.a}|${f.b}`, span(used.top, f.a, f.of.length));
        for (const f of [...list].sort(
            (x, y) => order(rows[r], x.a) - order(rows[r], y.a),
        ))
            ribbons.push({
                row: r,
                a: f.a,
                b: f.b,
                seats: f.of.length,
                codes: f.of,
                top: tops.get(`${f.a}|${f.b}`)!,
                bottom: span(used.bottom, f.b, f.of.length),
            });
    }
    return {
        years: winners.map((e) => e.date.slice(0, 4)),
        total,
        rows,
        ribbons,
        changed,
    };
}

/** Every party that won such a seat, with its seats each year: the chart as a table. */
export function flowTable(
    winners: readonly GeneralElection[],
    seat: SeatKey,
    codes: readonly number[],
): { party: string; name: string; seats: number[] }[] {
    const rows = new Map<string, { name: string; seats: number[] }>();
    winners.forEach((e, i) => {
        for (const code of codes) {
            const party = e.seats[seat]?.[code]?.[1];
            if (!party) continue;
            const row = rows.get(party) ?? {
                name: '',
                seats: winners.map(() => 0),
            };
            // The name it stood under most recently: a renamed party keeps its abbreviation here.
            row.name = e.parties[party] ?? party;
            row.seats[i]++;
            rows.set(party, row);
        }
    });
    const last = winners.length - 1;
    return [...rows]
        .map(([party, r]) => ({ party, ...r }))
        .sort((a, b) => {
            for (let i = last; i >= 0; i--)
                if (b.seats[i] !== a.seats[i]) return b.seats[i] - a.seats[i];
            return a.name.localeCompare(b.name);
        });
}
