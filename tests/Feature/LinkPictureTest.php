<?php

use App\Models\OfficeHolder;
use App\Models\Party;
use App\Support\LinkPicture;
use App\Support\LinkPictureDrawing;
use Database\Seeders\UnitsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;

// All people and parties here are fictional sample data, except where a test says it reads the
// real files; those check that everything fits and name nobody.

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(UnitsSeeder::class);
    // Pictures drawn by a test go to a folder of their own.
    $this->pictureFolder = sys_get_temp_dir().'/link-pictures-'.bin2hex(random_bytes(4));
    $this->app->useStoragePath($this->pictureFolder);
    config(['app.url' => 'https://map.example.test']);
    Artisan::call('data:import', [
        'kind' => 'parties',
        'file' => base_path('tests/Fixtures/import/parties.csv'),
        '--colours' => base_path('tests/Fixtures/import/party_colours.csv'),
    ]);
});

afterEach(fn () => File::deleteDirectory($this->pictureFolder));

function sampleTerm(string $seat, string $level, int $code, array $over = []): OfficeHolder
{
    return OfficeHolder::create([
        'seat' => $seat, 'unit_level' => $level, 'unit_code' => $code,
        'holder_name' => "Sample Holder {$seat}", 'party_id' => null, 'basis' => 'elected',
        'started_on' => '2022-08-25', 'confidence' => 'high', 'source_url' => 'https://www.iebc.or.ke/x.pdf',
        ...$over,
    ]);
}

/** The og:image of a page. */
function pictureOf(string $path): string
{
    preg_match('/<meta property="og:image" content="([^"]*)">/', test()->get($path)->assertOk()->getContent(), $m);

    return $m[1];
}

test('a ward says who its five elected people are, whether a seat is vacant, and where that is from', function () {
    sampleTerm('mca', 'ward', 1448, ['ended_on' => '2026-08-06', 'vacancy_source_url' => 'https://gazettes.africa/1']);
    sampleTerm('mp', 'constituency', 290, ['source_url' => 'https://www.parliament.go.ke/x']);
    sampleTerm('governor', 'county', 47);
    sampleTerm('governor', 'county', 1, ['holder_name' => 'Sample Holder Elsewhere']);

    $content = app(LinkPicture::class)->unit('ward', 1448);

    expect($content)->toMatchArray([
        'title' => 'Ngei',
        'sub' => 'Ward in Mathare constituency, Nairobi City county',
        'county' => 47,
        'source' => 'Source: IEBC gazette notices and parliament.go.ke. Data as of 6 August 2026.',
        'site' => 'map.example.test',
    ])->and(array_map(fn ($r) => [$r['label'], $r['text'], $r['note']], $content['rows']))->toBe([
        ['MCA', 'Vacant', 'since 6 August 2026'],
        ['MP', 'Sample Holder mp', 'Independent'],
        ['Governor', 'Sample Holder governor', 'Independent'],
        ['Senator', 'No approved data yet', ''],
        ['Woman Rep', 'No approved data yet', ''],
    ]);
});

test('a page points at its picture, and the picture is a PNG of the size it says', function () {
    sampleTerm('governor', 'county', 47);
    $url = pictureOf('/county/47');
    expect($url)->toMatch('#^https://map\.example\.test/og/county/47\.png\?v=[0-9a-f]{8}$#');

    $response = $this->get((string) preg_replace('#^https://[^/]+#', '', $url))->assertOk()
        ->assertHeader('Content-Type', 'image/png');
    expect($response->headers->get('Cache-Control'))->toContain('public')->toContain('max-age=86400')
        ->and($response->headers->getCookies())->toBe([]);
    $file = $response->baseResponse->getFile()->getPathname();
    expect(array_slice((array) getimagesize($file), 0, 2))->toBe([1200, 630])
        // WhatsApp shows no picture much larger than this.
        ->and(filesize($file))->toBeLessThan(300_000);
});

