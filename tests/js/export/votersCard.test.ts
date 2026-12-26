// "If they were 100 people": the card's numbers, its layout for every place in Kenya, and its text.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import VotersCard from '@/components/export/VotersCard.vue';
import { votersCaption, xLength } from '@/lib/export/caption';
import { type Box, type TextItem, footerBlock } from '@/lib/export/layout';
import {
    captionOf,
    dialogCopy,
    filenameOf,
    headlineOf,
    inTheme,
    mapSlotsOf,
    shareCards,
    sizesOf,
} from '@/lib/export/shareView';
import { textWidth } from '@/lib/export/text';
import {
    type VotersCardView,
    votersCardView,
    votersHeadline,
    votersNote,
    votersScope,
} from '@/lib/export/votersCard';
import { bandHeights, votersLayout } from '@/lib/export/votersLayout';
import { THEMES } from '@/lib/map/theme';
import { EMPTY_SEATS } from '@/lib/seats';
import type { StatsData } from '@/lib/stats';
import type { Unit } from '@/lib/units';
import { REGISTER, realIndex as index } from '../fixtures/register';

const URL = 'https://example.org/county/47?view=numbers';
const card = (unit: Unit | null, stats: StatsData = REGISTER) =>
    votersCardView({ stats, unit, theme: 'dark' });
const nairobi = card(index.get('county', 47)!)!;
const kenya = card(null)!;

describe('votersCardView', () => {
    it('carries the register of a place, its groups and the one before it', () => {
        expect(nairobi).toMatchObject({
            kind: 'voters',
            name: 'Nairobi City',
            level: 'county',
            voters: 2690221,
            others: 341,
            change: '+11.4%',
            interim: true,
            asOf: '2026-12-08',
            path: '/county/47?view=numbers',
        });
        expect(nairobi.groups.map((g) => [g.people, g.voters])).toEqual([
            [19, 501462],
            [28, 750384],
            [34, 910336],
            [19, 527698],
        ]);
        expect(nairobi.years).toEqual([
            { year: '2022', voters: 2415310 },
            { year: '2026', voters: 2690221 },
        ]);
    });

    it('is about all of Kenya with no place chosen', () => {
        expect(votersHeadline(kenya)).toBe('If Kenya’s voters were 100 people');
        expect(votersScope(kenya)).toBe(
            'Kenya has 25,425,975 registered voters',
        );
        expect(kenya.path).toBe('/?view=numbers');
    });

    it('is not offered without the register’s groups', () => {
        const voters = { ...REGISTER.voters!, groups: null };
        expect(card(null, { ...REGISTER, voters })).toBeNull();
        expect(card(null, { census: null, voters: null })).toBeNull();
    });

    it('says what changed in plain words, up, down or not at all', () => {
        expect(votersNote(nairobi)).toBe(
            '274,911 more than in 2022 (+11.4%). This register is not final. 341 listed as others are not drawn.',
        );
        const fell = card(index.get('ward', 287)!)!;
        expect(votersNote(fell)).toMatch(/fewer than in 2022 \(−46\.5%\)\./);
        expect(
            votersNote({
                years: [
                    { year: '2022', voters: 5 },
                    { year: '2026', voters: 5 },
                ],
                change: '0.0%',
                others: 1,
                interim: false,
            }),
        ).toBe('The same number as in 2022. 1 listed as others is not drawn.');
    });
});

describe('bandHeights', () => {
    it('gives each group its share, and a small one room for its words', () => {
        expect(bandHeights([20, 30, 30, 20], 500, 50)).toEqual([
            100, 150, 150, 100,
        ]);
        const heights = bandHeights([4, 48, 40, 8], 500, 60);
        expect(heights[0]).toBe(60);
        expect(heights[3]).toBe(60);
        expect(heights.reduce((a, b) => a + b, 0)).toBeCloseTo(500);
    });
});

const overlap = (a: Box, b: Box) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const textBox = (t: TextItem): Box => {
    const w = textWidth(t.text, t.size, (t.weight ?? 400) >= 600);
    return {
        x: t.anchor === 'end' ? t.x - w : t.x,
        y: t.y - t.size * 0.78,
        w,
        h: t.size,
    };
};

