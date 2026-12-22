// The Numbers section: what its charts draw, worked out from the register and the census. Every
// figure here comes through lib/stats.ts, so the charts, the lists and the map cannot disagree.
import type { MapLevel } from './map/levels';
import type { ThemeName } from './map/theme';
import {
    type CensusCounty,
    MEASURES,
    type MeasureKey,
    type StatsData,
    type VoterGroups,
    measureOf,
    rankOf,
    statValues,
} from './stats';
import type { Unit, UnitIndex } from './units';

/** What the section is about: a unit, or all of Kenya. */
export type Place = { level: MapLevel; code: number } | null;

export const placeOf = (unit: Unit | null): Place =>
    unit && unit.l !== 'province' ? { level: unit.l, code: unit.c } : null;

// ---- "if they were 100 people" ----------------------------------------------------------
export type GroupKey =
    | 'women_young'
    | 'women_older'
    | 'men_older'
    | 'men_young';

/** The four groups in the order they are drawn, so each sex, and each age band, stays together. */
export const GROUPS: readonly { key: GroupKey; label: string; at: number }[] = [
    { key: 'women_young', label: 'women aged 18 to 35', at: 1 },
    { key: 'women_older', label: 'women aged 36 and over', at: 4 },
    { key: 'men_older', label: 'men aged 36 and over', at: 3 },
    { key: 'men_young', label: 'men aged 18 to 35', at: 0 },
];

/**
 * One hue for each sex, its stronger step for 18 to 35. Checked with the palette validator on both
 * surfaces for every pair, colour-blind vision included; none is a party's or a ballot's colour.
 */
export const GROUP_COLOURS: Record<ThemeName, Record<GroupKey, string>> = {
    light: {
        women_young: '#A24019',
        women_older: '#E78C6D',
        men_older: '#6AADF0',
        men_young: '#2266A4',
    },
    dark: {
        women_young: '#E67D58',
        women_older: '#9A4729',
        men_older: '#2266A4',
        men_young: '#61A3E6',
    },
};

/** One person, a head and shoulders, in a box 16 wide and 20 tall. */
export const PERSON_PATH =
    'M8 1a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM1.5 20v-3.5A6 6 0 0 1 7.5 10.5h1a6 6 0 0 1 6 6V20Z';

export interface HundredGroup {
    key: GroupKey;
    label: string;
    /** Out of 100. */
    people: number;
    voters: number;
}

/**
 * The register as 100 people. Whole people that add up to exactly 100 (largest remainders), so the
 * picture never shows 99 or 101. "Others" are given apart: they are too few to be one in a hundred.
 */
export function hundredVoters(
    groups: VoterGroups | null,
): { groups: HundredGroup[]; others: number } | null {
    if (!groups) return null;
    const voters = GROUPS.map((g) => groups[g.at]);
    const total = voters.reduce((a, b) => a + b, 0);
    if (!total) return null;
    const exact = voters.map((v) => (v / total) * 100);
    const people = exact.map(Math.floor);
    const left = 100 - people.reduce((a, b) => a + b, 0);
    exact
        .map((e, i) => ({ i, rest: e - people[i] }))
        .sort((a, b) => b.rest - a.rest || a.i - b.i)
        .slice(0, left)
        .forEach(({ i }) => people[i]++);
    return {
        groups: GROUPS.map((g, i) => ({
            key: g.key,
            label: g.label,
            people: people[i],
            voters: voters[i],
        })),
        others: groups[2] + groups[5],
    };
}

// ---- the units inside, ranked -----------------------------------------------------------
export interface RankedUnit {
    unit: Unit;
    value: number;
    /** This is the place the section is about (a ward, shown among its neighbours). */
    own: boolean;
}

/**
 * The units one level inside the place, most first; a ward, which has nothing inside it, is shown
 * among the wards of its constituency. `parent` is the unit they are in (null: Kenya).
 */
export function insideOf(
    index: UnitIndex,
    stats: StatsData,
    place: Place,
    key: MeasureKey,
): { parent: Unit | null; level: MapLevel; rows: RankedUnit[] } {
    const ward =
        place?.level === 'ward' ? index.get('ward', place.code) : undefined;
    const parent = ward
        ? (index.get('constituency', ward.p ?? 0) ?? null)
        : place
          ? (index.get(place.level, place.code) ?? null)
          : null;
    const level: MapLevel = !parent
        ? 'county'
        : parent.l === 'county'
          ? 'constituency'
          : 'ward';
    const units = parent
        ? index.children(parent.l, parent.c)
        : index.all().filter((u) => u.l === 'county');
    const values = statValues(stats, key, level);
    const rows = units
        .filter((u) => values.has(u.c))
        .map((unit) => ({
            unit,
            value: values.get(unit.c)!,
            own: unit === ward,
        }))
        .sort((a, b) => b.value - a.value || a.unit.c - b.unit.c);
    return { parent, level, rows };
}

