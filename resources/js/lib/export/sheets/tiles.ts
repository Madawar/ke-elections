// Every county as a tile of the same size, each near where it is on the map: a big county and a
// small one count the same to the eye. Coloured by who holds a county seat, or by a figure, which
// is then written on the tile.
//
// The places were worked out on 26 December 2026 by moving the owner's approved mock-up about until
// as many real neighbours as possible touch, then corrected by hand (61 of the 116 pairs do).
import {
    type Paint,
    Sheet,
    type SheetDef,
    type SheetText,
    type SheetView,
} from '../sheet';
import type { ViewSize } from '../sizes';
import { textWidth } from '../text';
import { box } from '../viewLayout';
import { inkOn } from '../viewMix';
import { seatsInTheme } from '../viewState';
import { sourceLine, sourceParts } from '../format';
import { type KeyItem, columnsFor, key, keyHeight } from './parts';
import { statPath } from './numberMap';
import { buildLegend } from '@/lib/legend';
import type { SeatKey } from '@/lib/map/colouring';
import { CODES_CREDIT, OTHER, THEMES } from '@/lib/map/theme';
import {
    type SeatsData,
    currentHolder,
    hasOwnColour,
    partyColours,
    seatSources,
} from '@/lib/seats';
import {
    MEASURES,
    STAT_LABEL,
    type StatKey,
    type StatsData,
    buildStatLegend,
    formatMeasure,
    statColouring,
    statDate,
    statValues,
} from '@/lib/stats';
import type { UnitIndex } from '@/lib/units';

/** County codes by row, west to east and north to south; 0 is an empty place. */
export const COUNTY_TILES: readonly (readonly number[])[] = [
    [0, 0, 0, 23, 10, 0, 9, 0],
    [0, 26, 24, 28, 25, 11, 8, 0],
    [39, 37, 27, 30, 31, 12, 7, 0],
    [40, 38, 29, 18, 19, 13, 4, 5],
    [41, 42, 35, 32, 20, 14, 15, 0],
    [43, 46, 36, 22, 21, 16, 17, 0],
    [44, 45, 33, 47, 34, 6, 3, 0],
    [0, 0, 0, 0, 0, 2, 1, 0],
];
const COLUMNS = 8;
export type CountySeat = Extract<SeatKey, 'governor' | 'senator' | 'woman_rep'>;
export const isCountySeat = (k: string): k is CountySeat =>
    k === 'governor' || k === 'senator' || k === 'woman_rep';

export interface Tile {
    code: number;
    name: string;
    colour: `#${string}`;
    /** The figure, or the party's abbreviation. */
    value: string;
}
export interface TilesView extends SheetView {
    kind: 'tiles';
    subject:
        | { seat: CountySeat }
        | { stat: StatKey; stats: StatsData };
    tiles: Tile[];
    items: KeyItem[];
    title: string;
    index: UnitIndex;
}

const SCOPE = 'Every county is drawn the same size, so small ones are easy to see.';
const PLURAL: Record<CountySeat, string> = {
    governor: 'Governors',
    senator: 'Senators',
    woman_rep: 'Woman Representatives',
};

export function seatTiles({
    seats,
    index,
    seat,
    theme,
    sample = false,
}: {
    seats: SeatsData;
    index: UnitIndex;
    seat: CountySeat;
    theme: SheetView['theme'];
    sample?: boolean;
}): TilesView {
    const themed = seatsInTheme(seats, theme);
    const colours = partyColours(themed);
    const legend = buildLegend(themed, seat, null, []);
    const urls = seatSources(themed, seat);
    let missing = false;
    const tiles = counties(index).map((u): Tile => {
        const party = currentHolder(themed, seat, u.c)?.party;
        const own = party ? colours.get(party) : undefined;
        if (!party) missing = true;
        return {
            code: u.c,
            name: u.n,
            colour: (!party
                ? THEMES[theme].noData
                : own && hasOwnColour(party, own)
                  ? own
                  : OTHER) as `#${string}`,
            value: party === 'IND' ? 'Independent' : (party ?? 'Vacant'),
        };
    });
    return {
        kind: 'tiles',
        theme,
        subject: { seat },
        tiles,
        items: [
            ...legend.rows.map((r) => ({
                colour: r.colour as Paint,
                label: `${r.label} ${r.count}`,
            })),
            ...(missing
                ? [{ colour: 'noData' as const, label: 'Nobody recorded' }]
                : []),
        ],
        title: `${PLURAL[seat]} by party, county by county`,
        index,
        asOf: seats.data_as_of ?? seats.as_of,
        source: sourceLine(urls),
        sources: sourceParts(urls),
        sample,
        path: `/?seat=${seat}`,
    };
}

