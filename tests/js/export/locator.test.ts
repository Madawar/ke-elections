import { describe, expect, it } from 'vitest';
import { unitStyle } from '@/lib/export/locator';
import { seatColouring } from '@/lib/seats';
import { NO_COLOURING } from '@/lib/map/colouring';
import { THEMES } from '@/lib/map/theme';
import { SEATS, index, unit } from './fixtures';

describe('map styles for the card', () => {
    const ctx = {
        manifest: { 'wards.geojson': 'abc' } as Record<string, string>,
        provinceOfCounty: new Map([[47, 8]]),
        theme: THEMES.light,
        colouring: NO_COLOURING,
    };

    it('loads wards and washes out the units around the selected one', () => {
        const style = unitStyle(ctx, unit('ward', 1448) as never);
        expect((style.sources.wards as { data: string }).data).toBe(
            '/boundaries/wards.geojson?v=abc',
        );
        const ids = style.layers.map((l) => l.id);
        const dim = style.layers.find((l) => l.id === 'export-dim')!;
        expect(dim).toMatchObject({
            source: 'wards',
            filter: ['!=', ['get', 'code'], 1448],
        });
        expect(ids.indexOf('export-dim')).toBeLessThan(
            ids.indexOf('wards-line'),
        );
        expect(ids.indexOf('export-dim')).toBeGreaterThan(
            ids.indexOf('wards-fill'),
        );
    });

    it('draws only the unit when focused, with the same filters as the screen', () => {
        const focused = { ...ctx, focus: { index, showSurroundings: false } };
        const style = unitStyle(focused, unit('ward', 1448) as never);
        const layer = (id: string) =>
            style.layers.find((l) => l.id === id) as { filter?: unknown };
        expect(layer('wards-fill').filter).toEqual([
            '==',
            ['get', 'code'],
            1448,
        ]);
        expect(layer('counties-fill').filter).toEqual([
            '==',
            ['get', 'code'],
            -1,
        ]);
        expect(layer('labels-ward').filter).toEqual([
            'all',
            ['==', ['get', 'level'], 'ward'],
            expect.anything(),
        ]);
        // Hidden means not drawn, so there is no wash over the neighbours.
        expect(style.layers.some((l) => l.id === 'export-dim')).toBe(false);
        expect(
            (
                style.layers.find(
                    (l) => l.id === 'wards-selected',
                ) as never as {
                    paint: Record<string, unknown>;
                }
            ).paint['line-color'],
        ).toBe(THEMES.light.ink);
    });

    it('colours the card map by the county governor when a constituency is focused', () => {
        const colouring = {
            mode: { kind: 'seat' as const, seat: 'governor' as const },
            colours: new Map([[47, '#474747']]),
            fallback: '#cccccc',
        };
        const style = unitStyle(
            { ...ctx, colouring, focus: { index, showSurroundings: false } },
            unit('constituency', 290) as never,
        );
        const fill = style.layers.find(
            (l) => l.id === 'constituencies-fill',
        ) as {
            paint: Record<string, unknown>;
        };
        // The unit's own layer shows the colour at full strength, not the faint zoom-banded wash.
        expect(JSON.stringify(fill.paint['fill-opacity'])).not.toContain(
            'interpolate',
        );
        expect(fill.paint['fill-color']).toEqual([
            'match',
            ['get', 'county_code'],
            47,
            '#474747',
            '#cccccc',
        ]);
    });

    it('keeps the neighbours, faint and grey, when the surroundings are shown', () => {
        const focused = { ...ctx, focus: { index, showSurroundings: true } };
        const style = unitStyle(focused, unit('ward', 1448) as never);
        const wards = style.layers.find((l) => l.id === 'wards-fill') as {
            filter?: unknown;
            paint: Record<string, unknown>;
        };
        expect(wards.filter).toBeUndefined();
        expect(JSON.stringify(wards.paint['fill-color'])).toContain(
            THEMES.light.muted,
        );
        expect(
            (
                style.layers.find((l) => l.id === 'labels-county') as {
                    filter: unknown[];
                }
            ).filter,
        ).toEqual([
            'all',
            ['==', ['get', 'level'], 'county'],
            expect.anything(),
        ]);
    });
});