/** Where bars start and end, as shares of the width; a change can run either side of zero. */
export function barScale(values: readonly number[], reference: number | null) {
    const all = [...values, 0, ...(reference === null ? [] : [reference])];
    const low = Math.min(...all);
    const high = Math.max(...all);
    const span = high - low || 1;
    const at = (v: number) => ((v - low) / span) * 100;
    return {
        zero: at(0),
        at,
        bar: (v: number) => ({
            left: Math.min(at(0), at(v)),
            width: Math.abs(at(v) - at(0)),
        }),
    };
}

// ---- how it compares --------------------------------------------------------------------
export interface Strip {
    key: MeasureKey;
    /** Every unit of the level in Kenya, lowest first. */
    points: { code: number; value: number; at: number }[];
    /** The place's own value and standing; null for all of Kenya. */
    own: { value: number; at: number; rank: number; of: number } | null;
    /** Kenya's own share, or the middle unit for a count. */
    reference: { label: string; value: number; at: number } | null;
}

const MIDDLE: Record<MapLevel, string> = {
    county: 'Middle county',
    constituency: 'Middle constituency',
    ward: 'Middle ward',
};

/** Every unit of the place's level on one line, with the place picked out among them. */
export function stripFor(
    stats: StatsData,
    key: MeasureKey,
    place: Place,
): Strip | null {
    const level = place?.level ?? 'county';
    const values = statValues(stats, key, level);
    if (values.size < 2) return null;
    const sorted = [...values].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const low = sorted[0][1];
    const span = sorted[sorted.length - 1][1] - low || 1;
    const at = (v: number) => ((v - low) / span) * 100;
    const own = place ? values.get(place.code) : undefined;
    const standing = place && rankOf(values, place.code);
    const kenya =
        MEASURES[key].kind === 'percent' ? measureOf(stats, key, null) : null;
    const middle = sorted[Math.floor((sorted.length - 1) / 2)][1];
    const reference = kenya ?? middle;
    return {
        key,
        points: sorted.map(([code, value]) => ({ code, value, at: at(value) })),
        own:
            own === undefined || !standing
                ? null
                : { value: own, at: at(own), ...standing },
        reference: {
            label: kenya === null ? MIDDLE[level] : 'Kenya',
            value: reference,
            at: at(reference),
        },
    };
}

/** The unit whose mark is nearest to a point along the strip (0 to 100). */
export function nearestPoint(strip: Strip, at: number) {
    return strip.points.reduce((best, p) =>
        Math.abs(p.at - at) < Math.abs(best.at - at) ? p : best,
    );
}

/** "1st", "2nd", "11th", "1,162nd". */
export function ordinal(n: number): string {
    const tens = n % 100;
    const ones = n % 10;
    const suffix =
        tens >= 11 && tens <= 13
            ? 'th'
            : ones === 1
              ? 'st'
              : ones === 2
                ? 'nd'
                : ones === 3
                  ? 'rd'
                  : 'th';
    return `${n.toLocaleString('en-GB')}${suffix}`;
}

// ---- the census -------------------------------------------------------------------------
export interface KenyaCensus {
    population: number;
    /** People per square km, from the counties' population and land area. */
    density: number;
    /** People per household, from the counties' household population and households. */
    household: number;
}
export function kenyaCensus(stats: StatsData): KenyaCensus | null {
    const census = stats.census;
    if (!census) return null;
    const counties = Object.values(census.counties);
    if (!counties.length) return null;
    const sum = (of: (c: CensusCounty) => number) =>
        counties.reduce((a, c) => a + of(c), 0);
    return {
        population: census.kenya.population,
        density: Math.round(
            sum((c) => c.population) / sum((c) => c.land_area_sq_km),
        ),
        household:
            sum((c) => c.household_population) / sum((c) => c.households),
    };
}

/**
 * `n` dots spread evenly over a 100 by 100 square, as one path of round-ended points. The spread
 * follows a fixed sequence, so a place always gets the same picture; it is not where people live.
 */
export function dotPath(n: number): string {
    let path = '';
    for (let i = 1; i <= n; i++) {
        const x = (0.5 + i * 0.7548776662466927) % 1;
        const y = (0.5 + i * 0.5698402909980532) % 1;
        path += `M${(2 + x * 96).toFixed(1)} ${(2 + y * 96).toFixed(1)}h0`;
    }
    return path;
}
