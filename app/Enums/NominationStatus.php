<?php

namespace App\Enums;

/**
 * How far a candidate has got. Each step is proved by a document of its own, named in the
 * nomination's source_ref (docs/data-import.md, "nominations").
 */
enum NominationStatus: string
{
    /** Has said, on the record, that they are running. Two independent reports. */
    case Declared = 'declared';
    /** Holds their party's nomination certificate, or is on the list the party gave IEBC. */
    case Nominated = 'nominated';
    /** IEBC has cleared them to stand (the gazetted list of candidates). */
    case Cleared = 'cleared';
    case Withdrawn = 'withdrawn';
    case Disqualified = 'disqualified';
    /** Declared the winner on IEBC's declaration form, or in the Gazette. */
    case Elected = 'elected';
    case Lost = 'lost';

    /** @return list<string> */
    public static function values(): array
    {
        return array_map(fn (self $s) => $s->value, self::cases());
    }

    /** The party has settled on them: a party has one such candidate for a seat. */
    public function isPartysChoice(): bool
    {
        return in_array($this, [self::Nominated, self::Cleared, self::Elected, self::Lost], true);
    }
}
