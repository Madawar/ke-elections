import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CircleKey from '@/components/map/CircleKey.vue';
import {
    circlesFor,
    radiusAt,
    radiusExpression,
    ringWidth,
    shortCount,
    sizeKeys,
    zoomToFit,
} from '@/lib/map/circles';
import type { Colouring } from '@/lib/map/colouring';
import { KENYA_BOUNDS } from '@/lib/map/levels';
import { buildStyle } from '@/lib/map/style';
import { THEMES } from '@/lib/map/theme';
import { buildCircleLegend, statValues } from '@/lib/stats';
import { REGISTER } from '../fixtures/register';

const counties = statValues(REGISTER, 'voters', 'county');
const wards = statValues(REGISTER, 'voters', 'ward');
const circles = circlesFor(counties, 'county', KENYA_BOUNDS, '#445566');

describe('circlesFor', () => {
    it('makes the area, not the width, follow the number', () => {
        const c = circlesFor(
            new Map([
                [1, 400],
                [2, 100],
            ]),
            'county',
            KENYA_BOUNDS,
            null,
        );
        expect(c.radius.get(1)! / c.radius.get(2)!).toBeCloseTo(2, 2);
    });

    it('gives the largest circle to the place with the most voters', () => {
        const [largest] = [...circles.radius].sort((a, b) => b[1] - a[1]);
        const [most] = [...counties].sort((a, b) => b[1] - a[1]);
        expect(largest[0]).toBe(most[0]);
        expect(largest[0]).toBe(47);
    });

    it('makes circles smaller the more of them share the map, and never huge', () => {
        const largest = (m: Map<number, number>) => Math.max(...m.values());
        const small = circlesFor(wards, 'ward', KENYA_BOUNDS, null);
        expect(largest(circles.radius)).toBeGreaterThan(largest(small.radius));
        const two = circlesFor(
            new Map([
                [1, 5],
                [2, 5],
            ]),
            'ward',
            KENYA_BOUNDS,
            null,
        );
        expect(largest(two.radius)).toBeLessThanOrEqual(30);
    });

    it('has a thinner ring where the circles are small, so 1,450 wards still show their colour', () => {
        const small = circlesFor(wards, 'ward', KENYA_BOUNDS, null);
        const middle = [...small.radius.values()].sort((a, b) => a - b)[725];
        expect(ringWidth(circles)).toBe(1.5);
        expect(ringWidth(small)).toBeLessThanOrEqual(middle / 4);
        expect(ringWidth({ ...circles, labels: 2 })).toBeLessThanOrEqual(3);
        expect(ringWidth({ ...circles, radius: new Map() })).toBe(0);
    });

    it('draws nothing for nothing', () => {
        const none = circlesFor(new Map([[1, 0]]), 'ward', KENYA_BOUNDS, null);
        expect(none.radius.get(1)).toBe(0);
    });

    it('fits a smaller place closer in', () => {
        expect(zoomToFit([36.6, -1.45, 37.1, -1.15])).toBeGreaterThan(
            zoomToFit(KENYA_BOUNDS) + 3,
        );
    });
});

describe('radiusExpression', () => {
    const at = (zoom: number, code: number) => {
        // ['interpolate', ['exponential', b], ['zoom'], z0, ['*', k0, own], z1, ['*', k1, own]]
        const e = radiusExpression(circles) as unknown as [
            string,
            [string, number],
            unknown,
            number,
            [string, number, unknown[]],
            number,
            [string, number, unknown[]],
        ];
        const [, [, base], , z0, low, z1, high] = e;
        const own = low[2];
        const r = own[own.indexOf(code, 2) + 1] as number;
        const t = (base ** (zoom - z0) - 1) / (base ** (z1 - z0) - 1);
        return r * (low[1] + t * (high[1] - low[1]));
    };

    it('is what the key draws, at every zoom', () => {
        const nairobi = circles.radius.get(47)!;
        for (const zoom of [circles.zoom, 6, 7.5, 9])
            expect(at(zoom, 47)).toBeCloseTo(
                radiusAt(nairobi, circles.zoom, zoom),
                1,
            );
    });
});

describe('shortCount', () => {
    it.each([
        [2690221, '2.69m'],
        [852817, '853k'],
        [95087, '95k'],
        [9310, '9,310'],
    ])('writes %i as %s', (n, text) => expect(shortCount(n)).toBe(text));
});

describe('sizeKeys', () => {
    it('picks the most, the middle and the fewest, at the size of the map', () => {
        const keys = sizeKeys(counties, circles);
        const sorted = [...counties.values()].sort((a, b) => b - a);
        expect(keys.map((k) => k.value)).toEqual([
            sorted[0],
            sorted[23],
            sorted[46],
        ]);
        for (const k of keys) expect(k.radius).toBe(circles.radius.get(k.code));
    });

    it('shows both when there are only two', () => {
        const two = new Map([
            [1, 10],
            [2, 20],
        ]);
        const c = circlesFor(two, 'ward', KENYA_BOUNDS, null);
        expect(sizeKeys(two, c).map((k) => k.code)).toEqual([2, 1]);
    });
});

