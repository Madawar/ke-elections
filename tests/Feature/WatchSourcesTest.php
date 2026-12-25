<?php

use App\Support\RobotsTxt;
use App\Support\SourceList;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Facade;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Sleep;

/** One entry of a gazette list as IEBC's page writes it. */
function noticeRow(string $title, string $file, int $downloads = 0): string
{
    return "<tr><td><h4>{$title}</h4> About it Uploaded on: Tue 15th Dec, 2026<br> No of downloads: {$downloads}"
        ."<a class=\"btn\" href=\"../uploads/resources/{$file}\">View / Download</a></td></tr>";
}

function page(string ...$rows): string
{
    return '<html><body><a href="/about">About</a><table>'.implode('', $rows).'</table></body></html>';
}

/** Watch one list only, answered by the given page (or a closure). */
function watching(mixed $answer, array $list = [], mixed $robots = null): void
{
    config(['watch.lists' => ['notices' => [
        'name' => 'Test gazette notices',
        'url' => 'https://notices.test/resources/?Notices=',
        'links' => '~/uploads/resources/~',
        'title' => 'row',
        'ignore' => '~No of downloads: \d+|View / Download~',
        'check' => 'Key dates in the handbook.',
        ...$list,
    ]]]);
    Http::swap(new Factory);
    Http::preventStrayRequests();
    Http::fake([
        '*/robots.txt' => $robots ?? Http::response('', 404),
        '*' => is_string($answer) ? Http::response($answer) : $answer,
    ]);
}

/** @return array{int, string} exit code and what it printed */
function watch(): array
{
    $code = Artisan::call('watch:sources');

    return [$code, Artisan::output()];
}

beforeEach(function () {
    Storage::fake('local');
    Sleep::fake();
    $this->travelTo('2026-12-28 06:41:00');
});

it('takes the first look as the starting point, and says so', function () {
    watching(page(noticeRow('NOTICE 1', 'a.pdf'), noticeRow('NOTICE 2', 'b.pdf')));

    [$code, $out] = watch();

    expect($code)->toBe(0)
        ->and($out)->toContain('Test gazette notices: first look, 2 entries saved')
        ->and($out)->not->toContain('New:');
    Storage::disk('local')->assertExists('watch/notices.json');
    expect(Storage::disk('local')->files('watch/reports'))->toBe([]);
});

it('is quiet when only the download counter moved', function () {
    watching(page(noticeRow('NOTICE 1', 'a.pdf')));
    watch();
    watching(page(noticeRow('NOTICE 1', 'a.pdf', 7)));

    [$code, $out] = watch();

    expect($code)->toBe(0)->and($out)->toContain('Test gazette notices: nothing new, 1 listed');
});

it('reports a new entry once, with its title, its link and what of ours to check', function () {
    watching(page(noticeRow('NOTICE 1', 'a.pdf')));
    watch();
    $two = page(noticeRow('NOTICE 2', 'b.pdf'), noticeRow('NOTICE 1', 'a.pdf'));
    watching($two);

    [$code, $out] = watch();

    expect($code)->toBe(1)
        ->and($out)->toContain('Test gazette notices: 1 new, 2 listed')
        ->toContain('New: NOTICE 2 About it Uploaded on: Tue 15th Dec, 2026')
        ->toContain('https://notices.test/uploads/resources/b.pdf')
        ->toContain('Check: Key dates in the handbook.')
        ->not->toContain('NOTICE 1');
    // Kept as well as printed: a scheduler throws the output away unless it is told to mail it.
    expect(Storage::disk('local')->get('watch/reports/2026-12-28.txt'))->toContain('New: NOTICE 2');

    watching($two);
    expect(watch()[0])->toBe(0);
});

it('reports an entry that was reworded and one that is no longer listed', function () {
    watching(page(noticeRow('NOTICE 1', 'a.pdf'), noticeRow('NOTICE 2', 'b.pdf')));
    watch();
    watching(page(noticeRow('NOTICE 1, CORRECTED', 'a.pdf')));

    [$code, $out] = watch();

    expect($code)->toBe(1)
        ->and($out)->toContain('1 changed, 1 no longer listed')
        ->toContain('Changed: NOTICE 1, CORRECTED About it')
        ->toContain('Was: NOTICE 1 About it')
        ->toContain('No longer listed: NOTICE 2 About it');
});

