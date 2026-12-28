// The timeline: one dated list made from records the app already holds. Every person and party in
// the fixtures is a sample; the wording and the rules are what is tested.
import { describe, expect, it } from 'vitest';
import { ELECTION_DAY, KEY_DATES } from '@/lib/handbook';
import { partsText } from '@/lib/sources';
import {
    KINDS,
    type TimelineItem,
    buildTimeline,
    openCases,
    splitTimeline,
    stripOf,
} from '@/lib/timeline';
import {
    TODAY,
    elections,
    index,
    nominations,
    records,
    seats,
} from './fixtures';

const items = buildTimeline(
    { seats, index, elections, records, nominations },
    TODAY,
);
const on = (date: string, kind?: TimelineItem['kind']) =>
    items.filter((i) => i.date === date && (!kind || i.kind === kind));
const one = (date: string, kind?: TimelineItem['kind']) => {
    const found = on(date, kind);
    expect(found.map((i) => i.title)).toHaveLength(1);
    return found[0];
};

describe('rulings', () => {
    it('takes what a court, the tribunal or the Registrar did from each dispute', () => {
        const step = one('2026-06-11');
        expect(step).toMatchObject({
            kind: 'ruling',
            title: 'Registrar of Political Parties: The name Sample',
            detail: 'The name was refused.',
            link: { text: 'The whole dispute', party: 'SPB' },
        });
        expect(partsText(step.source)).toBe(
            'Sample News, 30 September 2026 and other.example',
        );
        expect(one('2026-09-30').title).toBe(
            'Court of Appeal: Who leads Sample Party A',
        );
    });

    it('leaves out what the parties themselves did: that is on the dispute’s page', () => {
        expect(on('2026-06-04')).toEqual([]);
    });

    it('says when a step rests on one report', () => {
        expect(partsText(one('2026-10-13').source)).toBe(
            'Sample News, 14 October 2026 (one report)',
        );
    });

    it('keeps a step whose day is not known, in its month', () => {
        expect(one('2026-11')).toMatchObject({
            kind: 'ruling',
            title: 'High Court: The name Sample',
        });
    });

    it('has the Supreme Court’s decision on the 2022 presidential election', () => {
        const ruling = one('2022-09-05');
        expect(ruling).toMatchObject({
            kind: 'ruling',
            title: 'Supreme Court: the presidential election',
            detail: 'The court upheld the result.',
            link: { page: 'votes' },
        });
        expect(ruling.source[0]).toMatchObject({ text: 'The judgment' });
    });

    it('has the High Court’s ruling on the date of the election, as one report', () => {
        const ruling = one('2026-08-07');
        expect(ruling.kind).toBe('ruling');
        expect(ruling.title).toContain('High Court in Malindi');
        expect(partsText(ruling.source)).toBe(
            'Citizen Digital, 7 August 2026 (one report)',
        );
    });

    it('counts a seat a court emptied as a ruling', () => {
        expect(one('2024-05-31')).toMatchObject({
            kind: 'ruling',
            title: 'Magarini: a court cancelled the MP’s election',
            detail: 'Sample Unseated (SPA) held the seat.',
            link: {
                text: 'Magarini',
                unit: { level: 'constituency', code: 17 },
            },
        });
    });
});

describe('parties', () => {
    it('takes alliance events since the 2022 election, and Registrar’s lists as rulings', () => {
        expect(one('2026-08-10')).toMatchObject({
            kind: 'party',
            title: 'Two parties announce a coalition',
            detail: 'For the 2027 election.',
        });
        expect(partsText(one('2026-08-10').source)).toBe(
            'news.example and other.example',
        );
        expect(one('2025-03').kind).toBe('party');
        expect(one('2025-02-25')).toMatchObject({
            kind: 'ruling',
            title: 'The Registrar lists every coalition',
        });
    });

    it('leaves earlier events, and years without a day, to the Alliances page', () => {
        expect(items.some((i) => i.title.includes('old coalition'))).toBe(
            false,
        );
        expect(
            items.some((i) => i.title.includes('approves a coalition')),
        ).toBe(false);
    });

    it('does not say twice what a dispute’s step already says', () => {
        expect(on('2026-10-13').map((i) => i.title)).toEqual([
            'Political Parties Disputes Tribunal: The name Sample',
        ]);
    });

    it('has everybody who said on a known day that they will stand', () => {
        expect(one('2025-10-02')).toMatchObject({
            kind: 'party',
            title: 'Sample Hopeful announced a run for president',
            detail: 'For Sample Party A.',
            link: { page: 'elections' },
        });
        expect(one('2026-01-11').detail).toBe('No party named yet.');
        expect(items.some((i) => i.title.includes('Sample Undated'))).toBe(
            false,
        );
    });
});

