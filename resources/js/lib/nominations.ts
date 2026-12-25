// Who is standing at the next general election, from /data/nominations.json. A name is there only
// with a document that proves how far the person has got; the rules are in docs/data-import.md.
import type { SeatKey } from './map/colouring';
import type { UnitIndex, Unit } from './units';

export type BallotSeat = 'president' | SeatKey;
export type NominationStatus =
    | 'declared'
    | 'nominated'
    | 'cleared'
    | 'withdrawn'
    | 'disqualified'
    | 'elected'
    | 'lost';
export interface Nominee {
    seat: BallotSeat;
    level: string;
    code: number;
    name: string;
    /** Null: they have declared without saying which party they will stand for. */
    party: string | null;
    party_name: string | null;
    status: NominationStatus;
    /** The day the document says it happened. */
    on: string | null;
    source_ref: string | null;
    source_url: string;
    second_source_url: string | null;
    notes: string | null;
}
export interface NominationsData {
    year: number;
    /** The day the list was last checked against its sources; "nobody yet" is as of that day. */
    checked_on: string;
    nominations: Nominee[];
}

export async function loadNominations(
    url = '/data/nominations.json',
): Promise<NominationsData> {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return await res.json();
}

/** The steps to the ballot paper, and what has to be seen before a name moves to each. */
export const LADDER: readonly {
    status: NominationStatus;
    title: string;
    proof: string;
}[] = [
    {
        status: 'declared',
        title: 'Declared',
        proof: 'They, or their party, said publicly that they are standing, and two separate sources carry it.',
    },
    {
        status: 'nominated',
        title: 'Chosen by a party',
        proof: 'The party’s own published list, certificate or resolution, not a report of one.',
    },
    {
        status: 'cleared',
        title: 'Cleared by IEBC',
        proof: 'IEBC’s list of candidates in the Kenya Gazette. Only these names go on the ballot paper.',
    },
    {
        status: 'elected',
        title: 'Elected',
        proof: 'IEBC’s declaration of the result in the Kenya Gazette.',
    },
];
export const STATUS_LABEL: Record<NominationStatus, string> = {
    declared: 'Declared',
    nominated: 'Chosen by the party',
    cleared: 'Cleared by IEBC',
    withdrawn: 'Withdrew',
    disqualified: 'Disqualified',
    elected: 'Elected',
    lost: 'Not elected',
};

/** The six ballot papers, in the order the voter-education guide lists them. */
export const BALLOT_LABEL: Record<BallotSeat, string> = {
    president: 'President',
    governor: 'Governor',
    senator: 'Senator',
    woman_rep: 'Woman Representative',
    mp: 'Member of Parliament',
    mca: 'Member of County Assembly',
};
const SEAT_AT = {
    county: ['governor', 'senator', 'woman_rep'],
    constituency: ['mp'],
    ward: ['mca'],
} as const;

export interface Race {
    seat: BallotSeat;
    /** The place whose voters choose it; null for the president. */
    unit: Unit | null;
}
/**
 * The races on the ballot in a place: the president's everywhere, then each seat the place, or a
 * place it is in, votes for. A county alone has no MP or MCA of its own.
 */
export function racesIn(index: UnitIndex, unit: Unit | null): Race[] {
    const races: Race[] = [{ seat: 'president', unit: null }];
    if (!unit || unit.l === 'province') return races;
    const within = [unit, ...index.ancestors(unit.l, unit.c)];
    for (const level of ['county', 'constituency', 'ward'] as const) {
        const at = within.find((u) => u.l === level);
        if (at)
            for (const seat of SEAT_AT[level]) races.push({ seat, unit: at });
    }
    return races;
}
/** Everyone recorded in a race, by name: never by party, poll or chance. */
export const nomineesFor = (data: NominationsData, race: Race): Nominee[] =>
    data.nominations
        .filter(
            (n) =>
                n.seat === race.seat &&
                (race.unit === null || n.code === race.unit.c),
        )
        .sort((a, b) => a.name.localeCompare(b.name));
