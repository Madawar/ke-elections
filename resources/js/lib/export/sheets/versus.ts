// Two places side by side: the party of every seat in each, the same map of both, and what the
// register and the census say about them. The person picks the second place; the first pick offered
// is the place closest in registered voters.
import {
    ALL,
    type Paint,
    Sheet,
    type SheetDef,
    type SheetText,
    type SheetView,
} from '../sheet';
import { formatAsOf, sourceLine, sourceParts } from '../format';
import type { ViewSize } from '../sizes';
import { fitFontSize, textWidth } from '../text';
import { box } from '../viewLayout';
import type { ViewMapSpec } from '../viewMap';
import { inkOn } from '../viewMix';
import { seatsInTheme } from '../viewState';
import { type Part, key, keyFit, partsBar } from './parts';
import { type LegendRow, buildLegend } from '@/lib/legend';
import type { MapLevel } from '@/lib/map/levels';
import { ATTRIBUTION } from '@/lib/map/theme';
import { unitPath } from '@/lib/map/urls';
import {
    type SeatsData,
    legendScope,
    seatSources,
} from '@/lib/seats';
import {
    type MeasureKey,
    type StatsData,
    formatMeasure,
    measureOf,
    statValues,
} from '@/lib/stats';
import type { Unit, UnitIndex } from '@/lib/units';

/** The seats a card may set side by side: a place has more than one of each. */
export type VersusSeat = 'mp' | 'mca';
type Side = Unit & { l: 'county' | 'constituency' };

export interface VersusView extends SheetView {
    kind: 'versus';
    seat: VersusSeat;
    sides: [VersusPlace, VersusPlace];
    /** The figures both places have, in one order. */
    figures: { label: string; after: string; values: [string, string] }[];
    stats: StatsData;
}
export interface VersusPlace {
    unit: Side;
    /** "85 wards in 17 constituencies" */
    size: string;
    rows: LegendRow[];
}

/** Each figure as a line of the caption, and as the words after its value on the picture. */
const FIGURES: [MeasureKey, label: string, after: string][] = [
    ['voters', 'Registered voters', 'registered voters'],
    ['growth', 'Change in voters since 2022', 'voters since 2022'],
    ['youth', 'Voters aged 18 to 35', 'of voters are 18 to 35'],
    ['population', 'People in 2019', 'people in 2019'],
];
const count = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;

/** The place of the same kind with the nearest number of registered voters; ties by code. */
export function closest(
    index: UnitIndex,
    stats: StatsData,
    unit: Unit,
): Unit | null {
    const values = statValues(stats, 'voters', unit.l as MapLevel);
    const own = values.get(unit.c);
    const others = index.all().filter((u) => u.l === unit.l && u.c !== unit.c);
    if (own === undefined) return others[0] ?? null;
    const away = (u: Unit) => Math.abs((values.get(u.c) ?? Infinity) - own);
    return others.sort((a, b) => away(a) - away(b) || a.c - b.c)[0] ?? null;
}

