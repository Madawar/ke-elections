<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A dispute about a party: its name, officials, registration or tickets. The same record is shown on the page of every party in it.
 *
 * @property int $id
 * @property string $slug
 * @property string $title
 * @property string $parties
 * @property string $state
 * @property string $question
 * @property string $not_decided
 * @property Carbon $as_of
 * @property int|null $import_batch_id
 */
class PartyDispute extends Model
{
    /** `no_case`: two accounts that nobody has been asked to decide between. */
    public const STATES = ['open', 'appeal', 'decided', 'withdrawn', 'no_case'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['as_of' => 'date'];
    }
}
