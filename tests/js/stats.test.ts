import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    OUTSIDE_WARDS,
    type StatsData,
    type VoterGroups,
    breaksFor,
    buildStatLegend,
    classLabels,
    classOf,
    formatMeasure,
    measureOf,
    measureSource,
    measuresAt,
    rankOf,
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

// The December 2026 register for the same places, beside the one above.
const NAIROBI: VoterGroups = [527698, 501462, 308, 910336, 750384, 33];
const NOW: StatsData = {
    census: STATS.census,
    voters: {
        as_of: '2026-12-08',
        source_url: 'https://www.iebc.or.ke/uploads/resources/x.pdf',
        source_ref: 'IEBC, voter registration statistics',
        wards: {},
        constituencies: {},
        counties: { '47': 2690221 },
        kenya: 25425975,
        groups: {
            wards: {},
            constituencies: {},
            counties: { '47': NAIROBI },
            kenya: [5185415, 4668627, 3955, 7716819, 7850661, 498],
        },
        previous: { ...STATS.voters!, kenya: 22102532 },
    },
};
const LIGHT = { name: 'light', noData: '#eee' } as const;

describe('levels', () => {
    it('colours the census by county, and voters one level inside the focus', () => {
        expect(statLevel('population', null)).toBe('county');
        expect(statLevel('population', 'county')).toBe('county');
        expect(statLevel('voters', null)).toBe('county');
        expect(statLevel('voters', 'county')).toBe('constituency');
        expect(statLevel('voters', 'constituency')).toBe('ward');
        expect(statLevel('voters', 'ward')).toBe('ward');
        expect(statLevel('growth', 'county')).toBe('constituency');
        expect(statLevel('youth', null)).toBe('county');
    });

    it('reads the values of a level by IEBC code', () => {
        expect(statValues(STATS, 'population', 'county').get(47)).toBe(4397073);
        expect(statValues(STATS, 'population', 'ward').size).toBe(0);
        expect(statValues(STATS, 'voters', 'ward').get(2)).toBe(16132);
        expect(statValues(STATS, 'voters', 'constituency').get(1)).toBe(93561);
    });
});

