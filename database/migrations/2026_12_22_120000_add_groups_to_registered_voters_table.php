<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sex by age band, as IEBC publishes the register from December 2026. Null for a register without
 * the breakdown (2022). The import checks that the six add up to registered_voters.
 */
return new class extends Migration
{
    private const GROUPS = [
        'male_18_35', 'female_18_35', 'others_18_35',
        'male_36_plus', 'female_36_plus', 'others_36_plus',
    ];

    public function up(): void
    {
        Schema::table('registered_voters', function (Blueprint $table) {
            $after = 'registered_voters';
            foreach (self::GROUPS as $group) {
                $table->unsignedInteger($group)->nullable()->after($after);
                $after = $group;
            }
        });
    }

    public function down(): void
    {
        Schema::table('registered_voters', fn (Blueprint $table) => $table->dropColumn(self::GROUPS));
    }
};
