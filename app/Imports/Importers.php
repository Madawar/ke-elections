<?php

namespace App\Imports;

/** The importer for each kind of data file, for data:import and data:sync. */
class Importers
{
    /** @var array<string, class-string<Importer>> */
    public const KINDS = [
        'parties' => PartiesImporter::class,
        'holders' => HoldersImporter::class,
        'nominations' => NominationsImporter::class,
        'census' => CensusImporter::class,
        'voters' => VotersImporter::class,
        'presidential' => PresidentialImporter::class,
        'turnout' => TurnoutImporter::class,
        'winners' => WinnersImporter::class,
        'candidate_counts' => CandidateCountsImporter::class,
        'alliances' => AlliancesImporter::class,
        'alliance_members' => AllianceMembersImporter::class,
        'alliance_events' => AllianceEventsImporter::class,
        'party_officials' => PartyOfficialsImporter::class,
        'presidential_tickets' => PresidentialTicketsImporter::class,
        'party_disputes' => PartyDisputesImporter::class,
        'party_dispute_sides' => PartyDisputeSidesImporter::class,
        'party_dispute_steps' => PartyDisputeStepsImporter::class,
    ];

    public static function for(string $kind): ?Importer
    {
        $class = self::KINDS[$kind] ?? null;

        return $class === null ? null : new $class;
    }
}
