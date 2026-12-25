<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * How many people IEBC cleared to stand for one kind of seat at a general election, in all of Kenya.
 *
 * @property int $id
 * @property int $election_year
 * @property string $seat
 * @property int $seats
 * @property int $candidates
 * @property int $independents
 * @property int|null $women null where the source prints none
 * @property string $source_url
 * @property string $source_ref
 * @property string|null $notes
 * @property int|null $import_batch_id
 */
class CandidateCount extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'election_year' => 'integer',
            'seats' => 'integer',
            'candidates' => 'integer',
            'independents' => 'integer',
            'women' => 'integer',
        ];
    }
}
