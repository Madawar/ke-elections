<?php

namespace App\Http\Controllers\Data;

use App\Enums\Seat;
use App\Models\Alliance;
use App\Models\AllianceEvent;
use App\Models\AllianceMember;
use App\Models\CandidateCount;
use App\Models\OfficeHolder;
use App\Models\Party;
use App\Models\PastWinner;
use App\Models\PresidentialTurnout;
use App\Models\PresidentialVotes;
use DateTimeInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;
use stdClass;

/**
 * GET /data/elections.json: past presidential votes per county, who won each seat at each general
 * election, and which parties stood together when, for the "Elections" tab.
 *
 * Every candidate is sent, whatever their share, in order of their votes in Kenya. Kenya's totals
 * are the ones IEBC declared, not sums of the counties.
 */
class ElectionsController
{
    /** The general election whose winners are in office_holders. */
    private const LATEST = '2022-08-09';

    private const SEATS = [Seat::Governor, Seat::Senator, Seat::WomanRep, Seat::Mp, Seat::Mca];

    public function __invoke(): JsonResponse
    {
        return response()->json([
            'presidential' => $this->presidential(),
            'winners' => $this->winners(),
            'contests' => $this->contests(),
            'alliances' => $this->alliances(),
            'events' => $this->events(),
        ]);
    }

    /** @return list<array<string, mixed>> oldest first */
    private function presidential(): array
    {
        $turnout = PresidentialTurnout::query()->orderBy('county_code')->get()
            ->groupBy(fn (PresidentialTurnout $t) => $t->election_date->format('Y-m-d'));

        return PresidentialVotes::query()->orderBy('election_date')->orderBy('county_code')->get()
            ->groupBy(fn (PresidentialVotes $v) => $v->election_date->format('Y-m-d'))
            ->map(function (Collection $rows, string $date) use ($turnout) {
                $candidates = $rows->groupBy('candidate')
                    ->map(fn (Collection $of) => [
                        'name' => $of->first()->candidate,
                        'party' => $of->first()->party_abbrev,
                        'party_name' => $of->first()->party_name,
                        'votes' => $of->firstWhere('county_code', PresidentialVotes::DECLARED)?->votes,
                    ])
                    ->sortBy([['votes', 'desc'], ['name', 'asc']])->values();
                $order = $candidates->pluck('name')->flip();

                $areas = [];
                foreach ($rows->where('county_code', '!=', PresidentialVotes::DECLARED) as $r) {
                    $areas[$r->county_code][$order[$r->candidate]] = $r->votes;
                }
                foreach ($areas as &$votes) {
                    ksort($votes);
                    $votes = array_values($votes);
                }
                unset($votes);

                $ballots = [];
                foreach ($turnout->get($date) ?? [] as $t) {
                    $ballots[$t->county_code] = [$t->registered, $t->valid_votes, $t->rejected];
                }
                $kenya = $ballots[PresidentialVotes::DECLARED] ?? null;
                unset($ballots[PresidentialVotes::DECLARED]);

                return [
                    'date' => $date,
                    'source_url' => $rows->first()->source_url,
                    'source_ref' => $rows->first()->source_ref,
                    'candidates' => $candidates,
                    // By county code, candidates in the order above. 0: voters abroad.
                    'votes' => $areas ?: new stdClass,
                    // [registered, valid votes, rejected], null where the source prints none.
                    'ballots' => $ballots ?: new stdClass,
                    'kenya' => $kenya,
                ];
            })->values()->all();
    }

