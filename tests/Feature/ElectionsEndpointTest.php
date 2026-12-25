<?php

use App\Models\OfficeHolder;
use App\Models\PresidentialVotes;
use Database\Seeders\UnitsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;

// The real files in data/sources/elections/, against the totals IEBC declared.

uses(RefreshDatabase::class);

/** @return array{0:int,1:string} */
function importElections(string $kind, string $file): array
{
    $code = Artisan::call('data:import', ['kind' => $kind, 'file' => $file]);

    return [$code, Artisan::output()];
}

/** @param  list<string>  $lines */
function importLines(string $kind, array $lines): array
{
    $path = tempnam(sys_get_temp_dir(), $kind).'.csv';
    file_put_contents($path, implode("\n", $lines)."\n");

    try {
        return importElections($kind, $path);
    } finally {
        @unlink($path);
    }
}

beforeEach(function () {
    $this->seed(UnitsSeeder::class);
});

test('with nothing imported the endpoint is empty lists, not an error', function () {
    $this->getJson('/data/elections.json')->assertOk()
        ->assertExactJson(['presidential' => [], 'winners' => [], 'contests' => [], 'alliances' => [], 'events' => []]);
});

test('every presidential election carries IEBC’s declared totals and every candidate', function () {
    [$code, $out] = importElections('presidential', 'data/sources/elections/presidential_county.csv');
    expect($code)->toBe(0, $out)
        // IEBC prints no votes for these two in the repeat election.
        ->and($out)->toContain('2017-10-26: no votes for county code(s) 41, 43');
    [$code, $out] = importElections('turnout', 'data/sources/elections/presidential_turnout.csv');
    expect($code)->toBe(0, $out);

    $elections = $this->getJson('/data/elections.json')->assertOk()->json('presidential');

    expect(array_column($elections, 'date'))->toBe(['2013-03-04', '2017-08-08', '2017-10-26', '2022-08-09'])
        ->and(array_map(fn ($e) => count($e['candidates']), $elections))->toBe([8, 8, 8, 4]);

    $top = fn (array $e) => array_map(fn ($c) => [$c['name'], $c['party'], $c['votes']], array_slice($e['candidates'], 0, 2));
    expect($top($elections[0]))->toBe([['Uhuru Kenyatta', 'TNA', 6173433], ['Raila Odinga', 'ODM', 5340546]])
        ->and($top($elections[1]))->toBe([['Uhuru Kenyatta', 'JP', 8203290], ['Raila Odinga', 'ODM', 6762224]])
        ->and($top($elections[2]))->toBe([['Uhuru Kenyatta', 'JP', 7483895], ['Raila Odinga', 'ODM', 73228]])
        ->and($top($elections[3]))->toBe([['William Ruto', 'UDA', 7176141], ['Raila Odinga', 'AZIMIO', 6942930]])
        ->and($elections[3]['kenya'])->toBe([22120458, 14213137, 113614]);

    // Counties add up to the declared total, but for the 47 votes IEBC's own August 2017 form
    // is short of itself.
    foreach ($elections as $e) {
        $counties = array_sum(array_map(array_sum(...), $e['votes']));
        $declared = array_sum(array_column($e['candidates'], 'votes'));
        expect($declared - $counties)->toBe($e['date'] === '2017-08-08' ? 47 : 0, $e['date']);
        foreach ($e['votes'] as $votes) {
            expect($votes)->toHaveCount(count($e['candidates']));
        }
    }
    expect($elections[2]['votes'])->not->toHaveKeys(['41', '43'])
        ->and($elections[2]['ballots']['41'])->toBe([457957, null, null]);
});

test('a candidate missing from a county, or without a declared total, is refused', function () {
    $row = fn (string $county, string $name) => "2099-08-09,{$county},,{$name},SPA,Sample Party A,10,https://example.org/r,Sample form";
    [$code, $out] = importLines('presidential', [
        'election_date,county_code,county_name_in_source,candidate,party_abbrev,party_name_in_source,votes,source_url,source_ref',
        $row('1', 'Sample One'), $row('2', 'Sample One'), $row('1', 'Sample Two'), $row('all', 'Sample Two'),
    ]);
    expect($code)->toBe(1)
        ->and($out)->toContain('Sample One has no row for county_code all')
        ->and($out)->toContain('Sample Two has no row for county_code 2')
        ->and(PresidentialVotes::count())->toBe(0);
});

