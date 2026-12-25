<?php

namespace App\Imports;

use App\Models\PartyDispute;
use App\Models\PartyDisputeStep;

/**
 * The dated steps of each dispute, oldest first. Natural key: dispute_id + its place in the
 * dispute's list (several steps can fall on one day). The file is the whole list.
 */
class PartyDisputeStepsImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'party_dispute_steps';
    }

    public function requiredHeaders(): array
    {
        return ['dispute_id', 'date', 'date_precision', 'body', 'what_happened', 'source_url', 'source_ref', 'second_source_url'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $disputes = PartyDispute::query()->pluck('id', 'slug');
        $prepared = [];
        $steps = [];
        $latest = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);
            $id = $row['dispute_id'];

            if (! $disputes->has($id)) {
                $report->error($line, "dispute_id: '{$id}' is not among the disputes (import party_disputes first)");
            }
            [$date, $precision] = $this->checkRoughDate($line, $row, 'date', $report, true);
            if ($date !== null && $date < ($latest[$id] ?? '')) {
                $report->error($line, "date: {$date} is before the step above it; list the steps of a dispute oldest first");
            }
            $latest[$id] = $date ?? $latest[$id] ?? '';
            $attributes = [
                'dispute_slug' => $id,
                'step' => $steps[$id] = ($steps[$id] ?? 0) + 1,
                'happened_on' => $date,
                'precision' => $precision,
                'body' => $this->checkText($line, $row['body'], $report, 'body'),
                'what_happened' => $this->checkText($line, $row['what_happened'], $report, 'what_happened'),
                'source_url' => $this->checkUrl($line, $row['source_url'], $report),
                'source_ref' => $this->checkText($line, $row['source_ref'], $report, 'source_ref'),
                'second_source_url' => $row['second_source_url'] === '' ? null
                    : $this->checkUrl($line, $row['second_source_url'], $report, 'second_source_url'),
            ];

            if (count($report->errors) > $errorsBefore) {
                continue;
            }
            $prepared[] = ['key' => "{$id}|{$attributes['step']}", 'attributes' => $attributes];
        }

        return $prepared;
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = PartyDisputeStep::query()->get()->keyBy(fn (PartyDisputeStep $s) => "{$s->dispute_slug}|{$s->step}");
        foreach ($prepared as $p) {
            $this->upsert(PartyDisputeStep::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
