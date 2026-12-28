<?php

namespace App\Support;

use App\Enums\Seat;
use App\Models\OfficeHolder;
use App\Models\Party;
use Illuminate\Support\Facades\File;
use Throwable;

/**
 * The picture a link to a place or a party shows in WhatsApp, Facebook or X: who represents the
 * place, or the seats the party holds, from the same records as the page, with their source and
 * date. It is drawn the first time somebody shares the link and kept in storage under a name made
 * from what is on it, so a change in the records is a new picture.
 *
 * @phpstan-type Row array{seat: string, label: string, text: string, note: string, held?: int, of?: int}
 * @phpstan-type Content array{title: string, sub: string, rows: list<Row>, county: int|null, source: string, site: string}
 */
class LinkPicture
{
    /** Drawn differently from now on: raise it, and every picture is made again. */
    private const LOOK = 1;

    private const LABELS = ['governor' => 'Governor', 'senator' => 'Senator', 'woman_rep' => 'Woman Rep', 'mp' => 'MP', 'mca' => 'MCA'];

    private const PLURALS = ['governor' => 'Governors', 'senator' => 'Senators', 'woman_rep' => 'Woman Reps', 'mp' => 'MPs', 'mca' => 'MCAs'];

    public function __construct(private UnitDirectory $units, private LinkPictureDrawing $drawing) {}

    /** The address of a place's picture for its page, or null where none can be drawn. */
    public function urlForUnit(string $level, int $code): ?string
    {
        return $this->url("{$level}/{$code}", fn () => $this->unit($level, $code));
    }

    public function urlForParty(string $abbrev): ?string
    {
        return $this->url('party/'.strtolower($abbrev), fn () => $this->party($abbrev));
    }

    /** @param  callable(): ?array<string, mixed>  $content */
    private function url(string $path, callable $content): ?string
    {
        // The page matters more than its picture: without one, the link shows the site's own.
        $what = $this->drawing->available() ? rescue($content) : null;

        return $what === null ? null : rtrim((string) config('app.url'), '/')."/og/{$path}.png?v=".substr($this->name($what), 0, 8);
    }

    /**
     * The file with this picture, drawn if it is not there yet; null when it could not be.
     *
     * @param  Content  $content
     */
    public function file(array $content): ?string
    {
        $path = storage_path('app/og/'.$this->name($content).'.png');
        if (is_file($path)) {
            return $path;
        }
        if (! $this->drawing->available()) {
            return null;
        }
        try {
            File::ensureDirectoryExists(dirname($path));
            // Written beside it and moved, so nobody is ever sent half a picture.
            $temporary = $path.'.'.bin2hex(random_bytes(4));
            File::put($temporary, $this->drawing->png($content));
            File::move($temporary, $path);

            return $path;
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }

    /** @param  array<string, mixed>  $content */
    private function name(array $content): string
    {
        return hash('sha256', self::LOOK.json_encode($content, JSON_THROW_ON_ERROR));
    }

    /** @return Content|null */
    public function unit(string $level, int $code): ?array
    {
        $unit = in_array($level, ['county', 'constituency', 'ward'], true) ? $this->units->find($level, $code) : null;
        if ($unit === null) {
            return null;
        }
        $places = collect([$unit, ...$this->units->ancestors($level, $code)])->keyBy('level');
        $seats = array_values(array_filter(
            [Seat::Mca, Seat::Mp, Seat::Governor, Seat::Senator, Seat::WomanRep],
            fn (Seat $s) => $places->has($s->level()),
        ));
        $terms = OfficeHolder::query()->with('party')
            ->where(function ($query) use ($seats, $places) {
                foreach ($seats as $s) {
                    $query->orWhere(fn ($q) => $q->where('seat', $s->value)->where('unit_code', $places[$s->level()]['code']));
                }
            })
            ->orderBy('started_on')->get()->groupBy('seat');

        $rows = [];
        $urls = [];
        foreach ($seats as $s) {
            /** @var OfficeHolder|null $last the sitting holder, or the last one there was */
            $last = $terms->get($s->value)?->sortBy(fn (OfficeHolder $h) => $h->ended_on === null)->last();
            if ($last !== null) {
                $urls[] = $last->ended_on === null ? $last->source_url : (string) ($last->vacancy_source_url ?? $last->source_url);
            }
            $rows[] = [
                'seat' => $s->value,
                'label' => self::LABELS[$s->value],
                ...match (true) {
                    $last === null => ['text' => 'No approved data yet', 'note' => ''],
                    $last->ended_on !== null => ['text' => 'Vacant', 'note' => 'since '.$last->ended_on->format('j F Y')],
                    default => ['text' => $last->holder_name, 'note' => $last->party_id === null ? 'Independent' : $last->party->abbrev],
                },
            ];
        }

        return [
            'title' => $unit['name'],
            'sub' => match ($level) {
                'ward' => sprintf('Ward in %s constituency, %s county', $places['constituency']['name'], $places['county']['name']),
                'constituency' => sprintf('Constituency in %s county', $places['county']['name']),
                default => 'County',
            },
            'rows' => $rows,
            'county' => $places['county']['code'],
            'source' => $this->source($urls),
            'site' => $this->site(),
        ];
    }

    /** @return Content|null null for a party that is only in past elections: it has no seats to count */
    public function party(string $abbrev): ?array
    {
        $party = Party::query()->where('abbrev', $abbrev)->first();
        if ($party === null) {
            return null;
        }
        $held = OfficeHolder::query()->current()->where('party_id', $party->id)
            ->whereIn('seat', array_keys(self::PLURALS))->get(['seat', 'source_url']);
        $rows = [];
        foreach (self::PLURALS as $seat => $label) {
            $n = $held->where('seat', $seat)->count();
            $of = ['county' => 47, 'constituency' => 290, 'ward' => 1450][Seat::from($seat)->level()];
            $rows[] = ['seat' => $seat, 'label' => $label, 'text' => number_format($n), 'note' => 'of '.number_format($of), 'held' => $n, 'of' => $of];
        }

        return [
            'title' => $party->name,
            'sub' => "{$party->abbrev}: elected seats held now, across Kenya",
            'rows' => $rows,
            'county' => null,
            'source' => $this->source($held->pluck('source_url')->all()),
            'site' => $this->site(),
        ];
    }

    /**
     * Where the names come from, as the share cards say it (resources/js/lib/export/format.ts): IEBC
     * and the Gazette first, then other sites by name; and the date of the newest record.
     *
     * @param  array<int, string|null>  $urls
     */
    private function source(array $urls): string
    {
        $hosts = collect($urls)->map(fn (?string $url) => preg_replace('/^www\./', '', (string) parse_url((string) $url, PHP_URL_HOST)))
            ->filter()->unique();
        $official = fn (string $host) => preg_match('/(^|\.)(iebc\.or\.ke|gazettes\.africa|kenyalaw\.org)$/', $host) === 1;
        $others = $hosts->reject($official)->sort()->values();
        $names = collect($others->count() < $hosts->count() || $others->isEmpty() ? ['IEBC gazette notices'] : [])->concat($others);
        $asOf = max(OfficeHolder::query()->max('started_on'), OfficeHolder::query()->max('ended_on'));

        return 'Source: '.$names->join(', ', ' and ').'.'
            .($asOf ? ' Data as of '.date('j F Y', (int) strtotime((string) $asOf)).'.' : '');
    }

    private function site(): string
    {
        return (string) preg_replace('#^https?://|/$#', '', (string) config('app.url'));
    }
}
