<?php

use App\Models\OfficeHolder;
use Database\Seeders\UnitsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;

// All people and parties here are fictional sample data, except in the last test, which reads the
// real holder files and names nobody.

uses(RefreshDatabase::class);

const REASON_HEADER = 'seat,unit_level,unit_code,unit_name_in_source,holder_name,party_abbrev,party_name_in_source,basis,started_on,ended_on,confidence,source_url,notes,vacancy_source_url,end_reason';
const REASON_SOURCE = 'https://example.org/news/the-seat-is-vacant';

/** @return array{0:int,1:string} exit code and output */
function importWithReasons(string $rows, string $header = REASON_HEADER): array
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

/** One MP term in constituency 17, with whatever the file says about its end. */
function mpTerm(string $ended, string $source = '', string $reason = '', string $seat = 'mp,constituency,17,Magarini', string $basis = 'elected'): string
{
    return "{$seat},Sample Holder Ended,SPA,Sample Party A,{$basis},2022-08-09,{$ended},high,https://example.org/gazette/2022/9950,,{$source},{$reason}";
}

beforeEach(function () {
    $this->seed(UnitsSeeder::class);
    Artisan::call('data:import', [
        'kind' => 'parties',
        'file' => base_path('tests/Fixtures/import/parties.csv'),
        '--colours' => base_path('tests/Fixtures/import/party_colours.csv'),
    ]);
});

test('a file may say why a term ended, with the report that says so', function () {
    [$code, $out] = importWithReasons(mpTerm('2024-05-31', REASON_SOURCE, 'court'));

    expect($code)->toBe(0, $out)
        ->and(OfficeHolder::sole()->end_reason)->toBe('court');

    expect($this->getJson('/data/seats.json')->assertOk()->json('ended'))->toBe([[
        'seat' => 'mp', 'level' => 'constituency', 'code' => 17, 'name' => 'Sample Holder Ended', 'party' => 'SPA',
        'ended_on' => '2024-05-31', 'source_url' => 'https://example.org/gazette/2022/9950',
        'reason' => 'court', 'notice' => REASON_SOURCE,
    ]]);
});

test('a term may end with no reason given', function () {
    [$code, $out] = importWithReasons(mpTerm('2024-05-31', REASON_SOURCE));

    expect($code)->toBe(0, $out)
        ->and(OfficeHolder::sole()->end_reason)->toBeNull()
        ->and($this->getJson('/data/seats.json')->json('ended.0.reason'))->toBeNull();
});

test('refuses a reason that is unknown, has no ended term, has no source or is for a party-list seat', function (string $row, string $why) {
    [$code, $out] = importWithReasons($row);

    expect($code)->toBe(1)
        ->and($out)->toContain($why)
        ->and(OfficeHolder::count())->toBe(0);
})->with([
    'unknown word' => [mpTerm('2024-05-31', REASON_SOURCE, 'sacked'), "end_reason: 'sacked' is not one of died, cabinet, other_seat, resigned, court, removed"],
    'still in office' => [mpTerm('', '', 'died'), 'end_reason: set ended_on first'],
    'no source' => [mpTerm('2024-05-31', '', 'died'), 'end_reason: give the report that says so in vacancy_source_url'],
    'party-list seat' => [mpTerm('2024-05-31', '', 'cabinet', 'nominated_mp,national,0,', 'nominated'), 'end_reason: is recorded for elected seats only'],
]);

test('the real files give a reason only with a source, and say which court-ordered seat that was', function () {
    foreach (['parties.csv', 'holders/national_assembly.csv', 'holders/county_seats.csv', 'holders/mca.csv'] as $i => $file) {
        expect(Artisan::call('data:import', ['kind' => $i ? 'holders' : 'parties', 'file' => base_path("data/sources/{$file}")]))->toBe(0, Artisan::output());
    }

    $withReason = OfficeHolder::query()->whereNotNull('end_reason')->get();
    expect($withReason->count())->toBeGreaterThanOrEqual(16)
        ->and($withReason->whereNull('vacancy_source_url')->count())->toBe(0)
        ->and($withReason->whereNull('ended_on')->count())->toBe(0)
        // Magarini, where the Supreme Court upheld the annulment of the 2022 election.
        ->and($withReason->where('end_reason', 'court')->map(fn ($h) => "{$h->seat} {$h->unit_code}")->values()->all())->toBe(['mp 17']);
});
