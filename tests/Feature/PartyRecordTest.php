<?php

use App\Models\OfficeHolder;
use App\Models\Party;
use App\Models\PartyDispute;
use App\Models\PartyOfficial;
use App\Models\PresidentialTicket;
use App\Models\PresidentialVotes;
use App\Support\PartyDirectory;
use Database\Seeders\UnitsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia as Assert;

// What is on record about each party: officials, running mates, earlier elections and disputes.
// The real files in data/sources/ are imported; the rows that must be refused are made up.

uses(RefreshDatabase::class);

function importKind(string $kind, string $file): string
{
    $code = Artisan::call('data:import', ['kind' => $kind, 'file' => $file]);
    $out = Artisan::output();
    expect($code)->toBe(0, $out);

    return $out;
}

/** The errors of a file made of these lines, which must be refused. */
function refusedLines(string $kind, array $lines): string
{
    $path = tempnam(sys_get_temp_dir(), $kind);
    file_put_contents($path, implode("\n", $lines)."\n");
    try {
        $code = Artisan::call('data:import', ['kind' => $kind, 'file' => $path]);
        $out = Artisan::output();
    } finally {
        @unlink($path);
    }
    expect($code)->not->toBe(0, $out);

    return $out;
}

function stoodIn2013(string $candidate, string $abbrev, string $name): void
{
    PresidentialVotes::create(['election_date' => '2013-03-04', 'county_code' => PresidentialVotes::DECLARED, 'candidate' => $candidate,
        'party_abbrev' => $abbrev, 'party_name' => $name, 'votes' => 1, 'source_url' => 'https://example.org/2013', 'source_ref' => 'Sample']);
}

function importRecords(): void
{
    foreach ([
        ['parties', 'parties.csv'],
        ['presidential', 'elections/presidential_county.csv'],
        ['turnout', 'elections/presidential_turnout.csv'],
        ['alliances', 'elections/alliances.csv'],
        ['alliance_members', 'elections/alliance_members.csv'],
        ['alliance_events', 'elections/alliance_events.csv'],
        ['nominations', 'elections/nominations_2027.csv'],
        ['presidential_tickets', 'elections/presidential_tickets.csv'],
        ['party_officials', 'parties/officials.csv'],
        ['party_disputes', 'parties/disputes.csv'],
        ['party_dispute_sides', 'parties/dispute_sides.csv'],
        ['party_dispute_steps', 'parties/dispute_steps.csv'],
    ] as [$kind, $file]) {
        importKind($kind, "data/sources/{$file}");
    }
}

test('with nothing imported the endpoint is empty, not an error', function () {
    $this->getJson('/data/parties.json')->assertOk()->assertExactJson([
        'checked_on' => config('data.parties_checked_on'),
        'officials' => [], 'tickets' => [], 'history' => [], 'disputes' => [], 'others' => [], 'allied' => [],
    ]);
});

test('the files import, and each party’s record is under its abbreviation of today', function () {
    $this->seed(UnitsSeeder::class);
    importRecords();
    $data = $this->getJson('/data/parties.json')->assertOk()->json();

    // Every row has its document, and nothing about it is only implied.
    foreach (collect($data['officials'])->flatten(1)->concat($data['tickets'])
        ->concat(collect($data['disputes'])->flatMap(fn ($d) => [...$d['sides'], ...$d['steps']])) as $row) {
        expect($row['source_url'])->toStartWith('https://')->and($row['source_ref'])->not->toBeEmpty();
    }
    // Both sides, and what happened, in every dispute; the latest step first in the list.
    foreach ($data['disputes'] as $d) {
        expect(count($d['sides']))->toBeGreaterThan(1, $d['id'])
            ->and($d['steps'])->not->toBeEmpty()
            ->and($d['not_decided'])->not->toBeEmpty();
    }
    $last = array_map(fn ($d) => end($d['steps'])['date'], $data['disputes']);
    expect($last)->toBe(collect($last)->sortDesc()->values()->all());

    // The same record on both parties' pages, by the names they have now.
    $byId = collect($data['disputes'])->keyBy('id');
    expect($byId['lmm-tmp-leadership']['parties'])->toBe(['LMM', 'TMP'])
        ->and(collect($data['officials']['TMP'])->firstWhere('office', 'party_leader')['standing'])->toBe('designate')
        ->and(collect($data['officials']['LMM'])->firstWhere('office', 'party_leader')['standing'])->toBe('designate')
        ->and($data['allied'])->toContain('TMP')->not->toContain('MP');

    // Offices in the order of the page, whatever the order of the file.
    $order = array_flip(PartyOfficial::OFFICES);
    foreach ($data['officials'] as $of) {
        $places = array_map(fn ($o) => $order[$o['office']], $of);
        expect($places)->toBe(collect($places)->sort()->values()->all());
    }

    // Who stood, with the share of the valid votes, and the parties that are only in the past.
    $tna = $data['history']['TNA'][0];
    expect($tna)->toMatchArray(['date' => '2013-03-04', 'candidate' => 'Uhuru Kenyatta', 'share' => 50.5])
        ->and($data['others'])->toHaveKey('TNA')->not->toHaveKeys(['UDA', 'IND', 'MP', 'TEP', 'PDR']);
    $ticket = collect($data['tickets'])->firstWhere(fn ($t) => $t['date'] === '2013-03-04' && $t['candidate'] === 'Uhuru Kenyatta');
    expect($ticket['running_mate'])->toBe('William Ruto');
});

