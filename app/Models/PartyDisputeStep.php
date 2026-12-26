<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * One dated step of a dispute: who did or decided what.
 *
 * @property int $id
 * @property string $dispute_slug
 * @property int $step
 * @property Carbon $happened_on
 * @property string $precision
 * @property string $body
 * @property string $what_happened
 * @property string $source_url
 * @property string $source_ref
 * @property string|null $second_source_url
 * @property int|null $import_batch_id
 */
class PartyDisputeStep extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['happened_on' => 'date', 'step' => 'integer'];
    }
}
