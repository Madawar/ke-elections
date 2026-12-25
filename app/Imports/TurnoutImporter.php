<?php

namespace App\Imports;

use App\Models\PresidentialTurnout;

/**
 * Registered voters, valid votes and rejected ballots per county at a presidential election.
 * Natural key: election_date + county_code (1–47, 0 for abroad, "all" for the declared total).
 * A figure the source does not print is left blank, never worked out.
 */
class TurnoutImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'turnout';
    }

    public function requiredHeaders(): array
    {
        return ['election_date', 'county_code', 'registered', 'valid_votes', 'rejected', 'source_url', 'source_ref'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];
        $seen = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $date = $this->checkDate($line, $row['election_date'], $report, 'election_date', true);
            $code = $this->checkCounty($line, $row['county_code'], '', $report);
            [$registered, $valid, $rejected] = array_map(
                fn (string $field) => $row[$field] === '' ? null : $this->checkCount($line, $row[$field], $report, $field),
                ['registered', 'valid_votes', 'rejected'],
            );
            $ref = $this->checkText($line, $row['source_ref'], $report, 'source_ref');
            $url = $this->checkUrl($line, $row['source_url'], $report);

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $key = "{$date}|{$code}";
            if (isset($seen[$key])) {
                $report->error($line, "duplicate of line {$seen[$key]} (same election_date and county_code)");

                continue;
            }
            $seen[$key] = $line;
            if ($registered !== null && (int) $valid + (int) $rejected > $registered) {
                $report->error($line, 'more ballots than registered voters: '.((int) $valid + (int) $rejected)." of {$registered}");
            }

            $prepared[] = ['key' => $key, 'attributes' => [
                'election_date' => $date,
                'county_code' => $code,
                'registered' => $registered,
                'valid_votes' => $valid,
                'rejected' => $rejected,
                'source_url' => $url,
                'source_ref' => $ref,
            ]];
        }

        return $prepared;
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = PresidentialTurnout::query()->get()->keyBy(
            fn (PresidentialTurnout $t) => "{$t->election_date->format('Y-m-d')}|{$t->county_code}",
        );
        foreach ($prepared as $p) {
            $this->upsert(PresidentialTurnout::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
