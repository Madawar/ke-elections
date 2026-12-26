<?php

namespace App\Imports;

use App\Models\Nomination;
use App\Models\PresidentialTicket;
use App\Models\PresidentialVotes;

/**
 * Running mates. Natural key: election_date + candidate. The candidate must be one we have already,
 * by the same name: in the results of an election that was held, or recorded as standing at the next.
 */
class PresidentialTicketsImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'presidential_tickets';
    }

    public function requiredHeaders(): array
    {
        return ['election_date', 'candidate', 'running_mate', 'status', 'status_on', 'source_url', 'source_ref', 'second_source_url', 'notes'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $stood = PresidentialVotes::query()->distinct()->get(['election_date', 'candidate'])
            ->mapWithKeys(fn (PresidentialVotes $v) => ["{$v->election_date->format('Y-m-d')}|{$v->candidate}" => true]);
        $standing = Nomination::query()->where('seat', 'president')->get()
            ->mapWithKeys(fn (Nomination $n) => ["{$n->election_year}|{$n->candidate_name}" => true]);
        $prepared = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $date = $this->checkDate($line, $row['election_date'], $report, 'election_date', true);
            $candidate = $this->checkText($line, $row['candidate'], $report, 'candidate');
            $mate = $this->checkText($line, $row['running_mate'], $report, 'running_mate');
            $status = $this->checkOneOf($line, $row['status'], PresidentialTicket::STATUSES, $report, 'status');
            $on = $this->checkDate($line, $row['status_on'], $report, 'status_on', $status !== null && $status !== 'stood');
            $url = $this->checkUrl($line, $row['source_url'], $report);
            $ref = $this->checkText($line, $row['source_ref'], $report, 'source_ref');
            $second = $row['second_source_url'] === '' ? null
                : $this->checkUrl($line, $row['second_source_url'], $report, 'second_source_url');

            $known = $status === 'stood' ? $stood->has("{$date}|{$candidate}") : $standing->has(substr((string) $date, 0, 4)."|{$candidate}");
            if ($date !== null && $candidate !== '' && ! $known) {
                $report->error($line, "candidate: '{$candidate}' is not among the ".($status === 'stood' ? "candidates of {$date}" : 'nominations for president'));
            }

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $key = "{$date}|{$candidate}";
            if (isset($prepared[$key])) {
                $report->error($line, 'the same election and candidate are in the file twice');

                continue;
            }
            $prepared[$key] = ['key' => $key, 'attributes' => [
                'election_date' => $date,
                'candidate' => $candidate,
                'running_mate' => $mate,
                'status' => $status,
                'status_on' => $on,
                'source_url' => $url,
                'source_ref' => $ref,
                'second_source_url' => $second,
                'notes' => $this->nullable($row['notes']),
            ]];
        }

        return array_values($prepared);
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = PresidentialTicket::query()->get()->keyBy(
            fn (PresidentialTicket $t) => "{$t->election_date->format('Y-m-d')}|{$t->candidate}",
        );
        foreach ($prepared as $p) {
            $this->upsert(PresidentialTicket::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
