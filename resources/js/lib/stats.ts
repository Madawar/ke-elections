// Census and registered-voter figures from /data/stats.json (imported from the KNBS and IEBC
// tables in data/sources/stats/), the measures made from them (what the "Places" tab sorts by and
// the "Numbers" tab charts), and the map's figure colourings.
//
// The census is county-level only: KNBS publishes no table for constituencies or wards. Registered
// voters are per ward, and the server sums them up to constituencies, counties and Kenya. The
// latest register also comes by sex and age band, and with the register before it.
import { formatAsOf } from './export/format';
import type { LegendModel } from './legend';
import type { MapLevel } from './map/levels';
import type { MapTheme, ThemeName } from './map/theme';
import { type Part, partsText } from './sources';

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

/** Sex by age band, in IEBC's column order: 18 to 35, then 36 and over. */
export type VoterGroups = [
    maleYoung: number,
    femaleYoung: number,
    othersYoung: number,
    maleOlder: number,
    femaleOlder: number,
    othersOlder: number,
];

interface ByUnit<T> {
    wards: Record<string, T>;
    constituencies: Record<string, T>;
    counties: Record<string, T>;
    kenya: T;
}
export interface Register extends ByUnit<number> {
    as_of: string;
    source_url: string;
    source_ref: string;
}

export interface StatsData {
    census: {
        census_date: string;
        source_url: string;
        source_ref: string;
        counties: Record<string, CensusCounty>;
        kenya: { population: number; households: number };
    } | null;
    voters:
        | (Register & {
              /** Null (or absent) for a register IEBC gives no breakdown for. */
              groups?: ByUnit<VoterGroups> | null;
              /** The register before this one, to show what changed. */
              previous?: Register | null;
          })
        | null;
}

export const EMPTY_STATS: StatsData = { census: null, voters: null };

export async function loadStats(url = '/data/stats.json'): Promise<StatsData> {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`stats: HTTP ${res.status}`);
    return (await res.json()) as StatsData;
}

// ---- measures ---------------------------------------------------------------------------
/** Everything a place can be sorted, filtered or coloured by. */
export type MeasureKey =
    | 'voters'
    | 'added'
    | 'growth'
    | 'youth'
    | 'women'
    | 'population'
    | 'density'
    | 'household';
/** The measures the map can be coloured by. */
export type StatKey = Extract<
    MeasureKey,
    'voters' | 'growth' | 'youth' | 'population'
>;
export const STAT_KEYS: readonly StatKey[] = [
    'voters',
    'growth',
    'youth',
    'population',
];
export const isStatKey = (k: string): k is StatKey =>
    (STAT_KEYS as readonly string[]).includes(k);

interface Measure {
    label: string;
    kind: 'count' | 'percent' | 'decimal';
    /** A change, so it is written with its sign. */
    signed?: boolean;
    from: 'register' | 'census';
}
export const MEASURES: Record<MeasureKey, Measure> = {
    voters: { label: 'Registered voters', kind: 'count', from: 'register' },
    added: {
        label: 'Voters added since 2022',
        kind: 'count',
        signed: true,
        from: 'register',
    },
    growth: {
        label: 'Change since 2022',
        kind: 'percent',
        signed: true,
        from: 'register',
    },
    youth: {
        label: 'Voters aged 18 to 35',
        kind: 'percent',
        from: 'register',
    },
    women: { label: 'Women voters', kind: 'percent', from: 'register' },
    population: { label: 'Population', kind: 'count', from: 'census' },
    density: { label: 'People per sq km', kind: 'count', from: 'census' },
    household: {
        label: 'People per household',
        kind: 'decimal',
        from: 'census',
    },
};
export const MEASURE_KEYS = Object.keys(MEASURES) as MeasureKey[];
export const isMeasureKey = (k: string): k is MeasureKey => k in MEASURES;

export const STAT_LABEL: Record<StatKey, string> = {
    voters: MEASURES.voters.label,
    growth: 'Change in registered voters',
    youth: MEASURES.youth.label,
    population: MEASURES.population.label,
};

/** The short source of the census. A register names its own (`source_ref`). */
export const CENSUS_SOURCE =
    'KNBS, 2019 Kenya Population and Housing Census, Volume I';

const TABLE: Record<MapLevel, 'wards' | 'constituencies' | 'counties'> = {
    ward: 'wards',
    constituency: 'constituencies',
    county: 'counties',
};
const share = (part: number, whole: number) =>
    whole > 0 ? (part / whole) * 100 : null;

/** Registered voters by sex and age band for a unit, or for Kenya (null). */
export function voterGroups(
    stats: StatsData,
    place: { level: MapLevel; code: number } | null,
): VoterGroups | null {
    const groups = stats.voters?.groups;
    if (!groups) return null;
    return place
        ? (groups[TABLE[place.level]][String(place.code)] ?? null)
        : groups.kenya;
}

