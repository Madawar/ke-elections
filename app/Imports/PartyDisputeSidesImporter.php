<?php

namespace App\Imports;

use App\Models\PartyDispute;
use App\Models\PartyDisputeSide;

/** What each side of a dispute says. Natural key: dispute_id + side. The file is the whole list. */
class PartyDisputeSidesImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'party_dispute_sides';
    }

    public function requiredHeaders(): array
    {
        return ['dispute_id', 'side', 'position', 'source_url', 'source_ref', 'second_source_url'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $disputes = PartyDispute::query()->pluck('id', 'slug');
        $prepared = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            if (! $disputes->has($row['dispute_id'])) {
                $report->error($line, "dispute_id: '{$row['dispute_id']}' is not among the disputes (import party_disputes first)");
            }
            $attributes = [
                'dispute_slug' => $row['dispute_id'],
                'side' => $this->checkText($line, $row['side'], $report, 'side'),
                'position' => $this->checkText($line, $row['position'], $report, 'position'),
                'source_url' => $this->checkUrl($line, $row['source_url'], $report),
                'source_ref' => $this->checkText($line, $row['source_ref'], $report, 'source_ref'),
                'second_source_url' => $row['second_source_url'] === '' ? null
                    : $this->checkUrl($line, $row['second_source_url'], $report, 'second_source_url'),
            ];
            $key = "{$row['dispute_id']}|{$attributes['side']}";
            if (isset($prepared[$key])) {
                $report->error($line, 'the same dispute and side are in the file twice');
            }

            if (count($report->errors) > $errorsBefore) {
                continue;
            }
            $prepared[$key] = ['key' => $key, 'attributes' => $attributes];
        }

        // One side alone is not a dispute, and showing it alone would take that side.
        foreach (array_count_values(array_column(array_column($prepared, 'attributes'), 'dispute_slug')) as $slug => $sides) {
            if ($sides < 2) {
                $report->error(null, "dispute '{$slug}' has only one side; give each side its own row, or say that no statement is on record");
            }
        }

        return array_values($prepared);
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = PartyDisputeSide::query()->get()->keyBy(fn (PartyDisputeSide $s) => "{$s->dispute_slug}|{$s->side}");
        foreach ($prepared as $p) {
            $this->upsert(PartyDisputeSide::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
