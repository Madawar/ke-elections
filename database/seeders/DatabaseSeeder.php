<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Artisan;
use RuntimeException;

class DatabaseSeeder extends Seeder
{
    /**
     * Units from the gazette, then the sourced parties, office holders, census and registers
     * (data/sources/), through the same validated importer used for new data.
     */
    public function run(): void
    {
        $code = Artisan::call('data:sync');
        $this->command?->getOutput()->write(Artisan::output());
        if ($code !== 0) {
            throw new RuntimeException('Importing the data files failed');
        }
    }
}
