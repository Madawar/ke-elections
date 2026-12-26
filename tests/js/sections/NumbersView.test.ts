import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import NumbersView from '@/components/numbers/NumbersView.vue';
import type { MapLevel } from '@/lib/map/levels';
import { EMPTY_STATS, type StatsData } from '@/lib/stats';
import { REGISTER, realIndex as index } from '../fixtures/register';

const view = (at: [MapLevel, number] | null, stats: StatsData = REGISTER) =>
    mount(NumbersView, {
        props: {
            index,
            stats,
            theme: 'light' as const,
            unit: at ? index.get(...at)! : null,
        },
    });
const words = (w: ReturnType<typeof view>, chart: string) =>
    w.get(`[data-chart="${chart}"]`).text().replace(/\s+/g, ' ');

describe('the register', () => {
    it('leads with the voters of the place and what changed, with the source and its date', () => {
        const text = words(view(['county', 47]), 'register');
        expect(text).toContain(
            'Nairobi City has 2,690,221 registered voters, 274,911 more than in 2022.',
        );
        expect(text).toContain(
            'The number of voters went up by 11.4%. In all of Kenya it went up by 15.0%.',
        );
        expect(text).toContain('as of 8 December 2026');
        expect(text).toContain('is not final');
    });
    it('says so when a register shrank', () => {
        const text = words(view(['ward', 287]), 'register');
        expect(text).toContain('fewer than in 2022');
        expect(text).toContain('The number of voters went down by 46.5%.');
    });
    it('explains why Kenya’s figure is under the one IEBC announces', () => {
        expect(words(view(null), 'register')).toContain(
            'IEBC’s own total is 25,442,749. It also counts 9,943 voters who live outside Kenya and 6,831 in prisons.',
        );
        expect(words(view(['county', 47]), 'register')).not.toContain(
            'prisons',
        );
    });
    it('says what to do when the figures have not loaded', () => {
        const w = view(null, EMPTY_STATS);
        expect(w.text()).toContain('The figures have not loaded.');
        expect(w.find('[data-chart]').exists()).toBe(false);
    });
});

describe('a hundred people', () => {
    it('draws exactly a hundred, each group beside its count', () => {
        const w = view(['county', 47]);
        expect(w.findAll('[data-person]')).toHaveLength(100);
        const text = words(w, 'hundred');
        expect(text).toContain('47 would be women and 53 men.');
        expect(text).toContain('501,462 voters');
        expect(text).toContain('another 341 voters as others');
    });
});

describe('the ranked bars', () => {
    it('lists what is inside, most first, a few at a time', async () => {
        const w = view(null);
        const names = () =>
            w.findAll('[data-bar]').map((b) => b.find('span').text());
        expect(names().slice(0, 2)).toEqual(['Nairobi City', 'Kiambu']);
        expect(names()).toHaveLength(10);
        await w.get('[data-show-all]').trigger('click');
        expect(names()).toHaveLength(47);
    });
    it('ranks by another figure, with Kenya’s share to read it against', async () => {
        const w = view(null);
        await w.get('[data-chart="ranked"] select').setValue('growth');
        expect(w.get('[data-bar]').text()).toContain('Bomet');
        expect(words(w, 'ranked')).toContain('Kenya, +15.0%');
    });
    it('shows a ward among its neighbours, itself picked out', () => {
        const w = view(['ward', 1445]);
        const own = w.findAll('[data-bar][aria-current="true"]');
        expect(own.map((b) => b.attributes('data-bar'))).toEqual(['1445']);
        expect(words(w, 'ranked')).toContain('The 6 wards of Mathare');
    });
    it('opens the numbers of a place that is pressed', async () => {
        const w = view(['county', 47]);
        await w.get('[data-bar]').trigger('click');
        expect(w.emitted('go')![0][0]).toMatchObject({ l: 'constituency' });
    });
    it('offers to colour the map only by a figure the map has', async () => {
        const w = view(null);
        const offer = () =>
            w
                .findAll('button')
                .find((b) => b.text() === 'Show on the map');
        await offer()!.trigger('click');
        expect(w.emitted('showOnMap')).toEqual([['voters']]);
        await w.get('[data-chart="ranked"] select').setValue('women');
        expect(offer()).toBeUndefined();
    });
});

describe('the strips', () => {
    it('sets the place among every other of its kind, with the ends named', () => {
        const w = view(['county', 47]);
        const strip = w.get('[data-strip="youth"]').text();
        expect(strip).toContain('38.3%');
        expect(strip).toContain('29th of 47 counties');
        expect(strip).toContain('Kirinyaga');
        expect(strip).toContain('Mandera');
    });
    it('is read with the arrow keys, one place at a time', async () => {
        const w = view(['county', 47]);
        const slider = w.get('[data-strip="voters"] [role="slider"]');
        await slider.trigger('keydown', { key: 'ArrowLeft' });
        expect(slider.attributes('aria-valuetext')).toBe('Kiambu, 1,428,120');
        await slider.trigger('blur');
        expect(slider.attributes('aria-valuetext')).toContain('1st of 47');
    });
    it('has no census strips below a county', () => {
        expect(
            view(['ward', 1445]).find('[data-strip="population"]').exists(),
        ).toBe(false);
    });
});

describe('the census', () => {
    it('puts a county beside Kenya', () => {
        const w = view(['county', 47]);
        const text = words(w, 'census');
        expect(text).toContain('4,397,073 people were counted in Nairobi City');
        expect(w.findAll('[data-square]')).toHaveLength(2);
        expect(text).toContain('6,247');
        expect(text).toContain('24 August 2019');
    });
    it('says that a ward has none of its own, and leads to its county', async () => {
        const w = view(['ward', 1445]);
        expect(words(w, 'census')).toContain(
            'The census results are given for whole counties only, so there are none for Hospital.',
        );
        await w.get('[data-chart="census"] button').trigger('click');
        expect(w.emitted('go')![0][0]).toMatchObject({ l: 'county', c: 47 });
    });
});

it('steps back up through the places above', async () => {
    const w = view(['ward', 1445]);
    const steps = w.findAll('nav button');
    expect(steps.map((b) => b.text())).toEqual([
        'Kenya',
        'Nairobi City',
        'Mathare',
    ]);
    await steps[0].trigger('click');
    expect(w.emitted('go')).toEqual([[null]]);
});
