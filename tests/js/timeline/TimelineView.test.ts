// The Timeline page: the chart, the choice of kind, what is to come, what is not decided, and the
// months. Sample people and parties only (./fixtures).
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TimelineView from '@/components/timeline/TimelineView.vue';
import { elections, index, nominations, records, seats } from './fixtures';

beforeEach(() => {
    vi.useFakeTimers({
        toFake: ['Date'],
        now: new Date('2026-12-28T09:00:00Z'),
    });
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const open = () =>
    mount(TimelineView, {
        props: { index, seats, elections, records, nominations },
        attachTo: document.body,
    });
const titles = (w: ReturnType<typeof open>, within: string) =>
    w.findAll(`${within} [data-entry] p.font-medium`).map((p) => p.text());

describe('the chart', () => {
    it('has a row for each kind, a bar for each month with entries, and today', () => {
        const w = open();
        const lanes = w.findAll('[data-strip] [data-lane]');
        expect(lanes.map((l) => l.attributes('data-lane'))).toEqual([
            'ruling',
            'seat',
            'party',
            'calendar',
        ]);
        // Rulings in the sample: Sep 2022, May 2024, Feb 2025, Jun, Aug, Sep, Oct and Nov 2026.
        expect(lanes[0].findAll('rect')).toHaveLength(8);
        expect(w.get('[data-today]').attributes('style')).toContain(
            'left: 86.67',
        );
        expect(w.get('[data-strip]').attributes('aria-label')).toContain(
            'August 2022 to August 2027',
        );
        w.unmount();
    });

    it('moves the list to a year, and to what is to come', async () => {
        // The list it is in scrolls; the frame of the app must stay where it is.
        const list = document.createElement('div');
        list.style.overflowY = 'auto';
        document.body.append(list);
        const moved = vi.fn();
        list.scrollTo = moved;
        const w = mount(TimelineView, {
            props: { index, seats, elections, records, nominations },
            attachTo: list,
        });
        await w.get('[data-year="2025"]').trigger('click');
        await vi.waitFor(() => expect(moved).toHaveBeenCalledTimes(1));
        expect(document.activeElement?.id).toBe('timeline-2025-11');

        await w.get('[data-year="2027"]').trigger('click');
        await vi.waitFor(() =>
            expect(document.activeElement?.id).toBe('timeline-ahead'),
        );
        expect(moved).toHaveBeenCalledTimes(2);
        w.unmount();
        list.remove();
    });
});

describe('the choice of kind', () => {
    it('counts each kind, and shows one when it is picked', async () => {
        const w = open();
        const chips = w
            .findAll('[data-kinds] label')
            .map((l) => l.text().replace(/\s+/g, ' '));
        expect(chips[0]).toMatch(/^Everything \d+$/);
        expect(chips.slice(1).map((c) => c.replace(/ \d+$/, ''))).toEqual([
            'Rulings',
            'Seats',
            'Parties',
            'IEBC dates',
        ]);

        await w.get('input[value="seat"]').setValue();
        expect(
            new Set(
                w
                    .findAll('[data-entry]')
                    .map((e) => e.attributes('data-entry')),
            ),
        ).toEqual(new Set(['seat']));
        expect(w.get('[data-kind-about]').text()).toContain(
            'seats that fell vacant',
        );
        expect(w.find('[data-open-cases]').exists()).toBe(false);
        expect(w.get('[data-lane="ruling"]').classes()).toContain('opacity-25');
        w.unmount();
    });

    it('can scroll its row of choices on a phone', () => {
        const w = open();
        expect(w.get('[data-kinds]').classes()).toEqual(
            expect.arrayContaining(['min-w-0', 'overflow-x-auto']),
        );
        w.unmount();
    });
});

describe('the list', () => {
    it('opens with what is to come, soonest first, and how far off it is', () => {
        const w = open();
        expect(titles(w, '[data-ahead]').slice(0, 2)).toEqual([
            'IEBC dates: Voter registration in every ward',
            'Seats: Migwani ward: by-election for MCA',
        ]);
        expect(w.get('[data-ahead] [data-when]').text()).toBe(
            '11 January to 9 February 2027, in 14 days',
        );
        w.unmount();
    });

    it('says what nobody has decided yet', () => {
        const w = open();
        const open_ = w.get('[data-open-cases]');
        expect(open_.text()).toContain('The name Sample (under appeal)');
        expect(open_.text()).toContain(
            'The Court of Appeal has not heard the appeal.',
        );
        expect(open_.find('[data-party-link="SPB"]').exists()).toBe(true);
        expect(open_.text()).not.toContain('Two accounts');
        w.unmount();
    });

    it('goes back month by month, newest first, with the day beside each entry', () => {
        const w = open();
        const months = w.findAll('[data-month]');
        expect(months[0].get('h4').text()).toBe('November 2026');
        expect(months[months.length - 1].get('h4').text()).toBe('August 2022');
        const october = w.get('[data-month="2026-10"]');
        expect(october.get('[data-day]').text()).toBe('13');
        expect(october.text()).toContain(
            'Source: Sample News, 14 October 2026 (one report)',
        );
        // A month is all that is known of this one.
        expect(months[0].get('[data-day]').text()).toBe(
            'The day is not on record',
        );
        w.unmount();
    });

    it('opens a place named in an entry, and each seat of a by-election day', async () => {
        const w = open();
        const day = w.get('[data-month="2025-11"] [data-rows]');
        expect(day.get('summary').text()).toBe('The 3 seats and who won them');
        await day.findAll('button')[1].trigger('click');
        await w
            .get('[data-month="2024-05"] [data-entry-place]')
            .trigger('click');
        expect(
            w.emitted('place')!.map(([u]) => (u as { n: string }).n),
        ).toEqual(['Magarini', 'Magarini']);
        w.unmount();
    });

    it('leads to the page that has more', async () => {
        const w = open();
        // IEBC's dates share their sources: one link under them, not one in each.
        expect(
            w.find('[data-ahead] [data-entry-page="handbook"]').exists(),
        ).toBe(false);
        await w.get('[data-ahead] [data-dates-sources]').trigger('click');
        await w
            .get('[data-month="2022-08"] [data-entry-page="votes"]')
            .trigger('click');
        expect(w.emitted('page')).toEqual([['handbook'], ['votes']]);
        w.unmount();
    });
});
