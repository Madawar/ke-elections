// The voters and people maps as a card: the map on screen with its colours or circles, the total,
// what the colours mean in one plain line, and the places with the most and the fewest.
import type { Box } from '../layout';
import {
    ALL,
    type Paint,
    Sheet,
    type SheetDef,
    type SheetView,
    largest,
} from '../sheet';
import type { ViewSize } from '../sizes';
import { box } from '../viewLayout';
import type { ViewMapSpec } from '../viewMap';
import { viewMapAspect } from '../viewMap';
import {
    type KeyItem,
    type RankRow,
    bigNumber,
    key,
    keyHeight,
    numberFit,
    rankList,
} from './parts';
import { LEVEL_NAME } from '@/lib/map/announce';
import { type Circles, circlesFor } from '@/lib/map/circles';
import { inside } from '@/lib/map/focus';
import { KENYA_BOUNDS, type MapLevel } from '@/lib/map/levels';
import { ATTRIBUTION, THEMES } from '@/lib/map/theme';
import { unitPath } from '@/lib/map/urls';
import { LEVEL_PLURAL } from '@/lib/places';
import {
    MEASURES,
    STAT_RAMPS,
    type StatKey,
    type StatsData,
    buildCircleLegend,
    buildStatLegend,
    formatMeasure,
    isStatKey,
    measureOf,
    statColouring,
    statDate,
    statValues,
} from '@/lib/stats';
import type { UnitIndex } from '@/lib/units';

type Focus = { level: MapLevel; code: number } | null;

/**
 * The link to a map of a figure: `/?show=voters`, `/county/47?show=youth`. Across Kenya the circles
 * may stand for constituencies or wards: `/?show=voters&level=ward`.
 */
export const statPath = (
    stat: StatKey,
    focus: Focus,
    level: MapLevel,
): string =>
    `${focus ? unitPath(focus.level, focus.code) : '/'}?show=${stat}${!focus && level !== 'county' ? `&level=${level}` : ''}`;

/** What such a link asks for; null for any other. */
export function parseStatQuery(
    search: string,
): { stat: StatKey; level: MapLevel } | null {
    const q = new URLSearchParams(search);
    const stat = q.get('show') ?? '';
    const level = q.get('level') ?? '';
    return isStatKey(stat)
        ? {
              stat,
              level:
                  level === 'constituency' || level === 'ward'
                      ? level
                      : 'county',
          }
        : null;
}

export interface NumberMapView extends SheetView {
    kind: 'numberMap';
    stat: StatKey;
    level: MapLevel;
    focus: ViewMapSpec['focus'];
    /** The heading and the line under it, as the map's key has them. */
    title: string;
    lead: string;
    total: { value: string; label: string };
    /** Most first; all of them when they are few. */
    most: RankRow[];
    fewest: RankRow[];
    /** How many places there are. */
    of: number;
    /** The places on the map, by code; null for all of Kenya. */
    codes: ReadonlySet<number> | null;
    circles: boolean;
    stats: StatsData;
}

const SOURCES: Record<'register' | 'census', string> = {
    register: 'IEBC voter registration statistics by ward',
    census: 'KNBS, 2019 Kenya Population and Housing Census',
};
/** The seat held at a level: how a map is told which places to colour. */
export const SEAT_AT = {
    county: 'governor',
    constituency: 'mp',
    ward: 'mca',
} as const;
const HEADS: Record<StatKey, [string, string]> = {
    voters: ['Most voters', 'Fewest voters'],
    youth: ['Highest share', 'Lowest share'],
    growth: ['Went up most', 'Went up least'],
    population: ['Most people', 'Fewest people'],
};
const TOTAL: Record<StatKey, string> = {
    voters: 'registered voters in',
    youth: 'of voters are 18 to 35 in',
    growth: 'change in voters since 2022 in',
    population: 'people counted in 2019 in',
};
const EACH = 5;

