import { describe, expect, it } from 'vitest';
import type { PlacesFilter } from '@/lib/places';
import { EMPTY_SEATS, type Holder, type SeatsData } from '@/lib/seats';
import { EMPTY_STATS, type StatsData } from '@/lib/stats';
import {
    type TableSort,
    tableFor,
    tableMeasures,
    tableRows,
    totalsFor,
} from '@/lib/table';
import { REGISTER, realIndex as index } from './fixtures/register';

const holder = (
    seat: Holder['seat'],
    level: Holder['level'],
    code: number,
    party: string,
): Holder => ({
    seat,
    level,
    code,
    name: `Sample holder ${code}`,
    party,
    basis: 'elected',
    started_on: '2022-08-09',
    source_url: 'https://www.iebc.or.ke/',
});
const SEATS: SeatsData = {
    ...EMPTY_SEATS,
    holders: [
        holder('governor', 'county', 1, 'ODM'),
        holder('governor', 'county', 47, 'UDA'),
        holder('senator', 'county', 1, 'UDA'),
        holder('mp', 'constituency', 274, 'UDA'),
        holder('mp', 'constituency', 275, 'ODM'),
    ],
};
const NAIROBI = { level: 'county', code: 47 } as const;
const start = (
    view: Parameters<typeof tableFor>[1],
    focus: Parameters<typeof tableFor>[3] = null,
    level: PlacesFilter['level'] = 'county',
    stats: StatsData = REGISTER,
) => tableFor({ index, stats }, view, level, focus)!;

describe('the table a view of the map opens', () => {
    it('is the places of a seat, by voters, inside the place on the map', () => {
        const mps = start('mp', NAIROBI);
        expect(mps.filter).toMatchObject({
            level: 'constituency',
            within: NAIROBI,
        });
        expect(mps.seats).toEqual(['mp']);
        expect(mps.levels).toEqual(['constituency']);
        expect(mps.sort).toEqual({ key: 'voters', reversed: false });
        // A county is not inside a county: its governor's table is all of Kenya's.
        expect(start('governor', NAIROBI).filter.within).toBeNull();
    });

    it('has the three county seats side by side, and finds a party in any of them', () => {
        const t = start('county_seats');
        expect(t.seats).toEqual(['governor', 'senator', 'woman_rep']);
        const { rows } = tableRows(
            { index, seats: SEATS, stats: REGISTER },
            { ...t.filter, parties: ['UDA'] },
            t.seats,
            ['voters'],
            t.sort,
        );
        expect(rows.map((r) => r.unit.c)).toEqual([47, 1]);
        expect(rows[1].holders.map((h) => h.holder?.party)).toEqual([
            'ODM',
            'UDA',
            undefined,
        ]);
    });

    it('is any level for a number, sorted by it, with it as the first column', () => {
        const t = start('youth', NAIROBI, 'constituency');
        expect(t.levels).toEqual(['county', 'constituency', 'ward']);
        expect(t.sort.key).toBe('youth');
        expect(tableMeasures(REGISTER, 'ward', 'youth').slice(0, 2)).toEqual([
            'youth',
            'voters',
        ]);
        // The census is by county: no such column below one.
        expect(tableMeasures(REGISTER, 'ward', 'population')).not.toContain(
            'population',
        );
    });

    it('is not offered for a plain map, and goes by name with no figures loaded', () => {
        const none = { index, stats: REGISTER };
        expect(tableFor(none, 'none', 'county', null)).toBeNull();
        expect(tableFor(none, 'province', 'county', null)).toBeNull();
        expect(start('mp', null, 'county', EMPTY_STATS).sort.key).toBe('name');
    });
});

describe('the order of the rows', () => {
    const measures = tableMeasures(REGISTER, 'constituency', 'mp');
    const t = start('mp');
    const rows = (sort: TableSort, seats = SEATS) =>
        tableRows(
            { index, seats, stats: REGISTER },
            t.filter,
            t.seats,
            measures,
            sort,
        ).rows;

    it('runs from the most, or from the fewest', () => {
        const by = measures.indexOf('voters');
        const values = rows({ key: 'voters', reversed: false }).map(
            (r) => r.values[by]!,
        );
        expect(values).toHaveLength(290);
        expect(values).toEqual([...values].sort((a, b) => b - a));
        expect(
            rows({ key: 'voters', reversed: true }).map((r) => r.values[by]),
        ).toEqual([...values].sort((a, b) => a - b));
    });

    it('runs by name both ways', () => {
        expect(rows({ key: 'name', reversed: false })[0].unit.n).toBe(
            'Ainabkoi',
        );
        expect(rows({ key: 'name', reversed: true })[0].unit.n).toBe('Yatta');
    });

    it('runs by party, with the seats nothing is known of last either way', () => {
        const codes = (reversed: boolean) =>
            rows({ key: 'party:mp', reversed })
                .slice(0, 3)
                .map((r) => r.holders[0].holder?.code);
        expect(codes(false)).toEqual([275, 274, undefined]);
        expect(codes(true)).toEqual([274, 275, undefined]);
    });

    it('adds up to the line above it', () => {
        const [voters] = totalsFor(REGISTER, NAIROBI, ['voters']);
        const inside = tableRows(
            { index, seats: SEATS, stats: REGISTER },
            { ...t.filter, within: NAIROBI },
            t.seats,
            ['voters'],
            { key: 'voters', reversed: false },
        ).rows;
        expect(inside).toHaveLength(17);
        expect(inside.reduce((n, r) => n + r.values[0]!, 0)).toBe(voters);
    });
});
