// The cards made with the drawing kit, over every place and shape they come in.
import { describe, expect, it } from 'vitest';
import type { SheetView } from '@/lib/export/sheet';
import { sheetOf } from '@/lib/export/sheets';
import { changesView } from '@/lib/export/sheets/changes';
import { coverView } from '@/lib/export/sheets/cover';
import {
    numberMapView,
    parseStatQuery,
    statPath,
} from '@/lib/export/sheets/numberMap';
import { parliamentView } from '@/lib/export/sheets/parliament';
import { resultView } from '@/lib/export/sheets/result';
import { COUNTY_TILES, seatTiles, statTiles } from '@/lib/export/sheets/tiles';
import { closest, versusView } from '@/lib/export/sheets/versus';
import {
    ballotsWords,
    datesCard,
    raceCard,
    stepsCard,
} from '@/lib/export/sheets/words';
import { captionOf, inTheme } from '@/lib/export/shareView';
import { CHAPTERS } from '@/lib/handbook';
import type { NominationsData, Nominee } from '@/lib/nominations';
import { STAT_KEYS } from '@/lib/stats';
import { sheetFaults } from './sheetsChecks';
import {
    MIXED_SEATS as seats,
    REAL_ELECTIONS as elections,
    REAL_OUTLINES as outlines,
    REAL_STATS as stats,
    index,
} from './sheetsFixtures';

const theme = 'light' as const;
const counties = index.all().filter((u) => u.l === 'county');
const constituencies = index.all().filter((u) => u.l === 'constituency');

/** The faults of a card in every shape it comes in, each said once with where it was found. */
function faultsOf(name: string, view: SheetView | null): string[] {
    if (!view) return [`${name}: no card`];
    return sheetOf(view).sizes.flatMap((size) =>
        sheetFaults(view, size).map((f) => `${name} ${size}: ${f}`),
    );
}
const said = (view: SheetView) => sheetOf(view).lines(view).join('\n');