/** Null where there is nothing to compare: one place on its own, or no figures. */
export function numberMapView({
    stats,
    index,
    stat,
    level,
    focus,
    circles,
    theme,
}: {
    stats: StatsData;
    index: UnitIndex;
    stat: StatKey;
    level: MapLevel;
    focus: Focus;
    /** The map shows circles, not shades. */
    circles: boolean;
    theme: SheetView['theme'];
}): NumberMapView | null {
    const total = measureOf(stats, stat, focus);
    const values = statValues(stats, stat, level);
    const within = focus && inside(focus, index);
    const codes = within
        ? new Set(level === 'ward' ? within.wards : within.constituencies)
        : null;
    const unit = focus && index.get(focus.level, focus.code);
    const ranked = [...values]
        .filter(([code]) => !codes || codes.has(code))
        .sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    if (total === null || ranked.length < 2 || (focus && !unit)) return null;
    const place = unit ? { name: unit.n, level: focus.level } : null;
    const legend = circles
        ? buildCircleLegend(stats, stat, level, place)
        : buildStatLegend(
              stats,
              statColouring(stats, stat, focus?.level ?? null, {
                  name: theme,
                  noData: THEMES[theme].noData,
              }),
              place,
              theme,
          );
    const row = ([code, value]: [number, number]): RankRow => ({
        name: index.get(level, code)?.n ?? '',
        parents:
            focus || level === 'county'
                ? ''
                : (index.ancestors(level, code).find((a) => a.l === 'county')
                      ?.n ?? ''),
        value: formatMeasure(stat, value),
    });
    const few = ranked.length < EACH * 2;
    const source = SOURCES[MEASURES[stat].from];
    const interim =
        MEASURES[stat].from === 'register' &&
        stats.voters?.source_ref.includes('interim');
    return {
        kind: 'numberMap',
        theme,
        stat,
        level,
        focus: unit
            ? { level: focus.level, code: focus.code, name: unit.n, b: unit.b }
            : null,
        title: legend.title,
        lead: `${legend.lead ?? ''}${interim ? ' This register is not final.' : ''}`,
        total: {
            value: formatMeasure(stat, total),
            label: `${TOTAL[stat]} ${unit ? `${unit.n}${focus.level === 'county' ? '' : ` ${LEVEL_NAME[focus.level]}`}` : 'Kenya'}`,
        },
        most: ranked.slice(0, few ? ranked.length : EACH).map(row),
        fewest: few ? [] : ranked.slice(-EACH).reverse().map(row),
        of: ranked.length,
        codes,
        circles,
        stats,
        asOf: statDate(stats, stat),
        source,
        sources: [source],
        sample: false,
        path: statPath(stat, focus, level),
    };
}

function legendOf(view: NumberMapView): KeyItem[] {
    if (view.circles) return [];
    const { rows } = buildStatLegend(
        view.stats,
        statColouring(view.stats, view.stat, view.focus?.level ?? null, {
            name: view.theme,
            noData: THEMES[view.theme].noData,
        }),
        null,
        view.theme,
    );
    // The most at the top, as the list beside it.
    return rows
        .map((r) => ({ colour: r.colour as Paint, label: r.label }))
        .reverse();
}

