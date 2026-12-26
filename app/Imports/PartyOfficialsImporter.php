<?php

namespace App\Imports;

use App\Models\PartyOfficial;

/**
 * Who holds the offices of each party. Natural key: party + office + person. The file is the whole
 * list: when an office changes hands the old row stays, as `former`, and a new one is added.
 */
class PartyOfficialsImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'party_officials';
    }

    public function requiredHeaders(): array
    {
        return ['party_abbrev', 'office', 'title', 'person_name', 'standing', 'from_date', 'from_date_precision', 'until_date',
            'until_date_precision', 'as_of', 'source_url', 'source_ref', 'second_source_url', 'notes'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            [$partyOk, $partyId] = $this->checkParty($line, $row['party_abbrev'], $report);
            if ($partyOk && $partyId === null) {
                $report->error($line, 'party_abbrev: independents have no officials');
            }
            $office = $this->checkOneOf($line, $row['office'], PartyOfficial::OFFICES, $report, 'office');
            $title = $this->checkText($line, $row['title'], $report, 'title');
            $name = $this->checkText($line, $row['person_name'], $report, 'person_name');
            $standing = $this->checkOneOf($line, $row['standing'], PartyOfficial::STANDINGS, $report, 'standing');
            [$from, $fromPrecision] = $this->checkRoughDate($line, $row, 'from_date', $report, false);
            [$until, $untilPrecision] = $this->checkRoughDate($line, $row, 'until_date', $report, false);
            if ($until !== null && $standing !== 'former') {
                $report->error($line, 'until_date: is only for someone who has left the office (standing former)');
            }
            if (in_array($standing, ['designate', 'contested'], true) && $row['notes'] === '') {
                $report->error($line, "notes: say why the office is {$standing}, in words the page can show");
            }
            $asOf = $this->checkDate($line, $row['as_of'], $report, 'as_of', true);
            $url = $this->checkUrl($line, $row['source_url'], $report);
            $ref = $this->checkText($line, $row['source_ref'], $report, 'source_ref');
            $second = $row['second_source_url'] === '' ? null
                : $this->checkUrl($line, $row['second_source_url'], $report, 'second_source_url');

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $key = "{$partyId}|{$office}|{$name}";
            if (isset($prepared[$key])) {
                $report->error($line, 'the same person and office are in the file twice');

                continue;
            }
            $prepared[$key] = ['key' => $key, 'attributes' => [
                'party_id' => $partyId,
                'office' => $office,
                'title' => $title,
                'person_name' => $name,
                'standing' => $standing,
                'from_on' => $from,
                'from_precision' => $fromPrecision,
                'until_on' => $until,
                'until_precision' => $untilPrecision,
                'as_of' => $asOf,
                'position' => count($prepared) + 1,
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
        $existing = PartyOfficial::query()->get()->keyBy(
            fn (PartyOfficial $o) => "{$o->party_id}|{$o->office}|{$o->person_name}",
        );
        foreach ($prepared as $p) {
            $this->upsert(PartyOfficial::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
