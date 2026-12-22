<?php

use App\Models\Audit;
use App\Models\CensusCounty;
use App\Models\ImportBatch;
use App\Models\RegisteredVoters;
use Database\Seeders\UnitsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;

// The real, sourced files in data/sources/stats/ (KNBS 2019 census, IEBC 2022 and December 2026
// registers): they are small, and the checks below are about those exact published figures.

uses(RefreshDatabase::class);

const CENSUS_CSV = 'data/sources/stats/census_2019_county.csv';
const VOTERS_CSV = 'data/sources/stats/registered_voters_2022_ward.csv';
const VOTERS_2026_CSV = 'data/sources/stats/registered_voters_2026_ward.csv';

/** @return array{0:int,1:string} */
function importStats(string $kind, string $file, array $options = []): array
{
    $code = Artisan::call('data:import', ['kind' => $kind, 'file' => $file] + $options);

    return [$code, Artisan::output()];
}

/**
 * Import a copy of a real file after changing it.
 *
 * @param  callable(list<string>): list<string>  $edit  gets and returns the lines (header first)
 * @return array{0:int,1:string}
 */
function importEdited(string $kind, string $file, callable $edit): array
{
    $lines = explode("\n", rtrim((string) file_get_contents(base_path($file)), "\n"));
    $path = tempnam(sys_get_temp_dir(), $kind).'.csv';
    file_put_contents($path, implode("\n", $edit($lines))."\n");

    try {
        return importStats($kind, $path);
    } finally {
        @unlink($path);
    }
}

/** Replace one column of one line (1 = header) of a CSV whose quoted fields come last. */
function setColumn(array $lines, int $line, string $column, string $value): array
{
    $header = str_getcsv($lines[0]);
    $row = str_getcsv($lines[$line - 1]);
    $row[array_search($column, $header, true)] = $value;
    $lines[$line - 1] = implode(',', array_map(fn ($v) => str_contains($v, ',') ? '"'.$v.'"' : $v, $row));

    return $lines;
}

beforeEach(function () {
    $this->seed(UnitsSeeder::class);
});

describe('census import', function () {
    test('imports the KNBS 2019 county table, all rows or none, with audits', function () {
        [$code, $out] = importStats('census', CENSUS_CSV);

        expect($code)->toBe(0)
            ->and($out)->toContain('47 created')
            ->and(CensusCounty::count())->toBe(47)
            ->and((int) CensusCounty::sum('population'))->toBe(47_564_296)
            ->and(ImportBatch::where('kind', 'census')->count())->toBe(1)
            ->and(Audit::where('auditable_type', 'census_county')->count())->toBe(47);

        $nairobi = CensusCounty::where('county_code', 47)->first();
        expect($nairobi->population)->toBe(4_397_073)
            ->and($nairobi->households)->toBe(1_506_888)
            ->and($nairobi->average_household_size)->toBe('2.9')
            ->and($nairobi->land_area_sq_km)->toBe('703.9')
            ->and($nairobi->density_per_sq_km)->toBe(6_247)
            ->and($nairobi->census_date->format('Y-m-d'))->toBe('2019-08-24');

        [$code, $out] = importStats('census', CENSUS_CSV);
        expect($code)->toBe(0)->and($out)->toContain('47 unchanged');
    });

    test('rejects figures that do not add up', function () {
        [$code, $out] = importEdited('census', CENSUS_CSV, fn ($l) => setColumn($l, 2, 'male', '610258'));
        expect($code)->toBe(1)
            ->and($out)->toContain('Line 2: male + female + intersex is 1208334, not the population 1208333')
            ->and(CensusCounty::count())->toBe(0);

        [$code, $out] = importEdited('census', CENSUS_CSV, fn ($l) => setColumn($l, 3, 'density_per_sq_km', '150'));
        expect($code)->toBe(1)->and($out)->toContain('Line 3: density_per_sq_km 150 does not match');
    });

    test('needs every county, once, with plain numbers and a source', function () {
        [$code, $out] = importEdited('census', CENSUS_CSV, fn ($l) => array_slice($l, 0, 47));
        expect($code)->toBe(1)->and($out)->toContain('missing county code(s) 47');

        [$code, $out] = importEdited('census', CENSUS_CSV, fn ($l) => [...$l, $l[1]]);
        expect($code)->toBe(1)->and($out)->toContain('county_code: 1 is already on line 2');

        [$code, $out] = importEdited('census', CENSUS_CSV, fn ($l) => setColumn($l, 2, 'population', '1,208,333'));
        expect($code)->toBe(1)->and($out)->toContain("population: '1,208,333' is not a whole number");

        [$code, $out] = importEdited('census', CENSUS_CSV, fn ($l) => setColumn($l, 2, 'source_url', ''));
        expect($code)->toBe(1)->and($out)->toContain('source_url: is required');

        expect(CensusCounty::count())->toBe(0);
    });

    test('warns when a county name does not look like the code, and joins on the code', function () {
        [$code, $out] = importEdited('census', CENSUS_CSV, fn ($l) => setColumn($l, 2, 'county_name', 'Turkana'));
        expect($code)->toBe(0)
            ->and($out)->toContain("WARNING: unit_name_in_source 'Turkana' does not look like county 1 (Mombasa)")
            ->and(CensusCounty::where('county_code', 1)->value('population'))->toBe(1_208_333);
    });
});