function registerMeasure(
    key: MeasureKey,
    now: number | undefined,
    before: number | undefined,
    groups: VoterGroups | null | undefined,
): number | null {
    if (now === undefined) return null;
    if (key === 'voters') return now;
    if (key === 'added') return before === undefined ? null : now - before;
    if (key === 'growth') return before ? (now / before - 1) * 100 : null;
    if (!groups) return null;
    const [maleYoung, femaleYoung, othersYoung, , femaleOlder] = groups;
    return key === 'youth'
        ? share(maleYoung + femaleYoung + othersYoung, now)
        : share(femaleYoung + femaleOlder, now);
}

/** One measure for a unit, or for all of Kenya (null); null when there is no such figure. */
export function measureOf(
    stats: StatsData,
    key: MeasureKey,
    place: { level: MapLevel; code: number } | null,
): number | null {
    if (MEASURES[key].from === 'register') {
        const v = stats.voters;
        if (!v) return null;
        if (!place)
            return registerMeasure(
                key,
                v.kenya,
                v.previous?.kenya,
                v.groups?.kenya,
            );
        const table = TABLE[place.level];
        const code = String(place.code);
        return registerMeasure(
            key,
            v[table][code],
            v.previous?.[table][code],
            v.groups?.[table][code],
        );
    }
    const census = stats.census;
    if (!census) return null;
    if (!place) return key === 'population' ? census.kenya.population : null;
    const c =
        place.level === 'county' ? census.counties[String(place.code)] : null;
    if (!c) return null;
    if (key === 'population') return c.population;
    return key === 'density' ? c.density_per_sq_km : c.average_household_size;
}

/** The measures there are figures for at a level, in the order they are offered. */
export const measuresAt = (stats: StatsData, level: MapLevel): MeasureKey[] =>
    MEASURE_KEYS.filter((k) => statValues(stats, k, level).size > 0);

/** Where a unit stands among every unit of its level in Kenya: 1 is the most. */
export function rankOf(
    values: Map<number, number>,
    code: number,
): { rank: number; of: number } | null {
    const own = values.get(code);
    if (own === undefined) return null;
    let rank = 1;
    for (const v of values.values()) if (v > own) rank++;
    return { rank, of: values.size };
}

