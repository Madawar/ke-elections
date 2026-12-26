<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A candidate for president and their running mate.
 *
 * @property int $id
 * @property Carbon $election_date
 * @property string $candidate the name as in presidential_votes or nominations
 * @property string $running_mate
 * @property string $status
 * @property Carbon|null $status_on
 * @property string $source_url
 * @property string $source_ref
 * @property string|null $second_source_url
 * @property string|null $notes
 * @property int|null $import_batch_id
 */
class PresidentialTicket extends Model
{
    /** How sure the running mate is: `stood` is for elections that have been held. */
    public const STATUSES = ['stood', 'named_by_party', 'named_by_candidate', 'cleared'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['election_date' => 'date', 'status_on' => 'date'];
    }
}
