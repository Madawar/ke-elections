<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Something that changed who stood with whom: a coalition formed, a party joined, left, merged or
 * was renamed, a ruling was given.
 *
 * @property int $id
 * @property Carbon $happened_on
 * @property string $precision
 * @property string $kind
 * @property string $title
 * @property string|null $detail
 * @property string|null $parties
 * @property string $source_url
 * @property string|null $second_source_url
 * @property int|null $import_batch_id
 */
class AllianceEvent extends Model
{
    public const KINDS = ['formed', 'joined', 'left', 'merged', 'renamed', 'dissolved', 'ruling', 'registered', 'agreement'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['happened_on' => 'date'];
    }
}
