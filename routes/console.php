<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Monday morning in Kenya. Mailed only when something is new or a page could not be read (the command
// then ends with an error code), and only if WATCH_MAIL_TO is set. The report is kept either way.
$watch = Schedule::command('watch:sources')
    ->weeklyOn(1, '6:41')
    ->timezone('Africa/Nairobi')
    ->description('Something to check on the official election pages');

if (config('watch.mail_to')) {
    $watch->emailOutputOnFailure(config('watch.mail_to'));
}