describe('measures', () => {
    const nairobi = { level: 'county', code: 47 } as const;

    it('works out changes and shares from the two registers', () => {
        expect(measureOf(NOW, 'voters', nairobi)).toBe(2690221);
        expect(measureOf(NOW, 'added', nairobi)).toBe(274911);
        expect(measureOf(NOW, 'growth', nairobi)).toBeCloseTo(11.38, 2);
        expect(measureOf(NOW, 'youth', nairobi)).toBeCloseTo(38.27, 2);
        expect(measureOf(NOW, 'women', nairobi)).toBeCloseTo(46.53, 2);
        expect(measureOf(NOW, 'growth', null)).toBeCloseTo(15.04, 2);
        expect(measureOf(NOW, 'density', nairobi)).toBe(6247);
        expect(measureOf(NOW, 'household', nairobi)).toBe(2.9);
    });

    it('has no change or shares for a register that comes without them', () => {
        expect(measureOf(STATS, 'growth', nairobi)).toBeNull();
        expect(measureOf(STATS, 'youth', nairobi)).toBeNull();
        expect(measuresAt(STATS, 'county')).toEqual([
            'voters',
            'population',
            'density',
            'household',
        ]);
        expect(measuresAt(STATS, 'ward')).toEqual(['voters']);
    });

    it('never gives the census to a constituency or a ward', () => {
        expect(
            measureOf(NOW, 'population', { level: 'ward', code: 47 }),
        ).toBeNull();
    });

    it('writes each kind of value one way', () => {
        expect(formatMeasure('voters', 2690221)).toBe('2,690,221');
        expect(formatMeasure('added', 274911)).toBe('+274,911');
        expect(formatMeasure('added', -322)).toBe('\u2212322');
        expect(formatMeasure('growth', 11.38)).toBe('+11.4%');
        expect(formatMeasure('growth', -0.04)).toBe('0.0%');
        expect(formatMeasure('youth', 38.27)).toBe('38.3%');
        expect(formatMeasure('household', 2.9)).toBe('2.9');
    });

    it('ranks a unit among all of its level', () => {
        const values = statValues(STATS, 'voters', 'county');
        expect(rankOf(values, 47)).toEqual({ rank: 1, of: 3 });
        expect(rankOf(values, 5)).toEqual({ rank: 3, of: 3 });
        expect(rankOf(values, 9)).toBeNull();
    });

    it('names both registers, and people who moved, beside a change', () => {
        expect(measureSource(NOW, 'voters')).toBe(
            'Source: IEBC, voters’ register, as of 8 December 2026.',
        );
        expect(measureSource(NOW, 'growth')).toContain('23 June 2022');
        expect(measureSource(NOW, 'growth')).toContain('moved');
        expect(measureSource(NOW, 'density')).toContain('24 August 2019');
    });

    it('keeps the voters in no ward in step with the file they come from', () => {
        const [header, row] = readFileSync(
            'data/sources/stats/registered_voters_outside_wards.csv',
            'utf8',
        )
            .trim()
            .split('\n')
            .map((line) => line.split(','));
        const of = (name: string) => row[header.indexOf(name)];
        expect(OUTSIDE_WARDS[of('as_of')]).toEqual({
            diaspora: Number(of('diaspora')),
            prisons: Number(of('prisons')),
        });
        expect(Number(of('national_total'))).toBe(
            NOW.voters!.kenya + Number(of('diaspora')) + Number(of('prisons')),
        );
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
            'Fewer than 220,000',
            '220,000 to 329,999',
            '330,000 or more',
        ]);
        expect(classLabels([34, 38], { percent: true })).toEqual([
            'Less than 34%',
            '34% to 37.9%',
            '38% or more',
        ]);
        expect(
            classLabels([12, 14], { percent: true, change: true, falls: true }),
        ).toEqual(['Up less than 12%, or down', 'Up 12% to 13.9%', 'Up 14% or more']);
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
        expect(legend.title).toBe('Registered voters in each county, 2022');
        expect(legend.chipLabel).toBe('Registered voters, 2022');
        expect(legend.rows.map((r) => r.colour)).toEqual([...c.ramp]);
        expect(legend.rows.every((r) => r.count === undefined)).toBe(true);
        expect(legend.note).toContain('as of 23 June 2022');
        // What the colours mean is said first and plainly; the note is the source alone.
        expect(legend.lead).toContain('Darker means more voters.');
        expect(buildStatLegend(STATS, c, null, 'dark').lead).toContain(
            'Lighter means more voters.',
        );
        expect(legend.note).toMatch(/^Source: [^.]+\.$/);

        const pop = buildStatLegend(
            STATS,
            statColouring(STATS, 'population', 'county', {
                name: 'light',
                noData: '#eee',
            }),
            { name: 'Nairobi City', level: 'county' },
        );
        expect(pop.title).toBe(
            'Population in Nairobi City, 2019 census',
        );
        expect(pop.note).toContain('night of 24 August 2019');
    });

    it('keys a change with both years, in percent steps', () => {
        const counties = { '1': 700000, '5': 110000, '47': 2690221 };
        const stats: StatsData = {
            ...NOW,
            voters: { ...NOW.voters!, counties },
        };
        const c = statColouring(stats, 'growth', null, LIGHT);
        const legend = buildStatLegend(stats, c, null);
        expect(legend.title).toBe(
            'Change in voters in each county, 2022 to 2026',
        );
        expect(legend.rows[0].label).toMatch(/^Up less than \d+%/);
        expect(legend.note).toContain('people who moved their vote to a new place');
        expect(legend.note).toContain('as of 8 December 2026');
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
