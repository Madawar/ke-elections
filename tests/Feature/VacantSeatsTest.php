<?php

use App\Enums\Seat;
use App\Models\Audit;
use App\Models\OfficeHolder;
use App\Models\Unit;
use Database\Seeders\UnitsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;

// All people and parties here are fictional sample data, except in the last test, which reads the
// real holder files and names nobody.

uses(RefreshDatabase::class);

const VACANCY_HEADER = 'seat,unit_level,unit_code,unit_name_in_source,holder_name,party_abbrev,party_name_in_source,basis,started_on,ended_on,confidence,source_url,notes,by_election_on,vacancy_source_url';
const VACANCY_NOTICE = 'https://example.org/gazette/2026/18639';

/**
 * Import holder rows written with the two optional columns.
 *
 * @return array{0:int,1:string} exit code and output
 */
function importHolders(string $rows, string $header = VACANCY_HEADER): array
{
    $path = tempnam(sys_get_temp_dir(), 'holders').'.csv';
    file_put_contents($path, $header."\n".$rows."\n");

    try {
        $code = Artisan::call('data:import', ['kind' => 'holders', 'file' => $path]);
    } finally {
        @unlink($path);
    }

    return [$code, Artisan::output()];
}

/** One MCA term in ward 338, ended and with whatever the optional columns say. */
function wardTerm(string $ended, string $byElection = '', string $notice = ''): string
{
    return "mca,ward,338,Migwani,Sample Holder Vacant,SPA,Sample Party A,elected,2022-08-09,{$ended},high,https://example.org/gazette/2022/9956,,{$byElection},{$notice}";
}

beforeEach(function () {
    $this->seed(UnitsSeeder::class);
    Artisan::call('data:import', [
        'kind' => 'parties',
        'file' => base_path('tests/Fixtures/import/parties.csv'),
        '--colours' => base_path('tests/Fixtures/import/party_colours.csv'),
    ]);
});

test('a file may say when the by-election is, and which notice says so', function () {
    [$code, $out] = importHolders(wardTerm('2026-08-06', '2027-01-12', VACANCY_NOTICE));

    $term = OfficeHolder::sole();
    expect($code)->toBe(0, $out)
        ->and($out)->not->toContain('WARNING')
        ->and($term->by_election_on->toDateString())->toBe('2027-01-12')
        ->and($term->vacancy_source_url)->toBe(VACANCY_NOTICE)
        ->and(Audit::where('auditable_type', 'office_holder')->sole()->new)
        ->toMatchArray(['by_election_on' => '2027-01-12', 'vacancy_source_url' => VACANCY_NOTICE]);
});

test('a file without the two columns still imports', function () {
    $code = Artisan::call('data:import', ['kind' => 'holders', 'file' => base_path('tests/Fixtures/import/holders_valid.csv')]);

    expect($code)->toBe(0)
        ->and(OfficeHolder::count())->toBe(11)
        ->and(OfficeHolder::whereNotNull('by_election_on')->orWhereNotNull('vacancy_source_url')->count())->toBe(0);
});

test('refuses a by-election without an ended term, a later date and a notice', function (string $row, string $why) {
    [$code, $out] = importHolders($row);

    expect($code)->toBe(1)
        ->and($out)->toContain('Line 2:')
        ->and($out)->toContain($why)
        ->and(OfficeHolder::count())->toBe(0);
})->with([
    'a sitting holder' => [wardTerm('', '2027-01-12', VACANCY_NOTICE), 'by_election_on: set ended_on first'],
    'a notice for a sitting holder' => [wardTerm('', '', VACANCY_NOTICE), 'vacancy_source_url: set ended_on first'],
    'a date before the seat fell vacant' => [wardTerm('2026-08-06', '2026-08-01', VACANCY_NOTICE), 'by_election_on: 2026-08-01 is not after ended_on 2026-08-06'],
    'not a date' => [wardTerm('2026-08-06', '12 January', VACANCY_NOTICE), "by_election_on: '12 January' is not a valid date"],
    'no notice' => [wardTerm('2026-08-06', '2027-01-12'), 'vacancy_source_url: is required'],
    'a notice that is no address' => [wardTerm('2026-08-06', '2027-01-12', 'GN 18639'), "vacancy_source_url: 'GN 18639' is not an http(s) URL"],
    'a nominated member' => [
        'nominated_mp,national,0,,Sample Nominee,SPA,Sample Party A,nominated,2022-09-08,2026-08-06,high,https://example.org/gazette/2022/10000,,2027-01-12,'.VACANCY_NOTICE,
        'by_election_on: seat nominated_mp is filled from the party list',
    ],
]);

