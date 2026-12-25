<?php

namespace App\Imports;

use App\Models\AllianceEvent;

/** Dated changes between parties. Natural key: date + title. The file is the whole list. */
class AllianceEventsImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'alliance_events';
    }

    public function requiredHeaders(): array
    {
        return ['date', 'date_precision', 'title', 'detail', 'parties', 'kind', 'source_url', 'second_source_url'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            [$date, $precision] = $this->checkRoughDate($line, $row, 'date', $report, true);
            $title = $this->checkText($line, $row['title'], $report, 'title');
            $kind = $this->checkOneOf($line, $row['kind'], AllianceEvent::KINDS, $report, 'kind');
            $url = $this->checkUrl($line, $row['source_url'], $report);
            $second = $row['second_source_url'] === '' ? null
                : $this->checkUrl($line, $row['second_source_url'], $report, 'second_source_url');

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $key = "{$date}|{$title}";
            if (isset($prepared[$key])) {
                $report->error($line, 'the same date and title are in the file twice');

                continue;
            }
            $prepared[$key] = ['key' => $key, 'attributes' => [
                'happened_on' => $date,
                'precision' => $precision,
                'kind' => $kind,
                'title' => $title,
                'detail' => $this->nullable($row['detail']),
                'parties' => $this->nullable(implode(';', array_filter(array_map('trim', explode(';', $row['parties']))))),
                'source_url' => $url,
                'second_source_url' => $second,
            ]];
        }

        return array_values($prepared);
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = AllianceEvent::query()->get()->keyBy(
            fn (AllianceEvent $e) => "{$e->happened_on->format('Y-m-d')}|{$e->title}",
        );
        foreach ($prepared as $p) {
            $this->upsert(AllianceEvent::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
