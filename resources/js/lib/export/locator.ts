// One place on a map for an image: the place as it is drawn on screen, or washed out around it.
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { Colouring } from '@/lib/map/colouring';
import { combineFilter, focusFilters, focusOutside } from '@/lib/map/focus';
import type { MapLevel } from '@/lib/map/levels';
import { SOURCE_OF, buildStyle } from '@/lib/map/style';
import type { MapTheme } from '@/lib/map/theme';
import type { Unit, UnitIndex } from '@/lib/units';

export interface LocatorMapContext {
    manifest: Record<string, string>;
    provinceOfCounty: Map<number, number>;
    theme: MapTheme;
    colouring: Colouring;
    /** The map as on screen: only the unit drawn, or with its surroundings faint when shown. */
    focus?: { index: UnitIndex; showSurroundings: boolean };
    /** Draw seat colours at this opacity instead of the screen's (see StyleInput). */
    seatFillOpacity?: number;
}

/**
 * The map as on screen (theme and colouring), with every ward line available at any zoom and
 * the units around the selected one washed out, so the card reads at a glance.
 */
export function unitStyle(
    ctx: LocatorMapContext,
    unit: Unit & { l: MapLevel },
): StyleSpecification {
    const base = buildStyle({
        manifest: ctx.manifest,
        theme: ctx.theme,
        colouring: ctx.colouring,
        provinceOfCounty: ctx.provinceOfCounty,
        wards: true,
        seatFillOpacity: ctx.seatFillOpacity,
        focus: ctx.focus
            ? {
                  outside: ctx.focus.showSurroundings
                      ? focusOutside({ level: unit.l, code: unit.c })
                      : undefined,
                  level: unit.l,
              }
            : undefined,
    });
    if (ctx.focus) {
        const filters = focusFilters(
            { level: unit.l, code: unit.c },
            ctx.focus.index,
            { surroundings: ctx.focus.showSurroundings },
        );
        return {
            ...base,
            layers: base.layers.map((layer) => {
                if (!(layer.id in filters)) return layer;
                const filter = combineFilter(
                    (layer as { filter?: never }).filter,
                    filters[layer.id],
                );
                if (!filter) return layer;
                return { ...layer, filter } as LayerSpecification;
            }),
        };
    }
    const dim: LayerSpecification = {
        id: 'export-dim',
        type: 'fill',
        source: SOURCE_OF[unit.l],
        filter: ['!=', ['get', 'code'], unit.c],
        paint: { 'fill-color': ctx.theme.ground, 'fill-opacity': 0.6 },
    };
    const firstLine = base.layers.findIndex((l) => l.type === 'line');
    const layers = [...base.layers];
    layers.splice(firstLine < 0 ? layers.length : firstLine, 0, dim);
    return { ...base, layers };
}
