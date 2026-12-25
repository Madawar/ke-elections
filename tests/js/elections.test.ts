import { describe, expect, it } from 'vitest';
import {
    alliancesAt,
    allianceColumns,
    drawnParties,
    eventsFor,
    kinOf,
    layoutColumns,
    membersOn,
    mergedInto,
    roughDate,
} from '@/lib/alliances';
import {
    electionName,
    formatShare,
    mappedCandidates,
    notesFor,
    resultIn,
    shareStep,
    sharesByCounty,
    wonSeat,
} from '@/lib/elections';
import { nomineesFor, racesIn } from '@/lib/nominations';
import { ROUNDS, perSeat, totalsByYear } from '@/lib/pastNominations';
import { flowTable, seatFlow } from '@/lib/seatFlow';
import { EMPTY_SEATS } from '@/lib/seats';
import { partsText } from '@/lib/sources';
import { ELECTIONS, NOMINATIONS, PARTIES } from './fixtures/elections';
import { realIndex as index } from './fixtures/register';

const [august, october] = ELECTIONS.presidential;
const seats = { ...EMPTY_SEATS, parties: PARTIES };

describe('a presidential result', () => {
    it('is Kenya’s as declared, or a county’s, most votes first, everyone in it', () => {
        const kenya = resultIn(august, null)!;
        expect(kenya.rows.map((r) => [r.name, r.share])).toEqual([
            ['Sample One', 60],
            ['Sample Two', 39.5],
            ['Sample Three', 0.5],
        ]);
        expect(kenya.turnout).toBeCloseTo(55);
        const mombasa = resultIn(august, 1)!;
        expect(mombasa.rows.map((r) => r.name)).toEqual([
            'Sample Two',
            'Sample One',
            'Sample Three',
        ]);
        expect(mombasa.rows[0].index).toBe(1);
        expect(mombasa.turnout).toBeCloseTo(55);
    });
    it('is nothing where IEBC printed nothing, and guesses no registered voters', () => {
        expect(resultIn(october, 1)).toBeNull();
        expect(resultIn(october, 47)).toMatchObject({
            registered: null,
            turnout: null,
            valid: 1000,
        });
    });
    it('is written with one decimal, and never as nothing', () => {
        expect(formatShare(50.49)).toBe('50.5%');
        expect(formatShare(0.02)).toBe('Under 0.1%');
        expect(formatShare(0)).toBe('0.0%');
    });
    it('names a year that voted twice by its months', () => {
        expect(
            ELECTIONS.presidential.map((e) =>
                electionName(e.date, ELECTIONS.presidential),
            ),
        ).toEqual(['August 2017', 'October 2017']);
        expect(electionName('2022-08-09', [{ date: '2022-08-09' }])).toBe(
            '2022',
        );
    });
    it('says what the Supreme Court decided, and a county’s note only in that county', () => {
        expect(partsText(notesFor('2017-08-08', null)[0])).toContain(
            'annulled this result on 1 September 2017',
        );
        expect(notesFor('2017-08-08', null)).toHaveLength(1);
        expect(notesFor('2017-08-08', 42)).toHaveLength(2);
        for (const date of ['2013-03-04', '2017-10-26', '2022-08-09'])
            expect(notesFor(date, null).length, date).toBeGreaterThan(0);
    });
});

describe('the small maps', () => {
    it('are for the candidates with 1% or more, on one scale', () => {
        expect(mappedCandidates(august).map((c) => c.name)).toEqual([
            'Sample One',
            'Sample Two',
        ]);
        expect([0, 19.9, 20, 60, 80, 100].map(shareStep)).toEqual([
            0, 0, 1, 3, 4, 4,
        ]);
    });
    it('leave out voters abroad and counties with no votes published', () => {
        expect([...sharesByCounty(august, 1).keys()]).toEqual([1, 47]);
        expect(sharesByCounty(october, 0).has(1)).toBe(false);
    });
});

describe('where each seat went', () => {
    const codes = Array.from({ length: 20 }, (_, i) => i + 1);
    const flow = seatFlow(ELECTIONS.winners, 'mp', codes);
    it('gives every party its seats, and every seat a ribbon', () => {
        expect(flow.years).toEqual(['2013', '2017']);
        expect(flow.rows[0].map((b) => [b.party, b.seats])).toEqual([
            ['BBB', 8],
            ['AAA', 6],
            ['CCC', 5],
            ['IND', 1],
        ]);
        expect(flow.ribbons.reduce((n, r) => n + r.seats, 0)).toBe(20);
        for (const row of flow.rows) {
            expect(row[0].from).toBe(0);
            expect(row[row.length - 1].to).toBeCloseTo(1);
        }
    });
    it('counts the seats that changed party, but not one with no record', () => {
        expect(flow.changed).toEqual([17]);
        const gap = structuredClone(ELECTIONS.winners);
        delete gap[0].seats.mp['1'];
        const after = seatFlow(gap, 'mp', codes);
        expect(after.changed).toEqual([16]);
        expect(after.rows[0][after.rows[0].length - 1].party).toBe('unknown');
    });
    it('is a table too, the latest winners first', () => {
        expect(
            flowTable(ELECTIONS.winners, 'mp', codes).map((r) => [
                r.party,
                r.seats,
            ]),
        ).toEqual([
            ['DDD', [0, 11]],
            ['BBB', [8, 9]],
            ['AAA', [6, 0]],
            ['CCC', [5, 0]],
            ['IND', [1, 0]],
        ]);
    });
    it('knows who won one seat, and when nobody is confirmed', () => {
        expect(
            wonSeat(ELECTIONS.winners, 'mp', 1).map((w) => [
                w.year,
                w.won?.party,
            ]),
        ).toEqual([
            ['2013', 'AAA'],
            ['2017', 'DDD'],
        ]);
        expect(wonSeat(ELECTIONS.winners, 'mca', 1)[0].won).toBeNull();
    });
});

