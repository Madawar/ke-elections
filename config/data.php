<?php

return [

    /*
    | Import the data files that are new or have changed (`php artisan data:sync`) after every
    | `php artisan migrate`, so a deploy loads its own data. See docs/data-import.md.
    */

    'sync_on_migrate' => env('DATA_SYNC_ON_MIGRATE', true),

    /*
    | The general election the nominations page is about, and the day someone last looked for new
    | nominations in the parties', IEBC's and the Gazette's lists. Change the date with every
    | update of data/sources/elections/nominations_2027.csv, even when nothing new was found: the
    | page tells people how fresh "none recorded yet" is.
    */

    'next_election' => 2027,
    'nominations_checked_on' => '2026-12-25',

    /*
    | The day the parties' officials, running mates and disputes were last checked against their
    | sources (data/sources/parties/). Change it with every update of those files.
    */

    'parties_checked_on' => '2026-12-25',

];
