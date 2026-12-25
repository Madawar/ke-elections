<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * What is on record about each party beside its seats: who holds its offices, who stood with whom
 * for president, and what was disputed, step by step. Imported only through
 * `php artisan data:import`, from files that cite a document for every row.
 */
return new class extends Migration
{
    public function up(): void
    {
        // The full name the party had, beside its old abbreviation.
        Schema::table('party_aliases', function (Blueprint $table) {
            $table->string('name')->nullable()->after('alias');
        });

        Schema::create('party_officials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('party_id')->constrained()->cascadeOnDelete();
            $table->string('office', 32);
            $table->string('title'); // the party's own word for the office
            $table->string('person_name');
            $table->string('standing', 16);
            $table->date('from_on')->nullable();
            $table->string('from_precision', 8)->nullable();
            $table->date('until_on')->nullable();
            $table->string('until_precision', 8)->nullable();
            $table->date('as_of');
            $table->unsignedSmallInteger('position'); // the order of the file: that of the party's own list
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->string('second_source_url', 2048)->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['party_id', 'office', 'person_name']);
        });

        // A candidate for president and their running mate, by the candidate's name as in
        // presidential_votes (past elections) or nominations (the next one).
        Schema::create('presidential_tickets', function (Blueprint $table) {
            $table->id();
            $table->date('election_date');
            $table->string('candidate');
            $table->string('running_mate');
            $table->string('status', 32);
            $table->date('status_on')->nullable();
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->string('second_source_url', 2048)->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['election_date', 'candidate']);
        });

        Schema::create('party_disputes', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 64)->unique();
            $table->string('title');
            $table->string('parties'); // abbreviations, separated by ";"
            $table->string('state', 16);
            $table->text('question');
            $table->text('not_decided');
            $table->date('as_of');
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('party_dispute_sides', function (Blueprint $table) {
            $table->id();
            $table->string('dispute_slug', 64)->index();
            $table->string('side');
            $table->text('position');
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->string('second_source_url', 2048)->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['dispute_slug', 'side']);
        });

        Schema::create('party_dispute_steps', function (Blueprint $table) {
            $table->id();
            $table->string('dispute_slug', 64)->index();
            $table->unsignedSmallInteger('step'); // several can fall on one day
            $table->date('happened_on');
            $table->string('precision', 8);
            $table->string('body');
            $table->text('what_happened');
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->string('second_source_url', 2048)->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['dispute_slug', 'step']);
        });
    }

    public function down(): void
    {
        foreach (['party_dispute_steps', 'party_dispute_sides', 'party_disputes', 'presidential_tickets', 'party_officials'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('party_aliases', fn (Blueprint $table) => $table->dropColumn('name'));
        // Without this, migrating again would leave the new tables empty: data:sync skips a file
        // that it has imported before.
        DB::table('import_batches')->whereIn('kind', ['parties', 'party_officials', 'presidential_tickets',
            'party_disputes', 'party_dispute_sides', 'party_dispute_steps'])->delete();
    }
};
