<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Who won a seat at a general election before 2022, and on which party's ticket, as declared then.
 * The winners of 2022 are in office_holders, with everyone who has held the seat since.
 *
 * @property int $id
 * @property Carbon $election_date
 * @property string $seat
 * @property string $unit_level
 * @property int $unit_code
 * @property string $winner_name
 * @property string $party_abbrev
 * @property string $party_name
 * @property string $source_url
 * @property string $source_ref
 * @property string|null $notes
 * @property int|null $import_batch_id
 */
class PastWinner extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['election_date' => 'date', 'unit_code' => 'integer'];
    }
}
