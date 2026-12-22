import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    type PlacesFilter,
    levelInside,
    listPlaces,
    partyOptions,
    withinFor,
} from '@/lib/places';
import { EMPTY_SEATS, type Holder, type SeatsData } from '@/lib/seats';
import { EMPTY_STATS, type StatsData } from '@/lib/stats';
import { type Unit, UnitIndex } from '@/lib/units';

const index = UnitIndex.fromRows(
    JSON.parse(readFileSync('public/boundaries/units.json', 'utf8')) as Unit[],
);

// Real 2022 and December 2026 register figures for the four Central Imenti wards, whose change
// goes both ways, and Nairobi and Mombasa counties.
const STATS: StatsData = {
    census: null,
    voters: {
        as_of: '2026-12-08',
        source_url: 'https://www.iebc.or.ke/x.pdf',
        source_ref: 'IEBC',
        wards: { '285': 26930, '286': 26901, '287': 13222, '288': 16127 },
        constituencies: {},
        counties: { '1': 700000, '47': 2690221 },
        kenya: 25425975,
        previous: {
            as_of: '2022-06-23',
            source_url: 'https://www.iebc.or.ke/y.pdf',
            source_ref: 'IEBC',
            wards: { '285': 15057, '286': 24397, '287': 24723, '288': 12318 },
            constituencies: {},
            counties: {},
            kenya: 22102532,
        },
    },
};
const holder = (code: number, party: string | null): Holder => ({
    seat: 'mca',
    level: 'ward',
    code,
    name: `Sample holder ${code}`,
    party,
    basis: 'elected',
    started_on: '2022-08-09',
    source_url: 'https://www.iebc.or.ke/',
});
const SEATS: SeatsData = {
    ...EMPTY_SEATS,
    parties: [
        {
            abbrev: 'UDA',
            name: 'United Democratic Alliance',
            coalition_2022: null,
            colour: null,
        },
    ],
    holders: [holder(285, 'UDA'), holder(286, 'UDA'), holder(287, 'IND')],
};
const constituency = index.get('ward', 285)!.p!;
const filter = (f: Partial<PlacesFilter> = {}): PlacesFilter => ({
    level: 'ward',
    within: { level: 'constituency', code: constituency },
    query: '',
    party: '',
    sort: 'voters',
    reversed: false,
    ...f,
});
const list = (f: Partial<PlacesFilter> = {}) =>
    listPlaces({ index, seats: SEATS, stats: STATS }, filter(f));
const codes = (f: Partial<PlacesFilter> = {}) =>
    list(f).rows.map((r) => r.unit.c);

describe('listPlaces', () => {
    it('lists every place of a level, and says how many there are', () => {
        for (const [level, n] of [
            ['county', 47],
            ['constituency', 290],
            ['ward', 1450],
        ] as const) {
            const { rows, of } = list({ level, within: null });
            expect(rows).toHaveLength(n);
            expect(of).toBe(n);
        }
    });

    it('orders by a figure, most first or fewest first', () => {
        expect(codes()).toEqual([285, 286, 288, 287]);
        expect(codes({ reversed: true })).toEqual([287, 288, 286, 285]);
        expect(codes({ sort: 'growth' })).toEqual([285, 288, 286, 287]);
    });

    it('keeps places with no figure last, either way round', () => {
        const county = (reversed: boolean) =>
            codes({ level: 'county', within: null, reversed });
        expect(county(false).slice(0, 2)).toEqual([47, 1]);
        expect(county(true).slice(0, 2)).toEqual([1, 47]);
    });

    it('orders by name, still showing the voters', () => {
        const { rows } = list({ sort: 'name' });
        const names = rows.map((r) => r.unit.n);
        expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
        expect(rows.every((r) => r.value !== null)).toBe(true);
    });

    it('narrows by part of a name, by code, and by the place it is in', () => {
        const within = { level: 'county', code: 47 } as const;
        const rows = list({ within, query: 'huru' }).rows;
        expect(rows.length).toBeGreaterThan(0);
        expect(
            rows.every(
                (r) =>
                    /huru/i.test(r.unit.n) &&
                    r.parents.endsWith('Nairobi City'),
            ),
        ).toBe(true);
        expect(codes({ within: null, query: '1450' })).toEqual([1450]);
        expect(list({ query: 'zzz' })).toEqual({ rows: [], of: 4 });
    });

    it('narrows to the wards an MCA’s party holds', () => {
        expect(codes({ party: 'UDA' })).toEqual([285, 286]);
        expect(codes({ party: 'IND' })).toEqual([287]);
        expect(list().rows.find((r) => r.unit.c === 288)!.holder).toBeNull();
    });

    it('still lists every place, by name, with no figures or office holders loaded', () => {
        const { rows } = listPlaces(
            { index, seats: EMPTY_SEATS, stats: EMPTY_STATS },
            filter({ level: 'county', within: null, sort: 'voters' }),
        );
        expect(rows).toHaveLength(47);
        expect(rows[0].unit.n).toBe('Baringo');
    });
});

describe('the choices offered', () => {
    it('counts the parties inside the place', () => {
        expect(
            partyOptions(index, SEATS, 'ward', {
                level: 'constituency',
                code: constituency,
            }),
        ).toEqual([
            { abbrev: 'UDA', name: 'United Democratic Alliance', count: 2 },
            { abbrev: 'IND', name: 'IND', count: 1 },
        ]);
    });

    it('offers the place on the map, a ward standing for its constituency', () => {
        expect(withinFor(index, null)).toBeNull();
        expect(withinFor(index, { level: 'county', code: 47 })).toEqual({
            level: 'county',
            code: 47,
        });
        expect(withinFor(index, { level: 'ward', code: 285 })).toEqual({
            level: 'constituency',
            code: constituency,
        });
        expect(levelInside(null)).toBe('county');
        expect(levelInside({ level: 'county', code: 47 })).toBe('constituency');
        expect(levelInside({ level: 'constituency', code: 1 })).toBe('ward');
    });
});
