<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * What one side of a dispute says, in its own words where they were published.
 *
 * @property int $id
 * @property string $dispute_slug
 * @property string $side
 * @property string $position
 * @property string $source_url
 * @property string $source_ref
 * @property string|null $second_source_url
 * @property int|null $import_batch_id
 */
class PartyDisputeSide extends Model
{
    protected $guarded = ['id'];
}
