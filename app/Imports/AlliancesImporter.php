<?php

namespace App\Imports;

use App\Models\Alliance;

/**
 * Coalitions, mergers, electoral pacts and government arrangements. Natural key: id (a short slug).
 * The file is the whole list. Its members are in a file of their own (AllianceMembersImporter).
 */
class AlliancesImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'alliances';
    }

    public function requiredHeaders(): array
    {
        return ['id', 'name', 'short_name', 'short_name_now', 'kind', 'formed_on', 'formed_on_precision', 'ended_on',
            'ended_on_precision', 'election_year', 'presidential_candidate', 'source_url', 'source_ref', 'notes'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $slug = $row['id'];
            if (! preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $slug)) {
                $report->error($line, "id: '{$slug}' is not a short name in lower case (nasa-2017)");
            } elseif (isset($prepared[$slug])) {
                $report->error($line, "id: '{$slug}' is in the file twice");
            }
            $name = $this->checkText($line, $row['name'], $report, 'name');
            $short = $this->checkText($line, $row['short_name'], $report, 'short_name');
            $kind = $this->checkOneOf($line, $row['kind'], Alliance::KINDS, $report, 'kind');
            [$formed, $formedPrecision] = $this->checkRoughDate($line, $row, 'formed_on', $report, true);
            [$ended, $endedPrecision] = $this->checkRoughDate($line, $row, 'ended_on', $report, false);
            if ($formed && $ended && $ended < $formed) {
                $report->error($line, 'ended_on: is before formed_on');
            }
            $year = $row['election_year'] === '' ? null : $this->checkCount($line, $row['election_year'], $report, 'election_year');
            $url = $this->checkUrl($line, $row['source_url'], $report);
            $ref = $this->checkText($line, $row['source_ref'], $report, 'source_ref');

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $prepared[$slug] = ['key' => $slug, 'attributes' => [
                'slug' => $slug,
                'name' => $name,
                'short_name' => $short,
                'short_name_now' => $this->nullable($row['short_name_now']),
                'kind' => $kind,
                'formed_on' => $formed,
                'formed_precision' => $formedPrecision,
                'ended_on' => $ended,
                'ended_precision' => $endedPrecision,
                'election_year' => $year,
                'presidential_candidate' => $this->nullable($row['presidential_candidate']),
                'source_url' => $url,
                'source_ref' => $ref,
                'notes' => $this->nullable($row['notes']),
            ]];
        }

        return array_values($prepared);
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = Alliance::query()->get()->keyBy('slug');
        foreach ($prepared as $p) {
            $this->upsert(Alliance::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
