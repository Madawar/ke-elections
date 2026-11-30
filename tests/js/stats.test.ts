import { describe, expect, it } from 'vitest';
import {
    type StatsData,
    breaksFor,
    buildStatLegend,
    classLabels,
    classOf,
    roundTwo,
    statColouring,
    statLevel,
    statValues,
    unitFigures,
} from '@/lib/stats';
import { fillColor } from '@/lib/map/colouring';

// Real figures for three counties (KNBS 2019 Volume I, IEBC 2022 register), and made-up small
// numbers only where a test needs a shape, never presented as data.
const STATS: StatsData = {
    census: {
        census_date: '2019-08-24',
        source_url: 'https://www.knbs.or.ke/x.pdf',
        source_ref: 'KNBS 2019 Volume I',
        counties: {
            '1': {
                population: 1208333,
                male: 610257,
                female: 598046,
                intersex: 30,
                households: 378422,
                household_population: 1190987,
                average_household_size: 3.1,
                land_area_sq_km: 219.9,
                density_per_sq_km: 5495,
            },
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
        kenya: { population: 5749326, households: 1923273 },
    },
    voters: {
        as_of: '2022-06-23',
        source_url: 'https://www.iebc.or.ke/docs/rov_per_caw.pdf',
        source_ref: 'IEBC',
        wards: { '1': 17817, '2': 16132 },
        constituencies: { '1': 93561 },
        counties: { '1': 641913, '5': 81453, '47': 2415310 },
        kenya: 3138676,
    },
};

describe('levels', () => {
    it('colours the census by county, and voters one level inside the focus', () => {
        expect(statLevel('population', null)).toBe('county');
        expect(statLevel('population', 'county')).toBe('county');
        expect(statLevel('voters', null)).toBe('county');
        expect(statLevel('voters', 'county')).toBe('constituency');
        expect(statLevel('voters', 'constituency')).toBe('ward');
        expect(statLevel('voters', 'ward')).toBe('ward');
    });

    it('reads the values of a level by IEBC code', () => {
        expect(statValues(STATS, 'population', 'county').get(47)).toBe(4397073);
        expect(statValues(STATS, 'population', 'ward').size).toBe(0);
        expect(statValues(STATS, 'voters', 'ward').get(2)).toBe(16132);
        expect(statValues(STATS, 'voters', 'constituency').get(1)).toBe(93561);
    });
});

describe('steps', () => {
    it('rounds to two significant figures', () => {
        expect(roundTwo(217030)).toBe(220000);
        expect(roundTwo(9928)).toBe(9900);
        expect(roundTwo(1208333)).toBe(1200000);
    });

    it('splits the values into fifths, rounded, without repeats', () => {
        const values = Array.from({ length: 100 }, (_, i) => (i + 1) * 1000);
        expect(breaksFor(values)).toEqual([21000, 41000, 61000, 81000]);
        expect(breaksFor([5, 5, 5, 5, 5, 6])).toEqual([]);
        expect(breaksFor([])).toEqual([]);
    });

    it('puts a value in its step, a break starting the step above', () => {
        const breaks = [10, 20, 30, 40];
        expect(classOf(9, breaks)).toBe(0);
        expect(classOf(10, breaks)).toBe(1);
        expect(classOf(45, breaks)).toBe(4);
    });

    it('labels the steps in plain words', () => {
        expect(classLabels([220000, 330000])).toEqual([
            'Under 220,000',
            '220,000 to 329,999',
            '330,000 or more',
        ]);
    });
});

describe('colouring and legend', () => {
    it('colours every county with a figure, darker for more', () => {
        const c = statColouring(STATS, 'population', null, {
            name: 'light',
            noData: '#eee',
        });
        expect(c.level).toBe('county');
        expect(c.colours.size).toBe(3);
        const step = (code: number) => c.ramp.indexOf(c.colours.get(code)!);
        expect(step(5)).toBe(0);
        expect(step(47)).toBeGreaterThan(step(5));
    });

    it('is drawn on the layer of its level, and by ancestor below it', () => {
        const c = statColouring(STATS, 'voters', 'county', {
            name: 'dark',
            noData: '#000',
        });
        const colouring = {
            mode: {
                kind: 'stat' as const,
                stat: 'voters' as const,
                level: c.level,
            },
            colours: c.colours,
            fallback: '#000',
        };
        expect(fillColor(colouring, 'constituency', new Map(), 'n')).not.toBe(
            'n',
        );
        expect(fillColor(colouring, 'county', new Map(), 'n')).toBe('n');
        expect(
            JSON.stringify(fillColor(colouring, 'ward', new Map(), 'n', true)),
        ).toContain('constituency_code');
    });

    it('keys the steps with the source, the date and what the figures leave out', () => {
        const c = statColouring(STATS, 'voters', null, {
            name: 'light',
            noData: '#eee',
        });
        const legend = buildStatLegend(STATS, c, null);
        expect(legend.title).toBe('Registered voters by county, 2022');
        expect(legend.chipLabel).toBe('Registered voters, 2022');
        expect(legend.rows.map((r) => r.colour)).toEqual([...c.ramp]);
        expect(legend.rows.every((r) => r.count === undefined)).toBe(true);
        expect(legend.note).toContain('as of 23 June 2022');
        expect(legend.note).toContain('Each figure adds up its wards.');
        expect(legend.note).toContain('abroad or in prisons');

        const pop = buildStatLegend(
            STATS,
            statColouring(STATS, 'population', 'county', {
                name: 'light',
                noData: '#eee',
            }),
            'Nairobi City',
        );
        expect(pop.title).toBe(
            'Population by county, 2019 census: Nairobi City',
        );
        expect(pop.note).toContain('census night 24 August 2019');
    });
});

describe('a unit’s figures', () => {
    it('gives voters at every level and the census for counties only', () => {
        expect(unitFigures(STATS, 'county', 47)).toEqual({
            voters: 2415310,
            census: STATS.census!.counties['47'],
        });
        expect(unitFigures(STATS, 'constituency', 1)).toEqual({
            voters: 93561,
            census: null,
        });
        expect(unitFigures(STATS, 'ward', 99)).toEqual({
            voters: null,
            census: null,
        });
    });
});
