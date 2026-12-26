// The Places section: every county, constituency or ward as a list that can be narrowed (by name,
// by the place it is in, by the party that holds its seat) and put in order of any figure there is.
import type { MapLevel } from './map/levels';
import { normalise } from './search';
import { type Holder, type SeatsData, partyColours } from './seats';
import { type MeasureKey, type StatsData, statValues } from './stats';
import type { SeatKey, Unit, UnitIndex } from './units';
import { type Vacancy, awaitingResult, vacancyOf } from './vacancy';

/** Where the list is narrowed to: all of Kenya (null), a county, or one of its constituencies. */
export type Within = { level: 'county' | 'constituency'; code: number } | null;

export interface PlacesFilter {
    level: MapLevel;
    within: Within;
    /** Part of a name, or an IEBC code. */
    query: string;
    /**
     * The parties holding the seat (abbreviations, `IND` for independents, `VACANT` for nobody);
     * none for any.
     */
    parties: readonly string[];
    /** The seats a party is looked for in; without them, the one that stands for the level. */
    seats?: readonly SeatKey[];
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

/** Among the parties: seats nobody holds now. */
export const VACANT = 'VACANT';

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
    const { level, within, parties, sort, reversed } = filter;
    const query = normalise(filter.query);
    const units = unitsWithin(index, level, within);
    const holders = holdersByCode(seats, LEVEL_SEAT[level]);
    const held = partiesBySeat(seats, filter.seats ?? [LEVEL_SEAT[level]]);
    // By name there is still a figure to show: the one every level has.
    const values = statValues(stats, sort === 'name' ? 'voters' : sort, level);

