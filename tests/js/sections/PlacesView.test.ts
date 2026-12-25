import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import PlacesView from '@/components/places/PlacesView.vue';
import { EMPTY_SEATS, type Holder, type SeatsData } from '@/lib/seats';
import { EMPTY_STATS } from '@/lib/stats';
import { REGISTER, realIndex as index } from '../fixtures/register';

// happy-dom has no IntersectionObserver.
vi.stubGlobal(
    'IntersectionObserver',
    class {
        observe() {}
        unobserve() {}
        disconnect() {}
    },
);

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
    parties: [
        {
            abbrev: 'UDA',
            name: 'United Democratic Alliance',
            colour: '#e8c23c',
        },
        {
            abbrev: 'ODM',
            name: 'Orange Democratic Movement',
            colour: '#e07b24',
        },
    ] as SeatsData['parties'],
    holders: [
        holder('governor', 'county', 47, 'UDA'),
        holder('governor', 'county', 1, 'ODM'),
        holder('mp', 'constituency', 274, 'UDA'),
        holder('mp', 'constituency', 275, 'ODM'),
        holder('mca', 'ward', 1445, 'UDA'),
    ],
};
const view = (stats = REGISTER) =>
    mount(PlacesView, {
        props: { index, seats: SEATS, stats, focus: null },
    });
type View = ReturnType<typeof view>;
const names = (w: View) =>
    w.findAll('[data-places] li').map((li) => li.find('button').text());
const count = (w: View) => w.get('[data-count]').text();
const filters = async (w: View) => {
    await w.get('[data-filters]').trigger('click');
};
const field = (w: View, name: string) => {
    const el = w.get(`[data-filter="${name}"]`);
    return el.element.tagName === 'SELECT' ? el : el.get('select');
};

describe('PlacesView', () => {
    it('starts with the counties, by voters', () => {
        const w = view();
        expect(count(w)).toContain('47 counties');
        expect(names(w)[0]).toContain('Nairobi City');
        expect(names(w)[0]).toContain('2,690,221');
    });

    it('narrows to a county’s wards, then to one party, and takes each filter off again', async () => {
        const w = view();
        await w.get('[data-level="ward"]').trigger('click');
        expect(count(w)).toContain('1,450 wards');
        await filters(w);
        await field(w, 'county').setValue('47');
        expect(count(w)).toContain('85 wards');
        await field(w, 'party').setValue('UDA');
        expect(names(w)).toHaveLength(1);
        expect(names(w)[0]).toContain('Hospital');
        await w.get('[data-active="party"]').trigger('click');
        expect(count(w)).toContain('85 wards');
    });

    it('keeps a party that still holds a seat in the new list, and drops one that does not', async () => {
        const w = view();
        await filters(w);
        await field(w, 'party').setValue('ODM');
        await w.get('[data-level="constituency"]').trigger('click');
        expect(w.find('[data-active="party"]').exists()).toBe(true);
        expect(names(w)).toHaveLength(1);
        await w.get('[data-level="ward"]').trigger('click');
        expect(w.find('[data-active="party"]').exists()).toBe(false);
        expect(count(w)).toContain('1,450 wards');
    });

    it('orders by any figure, and turns the order round', async () => {
        const w = view();
        await field(w, 'sort').setValue('growth');
        expect(names(w)[0]).toContain('Bomet');
        await w.get('[data-order]').trigger('click');
        expect(names(w)[0]).toContain('Nyeri');
    });

    it('filters as a name is typed, and hands over the place that is pressed', async () => {
        const w = view();
        await w.get('input').setValue('momb');
        await nextTick();
        expect(names(w)).toHaveLength(1);
        await w.get('[data-places] button').trigger('click');
        expect(w.emitted('pick')![0][0]).toMatchObject({ l: 'county', c: 1 });
    });

    it('says where a name is found when it is not in the list on show, and goes there', async () => {
        const w = view();
        await w.get('input').setValue('mathare');
        await nextTick();
        expect(names(w)).toHaveLength(0);
        const elsewhere = w.findAll('[data-elsewhere]');
        expect(elsewhere.map((b) => b.text())).toEqual([
            '1 constituency matches',
            '1 ward matches',
        ]);
        await elsewhere[0].trigger('click');
        expect(names(w)[0]).toContain('Mathare');
    });

    it('still lists every place with no figures loaded', () => {
        const w = view(EMPTY_STATS);
        expect(count(w)).toContain('47 counties');
        expect(names(w)[0]).toContain('Baringo');
    });
});
