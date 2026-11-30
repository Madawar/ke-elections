// Census and registered-voter figures from /data/stats.json (imported from the KNBS and IEBC
// tables in data/sources/stats/), and the "Population" and "Registered voters" colourings.
//
// The census is county-level only: KNBS publishes no table for constituencies or wards. Registered
// voters are per ward, and the server sums them up to constituencies, counties and Kenya.
import { formatAsOf } from './export/format';
import type { LegendModel } from './legend';
import type { MapLevel } from './map/levels';
import type { MapTheme, ThemeName } from './map/theme';

export interface CensusCounty {
    population: number;
    male: number;
    female: number;
    intersex: number;
    households: number;
    household_population: number;
    average_household_size: number;
    land_area_sq_km: number;
    density_per_sq_km: number;
}

export interface StatsData {
    census: {
        census_date: string;
        source_url: string;
        source_ref: string;
        counties: Record<string, CensusCounty>;
        kenya: { population: number; households: number };
    } | null;
    voters: {
        as_of: string;
        source_url: string;
        source_ref: string;
        wards: Record<string, number>;
        constituencies: Record<string, number>;
        counties: Record<string, number>;
        kenya: number;
    } | null;
}

export const EMPTY_STATS: StatsData = { census: null, voters: null };

export async function loadStats(url = '/data/stats.json'): Promise<StatsData> {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`stats: HTTP ${res.status}`);
    return (await res.json()) as StatsData;
}

export type StatKey = 'population' | 'voters';
export const STAT_KEYS: readonly StatKey[] = ['population', 'voters'];
export const isStatKey = (k: string): k is StatKey =>
    (STAT_KEYS as readonly string[]).includes(k);

export const STAT_LABEL: Record<StatKey, string> = {
    population: 'Population',
    voters: 'Registered voters',
};

/** The short source each figure is shown with. */
export const STAT_SOURCE: Record<StatKey, string> = {
    population: 'KNBS, 2019 Kenya Population and Housing Census, Volume I',
    voters: 'IEBC, register of voters for the 2022 General Election',
};

/**
 * The level a view colours, for what is focused. Population is county-level only. Registered
 * voters colour the units one level inside the focus: counties for all of Kenya, a county's
 * constituencies, a constituency's wards (and a focused ward itself).
 */
export function statLevel(stat: StatKey, focus: MapLevel | null): MapLevel {
    if (stat === 'population') return 'county';
    if (focus === null) return 'county';
    return focus === 'county' ? 'constituency' : 'ward';
}

/** Every value of a figure at one level, by unit code. Empty when it is not loaded. */
export function statValues(
    stats: StatsData,
    stat: StatKey,
    level: MapLevel,
): Map<number, number> {
    const entries: [string, number][] =
        stat === 'population'
            ? level === 'county'
                ? Object.entries(stats.census?.counties ?? {}).map(
                      ([code, c]) => [code, c.population],
                  )
                : []
            : Object.entries(
                  (level === 'county'
                      ? stats.voters?.counties
                      : level === 'constituency'
                        ? stats.voters?.constituencies
                        : stats.voters?.wards) ?? {},
              );
    return new Map(entries.map(([code, n]) => [Number(code), n]));
}

/** Round to two significant figures: 217,030 to 220,000. */
export function roundTwo(n: number): number {
    if (n <= 0) return 0;
    const step = 10 ** (Math.floor(Math.log10(n)) - 1);
    return Math.round(n / step) * step;
}

/**
 * The class breaks: the quintiles of every unit at the level across Kenya, rounded to two
 * significant figures so the key reads in round numbers, without repeats. National, so one
 * county's constituencies are coloured on the same scale as every other county's.
 */
export function breaksFor(values: Iterable<number>): number[] {
    const sorted = [...values].sort((a, b) => a - b);
    if (sorted.length < 2) return [];
    const cuts = [0.2, 0.4, 0.6, 0.8].map((q) =>
        roundTwo(sorted[Math.floor(sorted.length * q)]),
    );
    return [...new Set(cuts)].filter((b) => b > sorted[0]);
}

/** The class of a value: 0 below the first break, up to breaks.length at or over the last. */
export const classOf = (value: number, breaks: readonly number[]): number =>
    breaks.filter((b) => value >= b).length;

/**
 * Five steps of one hue between the land and the ink, so they read as "less" to "more" and never
 * as a party or a ballot colour. The last step stays lighter than the ink of the county lines.
 */