describe('registered voters import', function () {
    test('imports the IEBC 2022 register for all 1,450 wards', function () {
        [$code, $out] = importStats('voters', VOTERS_CSV);

        expect($code)->toBe(0)
            ->and($out)->toContain('1450 created')
            ->and(RegisteredVoters::count())->toBe(1450)
            ->and((int) RegisteredVoters::sum('registered_voters'))->toBe(22_102_532)
            ->and(RegisteredVoters::where('ward_code', 1)->value('registered_voters'))->toBe(17_817);
    });

    test('needs every ward, since the totals are sums of wards', function () {
        [$code, $out] = importEdited('voters', VOTERS_CSV, fn ($l) => array_slice($l, 0, 1450));
        expect($code)->toBe(1)
            ->and($out)->toContain('every ward must be in the file (totals are sums of wards); 1 missing, first 1450')
            ->and(RegisteredVoters::count())->toBe(0);

        [$code, $out] = importEdited('voters', VOTERS_CSV, fn ($l) => setColumn($l, 2, 'ward_code', '1451'));
        expect($code)->toBe(1)->and($out)->toContain('unit_code: ward 1451 is not an IEBC unit code');

        [$code, $out] = importEdited('voters', VOTERS_CSV, fn ($l) => setColumn($l, 2, 'as_of', '2027-01-01'));
        expect($code)->toBe(1)->and($out)->toContain('as_of: one file holds one register');
    });

    test('imports the December 2026 register beside 2022, by sex and age band', function () {
        importStats('voters', VOTERS_CSV);
        [$code, $out] = importStats('voters', VOTERS_2026_CSV);

        // IEBC's own totals for the wards: 25,442,749 less the diaspora (9,943) and prisons (6,831).
        expect($code)->toBe(0)
            ->and($out)->toContain('1450 created')
            ->and(RegisteredVoters::count())->toBe(2900)
            ->and((int) RegisteredVoters::whereDate('as_of', '2026-12-08')->sum('registered_voters'))->toBe(25_425_975);

        $portReitz = RegisteredVoters::where('ward_code', 1)->whereDate('as_of', '2026-12-08')->first();
        expect($portReitz->registered_voters)->toBe(19_263)
            ->and($portReitz->female_18_35)->toBe(3_672)
            ->and($portReitz->others_36_plus)->toBe(0)
            ->and(RegisteredVoters::where('ward_code', 1)->whereDate('as_of', '2022-06-23')->value('male_18_35'))->toBeNull();

        [, $out] = importStats('voters', VOTERS_2026_CSV);
        expect($out)->toContain('1450 unchanged');
    });

    test('rejects sex and age groups that do not add up, or that are only partly there', function () {
        [$code, $out] = importEdited('voters', VOTERS_2026_CSV, fn ($l) => setColumn($l, 2, 'female_18_35', '3673'));
        expect($code)->toBe(1)
            ->and($out)->toContain('Line 2: the sex and age groups add up to 19264, not registered_voters 19263');

        [$code, $out] = importEdited('voters', VOTERS_2026_CSV, fn ($l) => [str_replace('others_36_plus', 'other', $l[0]), ...array_slice($l, 1)]);
        expect($code)->toBe(1)
            ->and($out)->toContain('come together or not at all; missing: others_36_plus')
            ->and(RegisteredVoters::count())->toBe(0);
    });
});