describe('the kit’s cards, laid out for every place', () => {
    it('sets each county’s first picture', () => {
        expect(
            counties.flatMap((u) =>
                faultsOf(u.n, coverView({ seats, index, code: u.c, theme })),
            ),
        ).toEqual([]);
    });

    it('sets two counties side by side, whichever they are', () => {
        expect(
            counties.flatMap((u, i) =>
                (['mp', 'mca'] as const).flatMap((seat) =>
                    faultsOf(
                        `${u.n} ${seat}`,
                        versusView({
                            seats,
                            index,
                            stats,
                            seat,
                            level: 'county',
                            codes: [u.c, counties[(i + 11) % 47].c],
                            theme,
                        }),
                    ),
                ),
            ),
        ).toEqual([]);
    });

    it('sets two constituencies side by side, the longest names among them', () => {
        const long = [...constituencies]
            .sort((a, b) => b.n.length - a.n.length || a.c - b.c)
            .slice(0, 20);
        const some = constituencies.filter((u) => u.c % 9 === 0);
        expect(
            [...new Set([...long, ...some])].flatMap((u, i, all) =>
                faultsOf(
                    u.n,
                    versusView({
                        seats,
                        index,
                        stats,
                        seat: 'mca',
                        level: 'constituency',
                        codes: [u.c, all[(i + 1) % all.length].c],
                        theme,
                    }),
                ),
            ),
        ).toEqual([]);
    });

    it('names every seat that changed hands in a county, and counts them for Kenya', () => {
        expect(
            faultsOf(
                'Kenya',
                changesView({ seats, index, focus: null, theme }),
            ),
        ).toEqual([]);
        expect(
            counties.flatMap((u) =>
                faultsOf(
                    u.n,
                    changesView({
                        seats,
                        index,
                        focus: { level: 'county', code: u.c },
                        theme,
                    }),
                ),
            ),
        ).toEqual([]);
    });

    it('sets a map of each figure, with and without circles, at each level it has', () => {
        const views = STAT_KEYS.flatMap((stat) =>
            (['county', 'constituency', 'ward'] as const).flatMap((level) =>
                [null, 47, 1, 28].flatMap((code) =>
                    [false, true].map(
                        (circles) =>
                            [
                                `${stat} ${level} ${code} ${circles}`,
                                numberMapView({
                                    stats,
                                    index,
                                    stat,
                                    level,
                                    focus: code
                                        ? { level: 'county', code }
                                        : null,
                                    circles,
                                    theme,
                                }),
                            ] as const,
                    ),
                ),
            ),
        ).filter(([, v]) => v);
        expect(views.length).toBeGreaterThan(20);
        expect(views.flatMap(([n, v]) => faultsOf(n, v))).toEqual([]);
    });

    it('draws every county the same size, for each county seat and figure', () => {
        const codes = COUNTY_TILES.flat().filter(Boolean);
        expect([...codes].sort((a, b) => a - b)).toEqual(
            counties.map((u) => u.c),
        );
        expect(
            [
                ...(['governor', 'senator', 'woman_rep'] as const).map((seat) =>
                    faultsOf(seat, seatTiles({ seats, index, seat, theme })),
                ),
                ...STAT_KEYS.map((stat) =>
                    faultsOf(stat, statTiles({ stats, index, stat, theme })),
                ),
            ].flat(),
        ).toEqual([]);
    });

    it('sets Parliament, and each presidential result for Kenya and every county', () => {
        expect(
            faultsOf('Parliament', parliamentView({ seats, theme })),
        ).toEqual([]);
        const all = elections.presidential;
        expect(all).toHaveLength(4);
        expect(
            all.flatMap((election) => [
                ...faultsOf(
                    election.date,
                    resultView({
                        election,
                        all,
                        county: null,
                        outlines,
                        theme,
                    }),
                ),
                ...counties.flatMap((county) => {
                    const v = resultView({
                        election,
                        all,
                        county,
                        outlines,
                        theme,
                    });
                    return v ? faultsOf(`${election.date} ${county.n}`, v) : [];
                }),
            ]),
        ).toEqual([]);
    });

    it('sets the dates, the ballot papers and the steps', () => {
        const steps = CHAPTERS.map((c) => stepsCard(c, theme)).filter((v) => v);
        expect(steps).toHaveLength(1);
        expect(
            [
                datesCard('2026-12-26', theme),
                datesCard('2027-08-09', theme),
                ballotsWords(theme),
                ...steps,
            ].flatMap((v) => faultsOf(v?.card ?? '', v)),
        ).toEqual([]);
        // After the election there is no date left to know.
        expect(datesCard('2027-12-01', theme)).toBeNull();
    });
});

const nominee = (i: number, over: Partial<Nominee> = {}): Nominee => ({
    seat: 'president',
    level: 'national',
    code: 0,
    name: `Placeholder ${String.fromCharCode(65 + i)} Candidate`,
    party: 'ODM',
    party_name: 'Azimio la Umoja One Kenya Coalition Party',
    status: 'declared',
    on: '2026-10-01',
    source_ref: 'Sample report',
    source_url: 'https://www.example.org/a',
    second_source_url: 'https://example.com/b',
    notes: null,
    ...over,
});
const race = (n: number, over: Partial<Nominee> = {}): NominationsData => ({
    year: 2027,
    checked_on: '2026-12-25',
    nominations: Array.from({ length: n }, (_, i) => nominee(i, over)),
});

describe('who is standing', () => {
    it('fits from one name to twenty, alphabetical, and says it is no poll', () => {
        for (const n of [1, 2, 8, 9, 12, 20]) {
            const view = raceCard(race(n), null, theme)!;
            expect(faultsOf(`${n} names`, view)).toEqual([]);
            expect(view.rows).toHaveLength(n);
        }
        const text = said(raceCard(race(12), null, theme)!);
        expect(text).toContain('In alphabetical order of first name.');
        expect(text).toContain('This is not a poll.');
        expect(raceCard(race(0), null, theme)).toBeNull();
    });

    it('counts them only while all have just said so, and stops saying nobody is cleared', () => {
        const said = raceCard(race(3), null, theme)!;
        expect(said.title).toBe(
            '3 people say they will run for president in 2027',
        );
        expect(said.scope).toContain('IEBC has not cleared anyone yet.');
        const cleared = raceCard(race(3, { status: 'cleared' }), null, theme)!;
        expect(cleared.title).toBe('Who is standing for president in 2027');
        expect(cleared.scope).not.toContain('not cleared');
        expect(cleared.rows[0].sub).toContain('cleared');
    });
});

