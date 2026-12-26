// The Places section: every county, constituency or ward as a list that can be narrowed (by name,
// by the place it is in, by the party that holds its seat) and put in order of any figure there is.
import type { MapLevel } from './map/levels';
import { normalise } from './search';
import type { Holder, SeatsData } from './seats';
import { type MeasureKey, type StatsData, statValues } from './stats';
import type { SeatKey, Unit, UnitIndex } from './units';
import { type Vacancy, vacancyOf } from './vacancy';

/** Where the list is narrowed to: all of Kenya (null), a county, or one of its constituencies. */
export type Within = { level: 'county' | 'constituency'; code: number } | null;

export interface PlacesFilter {
    level: MapLevel;
    within: Within;
    /** Part of a name, or an IEBC code. */
    query: string;
    /** The party holding the level's seat (its abbreviation, `IND` for independents); '' for any. */
    party: string;
    sort: MeasureKey | 'name';
    /** Most first for a figure, A to Z for names; `reversed` turns that round. */
    reversed: boolean;
}

export interface PlaceRow {
    unit: Unit;
    /** The county, or the constituency and county, it is in. */
    parents: string;
    value: number | null;
    /** Who holds the level's one seat now, if anybody. */
    holder: Holder | null;
    /** Set when nobody does because the last term ended. */
    vacancy?: Vacancy;
}

/** The seat that stands for each level: the one every place at that level has exactly one of. */
export const LEVEL_SEAT: Record<MapLevel, SeatKey> = {
    county: 'governor',
    constituency: 'mp',
    ward: 'mca',
};

export const LEVEL_PLURAL: Record<MapLevel, string> = {
    county: 'counties',
    constituency: 'constituencies',
    ward: 'wards',
};

const collator = new Intl.Collator('en', { sensitivity: 'base' });
const byName = (a: Unit, b: Unit) => collator.compare(a.n, b.n) || a.c - b.c;

/** The units at a level inside a place (all of Kenya: null). */
export function unitsWithin(
    index: UnitIndex,
    level: MapLevel,
    within: Within,
): Unit[] {
    const all = index.all().filter((u) => u.l === level);
    if (!within) return all;
    return all.filter((u) =>
        index
            .ancestors(u.l, u.c)
            .some((a) => a.l === within.level && a.c === within.code),
    );
}

function holdersByCode(seats: SeatsData, seat: SeatKey): Map<number, Holder> {
    return new Map(
        seats.holders.filter((h) => h.seat === seat).map((h) => [h.code, h]),
    );
}

const matches = (unit: Unit, query: string) =>
    /^\d+$/.test(query)
        ? unit.c === Number(query)
        : normalise(unit.n).includes(query);

export function listPlaces(
    {
        index,
        seats,
        stats,
    }: { index: UnitIndex; seats: SeatsData; stats: StatsData },
    filter: PlacesFilter,
): { rows: PlaceRow[]; of: number } {
    const { level, within, party, sort, reversed } = filter;
    const query = normalise(filter.query);
    const units = unitsWithin(index, level, within);
    const holders = holdersByCode(seats, LEVEL_SEAT[level]);
    // By name there is still a figure to show: the one every level has.
    const values = statValues(stats, sort === 'name' ? 'voters' : sort, level);

    const rows = units
        .filter((u) => !query || matches(u, query))
        .filter((u) => !party || holders.get(u.c)?.party === party)
        .map((unit) => ({
            unit,
            parents: index
                .ancestors(unit.l, unit.c)
                .filter((a) => a.l !== 'province')
                .map((a) => a.n)
                .join(', '),
            value: values.get(unit.c) ?? null,
            holder: holders.get(unit.c) ?? null,
            vacancy: holders.has(unit.c)
                ? undefined
                : vacancyOf(seats, LEVEL_SEAT[level], unit.c),
        }));

    const way = reversed ? -1 : 1;
    rows.sort((a, b) => {
        if (sort === 'name') return way * byName(a.unit, b.unit);
        // A place with no figure is last, whichever way the list runs.
        if (a.value === null || b.value === null)
            return (
                Number(a.value === null) - Number(b.value === null) ||
                byName(a.unit, b.unit)
            );
        return way * (b.value - a.value) || byName(a.unit, b.unit);
    });
    return { rows, of: units.length };
}

/**
 * How many places of each level a name matches in all of Kenya, for when a list is empty: someone
 * who types the name of their constituency need not know that it is one.
 */
export function matchesElsewhere(
    index: UnitIndex,
    query: string,
): { level: MapLevel; count: number }[] {
    const q = normalise(query);
    // A number is an IEBC code, which is only unique within its level.
    if (!q || /^\d+$/.test(q)) return [];
    return (['county', 'constituency', 'ward'] as const)
        .map((l) => ({
            level: l,
            count: index.all().filter((u) => u.l === l && matches(u, q)).length,
        }))
        .filter((m) => m.count > 0);
}

export interface PartyOption {
    abbrev: string;
    name: string;
    count: number;
}

/** The parties holding the level's seat inside the place, most seats first, then by abbreviation. */
export function partyOptions(
    index: UnitIndex,
    seats: SeatsData,
    level: MapLevel,
    within: Within,
): PartyOption[] {
    const holders = holdersByCode(seats, LEVEL_SEAT[level]);
    const counts = new Map<string, number>();
    for (const u of unitsWithin(index, level, within)) {
        const party = holders.get(u.c)?.party;
        if (party) counts.set(party, (counts.get(party) ?? 0) + 1);
    }
    const names = new Map(seats.parties.map((p) => [p.abbrev, p.name]));
    return [...counts]
        .map(([abbrev, count]) => ({
            abbrev,
            name: names.get(abbrev) ?? abbrev,
            count,
        }))
        .sort((a, b) => b.count - a.count || (a.abbrev < b.abbrev ? -1 : 1));
}

/** The place to offer as a filter for what the map is showing: a ward stands for its constituency. */
export function withinFor(
    index: UnitIndex,
    focus: { level: MapLevel; code: number } | null,
): Within {
    if (!focus) return null;
    if (focus.level !== 'ward') return { level: focus.level, code: focus.code };
    const parent = index.get('ward', focus.code)?.p;
    return parent ? { level: 'constituency', code: parent } : null;
}

/** The first level with anything to list inside a place. */
export const levelInside = (within: Within): MapLevel =>
    !within ? 'county' : within.level === 'county' ? 'constituency' : 'ward';
