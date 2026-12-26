// A seat nobody holds, on every surface that lists a seat's holder: before its by-election, and
// after the by-election's day when no result has been imported. Kiamaiko ward (1450) has no holder
// in the leaders fixture; here it is a recorded vacancy. No real office holder is named.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ballotsFixtureVacancy, leadersCaptionOf } from './vacancyFixtures';
import LeadersStrip from '@/components/map/LeadersStrip.vue';
import UnitPanel from '@/components/map/UnitPanel.vue';
import { ballotsCaption } from '@/lib/export/caption';
import { fiveSeatsCardView } from '@/lib/export/fiveSeatsCard';
import { leadersCardView, mcaMixLabel } from '@/lib/export/leadersCard';
import { leadersLayout } from '@/lib/export/leadersLayout';
import { cardSeats, mapLegend } from '@/lib/export/locator';
import { locatorLayout, seatBlocks } from '@/lib/export/layout';
import { numbersCardView, numbersNote } from '@/lib/export/numbersCard';
import { viewLayout } from '@/lib/export/viewLayout';
import { headlineFor, snapshotView } from '@/lib/export/viewState';
import { ballotsLayout } from '@/lib/export/ballotsLayout';
import { leaderSources, leadersFor, mcaSummary } from '@/lib/leaders';
import { buildLegend, buildCountySeatsLegend } from '@/lib/legend';
import { listPlaces, partyOptions } from '@/lib/places';
import {
    type SeatsData,
    legendScope,
    mcaNameLines,
    mpOutline,
    seatColouring,
} from '@/lib/seats';
import { EMPTY_STATS } from '@/lib/stats';
import {
    type Vacancy,
    awaitingResult,
    vacancyLine,
    vacancyShort,
    vacantCount,
} from '@/lib/vacancy';
import { LEADERS_SEATS, leadersIndex as index } from './leadersFixtures';

const NOTICE = 'https://www.iebc.or.ke/uploads/resources/sample-notice.pdf';
const KIAMAIKO: Vacancy = {
    seat: 'mca',
    level: 'ward',
    code: 1450,
    since: '2026-08-06',
    by_election_on: '2027-01-12',
    source_url: NOTICE,
};
const seats: SeatsData = { ...LEADERS_SEATS, vacancies: [KIAMAIKO] };
const LINE = 'Vacant since 6 August 2026. By-election on 12 January 2027.';
const AFTER = 'By-election was on 12 January 2027; result not recorded yet.';
const at = (day: string) => vi.setSystemTime(new Date(`${day}T09:00:00Z`));
const ward = index.get('ward', 1450)!;
const mathare = index.get('constituency', 290)!;

beforeEach(() => {
    vi.useFakeTimers();
    at('2026-12-25');
});
afterEach(() => vi.useRealTimers());

describe('the words', () => {
    it('say since when, and when the by-election is', () => {
        expect(vacancyLine(KIAMAIKO)).toBe(LINE);
        expect(vacancyShort(KIAMAIKO)).toBe('Vacant since 6 August 2026');
        expect(vacancyLine({ ...KIAMAIKO, by_election_on: null })).toBe(
            'Vacant since 6 August 2026.',
        );
    });
    it('still announce the by-election on its day, and stop the day after, by the date in Kenya', () => {
        expect(vacancyLine(KIAMAIKO, '2027-01-12')).toBe(LINE);
        expect(vacancyLine(KIAMAIKO, '2027-01-13')).toBe(AFTER);
        expect(vacancyShort(KIAMAIKO, '2027-01-13')).toBe(
            'By-election result not recorded yet',
        );
        // 21:30 UTC on the 12th is half past midnight on the 13th in Nairobi.
        vi.setSystemTime(new Date('2027-01-12T21:30:00Z'));
        expect(awaitingResult(KIAMAIKO)).toBe(true);
        // No by-election set: vacant, however long it lasts.
        expect(awaitingResult({ by_election_on: null }, '2030-01-01')).toBe(
            false,
        );
    });
    it('count vacant seats', () => {
        expect(vacantCount(0)).toBe('');
        expect(vacantCount(1)).toBe('1 seat is vacant.');
        expect(vacantCount(3)).toBe('3 seats are vacant.');
    });
});

