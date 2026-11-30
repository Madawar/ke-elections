<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Registered voters in one ward on one IEBC register (as_of).
 *
 * @property int $id
 * @property int $ward_code
 * @property Carbon $as_of
 * @property int $registered_voters
 * @property string $source_url
 * @property string $source_ref
 * @property int|null $import_batch_id
 */
class RegisteredVoters extends Model
{
    protected $table = 'registered_voters';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'ward_code' => 'integer',
            'as_of' => 'date',
            'registered_voters' => 'integer',
        ];
    }
}