    const rows = units
        .filter((u) => !query || matches(u, query))
        .filter(
            (u) =>
                !parties.length || held(u.c).some((p) => parties.includes(p)),
        )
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

/** The party (or `VACANT`) in each of these seats of a unit; a seat nothing is known of is left out. */
function partiesBySeat(seats: SeatsData, keys: readonly SeatKey[]) {
    const holders = keys.map((k) => ({ k, of: holdersByCode(seats, k) }));
    return (code: number): string[] =>
        holders.flatMap(({ k, of }) => {
            const holder = of.get(code);
            if (holder) return holder.party ? [holder.party] : [];
            const vacancy = vacancyOf(seats, k, code);
            // After the by-election's day somebody does hold it: who is not recorded yet.
            return vacancy && !awaitingResult(vacancy) ? [VACANT] : [];
        });
}

export interface PartyOption {
    abbrev: string;
    name: string;
    count: number;
}

/**
 * The parties holding the seats of a filter inside its place, most seats first, then by
 * abbreviation; vacant seats are last.
 */
export function partyOptions(
    index: UnitIndex,
    seats: SeatsData,
    {
        level,
        within,
        seats: keys,
    }: Pick<PlacesFilter, 'level' | 'within' | 'seats'>,
): PartyOption[] {
    const held = partiesBySeat(seats, keys ?? [LEVEL_SEAT[level]]);
    const counts = new Map<string, number>();
    for (const u of unitsWithin(index, level, within))
        for (const p of held(u.c)) counts.set(p, (counts.get(p) ?? 0) + 1);
    const names = new Map(seats.parties.map((p) => [p.abbrev, p.name]));
    names.set(VACANT, 'Nobody holds the seat now');
    return [...counts]
        .map(([abbrev, count]) => ({
            abbrev,
            name: names.get(abbrev) ?? abbrev,
            count,
        }))
        .sort(
            (a, b) =>
                Number(a.abbrev === VACANT) - Number(b.abbrev === VACANT) ||
                b.count - a.count ||
                (a.abbrev < b.abbrev ? -1 : 1),
        );
}

/** A party as a filter writes it: its abbreviation, or a word. */
export const partyShort = (abbrev: string): string =>
    abbrev === 'IND'
        ? 'Independent'
        : abbrev === VACANT
          ? 'Vacant'
          : abbrev;

// ---- changing one part of a filter --------------------------------------------------------
/** The county a filter's place is in, or is. */
export function countyOf(index: UnitIndex, within: Within): Within {
    if (!within || within.level === 'county') return within;
    const code = index.get('constituency', within.code)?.p;
    return code ? { level: 'county', code } : null;
}

/** Parties stay chosen while they hold a seat in what is listed now, and are dropped if not. */
export function keepParties<F extends PlacesFilter>(
    index: UnitIndex,
    seats: SeatsData,
    filter: F,
): F {
    if (!filter.parties.length) return filter;
    const there = partyOptions(index, seats, filter).map((p) => p.abbrev);
    const parties = filter.parties.filter((p) => there.includes(p));
    return parties.length === filter.parties.length
        ? filter
        : { ...filter, parties };
}

/** Another level: a county has no constituencies in a constituency, so widen what cannot hold it. */
export function withLevel<F extends PlacesFilter>(
    index: UnitIndex,
    seats: SeatsData,
    filter: F,
    level: MapLevel,
): F {
    const within =
        level === 'county'
            ? null
            : level === 'constituency'
              ? countyOf(index, filter.within)
              : filter.within;
    return keepParties(index, seats, { ...filter, level, within });
}

// ---- what a picker offers -------------------------------------------------------------------
/** One row of a picker (components/filters/PickerSheet.vue). */
export interface PickOption {
    value: string;
    label: string;
    /** A second line: what it is in, or what it means. */
    hint?: string;
    count?: number;
    colour?: string;
    /** Under the row above it: a constituency of the chosen county. */
    inside?: boolean;
    /** Too many to list: found by typing only. */
    searchOnly?: boolean;
}

export const withinKey = (within: Within): string =>
    within ? `${within.level}-${within.code}` : '';
export function withinFrom(key: string): Within {
    const [level, code] = key.split('-');
    return level === 'county' || level === 'constituency'
        ? { level, code: Number(code) }
        : null;
}

/**
 * Where a list can be narrowed to: all of Kenya, what the map is on, then every county. For wards,
 * the constituencies of the chosen county follow it, and every other one is found by typing.
 */
export function areaOptions(
    index: UnitIndex,
    { level, within }: Pick<PlacesFilter, 'level' | 'within'>,
    focus: { level: MapLevel; code: number } | null,
): PickOption[] {
    if (level === 'county') return [];
    const open = countyOf(index, within)?.code;
    const all = index.all();
    const option = (u: Unit, more: Partial<PickOption> = {}): PickOption => ({
        value: `${u.l}-${u.c}`,
        label: u.n,
        ...more,
    });
    const onMap =
        level === 'constituency'
            ? countyOf(index, withinFor(index, focus))
            : withinFor(index, focus);
    const here = onMap && index.get(onMap.level, onMap.code);
    const constituencies = (of: Unit) =>
        index.children('county', of.c).slice().sort(byName);
    return [
        { value: '', label: 'All of Kenya' },
        ...(here ? [option(here, { hint: 'On the map now' })] : []),
        ...all
            .filter((u) => u.l === 'county')
            .sort(byName)
            .flatMap((c) => [
                option(c),
                ...(level === 'ward'
                    ? constituencies(c).map((u) =>
                          option(u, {
                              hint: `Constituency in ${c.n}`,
                              ...(c.c === open
                                  ? { inside: true }
                                  : { searchOnly: true }),
                          }),
                      )
                    : []),
            ]),
    ];
}

/** The parties to choose among, each with the seats it holds in what is listed. */
export function partyPicks(
    index: UnitIndex,
    seats: SeatsData,
    filter: PlacesFilter,
): PickOption[] {
    const colours = partyColours(seats);
    return partyOptions(index, seats, filter).map((p) => ({
        value: p.abbrev,
        label: partyShort(p.abbrev),
        ...(p.name !== partyShort(p.abbrev) &&
            p.abbrev !== 'IND' && { hint: p.name }),
        count: p.count,
        colour: colours.get(p.abbrev),
    }));
}

/** The options a search leaves, each once; without one, all but those only a search finds. */
export function searchOptions(
    options: readonly PickOption[],
    query: string,
): PickOption[] {
    const q = normalise(query);
    if (!q) return options.filter((o) => !o.searchOnly);
    const seen = new Set<string>();
    return options.filter((o) => {
        if (!o.value || seen.has(o.value)) return false;
        const found = normalise(o.label).includes(q);
        if (found) seen.add(o.value);
        return found;
    });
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