describe('the panel and the legend’s leaders', () => {
    const panel = (unit = ward, data = seats) =>
        mount(UnitPanel, { props: { unit, index, seats: data, towns: [] } });

    it('say it in the seat’s row, with the notice linked', () => {
        const row = panel().get('[data-leader="mca"]');
        expect(row.text()).toContain(LINE);
        expect(row.text()).not.toContain('No approved data yet');
        expect(row.get('a').attributes('href')).toBe(NOTICE);
        // The other seats of the ward are as they were.
        expect(panel().get('[data-leader="mp"]').text()).toContain(
            'Placeholder mp 290',
        );
    });
    it('stop announcing the by-election once its day has passed', () => {
        at('2027-01-13');
        const row = panel().get('[data-leader="mca"]');
        expect(row.text()).toContain(AFTER);
        expect(row.text()).not.toContain('Vacant since');
        expect(row.text()).not.toContain('By-election on');
    });
    it('give no link when the data has no notice', () => {
        const row = panel(ward, {
            ...seats,
            vacancies: [{ ...KIAMAIKO, source_url: null }],
        }).get('[data-leader="mca"]');
        expect(row.text()).toContain('Vacant since');
        expect(row.find('a').exists()).toBe(false);
    });
    it('count it as vacant among the constituency’s MCAs, and say so in the list', async () => {
        const w = panel(mathare);
        const summary = w.get('[data-mca-summary]');
        expect(summary.text()).toContain('MCAs (6): ODM 3, UDA 2, vacant 1');
        await summary.get('button[aria-expanded]').trigger('click');
        const row = w.get('[data-mca-ward="1450"]');
        expect(row.text()).toContain('Vacant since 6 August 2026');
        expect(row.get('button').attributes('aria-label')).toBe(
            'Show Kiamaiko ward: vacant since 6 August 2026',
        );
    });
    it('say it in the strip, with nothing to press', () => {
        const w = mount(LeadersStrip, {
            props: { rows: leadersFor(ward, seats, index) },
        });
        if (
            w.get('button[aria-expanded]').attributes('aria-expanded') ===
            'false'
        )
            w.get('button[aria-expanded]').trigger('click');
        return w.vm.$nextTick().then(() => {
            const row = w.get('[data-leader="mca"]');
            expect(row.text()).toContain('Vacant since 6 August 2026');
            expect(row.find('button').exists()).toBe(false);
        });
    });
    it('cite the notice with the leaders’ sources', () => {
        expect(leaderSources(leadersFor(ward, seats, index))).toContain(NOTICE);
    });
    it('leave a seat nothing is recorded about as it was', () => {
        const s = mcaSummary(mathare, LEADERS_SEATS, index)!;
        expect(s.text).toBe('MCAs (6): ODM 3, UDA 2, no approved data yet 1');
        expect(s.vacant).toBe(0);
    });
});

