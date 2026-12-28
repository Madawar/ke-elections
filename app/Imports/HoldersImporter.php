<?php

namespace App\Imports;

use App\Enums\Seat;
use App\Models\OfficeHolder;

/**
 * Office holders (terms of office). Natural key: seat + unit + holder_name + started_on.
 */
class HoldersImporter extends Importer
{
    /** succession = a deputy governor taking over the seat (Constitution Art. 182); governors only. */
    public const BASES = ['elected', 'by_election', 'succession', 'nominated'];

    public const CONFIDENCE = ['high', 'medium', 'low'];

    /**
     * Most current nominated holders a chamber can have: 12 nominated MPs (Constitution
     * Art. 97(1)(c)); 20 nominated Senators, 16 women + 2 youth + 2 PWD (Art. 98(1)(b)-(d)).
     * nominated_mca depends on each county assembly's gender and special-interest top-up,
     * which we don't know yet, so it has no cap.
     */
    public const NOMINATED_CAPS = ['nominated_mp' => 12, 'nominated_senator' => 20];

    /**
     * Why a term ended before the next general election: the holder died, joined the Cabinet, won
     * another seat, resigned or was removed from office, or a court cancelled the election.
     */
    public const END_REASONS = ['died', 'cabinet', 'other_seat', 'resigned', 'court', 'removed'];

    public function kind(): string
    {
        return 'holders';
    }

    public function requiredHeaders(): array
    {
        return ['seat', 'unit_level', 'unit_code', 'unit_name_in_source', 'holder_name', 'party_abbrev',
            'party_name_in_source', 'basis', 'started_on', 'ended_on', 'confidence', 'source_url', 'notes'];
    }

    /**
     * Only for a term that ended early: when the by-election is, the notice of the vacancy or the
     * report of how the term ended, and why it ended.
     */
    public function optionalHeaders(): array
    {
        return ['by_election_on', 'vacancy_source_url', 'end_reason'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];
        $seen = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);
            $key = null;

            $seat = $this->checkSeat($line, $row['seat'], $report);
            if ($seat === Seat::President) {
                $report->error($line, 'seat: the President is not recorded as an office holder');
            }
            $unit = $this->checkUnit($line, $seat, $row['unit_level'], $row['unit_code'], $row['unit_name_in_source'], $report);

            $name = $this->clean($row['holder_name']);
            if ($name === '') {
                $report->error($line, 'holder_name: is required');
            }

            [$partyOk, $partyId] = $this->checkParty($line, $row['party_abbrev'], $report);
            if ($partyOk && $partyId === null && $seat?->isNominated()) {
                $report->error($line, "party_abbrev: seat {$seat->value} is a party-list seat; it cannot be held by an independent (IND)");
            }

            $basis = strtolower($row['basis']);
            if (! in_array($basis, self::BASES, true)) {
                $report->error($line, "basis: '{$row['basis']}' is not one of ".implode(', ', self::BASES));
            } elseif ($seat !== null && $seat->isNominated() !== ($basis === 'nominated')) {
                $report->error($line, $seat->isNominated()
                    ? "basis: seat {$seat->value} must have basis nominated"
                    : "basis: seat {$seat->value} is elected (elected, by_election or succession), not nominated");
            } elseif ($basis === 'succession' && $seat !== Seat::Governor) {
                $report->error($line, "basis: succession applies only to governors, not {$seat?->value}");
            }

            $startedOn = $this->checkDate($line, $row['started_on'], $report, 'started_on', true);
            $endedOn = $this->checkDate($line, $row['ended_on'], $report, 'ended_on', false);
            if ($startedOn !== null && $endedOn !== null && $endedOn < $startedOn) {
                $report->error($line, "ended_on: {$endedOn} is before started_on {$startedOn}");
            }

            $confidence = strtolower($row['confidence']);
            if (! in_array($confidence, self::CONFIDENCE, true)) {
                $report->error($line, "confidence: '{$row['confidence']}' is not one of ".implode(', ', self::CONFIDENCE));
            }

            $sourceUrl = $this->checkUrl($line, $row['source_url'], $report);
            [$byElectionOn, $vacancyUrl] = $this->checkVacancy($line, $row, $seat, $endedOn, $report);
            $endReason = $this->checkEndReason($line, $row, $seat, $report);

