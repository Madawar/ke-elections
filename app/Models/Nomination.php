<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A candidate's nomination for an election; status tracks it through to elected/lost.
 *
 * @property int $id
 * @property int $election_year
 * @property string $seat
 * @property string $unit_level
 * @property int $unit_code
 * @property string $candidate_name
 * @property int|null $party_id null for an independent, or if no party is named yet
 * @property bool $party_unnamed declared without saying which party
 * @property string $status
 * @property Carbon|null $status_on the date the document gives
 * @property string $source_url
 * @property string|null $source_ref the document that proves the status
 * @property string|null $second_source_url
 * @property string|null $notes
 * @property int|null $import_batch_id
 * @property-read Party|null $party
 */
class Nomination extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'election_year' => 'integer',
            'unit_code' => 'integer',
            'party_id' => 'integer',
            'party_unnamed' => 'boolean',
            'status_on' => 'date',
        ];
    }

    /** @return BelongsTo<Party, $this> */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /** @return BelongsTo<ImportBatch, $this> */
    public function importBatch(): BelongsTo
    {
        return $this->belongsTo(ImportBatch::class);
    }
}