export function statTiles({
    stats,
    index,
    stat,
    theme,
}: {
    stats: StatsData;
    index: UnitIndex;
    stat: StatKey;
    theme: SheetView['theme'];
}): TilesView | null {
    const values = statValues(stats, stat, 'county');
    if (values.size === 0) return null;
    const c = statColouring(stats, stat, null, {
        name: theme,
        noData: THEMES[theme].noData,
    });
    const legend = buildStatLegend(stats, c, null, theme);
    const census = MEASURES[stat].from === 'census';
    const source = census
        ? 'KNBS, 2019 Kenya Population and Housing Census'
        : 'IEBC voter registration statistics by ward';
    return {
        kind: 'tiles',
        theme,
        subject: { stat, stats },
        tiles: counties(index).map((u): Tile => {
            const n = values.get(u.c);
            return {
                code: u.c,
                name: u.n,
                colour: (c.colours.get(u.c) ??
                    THEMES[theme].noData) as `#${string}`,
                value: n === undefined ? 'No figure' : formatMeasure(stat, n),
            };
        }),
        items: legend.rows.map((r) => ({
            colour: r.colour as Paint,
            label: r.label,
        })),
        title: `${STAT_LABEL[stat]}, county by county`,
        index,
        asOf: statDate(stats, stat),
        source,
        sources: [source],
        sample: false,
        path: statPath(stat, null, 'county'),
    };
}

const counties = (index: UnitIndex) =>
    index.all().filter((u) => u.l === 'county');

/** A name on lines of its own words: after a slash or a hyphen too, for the long ones. */
export function tileLines(name: string, w: number, size: number): string[] | null {
    const words = name
        .replace(/\s*-\s*/g, '- ')
        .replace(/\//g, '/ ')
        .split(' ');
    const lines: string[] = [];
    for (const word of words) {
        const last = lines[lines.length - 1];
        const joined =
            last === undefined
                ? word
                : `${last}${/[-/]$/.test(last) ? '' : ' '}${word}`;
        if (last !== undefined && textWidth(joined, size, true) <= w)
            lines[lines.length - 1] = joined;
        else lines.push(word);
    }
    return lines.length <= 2 && lines.every((l) => textWidth(l, size, true) <= w)
        ? lines
        : null;
}

function draw(size: ViewSize, view: TilesView, text: SheetText) {
    const sheet = new Sheet(size, view, text, {
        scope: SCOPE,
        credit: CODES_CREDIT,
        seat: 'seat' in view.subject ? view.subject.seat : undefined,
    });
    const { body, base, gap } = sheet;
    const keySize = Math.round(base * 0.85);
    const columns = columnsFor(view.items, body.w, keySize);
    const keyH = keyHeight(view.items.length, columns, keySize);
    const gridH = body.h - keyH - gap * 0.7;
    const air = 5;
    const w = (body.w - air * (COLUMNS - 1)) / COLUMNS;
    const h = Math.min(
        (gridH - air * (COUNTY_TILES.length - 1)) / COUNTY_TILES.length,
        w * 1.12,
    );
    const inner = w - 14;
    // One size for every name, the largest at which the longest still fits on two lines.
    let nameSize = Math.round(Math.min(base * 0.72, h * 0.24));
    while (
        nameSize > 12 &&
        view.tiles.some((t) => !tileLines(t.name, inner, nameSize))
    )
        nameSize--;
    let valueSize = Math.round(Math.min(base * 0.8, h * 0.27));
    while (
        valueSize > 12 &&
        view.tiles.some((t) => textWidth(t.value, valueSize, true) > inner)
    )
        valueSize--;
    const at = new Map(view.tiles.map((t) => [t.code, t]));
    COUNTY_TILES.forEach((row, r) =>
        row.forEach((code, c) => {
            const tile = at.get(code);
            if (!tile) return;
            const x = body.x + c * (w + air);
            const y = body.y + r * (h + air);
            const ink = inkOn(tile.colour) as Paint;
            sheet.rect(box(x, y, w, h), tile.colour);
            sheet.lines(
                tileLines(tile.name, inner, nameSize) ?? [tile.name],
                x + 7,
                y + 5,
                nameSize,
                { fill: ink, weight: 600 },
                1.05,
            );
            sheet.text(tile.value, x + 7, y + h - 9, valueSize, {
                fill: ink,
                weight: 800,
            });
        }),
    );
    const used = COUNTY_TILES.length * (h + air) - air;
    sheet.block(box(body.x, body.y, body.w, used));
    key(
        sheet,
        box(body.x, body.y + used + gap * 0.7, body.w, keyH),
        view.items,
        keySize,
        columns,
    );
    return sheet.done();
}

export const TILES: SheetDef<TilesView> = {
    key: 'tiles',
    sizes: ['portrait', 'story'],
    label: () => 'Same-size map',
    headline: (view) => view.title,
    lines: (view) => [SCOPE, ...view.items.map((i) => i.label)],
    draw,
    inTheme: (view, theme, ctx) =>
        'seat' in view.subject
            ? seatTiles({
                  seats: ctx.seats,
                  index: view.index,
                  seat: view.subject.seat,
                  theme,
                  sample: view.sample,
              })
            : (statTiles({
                  stats: view.subject.stats,
                  index: view.index,
                  stat: view.subject.stat,
                  theme,
              }) ?? { ...view, theme }),
    file: (view) =>
        `counties-${'seat' in view.subject ? view.subject.seat.replace('_', '-') : view.subject.stat}`,
};
