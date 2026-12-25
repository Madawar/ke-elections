<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A coalition, merger, electoral pact or government arrangement between parties.
 *
 * @property int $id
 * @property string $slug
 * @property string $name
 * @property string $short_name the name it stood under
 * @property string|null $short_name_now the name it goes by today, if that has changed
 * @property string $kind
 * @property Carbon $formed_on
 * @property string $formed_precision
 * @property Carbon|null $ended_on
 * @property string|null $ended_precision
 * @property int|null $election_year
 * @property string|null $presidential_candidate
 * @property string $source_url
 * @property string $source_ref
 * @property string|null $notes
 * @property int|null $import_batch_id
 */
class Alliance extends Model
{
    public const KINDS = ['coalition_registered', 'merger', 'electoral_pact', 'government_arrangement'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['formed_on' => 'date', 'ended_on' => 'date', 'election_year' => 'integer'];
    }
}
