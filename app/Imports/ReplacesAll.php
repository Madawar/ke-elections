<?php

namespace App\Imports;

use App\Models\Audit;
use Illuminate\Support\Collection;

/**
 * For a list that one file holds in full (the alliances): a row taken out of the file is taken out
 * of the database, so a record found to be wrong is corrected by editing the file.
 */
trait ReplacesAll
{
    /**
     * @param  Collection<string, covariant \Illuminate\Database\Eloquent\Model>  $existing  by natural key
     * @param  list<array<string,mixed>>  $prepared  each with its `key`
     */
    protected function removeMissing(Collection $existing, array $prepared, ImportReport $report, ?int $batchId, bool $dryRun): void
    {
        // toBase(): an Eloquent collection's except() goes by record id, not by our keys.
        foreach ($existing->toBase()->except(array_column($prepared, 'key')) as $gone) {
            $report->warning(null, 'no longer in the file, removed: '.implode(' ', array_slice(array_filter($gone->getAttributes(), 'is_string'), 0, 3)));
            if (! $dryRun) {
                Audit::record($gone, 'deleted', $gone->getAttributes(), null, $batchId);
                $gone->delete();
            }
        }
    }
}
