<?php

namespace App\Imports;

use App\Models\PartyDispute;

/** Disputes about parties. Natural key: id. The file is the whole list. */
class PartyDisputesImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'party_disputes';
    }

    public function requiredHeaders(): array
    {
        return ['id', 'title', 'parties', 'state', 'question', 'not_decided', 'as_of'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            if (! preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $row['id'])) {
                $report->error($line, "id: '{$row['id']}' is not lower-case words joined by hyphens");
            }
            $parties = array_values(array_filter(array_map('trim', explode(';', $row['parties']))));
            if ($parties === []) {
                $report->error($line, 'parties: is required (the page of each party shows the dispute)');
            }
            foreach ($parties as $party) {
                $this->checkParty($line, $party, $report);
            }
            $attributes = [
                'slug' => $row['id'],
                'title' => $this->checkText($line, $row['title'], $report, 'title'),
                'parties' => implode(';', $parties),
                'state' => $this->checkOneOf($line, $row['state'], PartyDispute::STATES, $report, 'state'),
                'question' => $this->checkText($line, $row['question'], $report, 'question'),
                'not_decided' => $this->checkText($line, $row['not_decided'], $report, 'not_decided'),
                'as_of' => $this->checkDate($line, $row['as_of'], $report, 'as_of', true),
            ];
            if (isset($prepared[$row['id']])) {
                $report->error($line, "id: '{$row['id']}' is in the file twice");
            }

            if (count($report->errors) > $errorsBefore) {
                continue;
            }
            $prepared[$row['id']] = ['key' => $row['id'], 'attributes' => $attributes];
        }

        return array_values($prepared);
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = PartyDispute::query()->get()->keyBy('slug');
        foreach ($prepared as $p) {
            $this->upsert(PartyDispute::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
