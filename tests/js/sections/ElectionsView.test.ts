import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ElectionsView from '@/components/elections/ElectionsView.vue';
import PlaceTrail from '@/components/places/PlaceTrail.vue';
import type { MapLevel } from '@/lib/map/levels';
import { EMPTY_SEATS } from '@/lib/seats';
import { ELECTIONS, NOMINATIONS, PARTIES } from '../fixtures/elections';
import { RECORDS } from '../fixtures/parties';
import { realIndex as index } from '../fixtures/register';

type Page = 'elections' | 'votes' | 'alliances' | 'timeline';
const outlines = {
    width: 720,
    height: 908,
    counties: { '1': 'M0 0L9 9Z', '47': 'M9 9L18 18Z' },
};
let down = false;
const calls: string[] = [];
beforeEach(() => {
    vi.useFakeTimers({
        toFake: ['Date'],
        now: new Date('2026-12-25T09:00:00Z'),
    });
    down = false;
    calls.length = 0;
    vi.stubGlobal('fetch', async (url: string) => {
        calls.push(url);
        if (down) throw new TypeError('offline');
        const body = url.includes('elections')
            ? ELECTIONS
            : url.includes('nominations')
              ? NOMINATIONS
              : outlines;
        return { ok: true, status: 200, url, json: async () => body };
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});
async function open(
    page: Page,
    at: [MapLevel, number] | null = null,
    more: { records?: typeof RECORDS; follow?: string } = {},
) {
    const w = mount(ElectionsView, {
        props: {
            ...more,
            page,
            index,
            seats: { ...EMPTY_SEATS, parties: PARTIES },
            theme: 'light' as const,
            unit: at ? index.get(...at)! : null,
            outlinesUrl: '/boundaries/county-outlines.json',
        },
    });
    await flushPromises();
    return w;
}
const words = (w: { text: () => string }) => w.text().replace(/\s+/g, ' ');

describe('the Elections section', () => {
    it('switches between its pages, and links to the sources', async () => {
        const w = await open('elections');
        await w.get('[data-elections-page="alliances"]').trigger('click');
        await w.get('[data-open-sources]').trigger('click');
        expect(w.emitted('page')).toEqual([['alliances'], ['sources']]);
        // Its data is asked for once, however often the page changes.
        await w.setProps({ page: 'votes' });
        expect(calls).toHaveLength(3);
    });
    it('says what to do when nothing has loaded, and tries again', async () => {
        down = true;
        const w = await open('votes');
        expect(words(w)).toContain('The results have not loaded.');
        down = false;
        await w
            .findAll('button')
            .find((b) => b.text() === 'Try again')!
            .trigger('click');
        await flushPromises();
        expect(w.find('[data-chart="presidential"]').exists()).toBe(true);
    });
});

describe('the 2027 page', () => {
    it('counts the days and lists the people with their proof, by name', async () => {
        const w = await open('elections');
        expect(words(w)).toContain('228 days to the general election');
        const list = w.get('[data-race="president"]');
        expect(
            list.findAll('li').map((l) => l.get('.font-semibold').text()),
        ).toEqual([
            'Sample Abdi',
            'Sample Kamau',
            'Sample Njeri',
            'Sample Zawadi',
        ]);
        expect(words(list)).toContain('Sample Abdi, party not recorded yet');
        expect(words(list)).toContain('Sample Njeri, Independent');
        expect(words(list)).toContain(
            'Declared on 6 June 2026: Sample Times, 7 June 2026 and two.example',
        );
        expect(words(list)).toContain('Withdrew on 6 June 2026');
        expect(words(w)).toContain('Last checked 25 December 2026.');
        expect(words(w)).toContain('IEBC has not cleared anyone yet.');
    });
    it('shows every ballot paper of a ward, and says when nobody is recorded', async () => {
        const w = await open('elections', ['ward', 1376]);
        const races = w.findAll('[data-race]');
        expect(races.map((r) => r.attributes('data-race'))).toEqual([
            'president',
            'governor',
            'senator',
            'woman_rep',
            'mp',
            'mca',
        ]);
        expect(words(races[1])).toContain('Sample Wafula, Sample Party B');
        expect(words(races[1])).toContain('Chosen by the party');
        expect(words(races[4])).toContain('Nobody recorded yet');
        // The president's list is short here until it is asked for.
        expect(races[0].find('li').exists()).toBe(false);
        expect(words(races[0])).toContain(
            'Sample Abdi, Sample Kamau, Sample Njeri and Sample Zawadi.',
        );
        await w.get('[data-president-list]').trigger('click');
        expect(w.get('[data-race="president"]').findAll('li')).toHaveLength(4);
    });
    it('names a running mate only where somebody has, with the source', async () => {
        const list = (
            await open('elections', null, { records: RECORDS })
        ).get('[data-race="president"]');
        expect(list.findAll('[data-running-mate]')).toHaveLength(1);
        expect(words(list)).toContain(
            'Running mate: Sample Atieno, named by the party on 2 December 2026.',
        );
        // Without the records the list is whole all the same.
        expect((await open('elections')).find('[data-running-mate]').exists()).toBe(false);
    });
    it('shows how earlier nominations went', async () => {
        const text = words(
            (await open('elections')).get('[data-chart="past-nominations"]'),
        );
        expect(text).toContain('Member of Parliament10.0 5.0');
        expect(text).toContain('727 of 1,454');
        expect(text).toContain('IEBC’s committee decided 350 disputes.');
    });
});

describe('past votes', () => {
    it('shows every candidate, the turnout and the court’s decision', async () => {
        const w = await open('votes');
        await w.get('[data-election="2017-08-08"]').trigger('click');
        const text = words(w.get('[data-chart="presidential"]'));
        expect(w.findAll('[data-candidate]')).toHaveLength(3);
        expect(text).toContain('Sample One Sample Party A');
        expect(text).toContain(
            '1,000 valid votes, and 100 ballots rejected. 55.0% of 2,000 registered voters voted.',
        );
        expect(text).toContain('annulled this result');
        expect(w.findAll('[data-share-map]')).toHaveLength(2);
    });
    it('shows who stood beside each candidate, once that has loaded', async () => {
        const w = await open('votes', null, { records: RECORDS });
        await w.get('[data-election="2017-08-08"]').trigger('click');
        const [one, two] = w.findAll('[data-candidate]');
        expect(words(one)).toContain('with Sample Mate');
        expect(two.find('[data-with]').exists()).toBe(false);
    });
    it('goes to a county from a map, and shows who won its seats', async () => {
        const w = await open('votes');
        expect(w.find('[data-chart="seat-history"]').exists()).toBe(false);
        await w.setProps({ unit: index.get('constituency', 1)! });
        expect(words(w)).toContain('These are the whole county’s votes.');
        const mp = words(w.get('[data-history="mp"]'));
        expect(mp).toContain('2013Sample AAA 1AAA');
        expect(mp).toContain('2017Sample DDD 1DDD');
        // Its own seat first, then its county's in the order of the ballot papers.
        expect(
            w
                .findAll('[data-history]')
                .map((b) => b.attributes('data-history')),
        ).toEqual(['mp', 'governor', 'senator', 'woman_rep']);
    });
});

describe('party alliances', () => {
    it('opens on the party it was asked for, if the page has it', async () => {
        const w = await open('alliances', null, { follow: 'AAA' });
        expect(words(w.get('[data-story]'))).toContain('Sample Party A');
        const none = await open('alliances', null, { follow: 'NOPE' });
        expect(none.find('[data-story]').exists()).toBe(false);
    });
    it('groups the parties, and tells one party’s story when it is picked', async () => {
        const w = await open('alliances');
        expect(w.find('[data-story]').exists()).toBe(false);
        await w.get('[data-node="2013 AAA"]').trigger('click');
        const story = words(w.get('[data-story]'));
        expect(story).toContain('Sample Party A');
        expect(story).toContain('2013In First, with CCC. 6 MPs elected.');
        // The party ends there: it has no line of its own for today.
        expect(story).toMatch(/2017Became part of Sample Party D\.$/);
        expect(w.get('[data-node="2017 DDD"]').attributes('aria-pressed')).toBe(
            'false',
        );
        await w.get('select').setValue('BBB');
        expect(words(w.get('[data-story]'))).toContain('NowIn Renamed.');
        expect(w.findAll('[data-event]')).toHaveLength(1);
        // Pressing the party again lets it go.
        await w.get('[data-node="now BBB"]').trigger('click');
        expect(w.find('[data-story]').exists()).toBe(false);
    });
    it('has the Timeline as its fourth page, without the trail of places', async () => {
        const w = await open('timeline', null, { records: RECORDS });
        expect(
            w.findAll('[data-elections-page]').map((b) => b.text()),
        ).toEqual(['2027', 'Past votes', 'Alliances', 'Timeline']);
        expect(
            w.get('[data-elections-page="timeline"]').attributes('aria-pressed'),
        ).toBe('true');
        expect(w.get('[data-timeline] h2').text()).toBe(
            'From one election to the next',
        );
        expect(w.findComponent(PlaceTrail).exists()).toBe(false);
        // The general election the list starts from, with the result's own source.
        expect(words(w.get('[data-month="2022-08"]'))).toContain(
            'General election',
        );
    });
    it('marks an agreement that is announced but not registered', async () => {
        const w = await open('alliances');
        expect(words(w.get('[data-announced]'))).toBe(
            'Announced for 2027 and not registered: Planned, 10 August 2026.',
        );
        expect(words(w.get('[data-agreement="planned"]'))).toContain(
            'Announced, not registered',
        );
        expect(words(w.findAll('[data-event]')[0])).toContain(
            'Source: one.example and two.example',
        );
    });
});