describe('the map, its legend and the Places list', () => {
    it('draw the ward in the no-data colour, for no party', () => {
        const c = seatColouring(seats, 'mca', {
            noData: '#eee',
            faded: '#ddd',
        });
        expect(c.colours.has(1450)).toBe(false);
        expect(c.fallback).toBe('#eee');
        expect(mcaNameLines(seats).get(1450)).toBe('Vacant');
    });
    it('badge a constituency with no MP as vacant, and as no data once the by-election has been held', () => {
        const mp: Vacancy = {
            ...KIAMAIKO,
            seat: 'mp',
            level: 'constituency',
            code: 290,
        };
        const data = {
            ...seats,
            holders: seats.holders.filter(
                (h) => !(h.seat === 'mp' && h.code === 290),
            ),
            vacancies: [mp],
        };
        const opts = { noData: '#eee', faded: '#ddd' };
        expect(mpOutline(data, opts).badges.get(290)).toBe('MP: vacant');
        expect(mpOutline(data, opts).colours.has(290)).toBe(false);
        at('2027-02-01');
        expect(mpOutline(data, opts).badges.has(290)).toBe(false);
    });
    const scope = (level: 'county' | 'constituency' | 'ward', code: number) => {
        const s = legendScope(index, 'mca', { level, code })!;
        return { codes: s.codes, unitName: s.unit.n };
    };
    it('keep the vacant seat out of every row, and explain the total', () => {
        const l = buildLegend(seats, 'mca', scope('constituency', 290), []);
        expect(l.rows.map((r) => [r.key, r.count])).toEqual([
            ['ODM', 3],
            ['UDA', 2],
        ]);
        expect(l.note).toMatch(/^1 seat is vacant\. Winners of the 2022 election/);
        // A place with no vacancy says nothing about them.
        expect(
            buildLegend(seats, 'mca', scope('constituency', 289), []).note,
        ).not.toContain('vacant');
        expect(buildLegend(seats, 'mp', null, []).note).not.toContain('vacant');
        expect(buildCountySeatsLegend(seats, null, []).note).not.toContain(
            'vacant',
        );
    });
    it('say it in full when the legend covers that one seat', () => {
        const l = buildLegend(seats, 'mca', scope('ward', 1450), []);
        expect(l.rows).toEqual([]);
        expect(l.note).toContain(LINE);
        expect(l.note).not.toContain('No approved holder');
        expect(l.note).toContain('Source: IEBC gazette notices');
        at('2027-01-13');
        const after = buildLegend(seats, 'mca', scope('ward', 1450), []);
        expect(after.note).toContain(AFTER);
        expect(
            buildLegend(seats, 'mca', scope('constituency', 290), []).note,
        ).not.toContain('vacant');
    });
    it('list the ward in Places with no party, and leave it out of a party’s list', () => {
        const filter = {
            level: 'ward' as const,
            within: { level: 'constituency' as const, code: 290 },
            query: '',
            parties: [] as string[],
            sort: 'name' as const,
            reversed: false,
        };
        const all = listPlaces({ index, seats, stats: EMPTY_STATS }, filter);
        const row = all.rows.find((r) => r.unit.c === 1450)!;
        expect(all.rows).toHaveLength(6);
        expect(row.holder).toBeNull();
        expect(row.vacancy).toEqual(KIAMAIKO);
        expect(
            listPlaces(
                { index, seats, stats: EMPTY_STATS },
                { ...filter, parties: ['ODM'] },
            ).rows.map((r) => r.unit.c),
        ).toEqual(
            [1445, 1447, 1448].sort((a, b) => {
                const n = (c: number) => index.get('ward', c)!.n;
                return n(a).localeCompare(n(b));
            }),
        );
        expect(
            partyOptions(index, seats, filter).map((o) => [
                o.abbrev,
                o.count,
            ]),
        ).toEqual([
            ['ODM', 3],
            ['UDA', 2],
            // The vacant seat can be found too, last and under its own name.
            ['VACANT', 1],
        ]);
    });
});