it('does not call an entry gone, or an old one new, on a page that shows only the latest', function () {
    $list = ['rolls' => true];
    watching(page(noticeRow('NOTICE 2', 'b.pdf'), noticeRow('NOTICE 1', 'a.pdf')), $list);
    watch();
    watching(page(noticeRow('NOTICE 3', 'c.pdf'), noticeRow('NOTICE 2', 'b.pdf')), $list);
    [$code, $out] = watch();
    expect($code)->toBe(1)->and($out)->toContain('1 new')->not->toContain('No longer listed');

    // Notice 3 is taken down, so the page shows notice 1 again.
    watching(page(noticeRow('NOTICE 2', 'b.pdf'), noticeRow('NOTICE 1', 'a.pdf')), $list);
    expect(watch()[0])->toBe(0);
});

it('says when a page could not be read, and keeps what it knew', function (mixed $answer, string $why) {
    watching(page(noticeRow('NOTICE 1', 'a.pdf')));
    watch();
    $before = Storage::disk('local')->get('watch/notices.json');
    watching($answer);

    [$code, $out] = watch();

    expect($code)->toBe(2)
        ->and($out)->toContain('Test gazette notices: could not be read')->toContain($why)
        ->and(Storage::disk('local')->get('watch/notices.json'))->toBe($before);
})->with([
    'an error' => fn () => [Http::response('No', 503), 'answered 503'],
    'no connection' => fn () => [fn () => throw new ConnectionException('cURL error 28'), 'cURL error 28'],
    'a page laid out anew' => fn () => ['<html><p>Welcome</p></html>', 'no entries were found'],
]);

it('goes on with the other lists when one cannot be read', function () {
    watching(page(noticeRow('NOTICE 1', 'a.pdf')));
    config(['watch.lists.broken' => [...config('watch.lists.notices'), 'name' => 'Broken list', 'url' => 'https://broken.test/']]);
    Http::swap(new Factory);
    Http::preventStrayRequests();
    Http::fake([
        '*/robots.txt' => Http::response('', 404),
        'broken.test*' => Http::response('', 500),
        'notices.test*' => Http::response(page(noticeRow('NOTICE 1', 'a.pdf'))),
    ]);

    [$code, $out] = watch();

    expect($code)->toBe(2)->and($out)->toContain('Broken list: could not be read')->toContain('first look, 1 entry saved');
});

it('starts again when the address of a list was changed', function () {
    watching(page(noticeRow('NOTICE 1', 'a.pdf')));
    watch();
    watching(page(noticeRow('NOTICE 9', 'z.pdf')), ['url' => 'https://notices.test/new-home']);

    [$code, $out] = watch();

    expect($code)->toBe(0)->and($out)->toContain('first look, 1 entry saved');
});

it('reads a list that is spread over numbered pages', function () {
    $rows = [
        '<tr><td>HON. A</td><td>NAIROBI</td><td>MATHARE</td><td>Elected</td><td><a href="/house/hon-a">More...</a></td></tr>',
        '<tr><td>HON. B</td><td>KITUI</td><td>MWINGI WEST</td><td>Elected</td><td><a href="/house/hon-b">More...</a></td></tr>',
    ];
    watching(
        fn (Request $r) => Http::response(page($rows[$r->data()['page'] ?? 0] ?? '')),
        ['url' => 'https://notices.test/house', 'links' => '~/house/[^/]+$~', 'ignore' => '~More\.\.\.~', 'pages' => 'page'],
    );

    [$code, $out] = watch();

    expect($code)->toBe(0)->and($out)->toContain('first look, 2 entries saved');
    expect(Storage::disk('local')->json('watch/notices.json')['entries'])
        ->toBe(['https://notices.test/house/hon-a' => 'HON. A NAIROBI MATHARE Elected', 'https://notices.test/house/hon-b' => 'HON. B KITUI MWINGI WEST Elected']);
});

it('leaves a site alone when its robots.txt says so', function (string $robots) {
    watching(page(noticeRow('NOTICE 1', 'a.pdf')), robots: Http::response($robots));

    [$code, $out] = watch();

    expect($code)->toBe(2)->and($out)->toContain('asks automated readers to stay out');
    Http::assertNotSent(fn (Request $r) => ! str_ends_with($r->url(), '/robots.txt'));
})->with([
    'for everyone' => "User-agent: *\nDisallow: /resources/",
    'for AI readers' => "User-agent: *\nDisallow:\n\nUser-agent: ClaudeBot\nDisallow: /",
]);

it('sends the same plain user agent with every request, naming nobody', function () {
    watching(page(noticeRow('NOTICE 1', 'a.pdf')));
    watch();

    expect(config('watch.user_agent'))->toBe('SourceCheck/1.0');
    Http::assertSentCount(2);
    Http::assertNotSent(fn (Request $r) => $r->header('User-Agent') !== ['SourceCheck/1.0']
        || $r->hasHeader('From') || $r->hasHeader('Referer'));
});

