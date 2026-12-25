<?php

namespace App\Imports;

use App\Models\CandidateCount;

/**
 * How many people IEBC cleared to stand for each kind of seat at a general election.
 * Natural key: election_year + seat. The file is the whole list.
 */
class CandidateCountsImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'candidate_counts';
    }

    public function requiredHeaders(): array
    {
        return ['election_year', 'seat', 'seats', 'candidates', 'independents', 'women', 'source_url', 'source_ref', 'notes'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $year = $this->checkCount($line, $row['election_year'], $report, 'election_year');
            $seat = $this->checkSeat($line, $row['seat'], $report);
            $seats = $this->checkCount($line, $row['seats'], $report, 'seats');
            $candidates = $this->checkCount($line, $row['candidates'], $report, 'candidates');
            $independents = $this->checkCount($line, $row['independents'], $report, 'independents');
            $women = $row['women'] === '' ? null : $this->checkCount($line, $row['women'], $report, 'women');
            $ref = $this->checkText($line, $row['source_ref'], $report, 'source_ref');
            $url = $this->checkUrl($line, $row['source_url'], $report);

            if (count($report->errors) > $errorsBefore) {
                continue;
            }
            if (max($independents, (int) $women) > $candidates) {
                $report->error($line, 'more independents or women than candidates');
            }

            $key = "{$year}|{$seat->value}";
            if (isset($prepared[$key])) {
                $report->error($line, 'the same election_year and seat are in the file twice');
            }
            $prepared[$key] = ['key' => $key, 'attributes' => [
                'election_year' => $year,
                'seat' => $seat->value,
                'seats' => $seats,
                'candidates' => $candidates,
                'independents' => $independents,
                'women' => $women,
                'source_url' => $url,
                'source_ref' => $ref,
                'notes' => $this->nullable($row['notes']),
            ]];
        }

        return array_values($prepared);
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = CandidateCount::query()->get()->keyBy(fn (CandidateCount $c) => "{$c->election_year}|{$c->seat}");
        foreach ($prepared as $p) {
            $this->upsert(CandidateCount::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