describe('what the kit’s cards say', () => {
    it('gives each result as declared, all candidates, with what the court decided', () => {
        const all = elections.presidential;
        const view = resultView({
            election: all[1],
            all,
            county: null,
            outlines,
            theme,
        })!;
        expect(sheetOf(view).headline(view)).toBe(
            'How Kenya voted for president in August 2017',
        );
        const text = said(view);
        expect(text.match(/ votes$/gm)).toHaveLength(all[1].candidates.length);
        expect(text).toContain('The Supreme Court annulled this result');
        const october = resultView({
            election: all[2],
            all,
            county: null,
            outlines,
            theme,
        })!;
        expect(said(october)).not.toContain('(the judgment)');
        // IEBC prints no votes for Siaya in October 2017.
        expect(
            resultView({
                election: all[2],
                all,
                county: index.get('county', 41)!,
                outlines,
                theme,
            }),
        ).toBeNull();
    });

    it('writes "was" and "now" for each seat that changed, by seat and then by code', () => {
        const view = changesView({
            seats,
            index,
            focus: { level: 'county', code: 47 },
            theme,
        })!;
        expect(view.seats.map((s) => s.seat)).toEqual([
            'governor',
            'senator',
            'mp',
            'mca',
            'mca',
            'mca',
        ]);
        for (const line of said(view).split('\n').slice(1, 7))
            expect(line).toMatch(/was .* now /i);
        expect(
            changesView({
                seats: { ...seats, ended: [] },
                index,
                focus: null,
                theme,
            }),
        ).toBeNull();
    });

    it('starts a comparison with the place nearest in registered voters', () => {
        const nairobi = index.get('county', 47)!;
        const next = closest(index, stats, nairobi)!;
        expect(next.n).toBe('Kiambu');
        const view = versusView({
            seats,
            index,
            stats,
            seat: 'mp',
            level: 'county',
            codes: [47, next.c],
            theme,
        })!;
        expect(sheetOf(view).headline(view)).toBe(
            'Nairobi City and Kiambu, side by side',
        );
        expect(view.figures.map((f) => f.after)).toEqual([
            'registered voters',
            'voters since 2022',
            'of voters are 18 to 35',
            'people in 2019',
        ]);
    });

    it('links a map of a figure to the same map', () => {
        for (const [path, want] of [
            [
                statPath('voters', null, 'county'),
                { stat: 'voters', level: 'county' },
            ],
            [statPath('youth', null, 'ward'), { stat: 'youth', level: 'ward' }],
            // Inside a place, the place says which level is shown.
            [
                statPath('youth', { level: 'county', code: 47 }, 'ward'),
                { stat: 'youth', level: 'county' },
            ],
        ] as const)
            expect(parseStatQuery(path.slice(path.indexOf('?')))).toEqual(want);
        expect(
            statPath('youth', { level: 'county', code: 47 }, 'ward'),
        ).toContain('/county/47?');
        expect(parseStatQuery('?show=nothing')).toBeNull();
        expect(parseStatQuery('?seat=mca')).toBeNull();
    });

    it('keeps its numbers in the other theme, and prints source, date and link with them', () => {
        const views = [
            coverView({ seats, index, code: 47, theme })!,
            parliamentView({ seats, theme }),
            seatTiles({ seats, index, seat: 'governor', theme })!,
            changesView({ seats, index, focus: null, theme })!,
        ];
        for (const view of views) {
            const dark = inTheme(view, 'dark', { seats, index });
            expect(dark.theme).toBe('dark');
            expect(said(dark)).toBe(said(view));
            const caption = captionOf(
                view,
                'https://example.org/x',
                'instagram',
                sheetOf(view).headline(view),
            );
            expect(caption).toContain('Source: ');
            expect(caption).toContain('https://example.org/x');
            expect(caption).toMatch(/as of \d+ \w+ \d{4}/i);
        }
    });
});
