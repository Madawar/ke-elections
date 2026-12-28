// Which cards are on offer for each place and each map: every "Share" button of a place gives the
// same row, and only the one it opens on differs.
import { describe, expect, it } from 'vitest';
import {
    type MapNow,
    type ShareData,
    cardsHere,
    handbookCards,
    leadersKey,
    mapCard,
    mapKey,
    raceCards,
    resultCards,
    topCounties,
} from '@/lib/export/shareLists';
import { headlineOf } from '@/lib/export/shareView';
import type { FocusSelection } from '@/lib/map/focus';
import {
    MIXED_SEATS as seats,
    REAL_ELECTIONS as elections,
    REAL_OUTLINES as outlines,
    REAL_STATS as stats,
    index,
} from './sheetsFixtures';

const d: ShareData = { seats, index, stats, theme: 'light' };
const now = (over: Partial<MapNow> = {}): MapNow => ({
    colour: 'none',
    focus: null,
    only: [],
    showSurroundings: false,
    mpOutlines: true,
    onlyMp: [],
    sized: null,
    level: 'county',
    ...over,
});
const at = (level: FocusSelection['level'], code: number): FocusSelection => ({
    level,
    code,
});
const row = (over: Partial<MapNow> = {}) =>
    cardsHere(d, now(over)).map((c) => c.label);

describe('the cards for a place', () => {
    const NAIROBI = [
        '105 seats',
        'County leaders',
        'MPs',
        'MCAs',
        '100 voters',
        'Side by side',
        'Since 2022',
    ];

    it('has the same for a county whatever the map shows, with the map first when it adds to them', () => {
        const focus = at('county', 47);
        expect(row({ focus })).toEqual(NAIROBI);
        expect(row({ focus, colour: 'mca' })).toEqual(NAIROBI);
        expect(row({ focus, colour: 'mca', only: ['UDA'] })).toEqual([
            'This map',
            ...NAIROBI,
        ]);
        expect(row({ focus, colour: 'governor' })).toEqual([
            'This map',
            ...NAIROBI,
        ]);
        expect(row({ focus, colour: 'youth', level: 'ward' })).toEqual([
            'This map',
            ...NAIROBI,
        ]);
    });

    it('marks a county’s first four as the set to swipe through', () => {
        const set = cardsHere(d, now({ focus: at('county', 1) })).filter(
            (c) => c.set,
        );
        expect(set.map((c) => c.key)).toEqual([
            'cover',
            'leaders',
            'mp',
            'mca',
        ]);
    });

    it('has a constituency’s leaders and neighbours, and a ward’s five people', () => {
        expect(row({ focus: at('constituency', 290) })).toEqual([
            'Leaders',
            'Side by side',
            '100 voters',
        ]);
        expect(row({ focus: at('ward', 1448) })).toEqual([
            'Who represents',
            '100 voters',
        ]);
    });

    it('gives every card a key of its own', () => {
        for (const over of [
            { focus: at('county', 47), colour: 'governor' as const },
            { focus: at('constituency', 1), colour: 'mca' as const },
            { colour: 'mca' as const, only: ['UDA'] },
            { colour: 'voters' as const },
        ]) {
            const keys = cardsHere(d, now(over)).map((c) => c.key);
            expect(new Set(keys).size).toBe(keys.length);
        }
    });

    it('opens on the leaders, or on the map, whichever was asked for', () => {
        const county = cardsHere(
            d,
            now({ focus: at('county', 47), colour: 'mp' }),
        );
        expect(leadersKey(county)).toBe('leaders');
        expect(mapKey(county, 'mp')).toBe('mp');
        const ward = cardsHere(d, now({ focus: at('ward', 1) }));
        expect(leadersKey(ward)).toBe('ballots');
        const kenya = cardsHere(d, now({ colour: 'mp' }));
        expect(mapKey(kenya, 'mp')).toBe('view');
        expect(leadersKey(kenya)).toBeUndefined();
    });
});