export function versusView({
    seats,
    index,
    stats,
    seat,
    level,
    codes,
    theme,
    sample = false,
}: {
    seats: SeatsData;
    index: UnitIndex;
    stats: StatsData;
    seat: VersusSeat;
    level: 'county' | 'constituency';
    codes: [number, number];
    theme: SheetView['theme'];
    sample?: boolean;
}): VersusView | null {
    const themed = seatsInTheme(seats, theme);
    // A constituency has one MP: only its wards make a bar.
    const at: VersusSeat = level === 'constituency' ? 'mca' : seat;
    const urls: string[] = [];
    const sides = codes.map((code): VersusPlace | null => {
        const unit = index.get(level, code) as Side | undefined;
        const scope = unit && legendScope(index, at, { level, code });
        if (!unit || !scope) return null;
        urls.push(...seatSources(themed, at, scope.codes));
        const wards = legendScope(index, 'mca', { level, code })!.codes.size;
        const constituencies = index.children('county', code).length;
        return {
            unit,
            size:
                level === 'county'
                    ? `${count(wards, 'ward', 'wards')} in ${count(constituencies, 'constituency', 'constituencies')}`
                    : `${count(wards, 'ward', 'wards')}, ${index.ancestors(level, code).find((a) => a.l === 'county')?.n ?? ''} county`,
            rows: buildLegend(
                themed,
                at,
                { codes: scope.codes, unitName: unit.n },
                [],
            ).rows,
        };
    });
    const [a, b] = sides;
    if (!a || !b) return null;
    const figures = FIGURES.flatMap(([k, label, after]) => {
        const [x, y] = codes.map((code) => measureOf(stats, k, { level, code }));
        return x === null || y === null
            ? []
            : [
                  {
                      label,
                      after,
                      values: [formatMeasure(k, x), formatMeasure(k, y)] as [
                          string,
                          string,
                      ],
                  },
              ];
    });
    const parts = [
        ...sourceParts(urls),
        ...(figures.length ? [`IEBC voters’ register, ${formatAsOf(stats.voters?.as_of)}`] : []),
        ...(figures.some((f) => f.label.endsWith('2019'))
            ? ['KNBS 2019 census']
            : []),
    ];
    return {
        kind: 'versus',
        theme,
        seat: at,
        sides: [a, b],
        figures,
        stats,
        asOf: seats.data_as_of ?? seats.as_of,
        source: figures.length
            ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
            : sourceLine(urls),
        sources: parts,
        sample,
        path: unitPath(level, codes[0]),
    };
}

const SLOTS = ['a', 'b'] as const;
const SEATS: Record<VersusSeat, string> = { mp: 'MPs', mca: 'MCAs' };

