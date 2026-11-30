<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * IEBC registered voters per ward, one row per ward and register (as_of). Constituency, county
 * and national figures are sums of the wards, never stored: IEBC's own totals add up exactly.
 * Imported only through `php artisan data:import voters`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('registered_voters', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('ward_code');
            $table->date('as_of');
            $table->unsignedInteger('registered_voters');
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['ward_code', 'as_of']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('registered_voters');
    }
};
