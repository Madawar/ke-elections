// The real census and registers, read from the CSVs the app imports (data/sources/stats/) and
// added up by the real unit index the way the server does it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CensusCounty, StatsData, VoterGroups } from '@/lib/stats';
import { type Unit, UnitIndex } from '@/lib/units';

const root = resolve(import.meta.dirname, '../../..');
export const realIndex = UnitIndex.fromRows(
    JSON.parse(
        readFileSync(`${root}/public/boundaries/units.json`, 'utf8'),
    ) as Unit[],
);

function rows(file: string): Record<string, string>[] {
    const [head, ...lines] = readFileSync(
        `${root}/data/sources/stats/${file}`,
        'utf8',
    )
        .trim()
        .split(/\r?\n/)
        .map((line) =>
            [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)]
                .slice(0, -1)
                .map((m) => m[2] ?? m[1]),
        );
    return lines.map((cells) =>
        Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ''])),
    );
}

/** Ward values added up to every level. */
function sums(ward: Map<number, number>) {
    const out = {
        wards: {} as Record<string, number>,
        constituencies: {} as Record<string, number>,
        counties: {} as Record<string, number>,
        kenya: 0,
    };
    for (const [code, n] of ward) {
        const constituency = realIndex.get('ward', code)!.p!;
        const county = realIndex.get('constituency', constituency)!.p!;
        out.wards[code] = n;
        out.constituencies[constituency] =
            (out.constituencies[constituency] ?? 0) + n;
        out.counties[county] = (out.counties[county] ?? 0) + n;
        out.kenya += n;
    }
    return out;
}
const column = (data: Record<string, string>[], name: string) =>
    new Map(data.map((r) => [Number(r.ward_code), Number(r[name])]));

const now = rows('registered_voters_2026_ward.csv');
const before = rows('registered_voters_2022_ward.csv');
const census = rows('census_2019_county.csv');
const GROUP_COLUMNS = [
    'male_18_35',
    'female_18_35',
    'others_18_35',
    'male_36_plus',
    'female_36_plus',
    'others_36_plus',
];
const groups = GROUP_COLUMNS.map((c) => sums(column(now, c)));
const byGroup = (table: 'wards' | 'constituencies' | 'counties') =>
    Object.fromEntries(
        Object.keys(groups[0][table]).map((code) => [
            code,
            groups.map((g) => g[table][code]) as unknown as VoterGroups,
        ]),
    );
const about = (r: Record<string, string>) => ({
    as_of: r.as_of,
    source_url: r.source_url,
    source_ref: r.source_ref,
});
const COUNTS = [
    'population',
    'male',
    'female',
    'intersex',
    'households',
    'household_population',
    'average_household_size',
    'land_area_sq_km',
    'density_per_sq_km',
] as const;

export const REGISTER: StatsData = {
    census: {
        census_date: census[0].census_date,
        source_url: census[0].source_url,
        source_ref: census[0].source_ref,
        counties: Object.fromEntries(
            census.map((r) => [
                r.county_code,
                Object.fromEntries(
                    COUNTS.map((k) => [k, Number(r[k])]),
                ) as unknown as CensusCounty,
            ]),
        ),
        kenya: {
            population: census.reduce((a, r) => a + Number(r.population), 0),
            households: census.reduce((a, r) => a + Number(r.households), 0),
        },
    },
    voters: {
        ...about(now[0]),
        ...sums(column(now, 'registered_voters')),
        groups: {
            wards: byGroup('wards'),
            constituencies: byGroup('constituencies'),
            counties: byGroup('counties'),
            kenya: groups.map((g) => g.kenya) as unknown as VoterGroups,
        },
        previous: {
            ...about(before[0]),
            ...sums(column(before, 'registered_voters')),
        },
    },
};