export const STAT_RAMPS: Record<ThemeName, readonly string[]> = {
    light: ['#D9E0E3', '#AEBCC4', '#8396A3', '#5A7183', '#344E63'],
    dark: ['#24404E', '#3F6070', '#668594', '#93AEB9', '#C3D4DA'],
};

export const fmt = (n: number): string => n.toLocaleString('en-GB');

/** "Under 220,000", "220,000 to 329,999", "620,000 or more". */
export function classLabels(breaks: readonly number[]): string[] {
    if (!breaks.length) return ['All'];
    return [
        `Under ${fmt(breaks[0])}`,
        ...breaks.slice(1).map((b, i) => `${fmt(breaks[i])} to ${fmt(b - 1)}`),
        `${fmt(breaks[breaks.length - 1])} or more`,
    ];
}

export interface StatColouring {
    stat: StatKey;
    level: MapLevel;
    colours: Map<number, string>;
    breaks: number[];
    ramp: readonly string[];
}

/** The colour of every unit at the view's level, on the national scale for that level. */
export function statColouring(
    stats: StatsData,
    stat: StatKey,
    focus: MapLevel | null,
    theme: Pick<MapTheme, 'noData'> & { name: ThemeName },
): StatColouring {
    const level = statLevel(stat, focus);
    const values = statValues(stats, stat, level);
    const breaks = breaksFor(values.values());
    // Fewer breaks than four (a tiny test set) use the darker end of the ramp.
    const ramp = STAT_RAMPS[theme.name].slice(
        STAT_RAMPS[theme.name].length - (breaks.length + 1),
    );
    const colours = new Map(
        [...values].map(([code, n]) => [code, ramp[classOf(n, breaks)]]),
    );
    return { stat, level, colours, breaks, ramp };
}

/** The date a figure describes (YYYY-MM-DD): census night, or the register's date. */
export function statDate(stats: StatsData, stat: StatKey): string | null {
    return stat === 'population'
        ? (stats.census?.census_date ?? null)
        : (stats.voters?.as_of ?? null);
}

export const statAvailable = (stats: StatsData, stat: StatKey): boolean =>
    stat === 'population' ? stats.census !== null : stats.voters !== null;

/** The figures shown for one unit in its panel: what KNBS and IEBC give for that level. */
export interface UnitFigures {
    voters: number | null;
    census: CensusCounty | null;
}

export function unitFigures(
    stats: StatsData,
    level: MapLevel,
    code: number,
): UnitFigures {
    const voters = statValues(stats, 'voters', level).get(code) ?? null;
    const census =
        level === 'county'
            ? (stats.census?.counties[String(code)] ?? null)
            : null;
    return { voters, census };
}

const BY: Record<MapLevel, string> = {
    county: 'by county',
    constituency: 'by constituency',
    ward: 'by ward',
};
const PLURAL: Record<MapLevel, string> = {
    county: 'counties',
    constituency: 'constituencies',
    ward: 'wards',
};

/**
 * The key of a figure view: one row per step, fewest first, with nothing to press. The heading
 * says what is coloured and where; the note gives the source, the date and how the steps are made.
 */
export function buildStatLegend(
    stats: StatsData,
    colouring: StatColouring,
    unitName: string | null,
): LegendModel {
    const { stat, level, breaks, ramp } = colouring;
    const labels = classLabels(breaks);
    const year = stat === 'population' ? '2019 census' : '2022';
    const date = formatAsOf(statDate(stats, stat));
    const when =
        stat === 'population' ? `census night ${date}` : `as of ${date}`;
    const extra =
        stat === 'voters'
            ? `${level === 'ward' ? '' : ' Each figure adds up its wards.'} Voters registered abroad or in prisons are in no ward.`
            : ' KNBS publishes the census by county only.';
    return {
        title: `${STAT_LABEL[stat]} ${BY[level]}, ${year}${unitName ? `: ${unitName}` : ''}`,
        chipLabel: `${STAT_LABEL[stat]}, ${year}`,
        rows: labels.map((label, i) => ({
            key: `step-${i}`,
            label,
            colour: ramp[i],
        })),
        members: {},
        highlighted: [],
        showing: [],
        filtered: false,
        note: `Steps split all ${PLURAL[level]} in Kenya into fifths, rounded.${extra} Source: ${STAT_SOURCE[stat]}, ${when}.`,
    };
}