test('winners: those of 2022 come from the office holders, with whoever has since left the seat', function () {
    Artisan::call('data:import', ['kind' => 'parties', 'file' => 'data/sources/parties.csv']);
    Artisan::call('data:import', ['kind' => 'holders', 'file' => 'data/sources/holders/county_seats.csv']);
    Artisan::call('data:import', ['kind' => 'holders', 'file' => 'data/sources/holders/national_assembly.csv']);

    $winners = $this->getJson('/data/elections.json')->json('winners');
    $latest = end($winners);
    expect($latest['date'])->toBe('2022-08-09')
        ->and(array_map('count', $latest['seats']))->toBe(['governor' => 47, 'senator' => 47, 'woman_rep' => 47, 'mp' => 290, 'mca' => 0]);

    // A seat that changed hands in a by-election still shows who won it at the general election.
    $left = OfficeHolder::where('basis', 'elected')->where('seat', 'mp')->whereNotNull('ended_on')->firstOrFail();
    [$name, , $source] = $latest['seats']['mp'][$left->unit_code];
    expect($name)->toBe($left->holder_name)->and($latest['sources'][$source])->toBe($left->source_url);
});

test('the winners of 2013 and 2017 are in the app’s file, from the Gazette, under the codes of today', function () {
    [$code, $out] = importElections('winners', 'data/sources/elections/past_winners.csv');
    expect($code)->toBe(0, $out);

    [$y2013, $y2017] = $this->getJson('/data/elections.json')->assertOk()->json('winners');
    $count = fn (array $e, string $seat, string $party) => count(array_filter($e['seats'][$seat], fn ($w) => $w[1] === $party));
    expect([$y2013['date'], $y2017['date']])->toBe(['2013-03-04', '2017-08-08'])
        ->and(array_map('count', $y2013['seats']))->toMatchArray(['governor' => 47, 'senator' => 47, 'woman_rep' => 47, 'mp' => 290])
        // One MP and two MCAs of 2017 were elected on 7 November: their polls were postponed.
        ->and(array_map('count', $y2017['seats']))->toMatchArray(['governor' => 47, 'senator' => 47, 'woman_rep' => 47, 'mp' => 290])
        ->and($count($y2017, 'mp', 'JP'))->toBe(140)
        ->and($y2013['parties'])->toHaveKey('TNA', 'The National Alliance')
        ->and($y2013['seats']['governor']['47'][0])->toContain('Kidero');
});

test('alliances come with their members, and dates only as exact as they are known', function () {
    $alliances = [
        'id,name,short_name,short_name_now,kind,formed_on,formed_on_precision,ended_on,ended_on_precision,election_year,presidential_candidate,source_url,source_ref,notes',
        'sample-2017,Sample Alliance,Sample,Renamed,coalition_registered,2017-01-01,month,2018-01-01,year,2017,Sample Person,https://example.org/a,Sample register,',
    ];
    $members = [
        'alliance_id,party_abbrev,party_name,joined_on,joined_on_precision,left_on,left_on_precision,how_left,source_url,source_ref,notes',
        'sample-2017,SPA,Sample Party A,2017-01-11,day,,,,https://example.org/a,Sample register,',
        'sample-2017,SPB,Sample Party B,2017-02-01,month,2018-01-01,year,Left by letter,https://example.org/a,Sample register,',
    ];
    expect(importLines('alliance_members', $members)[1])->toContain('is not an imported alliance');
    expect(importLines('alliances', $alliances)[0])->toBe(0)
        ->and(importLines('alliance_members', $members)[0])->toBe(0)
        ->and(importLines('alliance_events', [
            'date,date_precision,title,detail,parties,kind,source_url,second_source_url',
            '2017-01-11,day,Sample Alliance formed,,SPA; SPB,formed,https://example.org/a,https://two.example/a',
        ])[0])->toBe(0);

    $data = $this->getJson('/data/elections.json')->assertOk()->json();
    expect($data['alliances'][0])->toMatchArray(['id' => 'sample-2017', 'short_name' => 'Sample', 'short_name_now' => 'Renamed', 'formed' => '2017-01', 'ended' => '2018'])
        ->and(array_column($data['alliances'][0]['members'], 'left'))->toBe([null, '2018'])
        ->and($data['events'][0])->toMatchArray(['date' => '2017-01-11', 'parties' => ['SPA', 'SPB']]);

    // The file is the whole list.
    importLines('alliance_members', array_slice($members, 0, 2));
    expect($this->getJson('/data/elections.json')->json('alliances.0.members'))->toHaveCount(1);
});

