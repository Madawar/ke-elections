<?php

namespace App\Http\Controllers\Data;

use App\Enums\NominationStatus;
use App\Models\Nomination;
use App\Models\Party;
use Illuminate\Http\JsonResponse;

/**
 * GET /data/nominations.json: everyone recorded as standing at the next general election, each
 * with the document that proves how far they have got. An empty list is an answer too: it says
 * when we last looked and found nothing that can be proved.
 *
 * In order of name, never of party, poll or chance. Party-list seats are not included.
 */
class NominationsController
{
    public function __invoke(): JsonResponse
    {
        $year = (int) config('data.next_election');
        $rows = Nomination::query()->with('party')->where('election_year', $year)
            ->where('seat', 'not like', 'nominated_%')
            ->orderBy('candidate_name')->get();

        return response()->json([
            'year' => $year,
            'checked_on' => config('data.nominations_checked_on'),
            'statuses' => NominationStatus::values(),
            'nominations' => $rows->map(fn (Nomination $n) => [
                'seat' => $n->seat,
                'level' => $n->unit_level,
                'code' => $n->unit_code,
                'name' => $n->candidate_name,
                // Null: they have declared but not said which party they will stand for.
                'party' => $n->party_unnamed ? null : ($n->party->abbrev ?? Party::INDEPENDENT),
                'party_name' => $n->party_unnamed ? null : ($n->party->name ?? 'Independent'),
                'status' => $n->status,
                'on' => $n->status_on?->format('Y-m-d'),
                'source_ref' => $n->source_ref,
                'source_url' => $n->source_url,
                'second_source_url' => $n->second_source_url,
                'notes' => $n->notes,
            ]),
        ]);
    }
}