function draw(
    size: ViewSize,
    view: NumberMapView,
    text: { headline: string; url: string; mapAspect: number },
) {
    const sheet = new Sheet(size, view, text, {
        scope: view.lead,
        credit: ATTRIBUTION,
    });
    const { body, base, gap } = sheet;
    const heads = HEADS[view.stat];
    const steps = legendOf(view);
    const lists = (n: number) =>
        [
            { title: view.fewest.length ? heads[0] : `All ${view.of} ${LEVEL_PLURAL[view.level]}`, rows: view.most.slice(0, n) },
            { title: heads[1], rows: view.fewest.slice(0, n) },
        ].filter((l) => l.rows.length);
    const listH = (rows: number, s: number) => Math.round(s * 1.5 + rows * s * 1.75);
    /** The total and the key, one under the other. */
    const beside = (area: Box) => {
        const h = bigNumber(sheet, area, view.total.value, view.total.label, base * 2.6);
        if (steps.length)
            key(sheet, box(area.x, area.y + h + gap * 0.8, area.w, 0), steps, Math.round(base * 0.92), 1);
    };
    if (size === 'x') {
        const mapW = Math.min(body.w * 0.4, body.h * text.mapAspect);
        sheet.map('map', box(body.x, body.y, mapW, body.h));
        const midX = body.x + mapW + gap;
        const midW = (body.w - mapW - 2 * gap) * 0.42;
        beside(box(midX, body.y, midW, body.h));
        const x = midX + midW + gap;
        const w = body.x + body.w - x;
        const shown = lists(view.fewest.length ? 4 : 9);
        const rows = shown.reduce((n, l) => n + l.rows.length, 0);
        const s = Math.min(base * 0.95, (body.h - (shown.length - 1) * gap * 0.6) / (rows * 1.6 + shown.length * 1.5));
        let y = body.y;
        for (const l of shown) {
            const h = s * 1.5 + l.rows.length * s * 1.6;
            rankList(sheet, box(x, y, w, h), l.title, l.rows, Math.floor(s));
            y += h + gap * 0.6;
        }
        return sheet.done();
    }
    // The map with the total and the key beside it; the two lists under them. A square has room for
    // three places in each list.
    const colsW = (body.w - gap) / 2;
    // A list of all the places is set in two columns, read down.
    const all = view.fewest.length === 0;
    const perList = size === 'square' ? 3 : EACH;
    const rows = all ? Math.ceil(view.most.length / 2) : perList;
    const sideW = body.w * 0.36;
    // The total and the key need their height beside the map; a long list below gives way to them.
    const least = steps.length
        ? numberFit(sheet, sideW, view.total.value, view.total.label, base * 2.6).h +
          gap * 0.8 +
          keyHeight(steps.length, 1, Math.round(base * 0.92))
        : 0;
    const listSize = largest(
        Math.round(base * 0.95),
        18,
        (s) => body.h - gap * 0.8 - listH(rows, s) >= least,
    );
    const under = listH(rows, listSize);
    const top = box(body.x, body.y, body.w, body.h - under - gap * 0.8);
    const mapW = body.w - sideW - gap;
    sheet.map('map', box(top.x, top.y, mapW, top.h));
    beside(box(top.x + mapW + gap, top.y, sideW, top.h));
    const y = top.y + top.h + gap * 0.8;
    const shown = all
        ? [
              { title: heads[0], rows: view.most.slice(0, rows) },
              { title: 'Then', rows: view.most.slice(rows) },
          ].filter((l) => l.rows.length)
        : lists(perList);
    shown.forEach((l, i) =>
        rankList(
            sheet,
            box(body.x + i * (colsW + gap), y, colsW, listH(l.rows.length, listSize)),
            l.title,
            l.rows,
            listSize,
        ),
    );
    return sheet.done();
}

const where = (view: NumberMapView) =>
    view.focus ? `${view.focus.level}-${view.focus.code}` : 'kenya';

export const NUMBER_MAP: SheetDef<NumberMapView> = {
    key: 'numberMap',
    sizes: ALL,
    label: () => 'This map',
    headline: (view) => view.title,
    lines: (view) => [
        `${view.total.value} ${view.total.label}.`,
        ...(view.fewest.length
            ? [
                  `${HEADS[view.stat][0]}: ${view.most.slice(0, 3).map(place).join(', ')}.`,
                  `${HEADS[view.stat][1]}: ${view.fewest.slice(0, 3).map(place).join(', ')}.`,
              ]
            : view.most.map(place)),
        view.lead.replace(/ (Darker|Lighter) means [^.]*\./, ''),
    ],
    draw,
    map: (_key, view): ViewMapSpec => {
        const theme = THEMES[view.theme];
        const c = statColouring(view.stats, view.stat, view.focus?.level ?? null, {
            name: view.theme,
            noData: theme.noData,
        });
        return {
            seat: SEAT_AT[view.level],
            only: [],
            focus: view.focus,
            showSurroundings: false,
            colouring: {
                mode: { kind: 'stat', stat: view.stat, level: view.level },
                colours: c.colours,
                fallback: theme.noData,
            },
            sized: view.circles
                ? { circles: circlesOf(view), asOf: view.asOf ?? '' }
                : null,
        };
    },
    aspect: (view) => viewMapAspect({ focus: view.focus } as ViewMapSpec),
    inTheme: (view, theme) => {
        const lead = view.circles
            ? view.lead
            : view.lead.replace(
                  /\b(Darker|Lighter) means/,
                  `${theme === 'dark' ? 'Lighter' : 'Darker'} means`,
              );
        return { ...view, theme, lead };
    },
    file: (view) => `${view.stat}-${where(view)}`,
};
const place = (r: RankRow) => `${r.name}${r.parents ? ` (${r.parents})` : ''} ${r.value}`;

/** The circles of the card, in its theme's colour. */
function circlesOf(view: NumberMapView): Circles {
    const values = statValues(view.stats, view.stat, view.level);
    return circlesFor(
        view.codes ? new Map([...values].filter(([c]) => view.codes!.has(c))) : values,
        view.level,
        view.focus?.b ?? KENYA_BOUNDS,
        STAT_RAMPS[view.theme][3],
    );
}
