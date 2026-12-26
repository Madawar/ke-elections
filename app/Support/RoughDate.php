<?php

namespace App\Support;

use DateTimeInterface;

/** A date of which only the year or the month may be known. */
class RoughDate
{
    /** As much of the date as is known: "2017", "2017-01" or "2017-01-11". */
    public static function text(?DateTimeInterface $date, ?string $precision): ?string
    {
        return $date?->format(match ($precision) {
            'year' => 'Y',
            'month' => 'Y-m',
            default => 'Y-m-d',
        });
    }
}
