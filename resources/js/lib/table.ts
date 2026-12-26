// The full table behind the map's info box: every place at a level with all its figures side by
// side, and for a seat who holds it. It filters like the Places list (lib/places.ts); here any
// column can put the rows in order.
import type { ColourKey } from './map/colouring';
import {
    COUNTY_SEATS,
    COUNTY_SEAT_KEYS,
    isSeatMode,
    seatModeLevel,
} from './map/colouring';
import type { MapLevel } from './map/levels';
import { type PlacesFilter, listPlaces, withinFor } from './places';
import type { Holder, SeatsData } from './seats';
import {
    type MeasureKey,
    type StatsData,
    isStatKey,
    measureOf,
    measuresAt,
    statValues,
} from './stats';
import type { SeatKey, Unit, UnitIndex } from './units';
import { type Vacancy, vacancyOf } from './vacancy';

interface Data {
    index: UnitIndex;
    seats: SeatsData;
    stats: StatsData;
}

/** The column that puts the rows in order: the place's name, a seat's party, or a figure. */
export type SortKey = 'name' | `party:${SeatKey}` | MeasureKey;
export interface TableSort {
    key: SortKey;
    /** The smallest first, or Z to A. */
    reversed: boolean;
}

export interface TableRow {
    unit: Unit;
    parents: string;
    /** For each seat in the table, who holds it, or since when nobody has. */
    holders: { holder: Holder | null; vacancy?: Vacancy }[];
    values: (number | null)[];
}

/** What the table opens with: the view on the map, where it is, and its picked parties. */
export interface TableStart {
    filter: PlacesFilter;
    /** The seats whose holders are shown, before the figures. None in a view of the voters. */
    seats: SeatKey[];
    sort: TableSort;
    /** The levels to choose between; a seat has one. */
    levels: MapLevel[];
}

const DEPTH: Record<MapLevel, number> = { county: 0, constituency: 1, ward: 2 };

/** The table for a view of the map, or null for one with nothing to list (no colours, provinces). */
export function tableFor(
    { index, stats }: Pick<Data, 'index' | 'stats'>,
    view: ColourKey,
    level: MapLevel,
    focus: { level: MapLevel; code: number } | null,
    parties: readonly string[] = [],
): TableStart | null {
    const seat = isSeatMode(view);
    if (!seat && !isStatKey(view)) return null;
    const at = seat ? seatModeLevel(view) : level;
    const seats: SeatKey[] = !seat
        ? []
        : view === COUNTY_SEATS
          ? [...COUNTY_SEAT_KEYS]
          : [view];
    // Narrowed to the place on the map, when it has any of these inside it.
    const within = withinFor(index, focus);
    const inside = within && DEPTH[at] > DEPTH[within.level] ? within : null;
    const measures = measuresAt(stats, at);
    return {
        filter: {
            level: at,
            within: inside,
            query: '',
            parties,
            ...(seats.length && { seats }),
            sort: 'name',
            reversed: false,
        },
        seats,
        sort: {
            key: seat
                ? measures.includes('voters')
                    ? 'voters'
                    : 'name'
                : measures.includes(view)
                  ? view
                  : 'name',
            reversed: false,
        },
        levels: seat ? [at] : ['county', 'constituency', 'ward'],
    };
}

const collator = new Intl.Collator('en', { sensitivity: 'base' });

/** The rows of a filter, in the order of a column; a row with nothing there is always last. */
export function tableRows(
    data: Data,
    filter: PlacesFilter,
    seats: readonly SeatKey[],
    measures: readonly MeasureKey[],
    sort: TableSort,
): { rows: TableRow[]; of: number } {
    const { rows: listed, of } = listPlaces(data, {
        ...filter,
        sort: 'name',
        reversed: false,
    });
    const bySeat = seats.map(
        (s) =>
            new Map(
                data.seats.holders
                    .filter((h) => h.seat === s)
                    .map((h) => [h.code, h]),
            ),
    );
    const byMeasure = measures.map((m) =>
        statValues(data.stats, m, filter.level),
    );
    const rows = listed.map(({ unit, parents }) => ({
        unit,
        parents,
        holders: seats.map((s, i) => {
            const holder = bySeat[i].get(unit.c) ?? null;
            return {
                holder,
                vacancy: holder ? undefined : vacancyOf(data.seats, s, unit.c),
            };
        }),
        values: byMeasure.map((v) => v.get(unit.c) ?? null),
    }));

    const { key, reversed } = sort;
    const way = reversed ? -1 : 1;
    if (key === 'name') return { rows: reversed ? rows.reverse() : rows, of };
    // The rows come by name, and a sort keeps the order of equals: ties stay alphabetical.
    const seat = key.startsWith('party:')
        ? seats.indexOf(key.slice(6) as SeatKey)
        : -1;
    if (seat >= 0) {
        const party = (r: TableRow) => r.holders[seat].holder?.party ?? null;
        rows.sort((a, b) => {
            const [x, y] = [party(a), party(b)];
            if (x === null || y === null)
                return Number(x === null) - Number(y === null);
            return way * collator.compare(x, y);
        });
        return { rows, of };
    }
    const column = measures.indexOf(key as MeasureKey);
    if (column < 0) return { rows, of };
    rows.sort((a, b) => {
        const [x, y] = [a.values[column], b.values[column]];
        if (x === null || y === null)
            return Number(x === null) - Number(y === null);
        return way * (y - x);
    });
    return { rows, of };
}

/** The figures of the whole place the table is in (all of Kenya: null), to read the rows against. */
export const totalsFor = (
    stats: StatsData,
    within: PlacesFilter['within'],
    measures: readonly MeasureKey[],
): (number | null)[] => measures.map((m) => measureOf(stats, m, within));

/** The measures of a level with the one on the map first. */
export function tableMeasures(
    stats: StatsData,
    level: MapLevel,
    first: ColourKey,
): MeasureKey[] {
    const all = measuresAt(stats, level);
    return isStatKey(first) && all.includes(first)
        ? [first, ...all.filter((m) => m !== first)]
        : all;
}
