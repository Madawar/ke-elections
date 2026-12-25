<?php

return [

    /*
    | Import the data files that are new or have changed (`php artisan data:sync`) after every
    | `php artisan migrate`, so a deploy loads its own data. See docs/data-import.md.
    */

    'sync_on_migrate' => env('DATA_SYNC_ON_MIGRATE', true),

];
