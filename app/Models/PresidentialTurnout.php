<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Registered voters, valid votes and rejected ballots of a presidential election in one county
 * (or an area: see PresidentialVotes). A figure the source does not print is null.
 *
 * @property int $id
 * @property Carbon $election_date
 * @property int $county_code
 * @property int|null $registered
 * @property int|null $valid_votes
 * @property int|null $rejected
 * @property string $source_url
 * @property string $source_ref
 * @property int|null $import_batch_id
 */
class PresidentialTurnout extends Model
{
    protected $table = 'presidential_turnout';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'election_date' => 'date',
            'county_code' => 'integer',
            'registered' => 'integer',
            'valid_votes' => 'integer',
            'rejected' => 'integer',
        ];
    }
}
