<?php

namespace App\Imports;

use App\Models\PresidentialVotes;

/**
 * Presidential votes per candidate per county. Natural key: election_date + county_code +
 * candidate. county_code is 1–47, 0 (abroad) or "all" (the national total as declared). Every
 * candidate of an election has a row for the same counties, so a share is never worked out from
 * part of a county's votes, and a declared total. A county with no votes published has no rows.
 */
class PresidentialImporter extends Importer
{
    use ReplacesAll;

    public const COUNTIES = 47;

    public function kind(): string
    {
        return 'presidential';
    }

    public function requiredHeaders(): array
    {
        return ['election_date', 'county_code', 'county_name_in_source', 'candidate', 'party_abbrev',
            'party_name_in_source', 'votes', 'source_url', 'source_ref'];
    }

    protected function prepare(CsvFile $csv, ImportReport $report): array
    {
        $prepared = [];
        $seen = [];
        $parties = [];

        foreach ($csv->rows as $line => $row) {
            $errorsBefore = count($report->errors);

            $date = $this->checkDate($line, $row['election_date'], $report, 'election_date', true);
            $code = $this->checkCounty($line, $row['county_code'], $row['county_name_in_source'], $report);
            $votes = $this->checkCount($line, $row['votes'], $report, 'votes');
            $candidate = $this->checkText($line, $row['candidate'], $report, 'candidate');
            $abbrev = $this->checkText($line, $row['party_abbrev'], $report, 'party_abbrev');
            $party = $this->checkText($line, $row['party_name_in_source'], $report, 'party_name_in_source');
            $ref = $this->checkText($line, $row['source_ref'], $report, 'source_ref');
            $url = $this->checkUrl($line, $row['source_url'], $report);

            if (count($report->errors) > $errorsBefore) {
                continue;
            }

            $of = "{$date}|{$candidate}";
            if (isset($seen[$of][$code])) {
                $report->error($line, "duplicate of line {$seen[$of][$code]} (same election_date, county_code and candidate)");

                continue;
            }
            $seen[$of][$code] = $line;
            if (($parties[$of] ??= $abbrev) !== $abbrev) {
                $report->error($line, "party_abbrev: {$candidate} stands for {$parties[$of]} on other lines of this election, {$abbrev} here");
            }

            $prepared[] = ['key' => "{$of}|{$code}", 'attributes' => [
                'election_date' => $date,
                'county_code' => $code,
                'candidate' => $candidate,
                'party_abbrev' => $abbrev,
                'party_name' => $party,
                'votes' => $votes,
                'source_url' => $url,
                'source_ref' => $ref,
            ]];
        }

        $areas = [];
        foreach ($seen as $of => $codes) {
            $areas[explode('|', $of, 2)[0]][] = array_keys($codes);
        }
        foreach ($areas as $date => $lists) {
            $areas[$date] = array_unique(array_merge([PresidentialVotes::DECLARED], ...$lists));
            $missing = array_diff(range(1, self::COUNTIES), $areas[$date]);
            if ($missing !== []) {
                $report->warning(null, "{$date}: no votes for county code(s) ".implode(', ', $missing));
            }
        }
        foreach ($seen as $of => $codes) {
            [$date, $candidate] = explode('|', $of, 2);
            $missing = array_diff($areas[$date], array_keys($codes));
            if ($missing !== []) {
                $report->error(null, "{$date}: {$candidate} has no row for county_code ".implode(', ', array_map(
                    fn (int $code) => $code === PresidentialVotes::DECLARED ? 'all' : $code, $missing)));
            }
        }

        return $prepared;
    }

    protected function persist(array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        $existing = PresidentialVotes::query()->get()->keyBy(
            fn (PresidentialVotes $v) => "{$v->election_date->format('Y-m-d')}|{$v->candidate}|{$v->county_code}",
        );
        foreach ($prepared as $p) {
            $this->upsert(PresidentialVotes::class, $existing->get($p['key']), $p['attributes'], $report, $batchId, $dryRun);
        }
        $this->removeMissing($existing, $prepared, $report, $batchId, $dryRun);
    }
}
