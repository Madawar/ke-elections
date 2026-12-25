<?php

namespace App\Console\Commands;

use App\Imports\Importer;
use App\Imports\Importers;
use App\Imports\ImportReport;
use App\Models\ImportBatch;
use Database\Seeders\UnitsSeeder;
use DateTimeInterface;
use Illuminate\Console\Command;
use Illuminate\Contracts\Console\Isolatable;
use RuntimeException;

/**
 * Bring the database in line with the data files in the repository: the units, then every file in
 * FILES that is new or has changed since it was last imported. It runs by itself after
 * `php artisan migrate` (App\Listeners\SyncDataAfterMigrate), so a deploy loads its own data.
 *
 * A file that has not changed is left alone, not imported again: the map's "as of" date for
 * office holders is the date of the last import, and must not move because the app was deployed.
 */
class DataSync extends Command implements Isolatable
{
    /** In import order: holders look their parties up, running mates their candidates. A new data file is added here. */
    public const FILES = [
        ['parties', 'data/sources/parties.csv'],
        ['holders', 'data/sources/holders/national_assembly.csv'],
        ['holders', 'data/sources/holders/county_seats.csv'],
        ['holders', 'data/sources/holders/mca.csv'],
        ['census', 'data/sources/stats/census_2019_county.csv'],
        ['voters', 'data/sources/stats/registered_voters_2022_ward.csv'],
        ['voters', 'data/sources/stats/registered_voters_2026_ward.csv'],
        ['presidential', 'data/sources/elections/presidential_county.csv'],
        ['turnout', 'data/sources/elections/presidential_turnout.csv'],
        ['winners', 'data/sources/elections/past_winners.csv'],
        ['candidate_counts', 'data/sources/elections/candidate_counts.csv'],
        ['alliances', 'data/sources/elections/alliances.csv'],
        ['alliance_members', 'data/sources/elections/alliance_members.csv'],
        ['alliance_events', 'data/sources/elections/alliance_events.csv'],
        ['nominations', 'data/sources/elections/nominations_2027.csv'],
        ['presidential_tickets', 'data/sources/elections/presidential_tickets.csv'],
        ['party_officials', 'data/sources/parties/officials.csv'],
        ['party_disputes', 'data/sources/parties/disputes.csv'],
        ['party_dispute_sides', 'data/sources/parties/dispute_sides.csv'],
        ['party_dispute_steps', 'data/sources/parties/dispute_steps.csv'],
    ];

    protected $signature = 'data:sync';

    protected $description = 'Import the data files in the repository that are new or have changed (runs after every migrate)';

    public function handle(): int
    {
        (new UnitsSeeder)->run();

        $unchanged = 0;
        foreach (self::FILES as [$kind, $file]) {
            $path = base_path($file);
            if (! is_file($path)) {
                $this->error("{$file} is missing. Deploy the data/ folder with the app.");

                return self::FAILURE;
            }

            try {
                if ($this->isCurrent($kind, $file, $path)) {
                    $unchanged++;

                    continue;
                }
                $report = $this->importer($kind)->run($path);
            } catch (RuntimeException $e) {
                $this->error("{$file}: {$e->getMessage()}");

                return self::FAILURE;
            }

            if ($report->hasErrors()) {
                return $this->refused($kind, $file, $report);
            }
            $this->info(sprintf('Imported %s: %d created, %d updated, %d unchanged.',
                $file, $report->created, $report->updated, $report->unchanged));
        }

        $this->info($unchanged === count(self::FILES)
            ? 'The data is up to date.'
            : sprintf('%d of %d data files had not changed.', $unchanged, count(self::FILES)));

        return self::SUCCESS;
    }

    /** A deploy that was killed half way must not keep the next one from loading its data. */
    public function isolationLockExpiresAt(): DateTimeInterface
    {
        return now()->addMinutes(10);
    }

    /** The file is, byte for byte, the one that was imported last. */
    private function isCurrent(string $kind, string $file, string $path): bool
    {
        $last = ImportBatch::query()->where('kind', $kind)->where('file', $file)->latest('id')->value('sha256');
        if ($last !== hash_file('sha256', $path)) {
            return false;
        }
        if ($kind !== 'parties') {
            return true;
        }

        // Party colours come from a second file, which the batch does not record: look for changes.
        $report = $this->importer($kind)->run($path, dryRun: true);

        return ! $report->hasErrors() && $report->created + $report->updated === 0;
    }

    private function importer(string $kind): Importer
    {
        return Importers::for($kind) ?? throw new RuntimeException("Unknown kind '{$kind}'");
    }

    private function refused(string $kind, string $file, ImportReport $report): int
    {
        foreach (array_slice(ImportReport::sorted($report->errors), 0, 10) as $e) {
            $this->line('<error>'.($e['line'] === null ? '' : "Line {$e['line']}: ").$e['message'].'</error>');
        }
        $this->error(sprintf('%d problem(s) found in %s. Nothing in it was imported. For the full list: php artisan data:import %s %s --dry-run',
            count($report->errors), $file, $kind, $file));

        return self::FAILURE;
    }
}
