<?php

namespace App\Http\Controllers\Data;

use App\Imports\VotersImporter;
use App\Models\CensusCounty;
use App\Models\RegisteredVoters;
use App\Models\Unit;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Arr;
use stdClass;

/**
 * GET /data/stats.json: the latest census per county, and the latest two registers of voters per
 * ward, for the map's figure views, the "Numbers" and "Places" tabs and the unit panel.
 *
 * Registered voters are stored per ward only. Constituency, county and Kenya figures are sums of
 * the wards (IEBC's own totals add up exactly; scripts/data/extract-stats.mjs checks that), and
 * Kenya excludes voters registered abroad and in prisons, who belong to no ward.
 * Census figures are county-level only: KNBS publishes no ward or constituency table.
 */
class StatsController
{
    public function __invoke(): JsonResponse
    {
        return response()->json([
            'census' => $this->census(),
            'voters' => $this->voters(),
        ]);
    }

    /** @return array<string, mixed>|null */
    private function census(): ?array
    {
        $date = CensusCounty::query()->max('census_date');
        if ($date === null) {
            return null;
        }
        $rows = CensusCounty::query()->where('census_date', $date)->orderBy('county_code')->get();
        $first = $rows->first();

        $counties = [];
        foreach ($rows as $r) {
            $counties[$r->county_code] = [
                'population' => $r->population,
                'male' => $r->male,
                'female' => $r->female,
                'intersex' => $r->intersex,
                'households' => $r->households,
                'household_population' => $r->household_population,
                'average_household_size' => (float) $r->average_household_size,
                'land_area_sq_km' => (float) $r->land_area_sq_km,
                'density_per_sq_km' => $r->density_per_sq_km,
            ];
        }

        return [
            'census_date' => substr((string) $date, 0, 10),
            'source_url' => $first->source_url,
            'source_ref' => $first->source_ref,
            'counties' => $counties,
            // Both match the printed Kenya rows exactly. Land area is not summed: the counties'
            // rounded areas add up to 0.2 sq km more than the printed Kenya figure.
            'kenya' => [
                'population' => $rows->sum('population'),
                'households' => $rows->sum('households'),
            ],
        ];
    }

    /**
     * The latest register, with the sex and age groups where IEBC gives them, and the register
     * before it, so the map can show what changed.
     *
     * @return array<string, mixed>|null
     */
    private function voters(): ?array
    {
        $dates = RegisteredVoters::query()->distinct()->orderByDesc('as_of')->limit(2)->pluck('as_of')
            ->map(fn ($d) => substr((string) $d, 0, 10))->all();
        if ($dates === []) {
            return null;
        }

        $constituencyOfWard = Unit::query()->where('level', 'ward')->pluck('parent_code', 'code')->all();
        $countyOfConstituency = Unit::query()->where('level', 'constituency')->pluck('parent_code', 'code')->all();
        $register = fn (string $asOf) => $this->register($asOf, $constituencyOfWard, $countyOfConstituency);

        return [
            ...$register($dates[0]),
            'previous' => isset($dates[1]) ? Arr::except($register($dates[1]), 'groups') : null,
        ];
    }

    /**
     * One register, its wards summed up to constituencies, counties and Kenya.
     *
     * @param  array<int, int>  $constituencyOfWard
     * @param  array<int, int>  $countyOfConstituency
     * @return array<string, mixed>
     */
    private function register(string $asOf, array $constituencyOfWard, array $countyOfConstituency): array
    {
        $rows = RegisteredVoters::query()->whereDate('as_of', $asOf)->orderBy('ward_code')->get();
        $first = $rows->first();
        $hasGroups = $first->male_18_35 !== null;

        $totals = ['wards' => [], 'constituencies' => [], 'counties' => []];
        $groups = $totals;
        $kenya = array_fill(0, count(VotersImporter::GROUPS), 0);
        foreach ($rows as $r) {
            $constituency = $constituencyOfWard[$r->ward_code];
            $units = [
                'wards' => $r->ward_code,
                'constituencies' => $constituency,
                'counties' => $countyOfConstituency[$constituency],
            ];
            $of = array_map(fn (string $g) => (int) $r->getAttribute($g), VotersImporter::GROUPS);
            foreach ($units as $level => $code) {
                $totals[$level][$code] = ($totals[$level][$code] ?? 0) + $r->registered_voters;
                foreach ($hasGroups ? $of : [] as $i => $n) {
                    $groups[$level][$code][$i] = ($groups[$level][$code][$i] ?? 0) + $n;
                }
            }
            foreach ($of as $i => $n) {
                $kenya[$i] += $n;
            }
        }
        // Keyed objects in code order, even when a level is empty.
        $keyed = function (array $level): array|stdClass {
            ksort($level);

            return $level ?: new stdClass;
        };

        return [
            'as_of' => $asOf,
            'source_url' => $first->source_url,
            'source_ref' => $first->source_ref,
            ...array_map($keyed, $totals),
            'kenya' => array_sum($totals['wards']),
            'groups' => $hasGroups ? [...array_map($keyed, $groups), 'kenya' => $kenya] : null,
        ];
    }
}