it('writes to its own folder only', function () {
    watching(page(noticeRow('NOTICE 1', 'a.pdf')));
    watch();
    watching(page(noticeRow('NOTICE 2', 'b.pdf')));
    watch();

    foreach (Storage::disk('local')->allFiles() as $file) {
        expect($file)->toStartWith('watch/');
    }
    exec('cd '.escapeshellarg(base_path()).' && git check-ignore -q storage/app/private/watch/notices.json', $out, $ignored);
    expect($ignored)->toBe(0);
});

it('runs weekly, and mails its report only when an address is set', function () {
    $event = function () {
        $this->app->forgetInstance(Schedule::class);
        Facade::clearResolvedInstance(Schedule::class);
        require base_path('routes/console.php');

        return collect($this->app->make(Schedule::class)->events())
            ->filter(fn ($e) => str_contains((string) $e->command, 'watch:sources'))->last();
    };
    $mails = fn ($e) => count((new ReflectionProperty($e, 'afterCallbacks'))->getValue($e));

    config(['watch.mail_to' => '']);
    expect($event()->expression)->toBe('41 6 * * 1')->and($event()->timezone)->toBe('Africa/Nairobi')
        ->and($mails($event()))->toBe(0);

    config(['watch.mail_to' => 'someone@example.com']);
    expect($mails($event()))->toBe(1);
});

it('has a complete entry for every list, on no site that keeps automated or AI readers out', function () {
    $lists = require base_path('config/watch.php');
    expect($lists['lists'])->not->toBeEmpty();
    foreach ($lists['lists'] as $key => $list) {
        expect($key)->toMatch('/^[a-z0-9-]+$/')
            ->and($list)->toHaveKeys(['name', 'url', 'links', 'check'])
            ->and($list['url'])->toStartWith('https://')
            ->and(@preg_match($list['links'], ''))->not->toBeFalse()
            ->and(parse_url($list['url'], PHP_URL_HOST))->toBeIn(['www.iebc.or.ke', 'orpp.or.ke', 'www.parliament.go.ke']);
    }
});

describe('reading a page', function () {
    it('names an entry by its link, and by its file when the link says only Download', function () {
        $html = '<a href="/document/one/">Notice  for
            provisional registration</a><a href="/document/one/">Download</a>'
            .'<a href="/files/Registered-parties_November_30_2026.pdf">Download</a>'
            .'<a href="https://other.test/x">Elsewhere</a><a href="javascript:void(0)">Preview</a>';

        expect(SourceList::entries($html, 'https://parties.test/notices/', ['links' => '~/document/|/files/~']))->toBe([
            'https://parties.test/document/one/' => 'Notice for provisional registration',
            'https://parties.test/files/Registered-parties_November_30_2026.pdf' => 'Registered-parties_November_30_2026.pdf',
        ]);
    });

    it('names an entry by its address where the page cuts titles short', function () {
        $html = '<a href="https://notices.test/news/?RESPONSE_TO_THE_DEMANDS_ON_REFORMS_">RESPONSE TO THE...</a>';

        expect(SourceList::entries($html, 'https://notices.test/news/', ['links' => '~/news/\?~', 'title' => 'address']))
            ->toBe(['https://notices.test/news/?RESPONSE_TO_THE_DEMANDS_ON_REFORMS_' => 'RESPONSE TO THE DEMANDS ON REFORMS']);
    });

    it('takes no control characters from a page into the report', function () {
        $html = "<a href=\"/document/x\">Notice \e[31mred\u{202E} <b>bold</b> &amp; more</a>";

        expect(SourceList::entries($html, 'https://parties.test/', ['links' => '~/document/~']))
            ->toBe(['https://parties.test/document/x' => 'Notice [31mred bold & more']);
    });
});

it('reads robots.txt as the standard does', function (string $txt, string $path, bool $allowed) {
    expect((new RobotsTxt($txt))->allows($path))->toBe($allowed);
})->with([
    'nothing refused' => ["User-agent: *\nDisallow:\n", '/x', true],
    'not a robots file' => ['<!DOCTYPE html><title>robots</title>', '/x', true],
    'a folder' => ["User-agent: *\nDisallow: /admin/", '/admin/page', false],
    'beside the folder' => ["User-agent: *\nDisallow: /admin/", '/administration', true],
    'the longer rule wins' => ["User-agent: *\nDisallow: /files/\nAllow: /files/public/", '/files/public/a.pdf', true],
    'a pattern' => ["User-agent: *\nDisallow: /*?s=\nDisallow: /*.zip$", '/news/?s=a', false],
    'the end of an address' => ["User-agent: *\nDisallow: /*.zip$", '/a.zip.html', true],
    'rules for another robot' => ["User-agent: BadBot\nDisallow: /", '/x', true],
    'two names, one group' => ["User-agent: GPTBot # AI\nUser-agent: Other\nDisallow: /", '/x', false],
]);
