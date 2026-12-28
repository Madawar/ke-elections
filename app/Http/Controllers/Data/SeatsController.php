<?php

namespace App\Http\Controllers\Data;

use App\Enums\Seat;
use App\Models\ImportBatch;
use App\Models\OfficeHolder;
use App\Models\Party;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use stdClass;

/**
 * GET /data/seats.json: current office holders, vacant seats, parties and seat/chamber totals for
 * the public map. Public and cacheable. Independents are reported under the party "IND".
 * Chamber counts exclude the Speakers (they are not office_holders seats).
 */
class SeatsController
{
    public function __invoke(): JsonResponse
    {
        $parties = Party::query()->with('aliases')->orderBy('abbrev')->get();

        /** @var array<int, string> $abbrevById */
        $abbrevById = [];
        $partyList = [];
        foreach ($parties as $p) {
            $abbrevById[$p->id] = $p->abbrev;
            $partyList[] = [
                'abbrev' => $p->abbrev,
                'name' => $p->name,
                'coalition_2022' => $p->coalition_2022,
                'colour' => $p->display_colour,
                'status' => $p->status,
                'source_url' => $p->source_url,
                // Former abbreviations (a rename), oldest first, for the party's page and search.
                'former_names' => $p->aliases->sortBy('effective_on')->values()
                    ->map(fn ($a) => ['abbrev' => $a->alias, 'name' => $a->name, 'effective_on' => $a->effective_on?->format('Y-m-d')])->all(),
            ];
        }

        $seatOrder = implode(',', array_fill(0, count(Seat::values()), '?'));
        $current = OfficeHolder::query()->whereNull('ended_on')
            ->orderByRaw("FIELD(seat, {$seatOrder})", Seat::values())
            ->orderBy('unit_level')->orderBy('unit_code')->orderBy('holder_name')
            ->get();

        $holders = [];
        /** @var array<string, array<string, int>> $bySeat seat => party => count */
        $bySeat = array_fill_keys(array_diff(Seat::values(), [Seat::President->value]), []);
        foreach ($current as $h) {
            $party = $h->party_id === null ? Party::INDEPENDENT : $abbrevById[$h->party_id];
            $holders[] = [
                'seat' => $h->seat,
                'level' => $h->unit_level,
                'code' => $h->unit_code,
                'name' => $h->holder_name,
                'party' => $party,
                'basis' => $h->basis,
                'started_on' => $h->started_on->format('Y-m-d'),
                'source_url' => $h->source_url,
                'confidence' => $h->confidence,
            ];
            $bySeat[$h->seat][$party] = ($bySeat[$h->seat][$party] ?? 0) + 1;
        }

        if (array_filter($bySeat, fn (array $counts) => isset($counts[Party::INDEPENDENT])) !== []) {
            $partyList[] = ['abbrev' => Party::INDEPENDENT, 'name' => 'Independent', 'coalition_2022' => null, 'colour' => null, 'status' => null, 'source_url' => null, 'former_names' => []];
        }

        $totals = [];
        foreach ($bySeat as $seat => $counts) {
            $totals[$seat] = $this->counts([$counts]);
        }

        $chamber = fn (array $seats) => $this->counts(array_map(fn (Seat $s) => $bySeat[$s->value], $seats));

        $asOf = ImportBatch::query()->whereIn('kind', ['holders', 'parties'])->max('imported_at');
        $dataAsOf = max(OfficeHolder::query()->max('started_on'), OfficeHolder::query()->max('ended_on'));

        return response()->json([
            'as_of' => $asOf ? substr((string) $asOf, 0, 10) : null,
            'data_as_of' => $dataAsOf ? substr((string) $dataAsOf, 0, 10) : null,
            'parties' => $partyList,
            'holders' => $holders,
            'vacancies' => $this->vacancies($current),
            'ended' => $this->ended($abbrevById),
            'totals' => $totals,
            'chambers' => [
                'national_assembly' => $chamber(Seat::nationalAssembly()),
                'senate' => $chamber(Seat::senate()),
            ],
        ]);
    }

    /**
     * The elected seats nobody holds because the last term ended and no successor is recorded: since
     * when, the by-election if one is set, and the notice. A vacant seat is in no party's count.
     *
     * @param  Collection<int, OfficeHolder>  $current
     * @return list<array{seat:string,level:string,code:int,since:string,by_election_on:string|null,source_url:string|null}>
     */
    private function vacancies(Collection $current): array
    {
        $unit = fn (OfficeHolder $h) => "{$h->seat}|{$h->unit_code}";
        $nominated = array_filter(Seat::cases(), fn (Seat $s) => $s->isNominated());

        return OfficeHolder::query()->whereNotNull('ended_on')
            ->whereNotIn('seat', array_map(fn (Seat $s) => $s->value, $nominated))
            ->orderBy('seat')->orderBy('unit_code')->orderBy('started_on')
            ->get()
            ->keyBy($unit) // the last term of each seat
            ->diffKeys($current->keyBy($unit))
            ->map(fn (OfficeHolder $h) => [
                'seat' => $h->seat,
                'level' => $h->unit_level,
                'code' => $h->unit_code,
                'since' => $h->ended_on->format('Y-m-d'),
                'by_election_on' => $h->by_election_on?->format('Y-m-d'),
                'source_url' => $h->vacancy_source_url,
            ])->values()->all();
    }

    /**
     * The terms in elected seats that ended before the next general election, oldest first: who held
     * the seat, for which party, when they left it and, where a report says so, why (`reason`, with
     * the report in `notice`). The seat's holder now is in `holders`.
     *
     * @param  array<int, string>  $abbrevById
     * @return list<array{seat:string,level:string,code:int,name:string,party:string,ended_on:string,source_url:string|null,reason:string|null,notice:string|null}>
     */
    private function ended(array $abbrevById): array
    {
        $elected = array_filter(Seat::cases(), fn (Seat $s) => ! $s->isNominated());

        return OfficeHolder::query()->whereNotNull('ended_on')
            ->whereIn('seat', array_map(fn (Seat $s) => $s->value, $elected))
            ->orderBy('ended_on')->orderBy('seat')->orderBy('unit_code')
            ->get()
            ->map(fn (OfficeHolder $h) => [
                'seat' => $h->seat,
                'level' => $h->unit_level,
                'code' => $h->unit_code,
                'name' => $h->holder_name,
                'party' => $h->party_id === null ? Party::INDEPENDENT : $abbrevById[$h->party_id],
                'ended_on' => $h->ended_on->format('Y-m-d'),
                'source_url' => $h->source_url,
                'reason' => $h->end_reason,
                'notice' => $h->vacancy_source_url,
            ])->values()->all();
    }

    /**
     * Sum party counts, largest first; an empty object (not a JSON array) when there are none.
     *
     * @param  array<array<string, int>>  $groups
     * @return array<string, int>|stdClass
     */
    private function counts(array $groups): array|stdClass
    {
        $sum = [];
        foreach ($groups as $counts) {
            foreach ($counts as $party => $n) {
                $sum[$party] = ($sum[$party] ?? 0) + $n;
            }
        }
        arsort($sum);

        return $sum === [] ? new stdClass : $sum;
    }
}
