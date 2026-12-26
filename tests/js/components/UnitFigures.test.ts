import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import UnitFigures from '@/components/map/UnitFigures.vue';
import type { StatsData } from '@/lib/stats';
import type { Unit } from '@/lib/units';

// Nairobi City's real figures (KNBS 2019 Volume I, IEBC 2022 register).
const STATS: StatsData = {
    census: {
        census_date: '2019-08-24',
        source_url: 'https://www.knbs.or.ke/x.pdf',
        source_ref: 'KNBS',
        counties: {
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
        kenya: { population: 4397073, households: 1506888 },
    },
    voters: {
        as_of: '2022-06-23',
        source_url: 'https://www.iebc.or.ke/docs/rov_per_caw.pdf',
        source_ref: 'IEBC',
        wards: { '1450': 19193 },
        constituencies: { '290': 123163 },
        counties: { '47': 2415310 },
        kenya: 2415310,
    },
};
const unit = (l: Unit['l'], c: number, n: string) => ({ l, c, n }) as Unit;

describe('UnitFigures', () => {
    it('shows a county’s voters and census, each with its source and date', () => {
        const w = mount(UnitFigures, {
            props: { unit: unit('county', 47, 'Nairobi City'), stats: STATS },
        });
        expect(w.find('h3').text()).toBe('Nairobi City in numbers');
        expect(w.find('[data-figure="voters"]').text()).toBe('2,415,310');
        expect(w.find('[data-figure="population"]').text()).toBe('4,397,073');
        expect(w.text()).toContain('703.9 sq km');
        expect(w.text()).toContain(
            'as of 23 June 2022. The total is all its wards added together.',
        );
        expect(w.text()).toContain('night of 24 August 2019');
    });

    it('shows only voters for a ward, with no census', () => {
        const w = mount(UnitFigures, {
            props: { unit: unit('ward', 1450, 'Kiamaiko'), stats: STATS },
        });
        expect(w.find('[data-figure="voters"]').text()).toBe('19,193');
        expect(w.find('[data-figure="population"]').exists()).toBe(false);
        expect(w.text()).not.toContain('added together');
    });

    it('shows the change since the register before, and the share aged 18 to 35', async () => {
        const w = mount(UnitFigures, {
            props: {
                unit: unit('county', 47, 'Nairobi City'),
                stats: {
                    census: null,
                    voters: {
                        ...STATS.voters!,
                        as_of: '2026-12-08',
                        counties: { '47': 2690221 },
                        groups: {
                            wards: {},
                            constituencies: {},
                            counties: {
                                '47': [527698, 501462, 308, 910336, 750384, 33],
                            },
                            kenya: [0, 0, 0, 0, 0, 0],
                        },
                        previous: STATS.voters!,
                    },
                },
            },
        });
        expect(w.text()).toContain('Registered voters, 2026');
        expect(w.find('[data-figure="change"]').text()).toBe(
            '+274,911 (+11.4%)',
        );
        expect(w.text()).toContain('Change since 2022');
        expect(w.find('[data-figure="youth"]').text()).toBe('38.3%');
        expect(w.text()).toContain('people who moved their vote to a new place');
        await w.find('[data-open-numbers]').trigger('click');
        expect(w.emitted('numbers')).toHaveLength(1);
    });

    it('shows nothing before the figures load', () => {
        const w = mount(UnitFigures, {
            props: {
                unit: unit('county', 47, 'Nairobi City'),
                stats: { census: null, voters: null },
            },
        });
        expect(w.find('section').exists()).toBe(false);
    });
});
