<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * What proves a nomination's status: the document (`source_ref`, at `source_url`), the date it
 * gives (`status_on`), and a second, independent report where the first is not official.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('nominations', function (Blueprint $table) {
            // The seats and statuses are checked by the importer; the lists are in App\Enums.
            $table->string('seat', 32)->change();
            $table->string('status', 32)->change();
            // Someone who has declared without naming a party is not an independent (party_id null).
            $table->boolean('party_unnamed')->default(false)->after('party_id');
            $table->date('status_on')->nullable()->after('status');
            $table->string('source_ref')->nullable()->after('source_url');
            $table->string('second_source_url', 2048)->nullable()->after('source_ref');
        });
    }

    public function down(): void
    {
        Schema::table('nominations', function (Blueprint $table) {
            $table->dropColumn(['party_unnamed', 'status_on', 'source_ref', 'second_source_url']);
        });
        // So that migrating again reads the list again, evidence and all (data:sync).
        DB::table('import_batches')->where('kind', 'nominations')->delete();
    }
};
