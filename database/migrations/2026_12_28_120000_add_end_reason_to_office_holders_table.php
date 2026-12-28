<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Why a term ended before the next general election, where a report says so: the holder died, joined
 * the Cabinet, won another seat, resigned or was removed, or a court cancelled the election. The
 * report is the row's vacancy_source_url.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('office_holders', function (Blueprint $table) {
            $table->string('end_reason', 20)->nullable()->after('ended_on');
        });
    }

    public function down(): void
    {
        Schema::table('office_holders', function (Blueprint $table) {
            $table->dropColumn('end_reason');
        });
        // So that migrating again reads the holder files again, reasons and all (data:sync).
        DB::table('import_batches')->where('kind', 'holders')->delete();
    }
};