test('warns when a term ends, nobody follows and no notice is given', function () {
    [$code, $out] = importHolders(wardTerm('2026-08-06'));
    expect($code)->toBe(0)->and($out)->toContain('Line 2: WARNING: vacancy_source_url: mca ward 338 is left vacant');

    [$code, $out] = importHolders(implode("\n", [
        wardTerm('2026-08-06'),
        'mca,ward,338,Migwani,Sample Holder Next,SPB,Sample Party B,by_election,2027-01-12,,high,https://example.org/gazette/2027/1,,,',
    ]));
    expect($code)->toBe(0)->and($out)->not->toContain('WARNING');
});

test('a seat whose last term ended is vacant until somebody follows', function () {
    importHolders(implode("\n", [
        'mca,ward,338,Migwani,Sample Holder Earlier,SPB,Sample Party B,elected,2022-08-09,2024-02-01,high,https://example.org/gazette/2022/9956,,2024-05-01,https://example.org/gazette/2024/1',
        'mca,ward,338,Migwani,Sample Holder Vacant,SPA,Sample Party A,by_election,2024-05-01,2026-08-06,high,https://example.org/gazette/2024/2,,2027-01-12,'.VACANCY_NOTICE,
        'mca,ward,339,Kiomo/Kyethani,Sample Holder Sitting,SPA,Sample Party A,elected,2022-08-09,,high,https://example.org/gazette/2022/9956,,,',
        'nominated_mp,national,0,,Sample Nominee,SPA,Sample Party A,nominated,2022-09-08,2025-01-01,high,https://example.org/gazette/2022/10000,,,',
    ]));

    $json = $this->getJson('/data/seats.json')->assertOk()->json();
    expect($json['vacancies'])->toBe([[
        'seat' => 'mca',
        'level' => 'ward',
        'code' => 338,
        'since' => '2026-08-06',
        'by_election_on' => '2027-01-12',
        'source_url' => VACANCY_NOTICE,
    ]])
        // An empty seat is nobody's: not the last party's, and not an independent's.
        ->and($json['totals']['mca'])->toBe(['SPA' => 1])
        ->and(collect($json['holders'])->pluck('code')->all())->toBe([339])
        ->and($json['data_as_of'])->toBe('2026-08-06')
        // Every elected term that ended, with who held it and for which party, oldest first. A
        // nominated member's is not one: nobody voted for that seat.
        ->and($json['ended'])->toBe([
            [
                'seat' => 'mca',
                'level' => 'ward',
                'code' => 338,
                'name' => 'Sample Holder Earlier',
                'party' => 'SPB',
                'ended_on' => '2024-02-01',
                'source_url' => 'https://example.org/gazette/2022/9956',
                'reason' => null,
                'notice' => 'https://example.org/gazette/2024/1',
            ],
            [
                'seat' => 'mca',
                'level' => 'ward',
                'code' => 338,
                'name' => 'Sample Holder Vacant',
                'party' => 'SPA',
                'ended_on' => '2026-08-06',
                'source_url' => 'https://example.org/gazette/2024/2',
                'reason' => null,
                'notice' => 'https://example.org/gazette/2026/18639',
            ],
        ]);

    // The by-election's winner is imported: the seat is no longer vacant.
    importHolders('mca,ward,338,Migwani,Sample Holder Next,SPB,Sample Party B,by_election,2027-01-14,,high,https://example.org/gazette/2027/1,,,');
    $json = $this->getJson('/data/seats.json')->json();
    expect($json['vacancies'])->toBe([])
        ->and($json['totals']['mca'])->toEqual(['SPA' => 1, 'SPB' => 1]);
});

test('says there are no vacancies when the data has none', function () {
    $this->getJson('/data/seats.json')->assertOk()->assertJsonPath('vacancies', [])->assertJsonPath('ended', []);
});

test('the real files account for every elected seat: somebody holds it, or it is vacant with a notice', function () {
    foreach ([['parties', 'parties.csv'], ['holders', 'holders/national_assembly.csv'], ['holders', 'holders/county_seats.csv'], ['holders', 'holders/mca.csv']] as [$kind, $file]) {
        expect(Artisan::call('data:import', ['kind' => $kind, 'file' => base_path("data/sources/{$file}")]))->toBe(0, Artisan::output());
    }

    $json = $this->getJson('/data/seats.json')->json();
    foreach ([Seat::Governor, Seat::Senator, Seat::WomanRep, Seat::Mp, Seat::Mca] as $seat) {
        $held = collect($json['holders'])->where('seat', $seat->value)->pluck('code');
        $vacant = collect($json['vacancies'])->where('seat', $seat->value)->pluck('code');
        expect($held->concat($vacant)->sort()->values()->all())
            ->toBe(Unit::query()->where('level', $seat->level())->orderBy('code')->pluck('code')->all());
    }
    expect(collect($json['vacancies'])->whereNull('source_url')->all())->toBe([]);
});
