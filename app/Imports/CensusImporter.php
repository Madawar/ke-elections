<?php

namespace App\Imports;

use App\Models\CensusCounty;

/**
 * KNBS census figures per county (data/sources/stats/census_2019_county.csv).
 * Natural key: county_code + census_date. A file covers all 47 counties of one census, so the
 * map never shows a census with counties missing.
 */
class CensusImporter extends Importer
{
    public const COUNTIES = 47;

    public function kind(): string
    {
        return 'census';
    }

    public function requiredHeaders(): array
    {
        return ['county_code', 'county_name', 'population', 'male', 'female', 'intersex', 'household_population',
            'households', 'average_household_size', 'land_area_sq_km', 'density_per_sq_km', 'census_date',
            'source_url', 'source_ref'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];
        $seen = [];
        $dates = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $unit = $this->checkUnit($line, null, 'county', $row['county_code'], $row['county_name'], $report);
            $code = $unit[1] ?? null;
            if ($code !== null && isset($seen[$code])) {
                $report->error($line, "county_code: {$code} is already on line {$seen[$code]}");
            } elseif ($code !== null) {
                $seen[$code] = $line;
            }

            $n = [];
            foreach (['population', 'male', 'female', 'intersex', 'household_population', 'households', 'density_per_sq_km'] as $field) {
                $n[$field] = $this->checkCount($line, $row[$field], $report, $field);
            }
            $size = $this->checkDecimal($line, $row['average_household_size'], $report, 'average_household_size');
            $area = $this->checkDecimal($line, $row['land_area_sq_km'], $report, 'land_area_sq_km');
            $date = $this->checkDate($line, $row['census_date'], $report, 'census_date', true);
            $dates[$date] = true;
            $sourceUrl = $this->checkUrl($line, $row['source_url'], $report);
            $sourceRef = $this->clean($row['source_ref']);
            if ($sourceRef === '') {
                $report->error($line, 'source_ref: is required (the publication and table)');
            }

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            if ($n['population'] !== $n['male'] + $n['female'] + $n['intersex']) {
                $report->error($line, "male + female + intersex is {$this->sum($n)}, not the population {$n['population']}");
            }
            if ($n['household_population'] > $n['population']) {
                $report->error($line, 'household_population is larger than population');
            }
            // KNBS rounds density to a whole number; allow for that rounding and no more.
            $density = $n['population'] / (float) $area;
            if (abs($density - $n['density_per_sq_km']) > 1) {
                $report->error($line, sprintf('density_per_sq_km %d does not match population / land_area_sq_km (%.1f)', $n['density_per_sq_km'], $density));
            }

            $prepared[] = ['code' => $code, 'attributes' => [
                'county_code' => $code,
                'census_date' => $date,
                ...$n,
                'average_household_size' => $size,
                'land_area_sq_km' => $area,
                'source_url' => $sourceUrl,
                'source_ref' => $sourceRef,
            ]];
        }

        if (count($dates) > 1) {
            $report->error(null, 'census_date: one file holds one census; found '.implode(', ', array_keys($dates)));
        }
        $missing = array_diff(range(1, self::COUNTIES), array_keys($seen));
        if (! $report->hasErrors() && $missing !== []) {
            $report->error(null, 'every county must be in the file; missing county code(s) '.implode(', ', $missing));
        }

        return $prepared;
    }

    /** @param  array<string,int|null>  $n */
    private function sum(array $n): int
    {
        return (int) $n['male'] + (int) $n['female'] + (int) $n['intersex'];
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = CensusCounty::query()->get()
            ->keyBy(fn (CensusCounty $c) => $c->county_code.'@'.$c->census_date->format('Y-m-d'));

        foreach ($prepared as $p) {
            $key = $p['code'].'@'.$p['attributes']['census_date'];
            $this->upsert(CensusCounty::class, $existing->get($key), $p['attributes'], $report, $batchId, $dryRun);
        }
    }
}
