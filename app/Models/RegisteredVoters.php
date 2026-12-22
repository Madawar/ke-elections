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
 * @property int|null $male_18_35 null for a register IEBC gives no breakdown for
 * @property int|null $female_18_35
 * @property int|null $others_18_35
 * @property int|null $male_36_plus
 * @property int|null $female_36_plus
 * @property int|null $others_36_plus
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
            'male_18_35' => 'integer',
            'female_18_35' => 'integer',
            'others_18_35' => 'integer',
            'male_36_plus' => 'integer',
            'female_36_plus' => 'integer',
            'others_36_plus' => 'integer',
        ];
    }
}