describe('stats endpoint', function () {
    test('is null for data not imported yet, and public and cacheable', function () {
        $response = $this->get('/data/stats.json')->assertOk()
            ->assertJsonPath('census', null)
            ->assertJsonPath('voters', null);

        expect($response->headers->get('Cache-Control'))->toContain('public')
            ->and($response->headers->get('ETag'))->not->toBeNull()
            ->and($response->headers->get('Set-Cookie'))->toBeNull();
    });

    test('serves the census by county and voters by ward, summed up to Kenya', function () {
        importStats('census', CENSUS_CSV);
        importStats('voters', VOTERS_CSV);

        $json = $this->getJson('/data/stats.json')->assertOk()->json();

        expect($json['census']['census_date'])->toBe('2019-08-24')
            ->and($json['census']['source_url'])->toStartWith('https://www.knbs.or.ke/')
            ->and($json['census']['counties'])->toHaveCount(47)
            ->and($json['census']['counties']['47']['population'])->toBe(4_397_073)
            ->and($json['census']['kenya'])->toBe(['population' => 47_564_296, 'households' => 12_143_913]);

        // Totals IEBC printed in its per-county and per-constituency tables.
        expect($json['voters']['as_of'])->toBe('2022-06-23')
            ->and($json['voters']['wards'])->toHaveCount(1450)
            ->and($json['voters']['constituencies'])->toHaveCount(290)
            ->and($json['voters']['counties'])->toHaveCount(47)
            ->and($json['voters']['counties']['47'])->toBe(2_415_310)
            ->and($json['voters']['counties']['28'])->toBe(213_884)
            ->and($json['voters']['constituencies']['1'])->toBe(93_561)
            ->and($json['voters']['constituencies']['290'])->toBe(123_163)
            ->and($json['voters']['kenya'])->toBe(22_102_532)
            // One register, with no breakdown: nothing to compare and no groups.
            ->and($json['voters']['groups'])->toBeNull()
            ->and($json['voters']['previous'])->toBeNull();
    });

    test('serves the latest register with its groups, and the one before it', function () {
        importStats('voters', VOTERS_2026_CSV);
        importStats('voters', VOTERS_CSV);

        $voters = $this->getJson('/data/stats.json')->assertOk()->json('voters');

        // The figures IEBC printed for Nairobi City (047) and Mathare (290) on 15 December 2026.
        expect($voters['as_of'])->toBe('2026-12-08')
            ->and($voters['counties']['47'])->toBe(2_690_221)
            ->and($voters['groups']['counties']['47'])->toBe([527_698, 501_462, 308, 910_336, 750_384, 33])
            ->and($voters['groups']['constituencies']['290'])->toBe([27_270, 26_758, 18, 45_450, 36_332, 2])
            ->and($voters['groups']['wards'])->toHaveCount(1450)
            ->and(array_sum($voters['groups']['kenya']))->toBe($voters['kenya'])
            ->and($voters['previous']['as_of'])->toBe('2022-06-23')
            ->and($voters['previous']['counties']['47'])->toBe(2_415_310)
            ->and($voters['previous']['kenya'])->toBe(22_102_532)
            ->and($voters['previous'])->not->toHaveKey('groups');
    });
});
