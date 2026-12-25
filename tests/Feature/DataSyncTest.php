<?php

use App\Console\Commands\DataSync;
use App\Models\CensusCounty;
use App\Models\ImportBatch;
use App\Models\OfficeHolder;
use App\Models\Party;
use App\Models\PartyAlias;
use App\Models\RegisteredVoters;
use App\Models\Unit;
use Illuminate\Console\Events\CommandFinished;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Event;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Input\InputDefinition;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\BufferedOutput;

uses(RefreshDatabase::class);

test('loads every data file once, then only what changed', function () {
    // An empty database, as on a first deploy.
    expect(Artisan::call('data:sync'))->toBe(0);
    expect(Unit::count())->toBe(8 + 47 + 290 + 1450)
        ->and(CensusCounty::count())->toBe(47)
        ->and(RegisteredVoters::count())->toBe(2 * 1450)
        ->and(OfficeHolder::query()->where('seat', 'mca')->whereNull('ended_on')->count())->toBeGreaterThan(1400)
        ->and(ImportBatch::count())->toBe(count(DataSync::FILES));

    // The next deploy, with the same files: nothing is imported, so the "as of" date stays.
    ImportBatch::query()->update(['imported_at' => '2026-11-27 10:00:00']);
    expect(Artisan::call('data:sync'))->toBe(0);
    expect(Artisan::output())->toContain('The data is up to date.');
    expect(ImportBatch::count())->toBe(count(DataSync::FILES));
    $this->getJson('/data/seats.json')->assertJsonPath('as_of', '2026-11-27');

    // A deploy with one changed file: that one is imported.
    ImportBatch::query()->where('kind', 'census')->update(['sha256' => str_repeat('0', 64)]);
    CensusCounty::query()->where('county_code', 47)->update(['population' => 1]);
    expect(Artisan::call('data:sync'))->toBe(0);
    expect(Artisan::output())->toContain('census_2019_county.csv: 0 created, 1 updated, 46 unchanged.')
        ->toContain((count(DataSync::FILES) - 1).' of '.count(DataSync::FILES).' data files had not changed.');
    expect(CensusCounty::query()->where('county_code', 47)->value('population'))->toBe(4397073);

    // A change to the party colours, which are in a file of their own.
    $party = Party::query()->whereNotNull('display_colour')->firstOrFail();
    $colour = $party->display_colour;
    $party->update(['display_colour' => '#000001']);
    expect(Artisan::call('data:sync'))->toBe(0);
    expect(Artisan::output())->toContain('parties.csv: 0 created, 1 updated');
    expect($party->refresh()->display_colour)->toBe($colour);
});

test('stops with the reason when a file cannot be imported', function () {
    // The register's first party is already another party's former name.
    $other = Party::create(['abbrev' => 'ZZZ', 'name' => 'Test party', 'status' => 'registered', 'source_url' => 'https://example.org/']);
    $first = str_getcsv(file(base_path('data/sources/parties.csv'))[1], escape: '')[0];
    PartyAlias::create(['party_id' => $other->id, 'alias' => $first]);

    expect(Artisan::call('data:sync'))->toBe(1);
    expect(Artisan::output())->toContain("'{$first}' is already an alias of ZZZ")
        ->toContain('Nothing in it was imported');
    expect(ImportBatch::count())->toBe(0);
});

describe('after migrate', function () {
    $finished = function (string $command, array $options = [], int $exitCode = 0) {
        $input = new ArrayInput($options, new InputDefinition([
            new InputOption('pretend'),
            new InputOption('database', null, InputOption::VALUE_OPTIONAL),
            new InputOption('path', null, InputOption::VALUE_OPTIONAL | InputOption::VALUE_IS_ARRAY),
        ]));

        return new CommandFinished($command, $input, new BufferedOutput, $exitCode);
    };

    test('the data is synced', function () use ($finished) {
        Artisan::shouldReceive('call')->once()
            ->withArgs(fn (string $name, array $args) => $name === 'data:sync' && $args === ['--isolated' => true])
            ->andReturn(0);
        Event::dispatch($finished('migrate'));
    });

    test('a failed import fails the deploy', function () use ($finished) {
        Artisan::shouldReceive('call')->once()->andReturn(1);
        Event::dispatch($finished('migrate'));
    })->throws(RuntimeException::class, 'could not be imported');

    test('nothing happens for anything else', function () use ($finished) {
        Artisan::shouldReceive('call')->never();
        Event::dispatch($finished('migrate', exitCode: 1));
        Event::dispatch($finished('migrate:rollback'));
        Event::dispatch($finished('migrate:fresh'));
        Event::dispatch($finished('migrate', ['--pretend' => true]));
        Event::dispatch($finished('migrate', ['--path' => ['database/migrations/one.php']]));
        Event::dispatch($finished('migrate', ['--database' => 'other']));
        config(['data.sync_on_migrate' => false]);
        Event::dispatch($finished('migrate'));
    });
});
