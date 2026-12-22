import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    barScale,
    dotPath,
    hundredVoters,
    insideOf,
    kenyaCensus,
    nearestPoint,
    ordinal,
    stripFor,
} from '@/lib/numbers';
import type { StatsData, VoterGroups } from '@/lib/stats';
import { type Unit, UnitIndex } from '@/lib/units';

const index = UnitIndex.fromRows(
    JSON.parse(readFileSync('public/boundaries/units.json', 'utf8')) as Unit[],
);
// Nairobi City in the December 2026 register.
const NAIROBI: VoterGroups = [527698, 501462, 308, 910336, 750384, 33];
const wards = { '285': 26930, '286': 26901, '287': 13222, '288': 16127 };
const STATS: StatsData = {
    census: {
        census_date: '2019-08-24',
        source_url: 'https://www.knbs.or.ke/x.pdf',
        source_ref: 'KNBS',
        // Two counties' real figures.
        counties: {
            '5': {
                population: 143920,
                male: 76103,
                female: 67813,
                intersex: 4,
                households: 37963,
                household_population: 141909,
                average_household_size: 3.7,
                land_area_sq_km: 6253.3,
                density_per_sq_km: 23,
            },
            '47': {
                population: 4397073,
                male: 2192452,
                female: 2204376,
                intersex: 245,
                households: 1506888,
                household_population: 4337080,
                average_household_size: 2.9,
                land_area_sq_km: 703.9,
                density_per_sq_km: 6247,
            },
        },
        kenya: { population: 47564296, households: 12143913 },
    },
    voters: {
        as_of: '2026-12-08',
        source_url: 'https://www.iebc.or.ke/x.pdf',
        source_ref: 'IEBC',
        wards,
        constituencies: {},
        counties: { '1': 700000, '5': 90000, '47': 2690221 },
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

describe('hundredVoters', () => {
    it('is always exactly 100 people, to the nearest whole person', () => {
        const { groups, others } = hundredVoters(NAIROBI)!;
        expect(groups.map((g) => g.people)).toEqual([19, 28, 34, 19]);
        expect(groups.reduce((a, g) => a + g.people, 0)).toBe(100);
        expect(groups[0]).toMatchObject({
            label: 'women aged 18 to 35',
            voters: 501462,
        });
        expect(others).toBe(341);
        for (const g of [
            [1, 1, 0, 1, 0, 0],
            [1, 2, 0, 3, 5, 0],
            [7, 7, 0, 7, 7, 1],
        ] as VoterGroups[])
            expect(
                hundredVoters(g)!.groups.reduce((a, x) => a + x.people, 0),
            ).toBe(100);
    });

    it('is nothing for a register without the breakdown', () => {
        expect(hundredVoters(null)).toBeNull();
        expect(hundredVoters([0, 0, 0, 0, 0, 0])).toBeNull();
    });
});

describe('insideOf', () => {
    it('ranks the units one level in, and a ward among its neighbours', () => {
        const ward = index.get('ward', 287)!;
        const constituency = { level: 'constituency', code: ward.p! } as const;
        const inside = insideOf(index, STATS, constituency, 'voters');
        expect(inside.level).toBe('ward');
        expect(inside.rows.map((r) => r.unit.c)).toEqual([285, 286, 288, 287]);
        const among = insideOf(
            index,
            STATS,
            { level: 'ward', code: 287 },
            'voters',
        );
        expect(among.parent?.c).toBe(ward.p);
        expect(among.rows.filter((r) => r.own).map((r) => r.unit.c)).toEqual([
            287,
        ]);
        expect(insideOf(index, STATS, null, 'voters').rows[0].unit.c).toBe(47);
    });

    it('draws a fall to the left of zero and a rise to the right', () => {
        const scale = barScale([80, -20], null);
        expect(scale.zero).toBe(20);
        expect(scale.bar(80)).toEqual({ left: 20, width: 80 });
        expect(scale.bar(-20)).toEqual({ left: 0, width: 20 });
        // Shares start at zero, never at the lowest one.
        expect(barScale([30, 49], 38).bar(30).left).toBe(0);
    });
});

describe('stripFor', () => {
    it('places every unit between the lowest and the highest, and ranks this one', () => {
        const strip = stripFor(STATS, 'voters', { level: 'ward', code: 288 })!;
        expect(strip.points.map((p) => p.code)).toEqual([287, 288, 286, 285]);
        expect(strip.points[0].at).toBe(0);
        expect(strip.points[3].at).toBe(100);
        expect(strip.own).toMatchObject({ value: 16127, rank: 3, of: 4 });
        expect(strip.reference).toMatchObject({ label: 'Middle ward' });
        expect(nearestPoint(strip, 98).code).toBe(286);
    });

    it('marks Kenya’s own figure for a share, and has no place of its own for Kenya', () => {
        const strip = stripFor(STATS, 'growth', { level: 'ward', code: 285 })!;
        expect(strip.reference?.label).toBe('Kenya');
        expect(strip.reference?.value).toBeCloseTo(15.04, 2);
        expect(stripFor(STATS, 'voters', null)!.own).toBeNull();
        expect(
            stripFor(STATS, 'population', { level: 'ward', code: 1 }),
        ).toBeNull();
    });
});

describe('the census', () => {
    it('works Kenya out from its counties', () => {
        const kenya = kenyaCensus(STATS)!;
        expect(kenya.population).toBe(47564296);
        expect(kenya.density).toBe(
            Math.round((143920 + 4397073) / (6253.3 + 703.9)),
        );
        expect(kenya.household).toBeCloseTo(2.9, 1);
    });

    it('draws one dot for each person, the same way every time', () => {
        expect(dotPath(82).match(/M/g)).toHaveLength(82);
        expect(dotPath(6)).toBe(dotPath(6));
        expect(dotPath(0)).toBe('');
    });
});

it('writes places in order', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 111, 1450].map(ordinal)).toEqual([
        '1st',
        '2nd',
        '3rd',
        '4th',
        '11th',
        '12th',
        '13th',
        '21st',
        '22nd',
        '111th',
        '1,450th',
    ]);
});