/** "2,690,221", "+11.4%", "\u2212322", "2.9": a measure's value as every view writes it. */
export function formatMeasure(key: MeasureKey, value: number): string {
    const { kind, signed } = MEASURES[key];
    const decimals = kind === 'count' ? 0 : 1;
    const n = Math.abs(value).toLocaleString('en-GB', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
    // A change that rounds to nothing has no direction.
    const zero = Number(Math.abs(value).toFixed(decimals)) === 0;
    const sign = zero ? '' : value < 0 ? '\u2212' : signed ? '+' : '';
    return `${sign}${n}${kind === 'percent' ? '%' : ''}`;
}

/**
 * Voters IEBC counts in its national figure who are in no ward, by the register's date, so the
 * app's Kenya figure can say why it is smaller. From data/sources/stats/
 * registered_voters_outside_wards.csv (tests/js/stats.test.ts keeps the two in step).
 */
export const OUTSIDE_WARDS: Record<
    string,
    { diaspora: number; prisons: number }
> = {
    '2026-12-08': { diaspora: 9943, prisons: 6831 },
};

// ---- the map's figure views -------------------------------------------------------------
/**
 * The level a view colours, for what is focused. Population is county-level only. The register's
 * figures colour the units one level inside the focus: counties for all of Kenya, a county's
 * constituencies, a constituency's wards (and a focused ward itself).
 */
export function statLevel(stat: StatKey, focus: MapLevel | null): MapLevel {
    if (stat === 'population') return 'county';
    if (focus === null) return 'county';
    return focus === 'county' ? 'constituency' : 'ward';
}

/** Every value of a measure at one level, by unit code. Empty when it is not loaded. */
export function statValues(
    stats: StatsData,
    key: MeasureKey,
    level: MapLevel,
): Map<number, number> {
    const table =
        MEASURES[key].from === 'register'
            ? stats.voters?.[TABLE[level]]
            : level === 'county'
              ? stats.census?.counties
              : undefined;
    const values = new Map<number, number>();
    for (const code of Object.keys(table ?? {})) {
        const n = measureOf(stats, key, { level, code: Number(code) });
        if (n !== null) values.set(Number(code), n);
    }
    return values;
}

/** Round to two significant figures: 217,030 to 220,000. */
export function roundTwo(n: number): number {
    if (n <= 0) return 0;
    const step = 10 ** (Math.floor(Math.log10(n)) - 1);
    return Math.round(n / step) * step;
}

/**
 * The class breaks: the quintiles of every unit at the level across Kenya, rounded (counts to two
 * significant figures, shares to a whole percent) so the key reads in round numbers, without
 * repeats. National, so one
 * county's constituencies are coloured on the same scale as every other county's.
 */
export function breaksFor(
    values: Iterable<number>,
    round: (n: number) => number = roundTwo,
): number[] {
    const sorted = [...values].sort((a, b) => a - b);
    if (sorted.length < 2) return [];
    const cuts = [0.2, 0.4, 0.6, 0.8].map((q) =>
        round(sorted[Math.floor(sorted.length * q)]),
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

/** "Under 220,000", "220,000 to 329,999", "620,000 or more"; "12% to under 14%" for shares. */
export function classLabels(
    breaks: readonly number[],
    percent = false,
): string[] {
    if (!breaks.length) return ['All'];
    if (percent)
        return [
            `Under ${breaks[0]}%`,
            ...breaks.slice(1).map((b, i) => `${breaks[i]}% to under ${b}%`),
            `${breaks[breaks.length - 1]}% or more`,
        ];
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
    const breaks = breaksFor(
        values.values(),
        MEASURES[stat].kind === 'percent' ? Math.round : roundTwo,
    );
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
export function statDate(stats: StatsData, key: MeasureKey): string | null {
    return MEASURES[key].from === 'census'
        ? (stats.census?.census_date ?? null)
        : (stats.voters?.as_of ?? null);
}

export const statAvailable = (stats: StatsData, key: MeasureKey): boolean =>
    measureOf(stats, key, null) !== null;

/**
 * "Source: IEBC, …, as of 8 December 2026." for any measure, with the document as a link; a change
 * names both registers.
 */
export function measureSourceParts(stats: StatsData, key: MeasureKey): Part[] {
    if (MEASURES[key].from === 'census') {
        const url = stats.census?.source_url;
        return [
            'Source: ',
            url ? { text: CENSUS_SOURCE, url } : CENSUS_SOURCE,
            `, census night ${formatAsOf(statDate(stats, key))}.`,
        ];
    }
    const v = stats.voters;
    if (!v) return [];
    const own: Part[] = [
        'Source: ',
        { text: v.source_ref, url: v.source_url },
        `, as of ${formatAsOf(v.as_of)}.`,
    ];
    if ((key === 'growth' || key === 'added') && v.previous)
        own.push(
            ' Compared with ',
            {
                text: 'the register for the 2022 election',
                url: v.previous.source_url,
            },
            ` (${formatAsOf(v.previous.as_of)}); the change includes voters who moved from one place to another.`,
        );
    return own;
}
/** The same line as plain text. */
export const measureSource = (stats: StatsData, key: MeasureKey): string =>
    partsText(measureSourceParts(stats, key));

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
    const labels = classLabels(breaks, MEASURES[stat].kind === 'percent');
    const registerYear = stats.voters?.as_of.slice(0, 4) ?? '';
    const year =
        stat === 'population'
            ? '2019 census'
            : stat === 'growth'
              ? `${stats.voters?.previous?.as_of.slice(0, 4)} to ${registerYear}`
              : registerYear;
    const extra =
        stat === 'population'
            ? ' KNBS publishes the census by county only.'
            : `${level === 'ward' ? '' : ' Each figure adds up its wards.'} Voters registered abroad or in prisons are in no ward.`;
    const noteParts: Part[] = [
        `Steps split all ${PLURAL[level]} in Kenya into fifths, rounded.${extra} `,
        ...measureSourceParts(stats, stat),
    ];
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
        note: partsText(noteParts),
        noteParts,
    };
}

/**
 * The key of a figure view drawn as circles. Its rows are the circles' own (`sizes`), so there is
 * no step to colour; the note says what a circle is and where the number comes from.
 */
export function buildCircleLegend(
    stats: StatsData,
    stat: StatKey,
    level: MapLevel,
    unitName: string | null,
): LegendModel {
    const year =
        stat === 'population'
            ? '2019 census'
            : (stats.voters?.as_of.slice(0, 4) ?? '');
    const noteParts: Part[] = [
        `A circle twice the area is twice the ${stat === 'population' ? 'people' : 'voters'}, whatever land it covers. `,
        ...measureSourceParts(stats, stat),
    ];
    return {
        title: `${STAT_LABEL[stat]} ${BY[level]}, ${year}${unitName ? `: ${unitName}` : ''}`,
        chipLabel: `${STAT_LABEL[stat]}, ${year}`,
        rows: [],
        members: {},
        highlighted: [],
        showing: [],
        filtered: false,
        note: partsText(noteParts),
        noteParts,
    };
}