function draw(size: ViewSize, view: VersusView, text: SheetText) {
    const sheet = new Sheet(size, view, text, {
        scope: `The party of the ${SEATS[view.seat]} in each. The two maps are not to the same scale.`,
        credit: ATTRIBUTION,
        seat: view.seat,
    });
    const { base, gap } = sheet;
    const { body } = sheet;
    const colW = (body.w - gap * 1.5) / 2;
    const xs = [body.x, body.x + colW + gap * 1.5];
    const barH = Math.round(base * 1.7);
    // The two columns are set line by line, so the same thing is at the same height in both.
    const nameSize = Math.min(
        ...view.sides.map((s) =>
            fitFontSize(s.unit.n, colW, Math.round(base * 1.5), 18, true),
        ),
    );
    const subSize = Math.min(
        ...view.sides.map((s) => fitFontSize(s.size, colW, Math.round(base * 0.88), 15)),
    );
    const items = view.sides.map((s) =>
        s.rows.map((r) => ({
            colour: r.colour as Paint,
            label: `${r.label} ${r.count}`,
        })),
    );
    // A long key goes in two columns, a little smaller if that is what it takes.
    const most = Math.max(...items.map((i) => i.length));
    const wanted = size === 'x' ? 3 : most > 4 ? 2 : 1;
    const {
        size: keySize,
        columns,
        h: keyH,
    } = keyFit(
        items,
        colW,
        Math.round(base * 0.86),
        Math.round(base * 0.66),
        wanted,
    );
    let y = body.y;
    view.sides.forEach((s, i) => {
        sheet.text(s.unit.n, xs[i], y + nameSize * 0.9, nameSize, { weight: 800 });
        sheet.text(s.size, xs[i], y + nameSize * 0.95 + subSize * 1.35, subSize, {
            fill: 'muted',
        });
        sheet.block(box(xs[i], y, colW, nameSize + subSize * 1.7));
    });
    y += nameSize + subSize * 1.7 + base * 0.35;
    view.sides.forEach((s, i) =>
        partsBar(
            sheet,
            box(xs[i], y, colW, barH),
            s.rows.map(
                (r): Part => ({
                    label: r.label,
                    count: r.count ?? 0,
                    colour: r.colour as `#${string}`,
                }),
            ),
            inkOn,
        ),
    );
    y += barH + base * 0.5;
    items.forEach((it, i) =>
        key(sheet, box(xs[i], y, colW, keyH), it, keySize, columns),
    );
    y += keyH + gap * 0.5;
    const fig = Math.round(base * 1.05);
    const small = Math.round(base * 0.8);
    const room = body.y + body.h - y;
    if (size === 'square' || size === 'x') {
        // A wide card has the figures beside each map, the words under the number.
        const rowH = fig * 1.1 + small * 1.5;
        const shown = view.figures.slice(0, Math.floor(room / rowH));
        const figW = shown.length
            ? Math.min(
                  colW * 0.52,
                  Math.max(...shown.map((f) => textWidth(f.after, small))) + 8,
              )
            : 0;
        const mapW = colW - figW - (shown.length ? gap * 0.6 : 0);
        view.sides.forEach((_s, side) => {
            sheet.map(SLOTS[side], box(xs[side], y, mapW, room));
            const x = xs[side] + colW - figW;
            const top = y + (room - shown.length * rowH) / 2;
            shown.forEach((f, n) => {
                const at = top + n * rowH;
                sheet.text(f.values[side], x, at + fig * 0.9, fig, {
                    weight: 700,
                });
                sheet.text(
                    f.after,
                    x,
                    at + fig * 1.1 + small * 0.95,
                    fitFontSize(f.after, figW, small, 14),
                    { fill: 'muted' },
                );
            });
            if (shown.length)
                sheet.block(box(x, top, figW, shown.length * rowH));
        });
        return sheet.done();
    }
    const rowH = fig * 1.5;
    const figH = view.figures.length * rowH;
    const mapH = room - figH - (figH ? gap * 0.5 : 0);
    view.sides.forEach((_s, side) => {
        sheet.map(SLOTS[side], box(xs[side], y, colW, mapH));
        const top = y + mapH + gap * 0.5;
        view.figures.forEach((f, n) => {
            const value = f.values[side];
            sheet.text(value, xs[side], top + (n + 0.75) * rowH, fig, {
                weight: 700,
                tail: {
                    text: f.after,
                    size: fitFontSize(
                        f.after,
                        colW - textWidth(value, fig, true) - fig * 0.4,
                        small,
                        14,
                    ),
                },
            });
        });
        if (figH) sheet.block(box(xs[side], top, colW, figH));
    });
    return sheet.done();
}

export const VERSUS: SheetDef<VersusView> = {
    key: 'versus',
    sizes: ALL,
    label: () => 'Side by side',
    headline: (view) =>
        `${view.sides[0].unit.n} and ${view.sides[1].unit.n}, side by side`,
    lines: (view) =>
        view.sides.flatMap((s, i) => [
            `${s.unit.n} (${s.size}): ${SEATS[view.seat]} ${s.rows.map((r) => `${r.label} ${r.count}`).join(', ')}.`,
            ...(view.figures.length
                ? [
                      view.figures
                          .map((f) => `${f.label}: ${f.values[i]}`)
                          .join('. ') + '.',
                  ]
                : []),
        ]),
    draw,
    map: (slot, view): ViewMapSpec => {
        const { unit } = view.sides[slot === 'a' ? 0 : 1];
        return {
            seat: view.seat,
            only: [],
            focus: { level: unit.l, code: unit.c, name: unit.n, b: unit.b },
            showSurroundings: false,
        };
    },
    inTheme: (view, theme, ctx) =>
        versusView({
            seats: ctx.seats,
            index: ctx.index,
            stats: view.stats,
            seat: view.seat,
            level: view.sides[0].unit.l,
            codes: [view.sides[0].unit.c, view.sides[1].unit.c],
            theme,
            sample: view.sample,
        }) ?? { ...view, theme },
    file: (view) =>
        `${view.sides.map((s) => `${s.unit.l}-${s.unit.c}`).join('-and-')}-${view.seat}`,
};
