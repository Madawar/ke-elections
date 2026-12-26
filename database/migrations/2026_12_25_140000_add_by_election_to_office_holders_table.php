<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A term that ended with nobody after it leaves the seat vacant: the date the by-election is set for,
 * and the notice that says the seat is vacant (the row's source_url is about the election it was won in).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('office_holders', function (Blueprint $table) {
            $table->date('by_election_on')->nullable()->after('ended_on');
            $table->string('vacancy_source_url', 2048)->nullable()->after('source_url');
        });
    }

    public function down(): void
    {
        Schema::table('office_holders', function (Blueprint $table) {
            $table->dropColumn(['by_election_on', 'vacancy_source_url']);
        });
        // So that migrating again reads the holder files again, by-elections and all (data:sync).
        DB::table('import_batches')->where('kind', 'holders')->delete();
    }
};
