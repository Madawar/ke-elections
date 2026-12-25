<?php

namespace App\Http\Controllers\Data;

use App\Models\AllianceEvent;
use App\Models\AllianceMember;
use App\Models\OfficeHolder;
use App\Models\Party;
use App\Models\PartyDispute;
use App\Models\PartyDisputeSide;
use App\Models\PartyDisputeStep;
use App\Models\PartyOfficial;
use App\Models\PastWinner;
use App\Models\PresidentialTicket;
use App\Models\PresidentialTurnout;
use App\Models\PresidentialVotes;
use App\Support\PartyDirectory;
use App\Support\RoughDate;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;
use stdClass;

/**
 * GET /data/parties.json: what is on record about each party beside the seats it holds: its
 * officials, its candidates for president and their running mates, the seats it won at past
 * elections, and what has been disputed.
 *
 * Everything is keyed by the party's abbreviation of today, so the record of a party that has
 * changed its name is in one place. `others` names the parties of past elections and alliances
 * that are not among the app's parties (data/sources/parties.csv).
 */
class PartiesController
{
    /** @var array<string, string> any abbreviation, upper case => the party's own of today */
    private array $today = [];

    public function __construct(private PartyDirectory $directory) {}

    public function __invoke(): JsonResponse
    {
        $this->today = $this->directory->today();

        return response()->json([
            'checked_on' => config('data.parties_checked_on'),
            'officials' => $this->officials() ?: new stdClass,
            'tickets' => $this->tickets(),
            'history' => $this->history() ?: new stdClass,
            'disputes' => $this->disputes(),
            'others' => $this->directory->others() ?: new stdClass,
            'allied' => $this->allied(),
        ]);
    }

    /** @return array<string, mixed> */
    private function officials(): array
    {
        $order = array_flip(PartyOfficial::OFFICES);

        return PartyOfficial::query()->with('party')->get()
            ->sortBy(fn (PartyOfficial $o) => [$order[$o->office], $o->position])
            ->groupBy(fn (PartyOfficial $o) => $o->party->abbrev)
            ->map(fn (Collection $of) => $of->map(fn (PartyOfficial $o) => [
                'office' => $o->office,
                'title' => $o->title,
                'name' => $o->person_name,
                'standing' => $o->standing,
                'from' => RoughDate::text($o->from_on, $o->from_precision),
                'until' => RoughDate::text($o->until_on, $o->until_precision),
                'notes' => $o->notes,
                'source_ref' => $o->source_ref,
                'source_url' => $o->source_url,
                'second_source_url' => $o->second_source_url,
            ])->values())->sortKeys()->all();
    }

    /**
     * Running mates, by election and candidate. For the next election only those somebody has named.
     *
     * @return list<array<string, mixed>>
     */
    private function tickets(): array
    {
        return PresidentialTicket::query()->orderBy('election_date')->orderBy('candidate')->get()
            ->map(fn (PresidentialTicket $t) => [
                'date' => $t->election_date->format('Y-m-d'),
                'candidate' => $t->candidate,
                'running_mate' => $t->running_mate,
                'status' => $t->status,
                'on' => $t->status_on?->format('Y-m-d'),
                'notes' => $t->notes,
                'source_ref' => $t->source_ref,
                'source_url' => $t->source_url,
                'second_source_url' => $t->second_source_url,
            ])->all();
    }

