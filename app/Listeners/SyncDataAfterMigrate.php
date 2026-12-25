<?php

namespace App\Listeners;

use Illuminate\Console\Events\CommandFinished;
use Illuminate\Support\Facades\Artisan;
use RuntimeException;

/**
 * Load the data files after `php artisan migrate`, the one step every deploy runs, whether or not
 * there was anything to migrate. New tables would otherwise be live and empty until someone ran
 * the imports by hand. If a file cannot be imported the migrate command fails, and the deploy
 * with it, instead of going live without its data.
 *
 * DATA_SYNC_ON_MIGRATE=false turns it off.
 */
class SyncDataAfterMigrate
{
    public function handle(CommandFinished $event): void
    {
        // The default is repeated here for a deploy whose cached config is from before this key.
        if ($event->command !== 'migrate' || $event->exitCode !== 0 || ! config('data.sync_on_migrate', true)) {
            return;
        }
        // Not a deploy: only showing the SQL, or migrating some of the files or another database.
        foreach (['pretend', 'path', 'database'] as $option) {
            if ($event->input->hasOption($option) && $event->input->getOption($option)) {
                return;
            }
        }

        if (Artisan::call('data:sync', ['--isolated' => true], $event->output) !== 0) {
            throw new RuntimeException('The migrations ran, but the data files could not be imported (see above).');
        }
    }
}