test('the picture is drawn once, and again when the holder changes', function () {
    $governor = sampleTerm('governor', 'county', 47);
    $before = pictureOf('/county/47');
    $this->get('/og/county/47.png');
    $this->get('/og/county/47.png');
    expect(File::files(storage_path('app/og')))->toHaveCount(1);

    $governor->update(['ended_on' => '2026-11-01']);
    sampleTerm('governor', 'county', 47, ['holder_name' => 'Sample Holder Next', 'started_on' => '2026-11-01']);
    expect(pictureOf('/county/47'))->not->toBe($before);
    $this->get('/og/county/47.png');
    expect(File::files(storage_path('app/og')))->toHaveCount(2);
});

test('a party shows its elected seats out of all there are, in the order of the ballot', function () {
    $party = Party::query()->firstOrFail();
    sampleTerm('mca', 'ward', 1, ['party_id' => $party->id]);
    sampleTerm('mca', 'ward', 2, ['party_id' => $party->id, 'ended_on' => '2025-01-01']);
    sampleTerm('nominated_mp', 'national', 0, ['party_id' => $party->id]);

    $rows = app(LinkPicture::class)->party($party->abbrev)['rows'];
    expect(array_map(fn ($r) => "{$r['label']} {$r['text']} {$r['note']}", $rows))->toBe([
        'Governors 0 of 47', 'Senators 0 of 47', 'Woman Reps 0 of 47', 'MPs 0 of 290', 'MCAs 1 of 1,450',
    ]);
    $path = '/og/party/'.strtolower($party->abbrev).'.png';
    expect(pictureOf('/party/'.strtolower($party->abbrev)))->toContain($path.'?v=');
    $this->get($path)->assertOk()->assertHeader('Content-Type', 'image/png');
});

test('the front page and a server that cannot draw have the site’s own picture', function () {
    expect(pictureOf('/'))->toBe('https://map.example.test/images/og-default.png');

    $this->app->instance(LinkPictureDrawing::class, new LinkPictureDrawing('/nowhere', public_path('boundaries/county-outlines.json')));
    expect(pictureOf('/county/47'))->toBe('https://map.example.test/images/og-default.png');
    $file = $this->get('/og/county/47.png')->assertOk()->baseResponse->getFile()->getPathname();
    expect($file)->toBe(public_path('images/og-default.png'));
});

test('there is no picture of a place or party that does not exist', function (string $path) {
    $this->get($path)->assertNotFound();
})->with(['/og/county/48.png', '/og/ward/0.png', '/og/ward/0012.png', '/og/province/1.png', '/og/party/nope.png', '/og/party/ind.png']);

test('every real name fits: nothing is cut or runs into the map', function () {
    foreach ([['parties', 'parties.csv'], ['holders', 'holders/national_assembly.csv'], ['holders', 'holders/county_seats.csv'], ['holders', 'holders/mca.csv']] as [$kind, $file]) {
        expect(Artisan::call('data:import', ['kind' => $kind, 'file' => base_path("data/sources/{$file}")]))->toBe(0, Artisan::output());
    }
    $pictures = app(LinkPicture::class);
    $drawing = app(LinkPictureDrawing::class);
    $faults = [];
    // The width beside the map; a holder's row also has its edge, and the party after the name.
    $width = 1200 - 2 * 56 - 48 - 373;
    foreach ([...array_map(fn ($c) => ['county', $c], range(1, 47)), ...array_map(fn ($c) => ['constituency', $c], range(1, 290, 3)), ...array_map(fn ($c) => ['ward', $c], range(1, 1450, 11))] as [$level, $code]) {
        $content = $pictures->unit($level, $code);
        [$size, $lines] = $drawing->fit($content['title'], $width, 60, 38, 2);
        if (count($lines) > 2 || max(array_map(fn ($l) => $drawing->width($l, $size, true), $lines)) > $width) {
            $faults[] = "{$level} {$code}: {$content['title']}";
        }
        foreach ($content['rows'] as $row) {
            $room = $width - 26 - 14 - $drawing->width($row['note'] ?: ' ', 25);
            if ($drawing->width($row['text'], 17, true) > $room) {
                $faults[] = "{$level} {$code}: {$row['text']}";
            }
        }
    }
    expect($faults)->toBe([]);
});
