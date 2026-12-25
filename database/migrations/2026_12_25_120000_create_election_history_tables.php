<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * What past elections decided, and which parties stood together: imported only through
 * `php artisan data:import`, from files that cite a document for every row.
 *
 * Parties of the past are kept as the source names them (abbreviation and name), not as links to
 * `parties`, which is the current register: TNA and URP, say, no longer exist.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('presidential_votes', function (Blueprint $table) {
            $table->id();
            $table->date('election_date');
            $table->unsignedSmallInteger('county_code'); // 1–47; 0: abroad; 99: Kenya as declared
            $table->string('candidate');
            $table->string('party_abbrev', 32);
            $table->string('party_name');
            $table->unsignedInteger('votes');
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['election_date', 'county_code', 'candidate']);
        });

        Schema::create('presidential_turnout', function (Blueprint $table) {
            $table->id();
            $table->date('election_date');
            $table->unsignedSmallInteger('county_code');
            $table->unsignedInteger('registered')->nullable();
            $table->unsignedInteger('valid_votes')->nullable();
            $table->unsignedInteger('rejected')->nullable();
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['election_date', 'county_code']);
        });

        // Winners as declared at a general election. Those of 2022 are in office_holders.
        Schema::create('past_winners', function (Blueprint $table) {
            $table->id();
            $table->date('election_date');
            $table->string('seat', 32);
            $table->string('unit_level', 32);
            $table->unsignedSmallInteger('unit_code');
            $table->string('winner_name');
            $table->string('party_abbrev', 32); // IND for independents
            $table->string('party_name');
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->text('notes')->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['election_date', 'seat', 'unit_code']);
        });

        // How many people IEBC cleared to stand for each seat, all over Kenya.
        Schema::create('candidate_counts', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('election_year');
            $table->string('seat', 32);
            $table->unsignedSmallInteger('seats');
            $table->unsignedInteger('candidates');
            $table->unsignedInteger('independents');
            $table->unsignedInteger('women')->nullable();
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->text('notes')->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['election_year', 'seat']);
        });

        Schema::create('alliances', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 64)->unique();
            $table->string('name');
            $table->string('short_name', 64);
            $table->string('short_name_now', 64)->nullable(); // if it has been renamed since
            $table->string('kind', 32);
            $table->date('formed_on');
            $table->string('formed_precision', 8);
            $table->date('ended_on')->nullable();
            $table->string('ended_precision', 8)->nullable();
            $table->unsignedSmallInteger('election_year')->nullable();
            $table->string('presidential_candidate')->nullable();
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->text('notes')->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('alliance_members', function (Blueprint $table) {
            $table->id();
            $table->string('alliance_slug', 64)->index();
            $table->string('party_abbrev', 32);
            $table->string('party_name');
            $table->date('joined_on');
            $table->string('joined_precision', 8);
            $table->date('left_on')->nullable();
            $table->string('left_precision', 8)->nullable();
            $table->string('how_left')->nullable();
            $table->string('source_url', 2048);
            $table->string('source_ref');
            $table->text('notes')->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['alliance_slug', 'party_abbrev', 'joined_on']);
        });

        Schema::create('alliance_events', function (Blueprint $table) {
            $table->id();
            $table->date('happened_on');
            $table->string('precision', 8);
            $table->string('kind', 32);
            $table->string('title');
            $table->text('detail')->nullable();
            $table->string('parties')->nullable(); // abbreviations, separated by ";"
            $table->string('source_url', 2048);
            $table->string('second_source_url', 2048)->nullable();
            $table->foreignId('import_batch_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['happened_on', 'title']);
        });
    }

    public function down(): void
    {
        foreach (['alliance_events', 'alliance_members', 'alliances', 'candidate_counts', 'past_winners', 'presidential_turnout', 'presidential_votes'] as $table) {
            Schema::dropIfExists($table);
        }
        // Without this, migrating again would leave the new tables empty: data:sync skips a file
        // that it has imported before.
        DB::table('import_batches')->whereIn('kind', ['presidential', 'turnout', 'winners', 'candidate_counts',
            'alliances', 'alliance_members', 'alliance_events'])->delete();
    }
};
