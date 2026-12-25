<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A party's time in an alliance.
 *
 * @property int $id
 * @property string $alliance_slug
 * @property string $party_abbrev
 * @property string $party_name
 * @property Carbon $joined_on
 * @property string $joined_precision
 * @property Carbon|null $left_on
 * @property string|null $left_precision
 * @property string|null $how_left
 * @property string $source_url
 * @property string $source_ref
 * @property string|null $notes
 * @property int|null $import_batch_id
 */
class AllianceMember extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['joined_on' => 'date', 'left_on' => 'date'];
    }
}