test('a party that changes its abbreviation keeps its record and its seats', function () {
    $head = 'abbrev,name,status,coalition_2022,renamed_from,renamed_on,orpp_colours_text,source_url,notes,renamed_from_name';
    $row = fn (string $abbrev, string $name, string $from = '', string $on = '') => "{$abbrev},{$name},fully registered,,{$from},{$on},Red,https://example.org/register,,".($from === '' ? '' : 'Old Sample Party');
    $path = tempnam(sys_get_temp_dir(), 'parties');
    file_put_contents($path, "{$head}\n{$row('OLD', 'Old Sample Party')}\n");
    importKind('parties', $path);
    $id = Party::sole()->id;
    OfficeHolder::create(['seat' => 'mca', 'unit_level' => 'ward', 'unit_code' => 1, 'holder_name' => 'Sample Holder', 'party_id' => $id,
        'basis' => 'elected', 'started_on' => '2022-08-09', 'confidence' => 'high', 'source_url' => 'https://example.org/notice']);

    file_put_contents($path, "{$head}\n{$row('NEW', 'New Sample Party', 'OLD', '2026-09-10')}\n");
    expect(importKind('parties', $path))->toContain('0 created, 1 updated');
    @unlink($path);

    expect(Party::sole())->toMatchArray(['id' => $id, 'abbrev' => 'NEW', 'name' => 'New Sample Party'])
        ->and(OfficeHolder::sole()->party->abbrev)->toBe('NEW')
        ->and((new PartyDirectory)->find('old'))->toBe(['abbrev' => 'NEW', 'name' => 'New Sample Party']);

    // A link to the old page still works, with its place.
    $this->get('/party/old?in=county-47')->assertRedirect('/party/new?in=county-47')->assertStatus(301);
    // The record of the 2022 election is under the party of today.
    $data = $this->getJson('/data/parties.json');
    expect($data->json('history.NEW.0.seats.mca'))->toBe(1)
        ->and($data->json('history.NEW.0.name'))->toBe('Old Sample Party');
});

test('a party that is only in past results has a page', function () {
    importKind('parties', 'data/sources/parties.csv');
    stoodIn2013('Uhuru Kenyatta', 'TNA', 'The National Alliance');

    $this->get('/party/tna')->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('party', ['abbrev' => 'TNA', 'name' => 'The National Alliance']));
    $this->get('/party/nosuch')->assertNotFound();
});

test('an official needs a party, an office, a standing and a document', function () {
    importKind('parties', 'data/sources/parties.csv');
    $out = refusedLines('party_officials', [
        'party_abbrev,office,title,person_name,standing,from_date,from_date_precision,until_date,until_date_precision,as_of,source_url,source_ref,second_source_url,notes',
        'NOPE,party_leader,Party Leader,Sample One,current,,,,,2026-12-25,https://example.org/a,Sample,,',
        'UDA,patron,Patron,Sample Two,current,,,,,2026-12-25,https://example.org/a,Sample,,',
        'UDA,party_leader,Party Leader,Sample Three,designate,,,,,2026-12-25,https://example.org/a,Sample,,',
        'UDA,party_leader,Party Leader,Sample Four,current,,,2026-01-01,day,2026-12-25,https://example.org/a,Sample,,',
        'UDA,party_leader,Party Leader,Sample Five,current,,,,,2026-12-25,,Sample,,',
    ]);
    expect($out)->toContain("'NOPE'")->toContain("'patron'")
        ->toContain('say why the office is designate')
        ->toContain('until_date: is only for someone who has left the office')
        ->toContain('source_url');
    expect(PartyOfficial::count())->toBe(0);
});

test('a running mate needs a candidate we have on record', function () {
    importKind('parties', 'data/sources/parties.csv');
    stoodIn2013('Uhuru Kenyatta', 'TNA', 'The National Alliance');
    importKind('nominations', 'data/sources/elections/nominations_2027.csv');
    $out = refusedLines('presidential_tickets', [
        'election_date,candidate,running_mate,status,status_on,source_url,source_ref,second_source_url,notes',
        '2013-03-04,Sample Nobody,Sample Mate,stood,,https://example.org/a,Sample,,',
        '2027-08-10,Sample Nobody,Sample Mate,named_by_party,2026-12-01,https://example.org/a,Sample,,',
        '2027-08-10,William Ruto,Sample Mate,named_by_party,,https://example.org/a,Sample,,',
    ]);
    expect($out)->toContain("'Sample Nobody' is not among the candidates of 2013-03-04")
        ->toContain("'Sample Nobody' is not among the nominations for president")
        ->toContain('status_on');
    expect(PresidentialTicket::count())->toBe(0);
});

test('a dispute needs both sides, and its steps in order', function () {
    importKind('parties', 'data/sources/parties.csv');
    refusedLines('party_disputes', [
        'id,title,parties,state,question,not_decided,as_of',
        'Sample Id,Sample,UDA,open,Sample?,Sample.,2026-12-25',
    ]);
    importKind('party_disputes', 'data/sources/parties/disputes.csv');
    $id = PartyDispute::query()->value('slug');

    expect(refusedLines('party_dispute_sides', [
        'dispute_id,side,position,source_url,source_ref,second_source_url',
        "{$id},Sample side,Says so.,https://example.org/a,Sample,",
        'no-such,Sample side,Says so.,https://example.org/a,Sample,',
    ]))->toContain("dispute '{$id}' has only one side")->toContain("'no-such' is not among the disputes");

    expect(refusedLines('party_dispute_steps', [
        'dispute_id,date,date_precision,body,what_happened,source_url,source_ref,second_source_url',
        "{$id},2026-05-02,day,Sample tribunal,Decided.,https://example.org/a,Sample,",
        "{$id},2026-05-01,day,Sample tribunal,Heard it.,https://example.org/a,Sample,",
    ]))->toContain('is before the step above it');
});
