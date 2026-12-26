import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HandbookView from '@/components/handbook/HandbookView.vue';
import {
    BALLOTS,
    BALLOT_SOURCES,
    CHAPTERS,
    ELECTION_DAY,
    ELECTION_DAY_NOTE,
    KEY_DATES,
    KEY_DATE_SOURCES,
    daysBetween,
    spanLabel,
    statusOf,
    todayInKenya,
    whenLabel,
} from '@/lib/handbook';

const registration = KEY_DATES[0];
const election = KEY_DATES[KEY_DATES.length - 1];

describe('the dates', () => {
    it('counts the days whatever the clocks do in between', () => {
        expect(daysBetween('2026-12-22', '2027-08-10')).toBe(231);
        expect(daysBetween('2027-08-10', '2027-08-10')).toBe(0);
    });
    it('goes by the date in Kenya', () => {
        // 22:30 UTC on the 9th is 01:30 on the 10th in Nairobi.
        expect(todayInKenya(new Date('2027-08-09T22:30:00Z'))).toBe(
            '2027-08-10',
        );
    });
    it('says where today is against each of them', () => {
        const at = (today: string) => [
            statusOf(registration, today),
            whenLabel(registration, today),
        ];
        expect(at('2026-12-22')).toEqual(['ahead', 'in 20 days']);
        expect(at('2027-01-10')).toEqual(['ahead', 'tomorrow']);
        expect(at('2027-01-11')).toEqual(['now', 'on now, 29 days left']);
        expect(at('2027-02-08')).toEqual(['now', 'on now, 1 day left']);
        expect(at('2027-02-09')).toEqual(['now', 'last day']);
        expect(at('2027-02-10')).toEqual(['past', 'done']);
        expect(whenLabel(election, '2027-08-10')).toBe('today');
    });
    it('writes them in full', () => {
        expect(spanLabel(registration)).toBe('11 January to 9 February 2027');
        expect(spanLabel(election)).toBe('10 August 2027');
    });
    it('are in order, and the registration and register dates are IEBC’s own', () => {
        const starts = KEY_DATES.map((d) => d.from);
        expect(starts).toEqual([...starts].sort());
        const release = readFileSync(
            resolve(
                import.meta.dirname,
                '../../../data/sources/raw_stats/iebc-2026-12-15-press-release-register.txt',
            ),
            'utf8',
        ).replace(/\s+/g, ' ');
        for (const words of [
            '11th January 2027 to 9th February 2027',
            'between 15th February and 16th March 2027',
            'between 26th April to 25th May 2027',
        ])
            expect(release).toContain(words);
    });
});

describe('registering in time', () => {
    const register = JSON.stringify(
        CHAPTERS.find((c) => c.id === 'register')!.points,
    );
    it('gives the day IEBC plans to stop as a plan, inside what the law allows', () => {
        const stops = KEY_DATES.find(
            (d) => d.title === 'Voter registration stops',
        )!;
        expect(stops.detail).toContain(
            'Planned by IEBC, not yet in the Gazette',
        );
        expect(spanLabel(stops)).toBe('13 May 2027');
        expect(daysBetween(stops.from, ELECTION_DAY)).toBeGreaterThan(60);
    });
    it('counts the last day to move a vote from the law: 90 days before the election', () => {
        expect(daysBetween('2027-05-12', ELECTION_DAY)).toBe(90);
        expect(register).toContain(
            'By law IEBC must be told at least 90 days before the election, which is by 12 May 2027.',
        );
    });
    it('gives both of IEBC’s windows for checking your details', () => {
        const check = KEY_DATES.find(
            (d) => d.title === 'Check your own details',
        )!;
        expect(spanLabel(check)).toBe('26 April to 25 May 2027');
        expect(check.detail).toContain('gives 23 April to 22 May');
    });
});

describe('the handbook', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-22T09:00:00Z'));
    });
    afterEach(() => vi.useRealTimers());

    it('counts down to the election and lists what is next', () => {
        const w = mount(HandbookView);
        expect(w.text()).toContain('Kenya votes in 231 days');
        expect(w.findAll('[data-status="ahead"]')).toHaveLength(
            KEY_DATES.length,
        );
        w.unmount();
    });

    it('says which day stands after the ruling on the election’s year, with its source', () => {
        const w = mount(HandbookView);
        const dates = w.get('[data-chapter="dates"]');
        expect(dates.text()).toContain(ELECTION_DAY_NOTE);
        expect(
            dates.findAll('a').some((a) => a.text().startsWith('Citizen')),
        ).toBe(true);
        w.unmount();
    });

    it('has every section, each with its sources linked over https', () => {
        const w = mount(HandbookView);
        for (const c of CHAPTERS) {
            const el = w.get(`[data-chapter="${c.id}"]`);
            expect(el.text()).toContain(c.title);
            expect(el.findAll('a').length).toBeGreaterThanOrEqual(
                c.sources.length,
            );
        }
        for (const list of [
            KEY_DATE_SOURCES,
            BALLOT_SOURCES,
            ...CHAPTERS.map((c) => c.sources),
        ]) {
            expect(list.length).toBeGreaterThan(0);
            for (const s of list) expect(s.url).toMatch(/^https:\/\//);
        }
        expect(BALLOTS).toHaveLength(6);
        w.unmount();
    });

    it('starts the tips again from the help', async () => {
        const w = mount(HandbookView);
        await w
            .findAll('button')
            .find((b) => b.text() === 'Show tips again')!
            .trigger('click');
        expect(w.emitted('showTips')).toHaveLength(1);
        w.unmount();
    });
});

it('states nothing the research could not verify', () => {
    const text = JSON.stringify([CHAPTERS, KEY_DATES, BALLOTS]);
    // docs/research/voter-guide/facts.csv: marked partial or no.
    for (const claim of [
        '70000',
        'KIEMS',
        'closes on',
        'marginalised groups: 4',
    ])
        expect(text).not.toContain(claim);
});