describe('alliances', () => {
    const columns = allianceColumns(ELECTIONS, seats, '2026-12-25');
    const text = (i: number) =>
        columns[i].groups.map(
            (g) => `${g.title}: ${g.parties.map((p) => p.party).join(' ')}`,
        );
    it('draw every party with five MPs, and never independents', () => {
        expect(drawnParties(ELECTIONS.winners).sort()).toEqual([
            'AAA',
            'BBB',
            'CCC',
            'DDD',
        ]);
    });
    it('group the parties as they stood at each election and today', () => {
        expect(columns.map((c) => c.title)).toEqual(['2013', '2017', 'Now']);
        expect(text(0)).toEqual(['First: AAA CCC', 'None on record: BBB']);
        expect(text(1)).toEqual(['Second: DDD BBB']);
        // DDD left in 2018, and its new pact is not registered; the coalition has a new name.
        expect(text(2)).toEqual(['Renamed: BBB', 'None registered: DDD']);
    });
    it('count only what stood at the time', () => {
        const names = (date: string, now = false) =>
            alliancesAt(ELECTIONS.alliances, date, now).map((a) => a.id);
        expect(names('2013-03-04')).toEqual(['first']);
        expect(names('2017-08-08')).toEqual(['second']);
        expect(names('2026-12-25', true)).toEqual(['second']);
        const second = ELECTIONS.alliances.find((a) => a.id === 'second')!;
        expect(membersOn(second, '2017-01-15').map((m) => m.party)).toEqual([
            'BBB',
        ]);
        expect(membersOn(second, '2018-03-01').map((m) => m.party)).toEqual([
            'BBB',
        ]);
    });
    it('follow a party into the one it merged with', () => {
        expect(
            mergedInto(ELECTIONS.alliances, 'AAA', '2013-03-04', '2017-08-08'),
        ).toBe('DDD');
        expect(
            mergedInto(ELECTIONS.alliances, 'BBB', '2013-03-04', '2017-08-08'),
        ).toBeNull();
        const plan = layoutColumns(columns, ELECTIONS.alliances);
        expect(
            plan.threads
                .filter((t) => t.column === 0)
                .map((t) => `${t.from} ${t.to}`)
                .sort(),
        ).toEqual(['AAA DDD', 'BBB BBB', 'CCC DDD']);
        expect([...kinOf(plan.threads, 'AAA')].sort()).toEqual(['AAA', 'DDD']);
        expect([...kinOf(plan.threads, 'DDD')].sort()).toEqual([
            'AAA',
            'CCC',
            'DDD',
        ]);
        const ys = plan.columns[0].nodes.map((n) => n.y);
        expect(ys).toEqual([...ys].sort((a, b) => a - b));
    });
    it('write a date only as exactly as it is known', () => {
        expect(['2017', '2017-01', '2017-01-11'].map(roughDate)).toEqual([
            '2017',
            'January 2017',
            '11 January 2017',
        ]);
    });
    it('keep the events that name a party', () => {
        expect(eventsFor(ELECTIONS.events, null)).toHaveLength(2);
        expect(eventsFor(ELECTIONS.events, 'BBB').map((e) => e.date)).toEqual([
            '2017-01-11',
        ]);
    });
});

describe('who is standing', () => {
    it('has a race for each ballot paper of a place', () => {
        const seatsOf = (at: Parameters<typeof index.get> | null) =>
            racesIn(index, at ? index.get(...at)! : null).map((r) => r.seat);
        expect(seatsOf(null)).toEqual(['president']);
        expect(seatsOf(['county', 47])).toEqual([
            'president',
            'governor',
            'senator',
            'woman_rep',
        ]);
        expect(seatsOf(['ward', 1])).toEqual([
            'president',
            'governor',
            'senator',
            'woman_rep',
            'mp',
            'mca',
        ]);
    });
    it('lists people by name, whatever their party or how far they have got', () => {
        const [president, governor] = racesIn(index, index.get('county', 47)!);
        expect(nomineesFor(NOMINATIONS, president).map((n) => n.name)).toEqual([
            'Sample Abdi',
            'Sample Kamau',
            'Sample Njeri',
            'Sample Zawadi',
        ]);
        expect(nomineesFor(NOMINATIONS, governor)).toHaveLength(1);
        const [, mombasa] = racesIn(index, index.get('county', 1)!);
        expect(nomineesFor(NOMINATIONS, mombasa)).toEqual([]);
    });
});

describe('past nominations', () => {
    it('count the candidates of a year, and those without a party', () => {
        expect(totalsByYear(ELECTIONS.contests)).toEqual([
            {
                year: 2013,
                candidates: 2908,
                independents: 29,
                per100: (29 / 2908) * 100,
            },
            { year: 2017, candidates: 1454, independents: 727, per100: 50 },
        ]);
        expect(perSeat(ELECTIONS.contests[1])).toBe(10);
    });
    it('cite a document for every year', () => {
        for (const r of ROUNDS)
            expect(
                r.sources.filter((s) => typeof s !== 'string').length,
                String(r.year),
            ).toBeGreaterThanOrEqual(2);
    });
});
