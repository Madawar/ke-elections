<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * One county's figures from a KNBS census (Volume I tables), keyed by county code + census date.
 *
 * @property int $id
 * @property int $county_code
 * @property Carbon $census_date
 * @property int $population
 * @property int $male
 * @property int $female
 * @property int $intersex
 * @property int $household_population
 * @property int $households
 * @property string $average_household_size
 * @property string $land_area_sq_km
 * @property int $density_per_sq_km
 * @property string $source_url
 * @property string $source_ref
 * @property int|null $import_batch_id
 */
class CensusCounty extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'county_code' => 'integer',
            'census_date' => 'date',
            'population' => 'integer',
            'male' => 'integer',
            'female' => 'integer',
            'intersex' => 'integer',
            'household_population' => 'integer',
            'households' => 'integer',
            'average_household_size' => 'decimal:1',
            'land_area_sq_km' => 'decimal:1',
            'density_per_sq_km' => 'integer',
        ];
    }
}
