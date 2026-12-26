<?php

namespace App\Console\Commands;

use App\Support\RobotsTxt;
use App\Support\SourceList;
use Illuminate\Console\Command;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Sleep;
use RuntimeException;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * Tell the owner what is new on the official pages listed in config/watch.php since the last look:
 * new notices, new parties, a member of Parliament who was replaced. It only reads and reports. A
 * person opens the document and changes our files by hand, because a title is not evidence.
 *
 * Ends with 1 when something is new and 2 when nothing is but a page could not be read, so that
 * whatever runs it notices either.
 */
class WatchSources extends Command
{
    public const SOMETHING_NEW = 1;

    public const COULD_NOT_READ = 2;

    private const FOLDER = 'watch';

    /** The most numbered pages to open for one list, and the most entries to print for one. */
    private const MOST_PAGES = 60;

    private const MOST_PRINTED = 25;

    protected $signature = 'watch:sources';

    protected $description = 'Report what is new on the official pages in config/watch.php since the last look (changes nothing)';

    /** @var array<string, RobotsTxt> by scheme and host */
    private array $robots = [];

    public function handle(): int
    {
        $today = now('Africa/Nairobi');
        $report = [];
        $saves = [];
        $new = $failed = false;

        foreach (config('watch.lists') as $key => $list) {
            $file = self::FOLDER."/{$key}.json";
            try {
                $entries = $this->entries($list);
            } catch (ConnectionException|RuntimeException $e) {
                $failed = true;
                $report[] = "{$list['name']}: could not be read ({$e->getMessage()}). What was seen before is kept.\n  {$list['url']}";

                continue;
            }

            $saved = Storage::disk('local')->json($file);
            // A list that has moved is a new list: comparing it would call everything in it new.
            $before = ($saved['url'] ?? null) === $list['url'] ? $saved['entries'] : null;
            [$lines, $listIsNew] = $this->compare($list, $before, $entries);
            $new = $new || $listIsNew;
            $report[] = implode("\n", $lines);
            $saves[$file] = [
                'url' => $list['url'],
                'seen_on' => $today->toDateString(),
                'entries' => ($list['rolls'] ?? false) ? $entries + ($before ?? []) : $entries,
            ];
        }

        $text = "Official pages looked at on {$today->isoFormat('D MMMM YYYY')}. Nothing was imported or published.\n\n"
            .implode("\n\n", $report)."\n";
        $this->output->write($text, options: OutputInterface::OUTPUT_RAW);

        // The report before the copies: if this stops half way, the next run says it again.
        if ($new) {
            Storage::disk('local')->append(self::FOLDER."/reports/{$today->toDateString()}.txt", $text);
        }
        foreach ($saves as $file => $save) {
            Storage::disk('local')->put($file, json_encode($save, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
        }

        return match (true) {
            $new => self::SOMETHING_NEW,
            $failed => self::COULD_NOT_READ,
            default => self::SUCCESS,
        };
    }

    /**
     * @param  array<string, mixed>  $list
     * @param  array<string, string>|null  $before  null on the first look
     * @param  array<string, string>  $now
     * @return array{list<string>, bool} the lines to print, and whether anything is new
     */
    private function compare(array $list, ?array $before, array $now): array
    {
        if ($before === null) {
            $count = count($now).' '.(count($now) === 1 ? 'entry' : 'entries');

            return [["{$list['name']}: first look, {$count} saved. The next run compares with this one."], false];
        }

        $added = array_diff_key($now, $before);
        $changed = array_filter(
            array_intersect_key($now, $before),
            fn (string $title, string $url) => $title !== $before[$url],
            ARRAY_FILTER_USE_BOTH,
        );
        $gone = ($list['rolls'] ?? false) ? [] : array_diff_key($before, $now);
        if (! $added && ! $changed && ! $gone) {
            return [["{$list['name']}: nothing new, ".count($now).' listed'], false];
        }

        $counts = array_filter([
            $added ? count($added).' new' : null,
            $changed ? count($changed).' changed' : null,
            $gone ? count($gone).' no longer listed' : null,
            count($now).' listed',
        ]);
        $items = [];
        foreach ($added as $url => $title) {
            $items[] = "  New: {$title}\n    {$url}";
        }
        foreach ($changed as $url => $title) {
            $items[] = "  Changed: {$title}\n    Was: {$before[$url]}\n    {$url}";
        }
        foreach ($gone as $url => $title) {
            $items[] = "  No longer listed: {$title}\n    {$url}";
        }
        $more = count($items) - self::MOST_PRINTED;

        return [[
            "{$list['name']}: ".implode(', ', $counts),
            ...array_slice($items, 0, self::MOST_PRINTED),
            ...($more > 0 ? ["  And {$more} more: see {$list['url']}"] : []),
            "  Check: {$list['check']}",
        ], true];
    }

    /**
     * @param  array<string, mixed>  $list
     * @return array<string, string>
     */
    private function entries(array $list): array
    {
        $entries = [];
        for ($page = 0; $page < self::MOST_PAGES; $page++) {
            $url = $list['url'];
            if ($page > 0) {
                $url .= (str_contains($url, '?') ? '&' : '?')."{$list['pages']}={$page}";
            }
            $found = array_diff_key(SourceList::entries($this->read($url), $url, $list), $entries);
            $entries += $found;
            if (! isset($list['pages']) || $found === []) {
                break;
            }
        }
        if ($entries === []) {
            throw new RuntimeException('it answered, but no entries were found: its layout may have changed');
        }

        return $entries;
    }

    private function read(string $url): string
    {
        $parts = parse_url($url);
        $site = "{$parts['scheme']}://{$parts['host']}";
        $this->robots[$site] ??= $this->robots($site);
        if (! $this->robots[$site]->allows(($parts['path'] ?? '/').(isset($parts['query']) ? "?{$parts['query']}" : ''))) {
            throw new RuntimeException('its robots.txt asks automated readers to stay out: take it off the list');
        }

        Sleep::for(1)->second();
        $response = $this->http()->get($url);
        if (! $response->successful()) {
            throw new RuntimeException("it answered {$response->status()}");
        }

        return $response->body();
    }

    private function robots(string $site): RobotsTxt
    {
        $response = $this->http()->get("{$site}/robots.txt");
        if ($response->serverError()) {
            throw new RuntimeException("its robots.txt answered {$response->status()}");
        }

        return new RobotsTxt($response->successful() ? $response->body() : '');
    }

    private function http(): PendingRequest
    {
        return Http::withUserAgent(config('watch.user_agent'))->timeout(60)->connectTimeout(20);
    }
}
