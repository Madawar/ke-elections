<?php

namespace App\Imports;

use App\Enums\Seat;
use App\Models\PastWinner;

/**
 * Who won each seat at a general election before 2022, and on which party's ticket.
 * Natural key: election_date + seat + unit. Parties are kept as the source names them: the ones
 * that no longer exist are not in the register of parties. The file is the whole list.
 */
class WinnersImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'winners';
    }

    public function requiredHeaders(): array
    {
        return ['election_date', 'seat', 'unit_level', 'unit_code', 'unit_name_in_source', 'winner_name',
            'party_abbrev', 'party_name_in_source', 'source_url', 'source_ref', 'notes'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];
        $seen = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $date = $this->checkDate($line, $row['election_date'], $report, 'election_date', true);
            if ($date !== null && $date >= '2022-01-01') {
                $report->error($line, 'election_date: the winners of 2022 are imported as office holders');
            }
            $seat = $this->checkSeat($line, $row['seat'], $report);
            if ($seat === Seat::President) {
                $report->error($line, 'seat: presidential results are a file of their own (kind presidential)');
            }
            if ($seat?->isNominated()) {
                $report->error($line, "seat: {$seat->value} is a party-list seat; nobody is elected to it");
            }
            $unit = $this->checkUnit($line, $seat, $row['unit_level'], $row['unit_code'], $row['unit_name_in_source'], $report);
            $name = $this->checkText($line, $row['winner_name'], $report, 'winner_name');
            $abbrev = $this->checkText($line, $row['party_abbrev'], $report, 'party_abbrev');
            $party = $this->checkText($line, $row['party_name_in_source'], $report, 'party_name_in_source');
            $ref = $this->checkText($line, $row['source_ref'], $report, 'source_ref');
            $url = $this->checkUrl($line, $row['source_url'], $report);

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $key = self::key($date, $seat->value, $unit[1]);
            if (isset($seen[$key])) {
                $report->error($line, "duplicate of line {$seen[$key]} (same election_date, seat and unit)");

                continue;
            }
            $seen[$key] = $line;

            $prepared[] = ['key' => $key, 'attributes' => [
                'election_date' => $date,
                'seat' => $seat->value,
                'unit_level' => $unit[0],
                'unit_code' => $unit[1],
                'winner_name' => $name,
                'party_abbrev' => $abbrev,
                'party_name' => $party,
                'source_url' => $url,
                'source_ref' => $ref,
                'notes' => $this->nullable($row['notes']),
            ]];
        }

        return $prepared;
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = PastWinner::query()->get()->keyBy(
            fn (PastWinner $w) => self::key($w->election_date->format('Y-m-d'), $w->seat, $w->unit_code),
        );
        foreach ($prepared as $p) {
            $this->upsert(PastWinner::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }

    private static function key(string $date, string $seat, int $code): string
    {
        return "{$date}|{$seat}|{$code}";
    }
}
