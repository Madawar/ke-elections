<?php

namespace App\Support;

use App\Models\AllianceMember;
use App\Models\Party;
use App\Models\PartyAlias;
use App\Models\PastWinner;
use App\Models\PresidentialVotes;

/**
 * Finds a party for its page (`/party/uda`) by the abbreviation in the address, in any case: one
 * in data/sources/parties.csv, one of those by an abbreviation it used to have, or one that is only in
 * our record of past elections and alliances. Independents are not a party and have no page.
 */
class PartyDirectory
{
    /** @return array{abbrev: string, name: string}|null the abbreviation is the party's own of today */
    public function find(string $abbrev): ?array
    {
        $key = strtoupper($abbrev);
        if ($key === '' || $key === Party::INDEPENDENT) {
            return null;
        }

        $party = Party::query()->whereRaw('UPPER(abbrev) = ?', [$key])->first()
            ?? PartyAlias::query()->with('party')->whereRaw('UPPER(alias) = ?', [$key])->first()?->party;
        if ($party !== null) {
            return ['abbrev' => $party->abbrev, 'name' => $party->name];
        }

        foreach ($this->others() as $other => $name) {
            if (strtoupper((string) $other) === $key) {
                return ['abbrev' => (string) $other, 'name' => $name];
            }
        }

        return null;
    }

    /** @return array<string, string> every abbreviation a party has or had, upper case => its own of today */
    public function today(): array
    {
        $out = PartyAlias::query()->with('party')->get()
            ->mapWithKeys(fn (PartyAlias $a) => [strtoupper($a->alias) => (string) $a->party?->abbrev])->all();
        foreach (Party::query()->pluck('abbrev') as $abbrev) {
            $out[strtoupper($abbrev)] = $abbrev;
        }

        return $out;
    }

    /** @return array<string, string> parties of past elections and alliances that are not in `parties`: abbreviation => name */
    public function others(): array
    {
        $names = PastWinner::query()->distinct()->orderBy('election_date')->get(['party_abbrev', 'party_name', 'election_date'])->toBase()
            ->concat(PresidentialVotes::query()->distinct()->orderBy('election_date')->get(['party_abbrev', 'party_name', 'election_date']))
            ->concat(AllianceMember::query()->distinct()->get(['party_abbrev', 'party_name']))
            ->pluck('party_name', 'party_abbrev');
        $registered = $this->today() + [Party::INDEPENDENT => Party::INDEPENDENT];

        return $names->reject(fn (string $name, string $abbrev) => isset($registered[strtoupper($abbrev)]))->sortKeys()->all();
    }

    /**
     * Parties that have changed their name since an election: [abbreviation, name] as they stood.
     * The abbreviation is the old one only where the earlier results use it (some are keyed by the
     * project's own from the start).
     *
     * @return array<int, array{string, string}> by party id
     */
    public function namesAt(string $election): array
    {
        $used = PastWinner::query()->distinct()->pluck('party_abbrev')->flip();

        return PartyAlias::query()->with('party')->where('effective_on', '>', $election)->get()
            ->mapWithKeys(fn (PartyAlias $a) => [
                $a->party_id => [$used->has($a->alias) ? $a->alias : $a->party->abbrev, $a->name ?? $a->party->name],
            ])->all();
    }
}