describe('the cards for all of Kenya', () => {
    it('follow the map', () => {
        expect(row({ colour: 'governor' })).toEqual([
            'This map',
            'Same-size map',
            'Five seats',
            'By the numbers',
            'Parliament',
            'Since 2022',
        ]);
        expect(row({ colour: 'mca', only: ['UDA'] }).slice(0, 2)).toEqual([
            'This map',
            'Top 10 counties',
        ]);
        expect(row({ colour: 'youth' })).toEqual([
            'This map',
            'Same-size map',
            '100 voters',
        ]);
    });

    it('top 10 needs one group, on a seat a county has more than one of', () => {
        expect(topCounties(d, 'mca', ['UDA'])?.group).toBe('UDA');
        expect(topCounties(d, 'mca', [])).toBeNull();
        expect(topCounties(d, 'mca', ['UDA', 'ODM'])).toBeNull();
        expect(topCounties(d, 'governor', ['UDA'])).toBeNull();
        expect(topCounties(d, 'mca', ['NOBODY'])).toBeNull();
    });

    it('has no card of a map with no colours', () => {
        expect(mapCard(d, now())).toBeNull();
        expect(mapCard(d, now({ colour: 'mp' }))?.view.kind).toBe('party');
        expect(mapCard(d, now({ colour: 'voters' }))?.view.kind).toBe(
            'numberMap',
        );
    });
});

describe('a place beside another', () => {
    it('starts with the nearest in voters, and offers every other of its kind by code', () => {
        const compare = cardsHere(d, now({ focus: at('county', 47) })).find(
            (c) => c.compare,
        )!.compare!;
        expect(index.get('county', compare.with)!.n).toBe('Kiambu');
        expect(compare.options).toHaveLength(46);
        expect(compare.options.map((o) => Number(o.value))).toEqual(
            Array.from({ length: 46 }, (_, i) => i + 1),
        );
        expect(headlineOf(compare.view(1)!)).toBe(
            'Nairobi City and Mombasa, side by side',
        );
        const mathare = cardsHere(
            d,
            now({ focus: at('constituency', 290) }),
        ).find((c) => c.compare)!.compare!;
        expect(mathare.options).toHaveLength(289);
        // Two constituencies can be alike in name, so each says its county.
        expect(mathare.options[0]).toMatchObject({
            label: 'Changamwe',
            hint: 'Mombasa',
        });
    });
});

describe('the cards of the other tabs', () => {
    it('has one for each presidential election, newest first, where there are votes', () => {
        const kenya = resultCards(elections, null, outlines, 'light');
        expect(kenya.map((c) => c.label)).toEqual([
            '2022',
            'October 2017',
            'August 2017',
            '2013',
        ]);
        expect(new Set(kenya.map((c) => c.key)).size).toBe(4);
        // No votes were cast in Siaya in October 2017.
        expect(
            resultCards(
                elections,
                index.get('county', 41)!,
                outlines,
                'light',
            ).map((c) => c.label),
        ).toEqual(['2022', 'August 2017', '2013']);
    });

    it('has the handbook’s dates, ballot papers and steps, and the race once somebody is in it', () => {
        const book = handbookCards('2026-12-26', 'light');
        expect(book).toHaveLength(3);
        expect(raceCards(null, null, '2026-12-26', 'light')).toHaveLength(2);
        expect(
            raceCards(
                {
                    year: 2027,
                    checked_on: '2026-12-25',
                    nominations: [
                        {
                            seat: 'president',
                            level: 'national',
                            code: 0,
                            name: 'Placeholder Candidate',
                            party: null,
                            party_name: null,
                            status: 'declared',
                            on: '2026-10-01',
                            source_ref: null,
                            source_url: 'https://www.example.org/a',
                            second_source_url: null,
                            notes: null,
                        },
                    ],
                },
                null,
                '2026-12-26',
                'light',
            )[0].view.kind,
        ).toBe('words');
    });
});