            if ($seat !== null && $unit !== null && $name !== '' && $startedOn !== null) {
                $key = self::key($seat->value, $unit[0], $unit[1], $name, $startedOn);
                if (isset($seen[$key])) {
                    $report->error($line, "duplicate of line {$seen[$key]} (same seat, unit, holder_name and started_on)");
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
                'group' => "{$seat->value}|{$unit[0]}|{$unit[1]}",
                'attributes' => [
                    'seat' => $seat->value,
                    'unit_level' => $unit[0],
                    'unit_code' => $unit[1],
                    'holder_name' => $name,
                    'party_id' => $partyId,
                    'basis' => $basis,
                    'started_on' => $startedOn,
                    'ended_on' => $endedOn,
                    'end_reason' => $endReason,
                    'by_election_on' => $byElectionOn,
                    'confidence' => $confidence,
                    'source_url' => $sourceUrl,
                    'vacancy_source_url' => $vacancyUrl,
                    'notes' => $this->nullable($row['notes']),
                ],
            ];
        }

        $this->checkOneCurrentHolder($prepared, $report);
        $this->checkNominatedCaps($prepared, $report);

        return $prepared;
    }

    /**
     * Why the term ended early: one of END_REASONS, for an elected seat whose term has ended, with
     * the report that says so. Empty when no report gives the reason.
     *
     * @param  array<string,string>  $row
     */
    private function checkEndReason(int $line, array $row, ?Seat $seat, ImportReport $report): ?string
    {
        $reason = strtolower($row['end_reason'] ?? '');
        if ($reason === '') {
            return null;
        }
        if (! in_array($reason, self::END_REASONS, true)) {
            $report->error($line, "end_reason: '{$row['end_reason']}' is not one of ".implode(', ', self::END_REASONS));
        } elseif ($seat?->isNominated()) {
            $report->error($line, 'end_reason: is recorded for elected seats only');
        } elseif ($row['ended_on'] === '') {
            $report->error($line, 'end_reason: set ended_on first; the term has not ended');
        } elseif (($row['vacancy_source_url'] ?? '') === '') {
            $report->error($line, 'end_reason: give the report that says so in vacancy_source_url');
        }

        return $reason;
    }

    /**
     * The two optional columns: a by-election needs a seat that is voted for, a term that has ended,
     * a later date, and the notice that sets it.
     *
     * @param  array<string,string>  $row
     * @return array{0:string|null,1:string|null}
     */
    private function checkVacancy(int $line, array $row, ?Seat $seat, ?string $endedOn, ImportReport $report): array
    {
        $date = $row['by_election_on'] ?? '';
        $url = $row['vacancy_source_url'] ?? '';

        foreach (['by_election_on' => $date, 'vacancy_source_url' => $url] as $field => $value) {
            if ($value === '') {
                continue;
            }
            if ($row['ended_on'] === '') {
                $report->error($line, "{$field}: set ended_on first; the seat is not vacant while somebody holds it");
            } elseif ($seat?->isNominated()) {
                $report->error($line, "{$field}: seat {$seat->value} is filled from the party list, not by an election");
            }
        }

        $byElectionOn = $this->checkDate($line, $date, $report, 'by_election_on', false);
        if ($byElectionOn !== null && $endedOn !== null && $byElectionOn <= $endedOn) {
            $report->error($line, "by_election_on: {$byElectionOn} is not after ended_on {$endedOn}");
        }

        return [$byElectionOn, $url === '' && $date === '' ? null : $this->checkUrl($line, $url, $report, 'vacancy_source_url')];
    }

    /**
     * At most NOMINATED_CAPS current holders per capped nominated seat, counting the
     * records already in the database (a row in this file replaces its database record).
     *
     * @param  list<array<string,mixed>>  $prepared
     */
    private function checkNominatedCaps(array $prepared, ImportReport $report): void
    {
        foreach (self::NOMINATED_CAPS as $seat => $cap) {
            /** @var array<string, int|null> $current natural key => file line (null = already imported) */
            $current = [];

            OfficeHolder::query()->where('seat', $seat)->whereNull('ended_on')->each(function (OfficeHolder $h) use (&$current) {
                $current[self::key($h->seat, $h->unit_level, $h->unit_code, $h->holder_name, $h->started_on->format('Y-m-d'))] = null;
            });

            foreach ($prepared as $p) {
                if ($p['attributes']['seat'] !== $seat) {
                    continue;
                }
                if ($p['attributes']['ended_on'] === null) {
                    $current[$p['key']] = $p['line'];
                } else {
                    unset($current[$p['key']]); // this file ends a term that is current in the database
                }
            }

            $lines = array_values(array_filter($current, fn ($line) => $line !== null));
            if (count($current) <= $cap || $lines === []) {
                continue;
            }

            $inDb = count($current) - count($lines);
            $report->error($lines[0], "{$seat} would have ".count($current)." current holders, at most {$cap} allowed (lines "
                .implode(', ', $lines).($inDb > 0 ? " plus {$inDb} already imported" : '')
                .'). Set ended_on on the earlier term(s).');
        }
    }

    /**
     * At most one current (ended_on empty) holder per elected seat + unit, counting the
     * records already in the database that this file does not touch. A seat left with none is
     * vacant, which the app says: a warning when the file gives no notice of it.
     *
     * @param  list<array<string,mixed>>  $prepared
     */
    private function checkOneCurrentHolder(array $prepared, ImportReport $report): void
    {
        $nominated = array_map(fn (Seat $s) => $s->value, array_filter(Seat::cases(), fn (Seat $s) => $s->isNominated()));

        /** @var array<string, array<string, array{line:int|null, name:string, started_on:string, current:bool, notice:string|null}>> $groups */
        $groups = [];

        OfficeHolder::query()->whereNotIn('seat', $nominated)->each(function (OfficeHolder $h) use (&$groups) {
            $started = $h->started_on->format('Y-m-d');
            $groups["{$h->seat}|{$h->unit_level}|{$h->unit_code}"][self::key($h->seat, $h->unit_level, $h->unit_code, $h->holder_name, $started)] = [
                'line' => null, 'name' => $h->holder_name, 'started_on' => $started,
                'current' => $h->ended_on === null, 'notice' => $h->vacancy_source_url,
            ];
        });

        foreach ($prepared as $p) {
            if (in_array($p['attributes']['seat'], $nominated, true)) {
                continue;
            }
            $groups[$p['group']][$p['key']] = [
                'line' => $p['line'],
                'name' => $p['attributes']['holder_name'],
                'started_on' => $p['attributes']['started_on'],
                'current' => $p['attributes']['ended_on'] === null,
                'notice' => $p['attributes']['vacancy_source_url'],
            ];
        }

        foreach ($groups as $group => $holders) {
            $current = array_filter($holders, fn ($h) => $h['current']);
            [$seat, $level, $code] = explode('|', $group);

            if ($current === []) {
                $last = array_reduce($holders, fn ($a, $h) => $a === null || $h['started_on'] > $a['started_on'] ? $h : $a);
                if ($last['line'] !== null && $last['notice'] === null) {
                    $report->warning($last['line'], "vacancy_source_url: {$seat} {$level} {$code} is left vacant, and no notice of the vacancy is given");
                }

                continue;
            }
            if (count($current) < 2) {
                continue;
            }

            $list = implode('; ', array_map(
                fn ($h) => "{$h['name']} (".($h['line'] ? "line {$h['line']}" : 'already imported').", started {$h['started_on']})",
                $current,
            ));

            foreach ($current as $h) {
                if ($h['line'] !== null) {
                    $report->error($h['line'], "{$seat} {$level} {$code} would have ".count($current)
                        ." current holders: {$list}. Set ended_on on the earlier term(s).");
                }
            }
        }
    }

    /** @param  list<array<string,mixed>>  $prepared */
    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = OfficeHolder::query()->get()->keyBy(
            fn (OfficeHolder $h) => self::key($h->seat, $h->unit_level, $h->unit_code, $h->holder_name, $h->started_on->format('Y-m-d')),
        );

        foreach ($prepared as $p) {
            $this->upsert(OfficeHolder::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
    }

    public static function key(string $seat, string $level, int $code, string $name, string $startedOn): string
    {
        return implode('|', [$seat, $level, $code, mb_strtolower($name), $startedOn]);
    }
}