describe('seats', () => {
    it('says why a seat fell vacant, where a report says so', () => {
        expect(one('2025-03-14')).toMatchObject({
            kind: 'seat',
            title: 'Meru: the Governor was removed from office',
            detail: 'Sample Governor (Independent) held the seat.',
        });
        expect(one('2025-03-14').source[0]).toMatchObject({
            text: 'news.example',
        });
        expect(one('2026-08-06')).toMatchObject({
            kind: 'seat',
            title: 'Migwani ward: the MCA’s seat fell vacant',
        });
        expect(one('2026-08-06').source[0]).toMatchObject({
            text: 'IEBC notice',
        });
    });

    it('does not date a vacancy the gazette gives no day for', () => {
        expect(items.some((i) => i.title.startsWith('Sample Ward ward:'))).toBe(
            false,
        );
    });

    it('puts the by-elections of one day together, in the order of the ballot', () => {
        const day = one('2025-11-27');
        expect(day).toMatchObject({
            kind: 'seat',
            title: 'By-elections in 3 seats',
            detail: '1 Senator, 1 MP and 1 MCA were elected.',
        });
        expect(day.rows).toEqual([
            {
                text: 'Kilifi, Senator: Sample Senate Winner (Independent)',
                unit: { level: 'county', code: 3 },
            },
            {
                text: 'Magarini, MP: Sample Seat Winner (SPA)',
                unit: { level: 'constituency', code: 17 },
            },
            {
                text: 'Sample Ward ward, MCA: Sample Ward Winner (SPB)',
                unit: { level: 'ward', code: 94 },
            },
        ]);
        expect(day.source).toEqual([
            {
                text: 'IEBC notice',
                url: 'https://www.iebc.or.ke/uploads/resources/2.pdf',
            },
        ]);
    });

    it('says who took over without a vote', () => {
        expect(one('2025-03-17')).toMatchObject({
            kind: 'seat',
            title: 'Meru: the Deputy Governor became Governor',
            detail: 'Sample Deputy (SPA) took over.',
        });
    });

    it('has the by-election that is still to come', () => {
        expect(one('2027-01-12')).toMatchObject({
            kind: 'seat',
            title: 'Migwani ward: by-election for MCA',
            detail: 'The seat has been vacant since 6 August 2026.',
            link: { unit: { level: 'ward', code: 338 } },
        });
    });

    it('says that a by-election’s result is not recorded once its day has passed', () => {
        const later = buildTimeline(
            { seats, index, elections, records, nominations },
            '2027-01-13',
        );
        expect(later.find((i) => i.date === '2027-01-12')?.detail).toBe(
            'The result is not recorded here yet.',
        );
    });
});

describe('IEBC’s dates', () => {
    it('starts at the 2022 general election and ends on election day', () => {
        expect(items[0]).toMatchObject({
            date: '2022-08-09',
            kind: 'calendar',
            title: 'General election',
            link: { page: 'votes' },
        });
        expect(items[items.length - 1]).toMatchObject({
            date: ELECTION_DAY,
            kind: 'calendar',
            title: 'General election',
        });
    });

    it('has every key date of the Handbook, with where its sources are', () => {
        const dates = items.filter((i) => i.link?.page === 'handbook');
        expect(dates.map((i) => i.title)).toEqual(
            KEY_DATES.map((d) => d.title),
        );
        expect(dates[0]).toMatchObject({
            date: '2027-01-11',
            to: '2027-02-09',
        });
    });

    it('has the day IEBC set the date', () => {
        expect(one('2026-08-20')).toMatchObject({
            kind: 'calendar',
            title: 'IEBC sets 10 August 2027 as election day',
        });
    });
});

