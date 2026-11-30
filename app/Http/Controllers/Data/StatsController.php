<?php

namespace App\Http\Controllers\Data;

use App\Models\CensusCounty;
use App\Models\RegisteredVoters;
use App\Models\Unit;
use Illuminate\Http\JsonResponse;
use stdClass;

/**
 * GET /data/stats.json: the latest census per county and the latest register of voters per
 * ward, for the map's "Population" and "Registered voters" views and the unit panel.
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

    /** @return array<string, mixed>|null */
    private function voters(): ?array
    {
        $asOf = RegisteredVoters::query()->max('as_of');
        if ($asOf === null) {
            return null;
        }
        $rows = RegisteredVoters::query()->where('as_of', $asOf)->orderBy('ward_code')->get();
        $first = $rows->first();

        $constituencyOfWard = Unit::query()->where('level', 'ward')->pluck('parent_code', 'code');
        $countyOfConstituency = Unit::query()->where('level', 'constituency')->pluck('parent_code', 'code');

        $wards = [];
        $constituencies = [];
        $counties = [];
        foreach ($rows as $r) {
            $wards[$r->ward_code] = $r->registered_voters;
            $constituency = $constituencyOfWard[$r->ward_code];
            $county = $countyOfConstituency[$constituency];
            $constituencies[$constituency] = ($constituencies[$constituency] ?? 0) + $r->registered_voters;
            $counties[$county] = ($counties[$county] ?? 0) + $r->registered_voters;
        }
        ksort($constituencies);
        ksort($counties);

        return [
            'as_of' => substr((string) $asOf, 0, 10),
            'source_url' => $first->source_url,
            'source_ref' => $first->source_ref,
            'wards' => $wards ?: new stdClass,
            'constituencies' => $constituencies ?: new stdClass,
            'counties' => $counties ?: new stdClass,
            'kenya' => array_sum($wards),
        ];
    }
}
