<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Someone who holds, held or has been named for an office of a party, as of the day the source was read.
 *
 * @property int $id
 * @property int $party_id
 * @property string $office
 * @property string $title the party's own word for the office
 * @property string $person_name
 * @property string $standing
 * @property Carbon|null $from_on
 * @property string|null $from_precision
 * @property Carbon|null $until_on
 * @property string|null $until_precision
 * @property Carbon $as_of
 * @property int $position
 * @property string $source_url
 * @property string $source_ref
 * @property string|null $second_source_url
 * @property string|null $notes
 * @property int|null $import_batch_id
 * @property Party $party
 */
class PartyOfficial extends Model
{
    /** In the order a party's page lists them. */
    public const OFFICES = ['party_leader', 'deputy_party_leader', 'chairperson', 'secretary_general', 'treasurer'];

    /** `designate`: named by the party, which says a step to confirm it is still to come. */
    public const STANDINGS = ['current', 'acting', 'designate', 'contested', 'former'];

    protected $guarded = ['id'];

    /** @return BelongsTo<Party, $this> */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    protected function casts(): array
    {
        return ['from_on' => 'date', 'until_on' => 'date', 'as_of' => 'date', 'position' => 'integer'];
    }
}