    /**
     * Who won each seat, by general election, oldest first: [name, party, source]. The source is
     * an index into `sources`.
     *
     * @return list<array<string, mixed>>
     */
    private function winners(): array
    {
        $seats = array_map(fn (Seat $s) => $s->value, self::SEATS);
        $elections = PastWinner::query()->whereIn('seat', $seats)->orderBy('election_date')->orderBy('unit_code')->get()
            ->map(fn (PastWinner $w) => [
                'date' => $w->election_date->format('Y-m-d'), 'seat' => $w->seat, 'code' => $w->unit_code,
                'name' => $w->winner_name, 'party' => $w->party_abbrev, 'party_name' => $w->party_name, 'url' => $w->source_url,
            ])
            ->groupBy('date');

        $latest = OfficeHolder::query()->with('party')->whereIn('seat', $seats)->where('basis', 'elected')->orderBy('unit_code')->get()
            ->map(fn (OfficeHolder $h) => [
                'date' => self::LATEST, 'seat' => $h->seat, 'code' => $h->unit_code, 'name' => $h->holder_name,
                'party' => $h->party->abbrev ?? Party::INDEPENDENT, 'party_name' => $h->party->name ?? 'Independent',
                'url' => $h->source_url,
            ]);
        if ($latest->isNotEmpty()) {
            $elections->put(self::LATEST, $latest);
        }

        return $elections->map(function (Collection $rows, string $date) use ($seats) {
            $sources = $rows->pluck('url')->unique()->values();
            $index = $sources->flip();
            $parties = $rows->pluck('party_name', 'party')->sortKeys();

            return [
                'date' => $date,
                'sources' => $sources,
                'parties' => $parties,
                'seats' => collect($seats)->mapWithKeys(fn (string $seat) => [
                    $seat => $rows->where('seat', $seat)
                        ->mapWithKeys(fn (array $w) => [$w['code'] => [$w['name'], $w['party'], $index[$w['url']]]])
                        ->all() ?: new stdClass,
                ]),
            ];
        })->values()->all();
    }

    /** @return list<array<string, mixed>> how many stood for each seat, oldest election first */
    private function contests(): array
    {
        $order = array_flip(Seat::values());

        return CandidateCount::query()->orderBy('election_year')->get()
            ->sortBy(fn (CandidateCount $c) => [$c->election_year, $order[$c->seat]])
            ->map(fn (CandidateCount $c) => [
                'year' => $c->election_year,
                'seat' => $c->seat,
                'seats' => $c->seats,
                'candidates' => $c->candidates,
                'independents' => $c->independents,
                'women' => $c->women,
                'source_url' => $c->source_url,
                'source_ref' => $c->source_ref,
            ])->values()->all();
    }

    /** @return list<array<string, mixed>> in order of when they were formed */
    private function alliances(): array
    {
        $members = AllianceMember::query()->orderBy('party_abbrev')->orderBy('joined_on')->get()->groupBy('alliance_slug');

        return Alliance::query()->orderBy('formed_on')->orderBy('slug')->get()->map(fn (Alliance $a) => [
            'id' => $a->slug,
            'name' => $a->name,
            'short_name' => $a->short_name,
            'short_name_now' => $a->short_name_now,
            'kind' => $a->kind,
            'formed' => $this->rough($a->formed_on, $a->formed_precision),
            'ended' => $this->rough($a->ended_on, $a->ended_precision),
            'election_year' => $a->election_year,
            'candidate' => $a->presidential_candidate,
            'notes' => $a->notes,
            'source_url' => $a->source_url,
            'source_ref' => $a->source_ref,
            'members' => collect($members->get($a->slug) ?? [])->map(fn (AllianceMember $m) => [
                'party' => $m->party_abbrev,
                'party_name' => $m->party_name,
                'joined' => $this->rough($m->joined_on, $m->joined_precision),
                'left' => $this->rough($m->left_on, $m->left_precision),
                'how_left' => $m->how_left,
                'notes' => $m->notes,
                'source_url' => $m->source_url,
            ])->values(),
        ])->all();
    }

    /** @return list<array<string, mixed>> newest first */
    private function events(): array
    {
        return AllianceEvent::query()->orderByDesc('happened_on')->orderBy('title')->get()->map(fn (AllianceEvent $e) => [
            'date' => $this->rough($e->happened_on, $e->precision),
            'kind' => $e->kind,
            'title' => $e->title,
            'detail' => $e->detail,
            'parties' => $e->parties === null ? [] : explode(';', $e->parties),
            'source_url' => $e->source_url,
            'second_source_url' => $e->second_source_url,
        ])->all();
    }

    /** As much of a date as is known: "2017", "2017-01" or "2017-01-11". */
    private function rough(?DateTimeInterface $date, ?string $precision): ?string
    {
        return $date?->format(match ($precision) {
            'year' => 'Y',
            'month' => 'Y-m',
            default => 'Y-m-d',
        });
    }
}
