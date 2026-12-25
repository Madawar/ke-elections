<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * One presidential candidate's votes in one county at one election.
 *
 * @property int $id
 * @property Carbon $election_date
 * @property int $county_code
 * @property string $candidate
 * @property string $party_abbrev
 * @property string $party_name
 * @property int $votes
 * @property string $source_url
 * @property string $source_ref
 * @property int|null $import_batch_id
 */
class PresidentialVotes extends Model
{
    /** Voters outside the counties: abroad (IEBC prints no separate figure for prisons). */
    public const ABROAD = 0;

    /**
     * Kenya's total as IEBC declared it. It is kept beside the counties, never worked out from
     * them: in August 2017 the two differ by a few votes.
     */
    public const DECLARED = 99;

    protected $table = 'presidential_votes';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['election_date' => 'date', 'county_code' => 'integer', 'votes' => 'integer'];
    }
}
