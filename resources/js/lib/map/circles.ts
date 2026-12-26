// Circles sized by people: each unit drawn as a circle whose area is its number of registered
// voters (or people), so Nairobi City counts for its 2.7 million voters and not for its few square
// kilometres. Percentages stay as shading: a share is not an amount.
import type { ExpressionSpecification } from 'maplibre-gl';
import type { MapLevel } from './levels';

export interface Circles {
    level: MapLevel;
    /** Unit code to the circle's radius in pixels, at `zoom`. */
    radius: Map<number, number>;
    /** The zoom at which the area shown fills a phone's map. */
    zoom: number;
    /** Unit code to the number under its name, "2.69m". */
    figures: Map<number, string>;
    /** One colour for every circle; null: the colouring's own (who holds the seat). */
    colour: string | null;
    /** How much larger the labels are than on screen (a share card's map); 1 when left out. */
    labels?: number;
}

type Bounds = readonly [number, number, number, number];

/** Zooming in one step makes a circle this much wider, far less than the map itself (2×), so
 * neighbours that touch at first come apart. */
export const GROWTH = 1.3;
/** All the circles together cover this much of the box around the area shown. */
const COVER = 0.12;
const WIDEST = 30;
/** The part of a phone's screen that the map has to itself. */
const VIEW = { width: 340, height: 380 };

const mercator = (lat: number) =>
    Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
/** Width and height of a box as shares of the world map. */
const boxOf = ([w, s, e, n]: Bounds) => ({
    width: (e - w) / 360,
    height: mercator(n) - mercator(s),
});
export function zoomToFit(bounds: Bounds, view = VIEW): number {
    const box = boxOf(bounds);
    return Math.log2(
        Math.min(view.width / box.width, view.height / box.height) / 512,
    );
}

/** "2.69m", "852k", "9,310": short enough to sit on a circle. */
export function shortCount(n: number): string {
    if (n >= 1e6) return `${(n / 1e6).toFixed(2)}m`;
    if (n >= 1e4) return `${Math.round(n / 1e3)}k`;
    return n.toLocaleString('en-GB');
}

export function circlesFor(
    values: ReadonlyMap<number, number>,
    level: MapLevel,
    bounds: Bounds,
    colour: string | null,
): Circles {
    const zoom = zoomToFit(bounds);
    const box = boxOf(bounds);
    const world = 512 * 2 ** zoom;
    const most = Math.max(1, ...values.values());
    const total = [...values.values()].reduce((a, b) => a + b, 0);
    const widest = Math.min(
        WIDEST,
        Math.sqrt(
            (COVER * box.width * box.height * world ** 2 * most) /
                (Math.PI * Math.max(total, 1)),
        ),
    );
    return {
        level,
        zoom,
        colour,
        radius: new Map(
            [...values].map(([code, n]) => [
                code,
                Number((widest * Math.sqrt(n / most)).toFixed(2)),
            ]),
        ),
        figures: new Map([...values].map(([c, n]) => [c, shortCount(n)])),
    };
}

/** The same circles for a map of another size (a share card): they grow with the map. */
export function fitCircles(
    circles: Circles,
    bounds: Bounds,
    map: { w: number; h: number },
    labels = 2,
): Circles {
    const zoom = zoomToFit(bounds, { width: map.w, height: map.h });
    const by = 2 ** (zoom - circles.zoom);
    return {
        ...circles,
        zoom,
        labels,
        radius: new Map(
            [...circles.radius].map(([c, r]) => [
                c,
                Number((r * by).toFixed(2)),
            ]),
        ),
    };
}

/** How wide a circle is at another zoom. */
export const radiusAt = (radius: number, base: number, zoom: number) =>
    radius * GROWTH ** (zoom - base);

/** The gap drawn around each circle: thinner where they are small, or it would cover the neighbours. */
export function ringWidth({ radius, labels = 1 }: Circles): number {
    const sizes = [...radius.values()].sort((a, b) => a - b);
    const middle = sizes[Math.floor(sizes.length / 2)] ?? 0;
    return Number(Math.min(1.5 * labels, middle / 5).toFixed(2));
}

const BELOW = 3;
const ABOVE = 7;
/**
 * The same as a style expression; the map is never outside these zooms by more than a little. With
 * no circles it is the same kind of expression, of nothing: MapLibre throws for as long as it still
 * draws tiles made for an expression whose place a plain number has taken.
 */
export function radiusExpression({
    radius,
    zoom,
}: Pick<Circles, 'radius' | 'zoom'>): ExpressionSpecification {
    const own = [
        'match',
        ['get', 'code'],
        ...(radius.size ? [...radius] : [[-1, 0]]).flat(),
        0,
    ];
    return [
        'interpolate',
        ['exponential', GROWTH],
        ['zoom'],
        zoom - BELOW,
        ['*', GROWTH ** -BELOW, own],
        zoom + ABOVE,
        ['*', GROWTH ** ABOVE, own],
    ] as unknown as ExpressionSpecification;
}

export interface SizeKey {
    code: number;
    value: number;
    radius: number;
}
/** The key: the unit with the most, the one in the middle and the one with the fewest. */
export function sizeKeys(
    values: ReadonlyMap<number, number>,
    circles: Circles,
): SizeKey[] {
    const sorted = [...values].sort(([a, x], [b, y]) => y - x || a - b);
    const at =
        sorted.length < 3
            ? [...sorted.keys()]
            : [0, Math.floor(sorted.length / 2), sorted.length - 1];
    return at.map((i) => {
        const [code, value] = sorted[i];
        return { code, value, radius: circles.radius.get(code) ?? 0 };
    });
}
