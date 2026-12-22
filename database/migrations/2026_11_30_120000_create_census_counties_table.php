<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * KNBS census figures per county, keyed by IEBC county code and census date (2019-08-24 for the
 * 2019 census). Imported only through `php artisan data:import census`.
 * Household figures exclude the special population (travellers, institutions, hotels), so
 * household_population is smaller than population; KNBS prints both.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('census_counties', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('county_code');
            $table->date('census_date');
            $table->unsignedInteger('population');
            $table->unsignedInteger('male');
            $table->unsignedInteger('female');
            $table->unsignedInteger('intersex');
            $table->unsignedInteger('household_population');
            $table->unsignedInteger('households');
            $table->decimal('average_household_size', 4, 1);
            $table->decimal('land_area_sq_km', 9, 1);
            $table->unsignedInteger('density_per_sq_km');
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['county_code', 'census_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('census_counties');
    }
};