describe('the map style with circles', () => {
    const manifest = JSON.parse(
        readFileSync(
            resolve(
                import.meta.dirname,
                '../../../public/boundaries/manifest.json',
            ),
            'utf8',
        ),
    );
    const styled = (colouring: Colouring) =>
        buildStyle({
            manifest,
            theme: THEMES.light,
            colouring,
            provinceOfCounty: new Map(),
        });
    const seat: Colouring = {
        mode: { kind: 'seat', seat: 'governor' },
        colours: new Map([[47, '#e8c23c']]),
        fallback: '#cccccc',
    };
    type L = {
        id: string;
        filter?: unknown;
        layout: Record<string, unknown>;
        paint: Record<string, unknown>;
    };
    const layer = (c: Colouring, id: string) =>
        styled(c).layers.find((l) => l.id === id) as unknown as L;

    it('puts every circle above the borders, with its label on top', () => {
        const ids = styled({ ...seat, circles }).layers.map((l) => l.id);
        expect(ids.indexOf('circles')).toBeGreaterThan(
            ids.indexOf('counties-line'),
        );
        expect(ids.indexOf('circle-labels')).toBeGreaterThan(
            ids.indexOf('labels-county'),
        );
    });

    it('leaves the land plain under the circles, so land is never read as people', () => {
        const colour = (c: Colouring) =>
            JSON.stringify(layer(c, 'counties-fill').paint['fill-color']);
        expect(colour(seat)).toContain('#e8c23c');
        expect(colour({ ...seat, circles })).not.toContain('#e8c23c');
    });

    it('keeps the opacity of the areas one that does not follow the zoom, as a seat’s is', () => {
        for (const c of [seat, { ...seat, circles }])
            expect(
                JSON.stringify(layer(c, 'counties-fill').paint['fill-opacity']),
            ).not.toContain('"zoom"');
    });

    it("takes the holder's colour in a seat view and one colour otherwise", () => {
        const own = { ...circles, colour: null };
        expect(
            JSON.stringify(
                layer({ ...seat, circles: own }, 'circles').paint[
                    'circle-color'
                ],
            ),
        ).toContain('#e8c23c');
        expect(
            layer({ ...seat, circles }, 'circles').paint['circle-color'],
        ).toBe('#445566');
    });

    it('draws the largest first, so a small neighbour is never hidden', () => {
        const key = layer({ ...seat, circles }, 'circles').layout[
            'circle-sort-key'
        ] as unknown[];
        const keyOf = (code: number) => key[key.indexOf(code, 2) + 1] as number;
        expect(keyOf(47)).toBeLessThan(keyOf(5));
    });

    it('hides the plain names of the places that have a circle', () => {
        const opacity = (c: Colouring, id: string) =>
            layer(c, id).paint['text-opacity'];
        expect(opacity({ ...seat, circles }, 'labels-county')).toBe(0);
        expect(opacity(seat, 'labels-county')).not.toBe(0);
    });

    it('keeps both layers, empty, when there are no circles', () => {
        // An expression all the same: see radiusExpression.
        expect(layer(seat, 'circles').paint['circle-radius']).toEqual(
            radiusExpression({ radius: new Map(), zoom: 5 }),
        );
        expect(layer(seat, 'circle-labels').layout['text-field']).toBe('');
    });
});

describe('CircleKey', () => {
    const sizes = [
        { name: 'Nairobi City', value: '2,690,221', radius: 20 },
        { name: 'Lamu', value: '95,087', radius: 4 },
    ];
    const key = (scale: number, props = {}) =>
        mount(CircleKey, {
            props: { sizes, scale, what: 'registered voters', ...props },
        });
    const radii = (w: ReturnType<typeof key>) =>
        w.findAll('circle').map((c) => Number(c.attributes('r')));

    it('draws the circles at the size they are on the map', () => {
        expect(radii(key(1))).toEqual([20, 4]);
        expect(radii(key(0.5))).toEqual([10, 2]);
    });

    it('keeps their proportions when the map is zoomed far in', () => {
        const [a, b] = radii(key(6));
        expect(a).toBe(26);
        expect(a / b).toBeCloseTo(5);
    });

    it('switches between counties, constituencies and wards', async () => {
        const w = key(1, {
            levels: ['county', 'constituency', 'ward'],
            level: 'county',
        });
        expect(
            w.get('[data-circle-level="county"]').attributes('aria-checked'),
        ).toBe('true');
        await w.get('[data-circle-level="ward"]').trigger('click');
        expect(w.emitted('level')).toEqual([['ward']]);
    });
});

describe('buildCircleLegend', () => {
    it('says what a circle is, and where and when the number is from', () => {
        const legend = buildCircleLegend(REGISTER, 'voters', 'county', null);
        expect(legend.title).toBe('Registered voters in each county, 2026');
        expect(legend.lead).toContain('A bigger circle means more voters.');
        expect(legend.note).toContain('8 December 2026');
    });
});
