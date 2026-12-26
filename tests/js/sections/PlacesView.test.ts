import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
        attachTo: document.body,
    });
type View = ReturnType<typeof view>;
const names = (w: View) =>
    w.findAll('[data-places] li').map((li) => li.find('button').text());
const count = (w: View) => w.get('[data-count]').text();
/** The open list of choices: it is drawn at the end of the page. */
const choice = (value: string) =>
    document.querySelector<HTMLElement>(`[data-picker] [data-pick="${value}"]`);
const press = async (el: Element | null) => {
    expect(el).not.toBeNull();
    (el as HTMLElement).click();
    await flushPromises();
};
const choose = async (w: View, filter: string, value: string) => {
    if (!document.querySelector('[data-picker]'))
        await w.get(`[data-filter="${filter}"]`).trigger('click');
    await flushPromises();
    await press(choice(value));
};
const done = () => press(document.querySelector('[data-picker-done]'));
const button = (w: View, filter: string) => w.get(`[data-filter="${filter}"]`);
afterEach(() => {
    document.body.innerHTML = '';
});

describe('PlacesView', () => {
    it('starts with the counties, by voters', () => {
        const w = view();
        expect(count(w)).toContain('47 counties');
        expect(names(w)[0]).toContain('Nairobi City');
        expect(names(w)[0]).toContain('2,690,221');
    });

    it('narrows to a county’s wards, then to one party, and takes both off again', async () => {
        const w = view();
        // A county is not inside anything: there is no place to choose.
        expect(w.find('[data-filter="area"]').exists()).toBe(false);
        await w.get('[data-level="ward"]').trigger('click');
        expect(count(w)).toContain('1,450 wards');
        expect(button(w, 'area').text()).toBe('All of Kenya');
        await choose(w, 'area', 'county-47');
        expect(count(w)).toContain('85 wards');
        expect(button(w, 'area').text()).toBe('Nairobi City');
        expect(button(w, 'area').attributes('data-on')).toBe('true');
        await choose(w, 'party', 'UDA');
        // Another party can be added: the list stays open, and says what is left.
        expect(
            document.querySelector('[data-picker-done]')?.textContent,
        ).toContain('Show 1 ward');
        await done();
        expect(document.querySelector('[data-picker]')).toBeNull();
        expect(names(w)).toHaveLength(1);
        expect(names(w)[0]).toContain('Hospital');
        await w.get('[data-clear-filters]').trigger('click');
        expect(count(w)).toContain('1,450 wards');
        expect(w.find('[data-clear-filters]').exists()).toBe(false);
    });

    it('takes more than one party', async () => {
        const w = view();
        await choose(w, 'party', 'ODM');
        expect(names(w)).toHaveLength(1);
        await choose(w, 'party', 'UDA');
        expect(names(w)).toHaveLength(2);
        expect(button(w, 'party').text()).toBe('ODM, UDA');
        await choose(w, 'party', 'ODM');
        expect(button(w, 'party').text()).toBe('UDA');
    });

    it('keeps a party that still holds a seat in the new list, and drops one that does not', async () => {
        const w = view();
        await choose(w, 'party', 'ODM');
        await done();
        await w.get('[data-level="constituency"]').trigger('click');
        expect(button(w, 'party').text()).toBe('ODM');
        expect(names(w)).toHaveLength(1);
        await w.get('[data-level="ward"]').trigger('click');
        expect(button(w, 'party').text()).toBe('Any party');
        expect(count(w)).toContain('1,450 wards');
    });

    it('orders by any figure, and turns the order round', async () => {
        const w = view();
        await choose(w, 'sort', 'growth');
        expect(names(w)[0]).toContain('Bomet');
        expect(button(w, 'sort').attributes('aria-label')).toBe(
            'Sorted by Change since 2022, highest first',
        );
        await button(w, 'sort').trigger('click');
        await flushPromises();
        await press(document.querySelector('[data-order="reversed"]'));
        expect(names(w)[0]).toContain('Nyeri');
    });

    it('goes back to the voters when a level has no such figure', async () => {
        const w = view();
        await choose(w, 'sort', 'population');
        await w.get('[data-level="ward"]').trigger('click');
        expect(button(w, 'sort').text()).toBe('Registered voters');
    });

    it('shows the figure on the map', async () => {
        const w = view();
        await choose(w, 'sort', 'youth');
        await w.get('[data-show-on-map]').trigger('click');
        expect(w.emitted('showOnMap')).toEqual([['youth', 'county']]);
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