    /**
     * What each party did at each past election, newest first: its candidate for president, with
     * their share of the valid votes, and how many of each seat it won on the day.
     *
     * @return array<string, list<array<string, mixed>>>
     */
    private function history(): array
    {
        $out = [];
        $valid = PresidentialTurnout::query()->where('county_code', PresidentialVotes::DECLARED)->get()
            ->mapWithKeys(fn (PresidentialTurnout $t) => [$t->election_date->format('Y-m-d') => $t->valid_votes]);

        foreach (PresidentialVotes::query()->where('county_code', PresidentialVotes::DECLARED)->where('votes', '>', 0)->get() as $v) {
            $date = $v->election_date->format('Y-m-d');
            $entry = &$out[$this->key($v->party_abbrev)][$date];
            $entry['name'] = $v->party_name;
            $entry['candidate'] = $v->candidate;
            $entry['votes'] = $v->votes;
            $entry['share'] = ($valid[$date] ?? 0) > 0 ? round($v->votes / $valid[$date] * 100, 1) : null;
            unset($entry);
        }

        $won = PastWinner::query()->selectRaw('election_date, party_abbrev, MAX(party_name) AS party_name, seat, COUNT(*) AS won')
            ->groupBy('election_date', 'party_abbrev', 'seat')->toBase()->get();
        foreach ($won as $w) {
            $entry = &$out[$this->key($w->party_abbrev)][substr((string) $w->election_date, 0, 10)];
            $entry['name'] ??= $w->party_name;
            $entry['seats'][$w->seat] = (int) $w->won;
            unset($entry);
        }
        // The winners of the latest election are in office_holders, under the party's name of today.
        $latest = OfficeHolder::query()->with('party')->where('basis', 'elected')->whereNotNull('party_id')
            ->where('seat', 'not like', 'nominated_%')->get()->groupBy(fn (OfficeHolder $h) => $h->party->abbrev);
        $then = $this->directory->namesAt(ElectionsController::LATEST);
        foreach ($latest as $abbrev => $held) {
            $entry = &$out[$abbrev][ElectionsController::LATEST];
            $entry['name'] ??= $then[$held->first()->party_id][1] ?? $held->first()->party->name;
            $entry['seats'] = $held->countBy('seat')->all();
            unset($entry);
        }
        unset($out[Party::INDEPENDENT]);

        return collect($out)->map(fn (array $of) => collect($of)->sortKeysDesc()
            ->map(fn (array $e, string $date) => ['date' => $date] + $e + ['seats' => new stdClass])->values()->all())
            ->sortKeys()->all();
    }

    /** @return list<array<string, mixed>> the ones with the latest step first */
    private function disputes(): array
    {
        $sides = PartyDisputeSide::query()->orderBy('side')->get()->groupBy('dispute_slug');
        $steps = PartyDisputeStep::query()->orderBy('step')->get()->groupBy('dispute_slug');

        return PartyDispute::query()->get()->map(fn (PartyDispute $d) => [
            'id' => $d->slug,
            'title' => $d->title,
            'parties' => array_values(array_unique(array_map($this->key(...), explode(';', $d->parties)))),
            'state' => $d->state,
            'question' => $d->question,
            'not_decided' => $d->not_decided,
            'as_of' => $d->as_of->format('Y-m-d'),
            'sides' => collect($sides->get($d->slug) ?? [])->map(fn (PartyDisputeSide $s) => [
                'side' => $s->side,
                'position' => $s->position,
                'source_ref' => $s->source_ref,
                'source_url' => $s->source_url,
                'second_source_url' => $s->second_source_url,
            ])->values(),
            'steps' => collect($steps->get($d->slug) ?? [])->map(fn (PartyDisputeStep $s) => [
                'date' => RoughDate::text($s->happened_on, $s->precision),
                'body' => $s->body,
                'text' => $s->what_happened,
                'source_ref' => $s->source_ref,
                'source_url' => $s->source_url,
                'second_source_url' => $s->second_source_url,
            ])->values(),
        ])->sortByDesc(fn (array $d) => $d['steps']->last()['date'] ?? '')->values()->all();
    }

    /** @return list<string> the parties the Alliances page has something about */
    private function allied(): array
    {
        return AllianceMember::query()->distinct()->pluck('party_abbrev')
            ->concat(AllianceEvent::query()->pluck('parties')->flatMap(fn (string $p) => explode(';', $p)))
            ->filter()->map($this->key(...))->unique()->sort()->values()->all();
    }

    private function key(string $abbrev): string
    {
        return $this->today[strtoupper($abbrev)] ?? $abbrev;
    }
}
