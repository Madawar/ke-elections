<?php

namespace App\Imports;

use App\Enums\NominationStatus;
use App\Models\Nomination;

/**
 * Who is standing at an election, how far each has got and what proves it, up to the outcome
 * (status elected/lost). Natural key: election_year + seat + unit + candidate_name.
 * A file is the whole list for the election years in it: a row taken out is removed.
 */
class NominationsImporter extends Importer
{
    use ReplacesAll;

    public function kind(): string
    {
        return 'nominations';
    }

    public function requiredHeaders(): array
    {
        return ['election_year', 'seat', 'unit_level', 'unit_code', 'unit_name_in_source', 'candidate_name',
            'party_abbrev', 'status', 'status_on', 'source_url', 'source_ref', 'second_source_url', 'notes'];
    }

    protected function mayBeEmpty(): bool
    {
        return true;
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];
        $seen = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $year = null;
            if (! preg_match('/^\d{4}$/', $row['election_year']) || (int) $row['election_year'] < 2013) {
                $report->error($line, "election_year: '{$row['election_year']}' is not a four-digit year (2013 or later)");
            } else {
                $year = (int) $row['election_year'];
            }

            $seat = $this->checkSeat($line, $row['seat'], $report);
            $unit = $this->checkUnit($line, $seat, $row['unit_level'], $row['unit_code'], $row['unit_name_in_source'], $report);

            $name = $this->clean($row['candidate_name']);
            if ($name === '') {
                $report->error($line, 'candidate_name: is required');
            }

            $status = NominationStatus::tryFrom(strtolower($row['status']));
            if ($status === null) {
                $report->error($line, "status: '{$row['status']}' is not one of ".implode(', ', NominationStatus::values()));
            }

            // Someone may declare before naming a party. That is not the same as standing without one.
            $unnamed = $row['party_abbrev'] === '' && $status === NominationStatus::Declared;
            [$partyOk, $partyId] = $unnamed ? [true, null] : $this->checkParty($line, $row['party_abbrev'], $report);
            if ($partyOk && $partyId === null && $seat?->isNominated()) {
                $report->error($line, "party_abbrev: seat {$seat->value} is a party-list seat; it cannot go to an independent (IND)");
            }

            $statusOn = $this->checkDate($line, $row['status_on'], $report, 'status_on', true);
            $sourceUrl = $this->checkUrl($line, $row['source_url'], $report);
            $sourceRef = $this->checkText($line, $row['source_ref'], $report, 'source_ref');
            $second = $row['second_source_url'] === '' ? null
                : $this->checkUrl($line, $row['second_source_url'], $report, 'second_source_url');
            if ($status === NominationStatus::Declared && $second === null) {
                $report->error($line, 'second_source_url: is required for a declared candidate (two independent reports)');
            }
            if ($second !== null && parse_url($second, PHP_URL_HOST) === parse_url((string) $sourceUrl, PHP_URL_HOST)) {
                $report->error($line, 'second_source_url: is on the same site as source_url, so it is not independent');
            }

            $key = null;
            if ($year !== null && $seat !== null && $unit !== null && $name !== '') {
                $key = self::key($year, $seat->value, $unit[0], $unit[1], $name);
                if (isset($seen[$key])) {
                    $report->error($line, "duplicate of line {$seen[$key]} (same election_year, seat, unit and candidate_name)");
                } else {
                    $seen[$key] = $line;
                }
            }

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $prepared[] = [
                'line' => $line,
                'key' => $key,
                'group' => "{$year}|{$seat->value}|{$unit[0]}|{$unit[1]}",
                'nominated_seat' => $seat->isNominated(),
                'attributes' => [
                    'election_year' => $year,
                    'seat' => $seat->value,
                    'unit_level' => $unit[0],
                    'unit_code' => $unit[1],
                    'candidate_name' => $name,
                    'party_id' => $partyId,
                    'party_unnamed' => $unnamed,
                    'status' => $status->value,
                    'status_on' => $statusOn,
                    'source_url' => $sourceUrl,
                    'source_ref' => $sourceRef,
                    'second_source_url' => $second,
                    'notes' => $this->nullable($row['notes']),
                ],
            ];
        }

        $this->checkOneWinner($prepared, $report);
        $this->checkOnePerParty($prepared, $report);

        return $prepared;
    }

    /**
     * At most one `elected` candidate per year + elected seat + unit (database included).
     *
     * @param  list<array<string,mixed>>  $prepared
     */
    private function checkOneWinner(array $prepared, ImportReport $report): void
    {
        $groups = [];

        Nomination::query()->where('status', NominationStatus::Elected->value)->each(function (Nomination $n) use (&$groups) {
            $groups["{$n->election_year}|{$n->seat}|{$n->unit_level}|{$n->unit_code}"][self::key($n->election_year, $n->seat, $n->unit_level, $n->unit_code, $n->candidate_name)]
                = ['line' => null, 'name' => $n->candidate_name, 'elected' => true];
        });

        foreach ($prepared as $p) {
            if ($p['nominated_seat']) {
                continue;
            }
            $groups[$p['group']][$p['key']] = [
                'line' => $p['line'],
                'name' => $p['attributes']['candidate_name'],
                'elected' => $p['attributes']['status'] === NominationStatus::Elected->value,
            ];
        }

        foreach ($groups as $group => $candidates) {
            $elected = array_filter($candidates, fn ($c) => $c['elected']);
            if (count($elected) < 2 || str_contains($group, '|nominated_')) {
                continue;
            }

            [$year, $seat, $level, $code] = explode('|', $group);
            $list = implode('; ', array_map(
                fn ($c) => $c['name'].' ('.($c['line'] ? "line {$c['line']}" : 'already imported').')',
                $elected,
            ));

            foreach ($elected as $c) {
                if ($c['line'] !== null) {
                    $report->error($c['line'], "status: {$year} {$seat} {$level} {$code} would have ".count($elected)." elected candidates: {$list}");
                }
            }
        }
    }

    /**
     * A party has at most one candidate for a seat once it has chosen (declared candidates may be
     * several). Looks within the file, which holds an election's whole list.
     *
     * @param  list<array<string,mixed>>  $prepared
     */
    private function checkOnePerParty(array $prepared, ImportReport $report): void
    {
        $chosen = [];
        foreach ($prepared as $p) {
            $a = $p['attributes'];
            if ($p['nominated_seat'] || $a['party_id'] === null || ! NominationStatus::from($a['status'])->isPartysChoice()) {
                continue;
            }
            $key = "{$p['group']}|{$a['party_id']}";
            if (isset($chosen[$key])) {
                $report->error($p['line'], "party_abbrev: this party already has a candidate for the seat on line {$chosen[$key]}");
            }
            $chosen[$key] ??= $p['line'];
        }
    }

    /** @param  list<array<string,mixed>>  $prepared */
    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = Nomination::query()->get()->keyBy(
            fn (Nomination $n) => self::key($n->election_year, $n->seat, $n->unit_level, $n->unit_code, $n->candidate_name),
        );

        foreach ($prepared as $p) {
            $this->upsert(Nomination::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $years = array_unique(array_map(fn (array $p) => $p['attributes']['election_year'], $prepared));
        $this->removeMissing($existing->whereIn('election_year', $years), $prepared, $report, $batchId, $dryRun);
    }

    public static function key(int $year, string $seat, string $level, int $code, string $name): string
    {
        return implode('|', [$year, $seat, $level, $code, mb_strtolower($name)]);
    }
}
