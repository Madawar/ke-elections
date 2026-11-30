<?php

namespace App\Imports;

use App\Models\RegisteredVoters;

/**
 * IEBC registered voters per ward (data/sources/stats/registered_voters_2022_ward.csv).
 * Natural key: ward_code + as_of. A file covers all 1,450 wards of one register, because the
 * constituency, county and national figures the map shows are sums of the wards.
 */
class VotersImporter extends Importer
{
    public const WARDS = 1450;

    public function kind(): string
    {
        return 'voters';
    }

    public function requiredHeaders(): array
    {
        return ['ward_code', 'ward_name', 'registered_voters', 'as_of', 'source_url', 'source_ref'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];
        $seen = [];
        $dates = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $unit = $this->checkUnit($line, null, 'ward', $row['ward_code'], $row['ward_name'], $report);
            $code = $unit[1] ?? null;
            if ($code !== null && isset($seen[$code])) {
                $report->error($line, "ward_code: {$code} is already on line {$seen[$code]}");
            } elseif ($code !== null) {
                $seen[$code] = $line;
            }

            $voters = $this->checkCount($line, $row['registered_voters'], $report, 'registered_voters');
            $asOf = $this->checkDate($line, $row['as_of'], $report, 'as_of', true);
            $dates[$asOf] = true;
            $sourceUrl = $this->checkUrl($line, $row['source_url'], $report);
            $sourceRef = $this->clean($row['source_ref']);
            if ($sourceRef === '') {
                $report->error($line, 'source_ref: is required (the publication)');
            }

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $prepared[] = ['attributes' => [
                'ward_code' => $code,
                'as_of' => $asOf,
                'registered_voters' => $voters,
                'source_url' => $sourceUrl,
                'source_ref' => $sourceRef,
            ]];
        }

        if (count($dates) > 1) {
            $report->error(null, 'as_of: one file holds one register; found '.implode(', ', array_keys($dates)));
        }
        $missing = array_diff(range(1, self::WARDS), array_keys($seen));
        if (! $report->hasErrors() && $missing !== []) {
            $report->error(null, sprintf('every ward must be in the file (totals are sums of wards); %d missing, first %s',
                count($missing), implode(', ', array_slice($missing, 0, 10))));
        }

        return $prepared;
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = RegisteredVoters::query()->get()
            ->keyBy(fn (RegisteredVoters $r) => $r->ward_code.'@'.$r->as_of->format('Y-m-d'));

        foreach ($prepared as $p) {
            $key = $p['attributes']['ward_code'].'@'.$p['attributes']['as_of'];
            $this->upsert(RegisteredVoters::class, $existing->get($key), $p['attributes'], $report, $batchId, $dryRun);
        }
    }
}