describe('the list as a whole', () => {
    it('is in date order, a month before its days, with a key for each entry', () => {
        const dates = items.map((i) => i.date);
        expect(dates).toEqual(
            [...dates].sort((a, b) => a.localeCompare(b)),
        );
        expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
    });

    it('does without the records that have not loaded', () => {
        const bare = buildTimeline(
            { seats, index, elections: null, records: null, nominations: null },
            TODAY,
        );
        // What is left: seats, IEBC's dates, and the three rulings that are not in a dispute.
        expect(
            bare
                .filter((i) => i.kind !== 'seat' && i.kind !== 'calendar')
                .map((i) => i.date),
        ).toEqual(['2022-09-05', '2024-05-31', '2026-08-07']);
        expect(bare[0].source).toEqual([]);
    });
});

describe('splitTimeline', () => {
    const { ahead, months } = splitTimeline(items, TODAY);

    it('lists what is still to come soonest first', () => {
        expect(ahead[0].title).toBe('Voter registration in every ward');
        expect(ahead[1].title).toBe('Migwani ward: by-election for MCA');
        expect(ahead[ahead.length - 1].date).toBe(ELECTION_DAY);
    });

    it('keeps something that is running today among what is to come', () => {
        const during = splitTimeline(items, '2027-01-20');
        expect(during.ahead[0]).toMatchObject({
            date: '2027-01-11',
            to: '2027-02-09',
        });
        expect(during.months[0].items[0].date).toBe('2027-01-12');
    });

    it('groups what has happened by month, newest first', () => {
        expect(months[0]).toMatchObject({
            key: '2026-11',
            title: 'November 2026',
        });
        expect(months[months.length - 1].key).toBe('2022-08');
        const october = months.find((m) => m.key === '2026-10')!;
        expect(october.items.map((i) => i.date)).toEqual(['2026-10-13']);
        expect(months.flatMap((m) => m.items).length + ahead.length).toBe(
            items.length,
        );
    });
});

describe('stripOf', () => {
    const strip = stripOf(items, TODAY);

    it('covers every month from the last election to the next', () => {
        expect(strip.months).toHaveLength(61);
        expect(strip.months[0]).toBe('2022-08');
        expect(strip.months[60]).toBe('2027-08');
        expect(strip.years).toEqual([
            { label: '2023', at: 5 },
            { label: '2024', at: 17 },
            { label: '2025', at: 29 },
            { label: '2026', at: 41 },
            { label: '2027', at: 53 },
        ]);
    });

    it('counts each month’s entries by kind', () => {
        const at = (month: string) => strip.months.indexOf(month);
        expect(KINDS.map((k) => strip.counts[k][at('2022-08')])).toEqual([
            0, 0, 0, 1,
        ]);
        expect(strip.counts.ruling[at('2026-08')]).toBe(1);
        expect(strip.counts.seat[at('2025-11')]).toBe(1);
        expect(strip.counts.calendar[at('2027-05')]).toBe(4);
        expect(strip.max).toBe(4);
    });

    it('knows where today is, to the day', () => {
        expect(strip.today).toBeCloseTo(52 + 27 / 31, 2);
    });
});

describe('openCases', () => {
    it('lists the disputes that wait for a decision, not those with no case', () => {
        expect(openCases(records)).toEqual([
            {
                id: 'sample-name',
                title: 'The name Sample',
                state: 'Under appeal',
                text: 'The Court of Appeal has not heard the appeal.',
                asOf: '2026-12-25',
                party: 'SPB',
            },
        ]);
        expect(openCases(null)).toEqual([]);
    });
});