describe('votersLayout', () => {
    // Every county, every constituency and every tenth ward, with the smallest groups in Kenya.
    const units = index
        .all()
        .filter((u) => u.l !== 'province')
        .filter((u) => u.l !== 'ward' || u.c % 10 === 0);
    const cards: VotersCardView[] = [kenya, ...units.map((u) => card(u)!)];

    it.each(['square', 'story'] as const)(
        'keeps everything on the %s card, with nothing over anything else',
        (size) => {
            for (const c of cards) {
                const headline = votersHeadline(c);
                const l = votersLayout(size, c, { headline, url: URL });
                const right = size === 'story' ? l.w - 120 : l.w - 60;
                expect(l.people, c.name).toHaveLength(100);
                const last = l.people[99];
                expect(last.x + last.w).toBeLessThanOrEqual(
                    l.grid.x + l.grid.w + 1,
                );
                expect(last.y + last.h).toBeLessThanOrEqual(
                    l.grid.y + l.grid.h + 1,
                );
                // A group's name is never smaller than the count under it.
                for (const g of l.legend)
                    expect(g.label[0].size, c.name).toBeGreaterThanOrEqual(
                        g.voters.size,
                    );
                const texts = [
                    l.scopeLine,
                    ...l.legend.flatMap((g) => [
                        g.number,
                        ...g.label,
                        g.voters,
                    ]),
                    ...l.years.flatMap((y) => [y.year, y.value]),
                    ...l.note,
                ].map(textBox);
                for (const [i, t] of texts.entries()) {
                    expect(t.x + t.w, `${c.name} ${i}`).toBeLessThanOrEqual(
                        right + 1,
                    );
                    expect(overlap(t, l.grid), `${c.name} ${i}`).toBe(false);
                    for (const o of texts.slice(i + 1))
                        expect(overlap(t, o), `${c.name} ${i}`).toBe(false);
                }
                expect(l.noteBox.y + l.noteBox.h).toBeLessThanOrEqual(
                    l.footerBox.y,
                );
                const foot = footerBlock(l.footerBox, l.footerFonts, {
                    source: c.source,
                    asOf: '8 December 2026',
                    attribution: l.attribution,
                    url: URL,
                });
                expect(foot.bottom).toBeLessThanOrEqual(
                    l.footerBox.y + l.footerBox.h + 1,
                );
            }
        },
    );

    it('shows then and now as bars where there is room, on a story', () => {
        const headline = votersHeadline(nairobi);
        const at = (size: 'square' | 'story') =>
            votersLayout(size, nairobi, { headline, url: URL }).years;
        expect(at('square')).toEqual([]);
        const [then, now] = at('story');
        expect(then.bar.w / now.bar.w).toBeCloseTo(2415310 / 2690221, 2);
    });
});

describe('the card in the share dialog', () => {
    it('is drawn with a hundred people in the four groups’ colours', () => {
        const w = mount(VotersCard, {
            props: {
                view: nairobi,
                size: 'square',
                headline: headlineOf(nairobi),
                url: URL,
                theme: THEMES.dark,
            },
        });
        expect(w.findAll('[data-person]')).toHaveLength(100);
        expect(w.findAll('[data-person="women_young"]')).toHaveLength(19);
        expect(w.get('[data-footer]').text()).toContain('8 December 2026');
        expect(w.text()).toContain('750,384 voters');
    });

    it('has its own sizes, name and words, and no map', () => {
        expect(sizesOf(nairobi)).toEqual(['square', 'story']);
        expect(filenameOf(nairobi, 'story')).toBe(
            'kenya-electoral-map-voters-county-47-story.png',
        );
        expect(filenameOf(kenya, 'square')).toBe(
            'kenya-electoral-map-voters-kenya-square.png',
        );
        expect(dialogCopy(nairobi).title).toBe('Share these numbers');
        expect(shareCards([null, nairobi])).toHaveLength(1);
        expect(
            mapSlotsOf('square', nairobi, {
                headline: 'x',
                url: URL,
                mapAspect: 1,
            }),
        ).toEqual([]);
        const light = inTheme(nairobi, 'light', { seats: EMPTY_SEATS, index });
        expect(light).toEqual({ ...nairobi, theme: 'light' });
    });

    it('gives a caption with every group, the source, its date and the link', () => {
        const text = votersCaption(nairobi, URL);
        expect(text).toContain('28 women aged 36 and over (750,384 voters)');
        expect(text).toContain(
            'Nairobi City county has 2,690,221 registered voters.',
        );
        expect(text).toContain('data as of 8 December 2026');
        expect(text).toContain(URL);
        const x = captionOf(nairobi, URL, 'x', headlineOf(nairobi));
        expect(xLength(x)).toBeLessThanOrEqual(280);
        expect(x).toContain(URL);
    });
});