describe('the share cards', () => {
    const flat = (texts: { text: string }[]) =>
        texts.map((t) => t.text).join(' ');
    const leaders = (level: 'ward' | 'constituency', code: number) =>
        leadersCardView({
            seats,
            index,
            focus: { level, code },
            theme: 'light',
        })!;

    it('say it whole on the leaders card, and count it in the mix', () => {
        for (const size of ['square', 'portrait', 'story', 'x'] as const) {
            const l = leadersLayout(size, leaders('ward', 1450), {
                headline: 'Leaders of Kiamaiko',
                url: 'https://example.org/ward/1450',
                mapAspect: 1.2,
            });
            const mca = l.blocks.find((b) => b.seat === 'mca')!;
            expect(flat(mca.texts)).toContain(LINE);
            expect(mca.chip).toBeNull();
            for (const t of mca.texts) expect(t.x).toBeLessThan(l.w);
            const last = l.blocks.at(-1)!;
            expect(last.box.y + last.box.h).toBeLessThanOrEqual(l.footerBox.y);
        }
        expect(mcaMixLabel(leaders('constituency', 290))).toBe(
            'MCAs in 6 wards: ODM 3, UDA 2, vacant 1',
        );
        expect(leadersCaptionOf(leaders('ward', 1450))).toContain(
            'vacant since 6 August 2026. By-election on 12 January 2027.',
        );
    });

    it('say it whole on the ward’s ballot papers', () => {
        const card = ballotsFixtureVacancy(KIAMAIKO);
        for (const size of ['portrait', 'story'] as const) {
            const l = ballotsLayout(size, card, {
                headline: 'Who represents this ward',
                url: 'https://example.org/ward/1046',
            });
            const mca = l.papers.at(-1)!.seats[0];
            expect(mca.vacant).toBe(true);
            expect(flat(mca.name)).toBe(LINE);
            expect(mca.chip).toBeNull();
            const last = l.papers.at(-1)!.box;
            expect(last.y + last.h).toBeLessThanOrEqual(l.footerBox.y);
        }
        expect(ballotsCaption(card, 'https://example.org/')).toContain(
            'MCA (Isukha West ward): vacant since 6 August 2026. By-election on 12 January 2027.',
        );
        expect(card.sources).toEqual(['IEBC gazette notices']);
    });

    it('say it on the view card of the one seat, and in a constituency’s rows', () => {
        const view = (level: 'ward' | 'constituency', code: number) =>
            snapshotView({
                seats,
                index,
                seat: 'mca',
                focus: { level, code },
                only: [],
                showSurroundings: false,
                theme: 'light',
            });
        const one = view('ward', 1450);
        expect(headlineFor(one)).toBe(
            'MCA seat in Kiamaiko: vacant since 6 August 2026',
        );
        for (const size of ['square', 'portrait', 'story', 'x'] as const) {
            const l = viewLayout(size, one, {
                headline: headlineFor(one),
                url: 'https://example.org/',
                mapAspect: 1.2,
            });
            expect(flat(l.holder!.texts)).toContain(LINE);
        }
        const rows = view('constituency', 290);
        const l = viewLayout('portrait', rows, {
            headline: headlineFor(rows),
            url: 'https://example.org/',
            mapAspect: 1.2,
        });
        expect(
            l.mixRows.flatMap((r) => r.texts.map((t) => t.text)).join(' '),
        ).toContain('Vacant since 6 August 2026');
        at('2027-01-13');
        expect(headlineFor(one)).toBe(
            'MCA seat in Kiamaiko: by-election result not recorded yet',
        );
    });

    it('say it on the unit card and in its map key', () => {
        const rows = cardSeats(seats, ward);
        for (const size of ['square', 'portrait', 'story'] as const) {
            const layout = locatorLayout(size, rows.length);
            const [block] = seatBlocks(layout, rows);
            expect(flat(block.lines)).toContain(LINE);
        }
        const key = mapLegend(
            seats,
            index,
            mathare,
            seatColouring(seats, 'mca', {
                noData: '#eeeeee',
                faded: '#dddddd',
            }),
        )!;
        expect(key.rows.at(-1)).toEqual({
            label: 'Vacant',
            colour: '#eeeeee',
            count: 1,
        });
    });

    it('call it vacant on the national cards, until the by-election has been held', () => {
        // The fixture has few holders: only Kiamaiko is known to be vacant.
        const full: SeatsData = {
            ...seats,
            holders: [
                ...seats.holders,
                ...(['senator', 'woman_rep'] as const).map((seat) => ({
                    ...seats.holders.find((h) => h.seat === seat)!,
                    code: 3,
                })),
            ],
        };
        const numbers = numbersCardView({ seats: full, index, theme: 'light' });
        expect(numbers.vacant).toBe(1);
        expect(numbersNote(numbers)).toContain('1 seat is vacant.');
        expect(numbersNote(numbers)).not.toContain('no approved holder');
        const mca = numbers.rows.find((r) => r.seat === 'mca')!;
        expect(mca.parts.at(-1)).toMatchObject({ key: 'none', count: 1 });
        expect(mca.parts.reduce((n, p) => n + p.count, 0)).toBe(mca.seats);

        const five = fiveSeatsCardView({ seats: full, index, theme: 'light' });
        expect(five.key.at(-1)).toMatchObject({
            key: 'none',
            label: 'Vacant',
            count: 1,
        });

        at('2027-01-13');
        const after = numbersCardView({ seats: full, index, theme: 'light' });
        expect(numbersNote(after)).toContain(
            '1 seat has no approved holder yet.',
        );
        expect(
            fiveSeatsCardView({ seats: full, index, theme: 'light' }).key.at(
                -1,
            ),
        ).toMatchObject({ label: 'No approved holder yet', count: 1 });
    });
});
