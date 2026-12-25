<?php

namespace App\Imports;

use App\Models\Alliance;
use App\Models\AllianceMember;

/**
 * Which party was in which alliance, and when. Natural key: alliance_id + party_abbrev +
 * joined_on (a party can leave and come back). The file is the whole list; import the alliances first.
 */
class AllianceMembersImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'alliance_members';
    }

    public function requiredHeaders(): array
    {
        return ['alliance_id', 'party_abbrev', 'party_name', 'joined_on', 'joined_on_precision', 'left_on',
            'left_on_precision', 'how_left', 'source_url', 'source_ref', 'notes'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];
        $alliances = Alliance::query()->get()->keyBy('slug');

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $alliance = $alliances->get($row['alliance_id']);
            if ($alliance === null) {
                $report->error($line, "alliance_id: '{$row['alliance_id']}' is not an imported alliance (import alliances first)");
            }
            $abbrev = $this->checkText($line, $row['party_abbrev'], $report, 'party_abbrev');
            $name = $this->checkText($line, $row['party_name'], $report, 'party_name');
            [$joined, $joinedPrecision] = $this->checkRoughDate($line, $row, 'joined_on', $report, true);
            [$left, $leftPrecision] = $this->checkRoughDate($line, $row, 'left_on', $report, false);
            if ($joined && $left && $left < $joined) {
                $report->error($line, 'left_on: is before joined_on');
            }
            $url = $this->checkUrl($line, $row['source_url'], $report);
            $ref = $this->checkText($line, $row['source_ref'], $report, 'source_ref');

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $key = "{$alliance->slug}|{$abbrev}|{$joined}";
            if (isset($prepared[$key])) {
                $report->error($line, "{$abbrev} joins {$alliance->slug} on {$joined} twice in this file");

                continue;
            }
            $prepared[$key] = ['key' => $key, 'attributes' => [
                'alliance_slug' => $alliance->slug,
                'party_abbrev' => $abbrev,
                'party_name' => $name,
                'joined_on' => $joined,
                'joined_precision' => $joinedPrecision,
                'left_on' => $left,
                'left_precision' => $leftPrecision,
                'how_left' => $this->nullable($row['how_left']),
                'source_url' => $url,
                'source_ref' => $ref,
                'notes' => $this->nullable($row['notes']),
            ]];
        }

        return array_values($prepared);
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = AllianceMember::query()->get()->keyBy(
            fn (AllianceMember $m) => "{$m->alliance_slug}|{$m->party_abbrev}|{$m->joined_on->format('Y-m-d')}",
        );
        foreach ($prepared as $p) {
            $this->upsert(AllianceMember::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