test('how many stood for each seat, from IEBC’s own tables, in the order of the ballot papers', function () {
    [$code, $out] = importElections('candidate_counts', 'data/sources/elections/candidate_counts.csv');
    expect($code)->toBe(0, $out);

    $contests = collect($this->getJson('/data/elections.json')->assertOk()->json('contests'));
    expect($contests)->toHaveCount(18)
        ->and($contests->take(6)->pluck('seat')->all())->toBe(['president', 'governor', 'senator', 'woman_rep', 'mp', 'mca'])
        ->and($contests->where('year', 2022)->sum('candidates'))->toBe(16106)
        ->and($contests->where('year', 2013)->firstWhere('seat', 'governor'))->toMatchArray(['seats' => 47, 'candidates' => 237, 'independents' => 6]);
});

test('the 2027 list: everyone on it has two reports, and a party not named is not an independent', function () {
    Artisan::call('data:import', ['kind' => 'parties', 'file' => 'data/sources/parties.csv']);
    [$code, $out] = importElections('nominations', 'data/sources/elections/nominations_2027.csv');
    expect($code)->toBe(0, $out);

    $list = collect($this->getJson('/data/nominations.json')->json('nominations'));
    expect($list)->not->toBeEmpty()
        ->and($list->where('status', 'declared')->whereNull('second_source_url')->all())->toBe([])
        ->and($list->pluck('name')->all())->toBe($list->pluck('name')->sort()->values()->all());

    $header = 'election_year,seat,unit_level,unit_code,unit_name_in_source,candidate_name,party_abbrev,status,status_on,source_url,source_ref,second_source_url,notes';
    $row = fn (string $status) => "2027,president,national,0,,Sample Abdi,,{$status},2026-06-12,https://one.example/n,Sample report,https://two.example/n,";
    expect(importLines('nominations', [$header, $row('nominated')])[1])->toContain('party_abbrev: is required');
    expect(importLines('nominations', [$header, $row('declared')])[0])->toBe(0);
    expect($this->getJson('/data/nominations.json')->json('nominations.0'))->toMatchArray(['party' => null, 'party_name' => null]);
});

test('nominations: the year, when we last looked, and people in order of name', function () {
    $empty = $this->getJson('/data/nominations.json')->assertOk();
    expect($empty->json('nominations'))->toBe([])
        ->and($empty->json('year'))->toBe(2027)
        ->and($empty->json('checked_on'))->toMatch('/^20\d\d-\d\d-\d\d$/');

    Artisan::call('data:import', ['kind' => 'parties', 'file' => 'data/sources/parties.csv']);
    $row = fn (string $name, string $party) => "2027,president,national,0,,{$name},{$party},cleared,2027-06-12,https://example.org/n,Sample list,,";
    [$code, $out] = importLines('nominations', [
        'election_year,seat,unit_level,unit_code,unit_name_in_source,candidate_name,party_abbrev,status,status_on,source_url,source_ref,second_source_url,notes',
        $row('Sample Zawadi', 'ODM'), $row('Sample Abdi', 'IND'),
    ]);
    expect($code)->toBe(0, $out);
    $list = $this->getJson('/data/nominations.json')->json('nominations');
    expect(array_column($list, 'name'))->toBe(['Sample Abdi', 'Sample Zawadi'])
        ->and($list[0])->toMatchArray(['party' => 'IND', 'party_name' => 'Independent', 'status' => 'cleared', 'on' => '2027-06-12', 'source_ref' => 'Sample list']);
});
