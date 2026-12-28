// Past elections and the alliances between parties, from /data/elections.json (imported from the
// cited files in data/sources/elections/). Everything a page says about a past vote is worked out
// here: shares, turnout, who won a seat when.
//
// Rules the pages keep: every candidate is shown, whatever their share; candidates and parties are
// drawn alike, in order of votes or seats; IEBC's declared totals are Kenya's figures, even where
// its county tables add up to a few votes less.
import type { SeatKey } from './map/colouring';
import type { BallotSeat } from './nominations';
import type { Part } from './sources';

export interface Candidate {
    name: string;
    party: string;
    party_name: string;
    /** Votes in Kenya as declared. */
    votes: number;
}
/** Registered voters, valid votes, rejected ballots; null where the source prints none. */
export type Ballots = [number | null, number | null, number | null];
export interface PresidentialElection {
    date: string;
    source_url: string;
    source_ref: string;
    candidates: Candidate[];
    /** By county code ("0": voters abroad), in the order of `candidates`. */
    votes: Record<string, number[]>;
    ballots: Record<string, Ballots>;
    kenya: Ballots | null;
}
/** Name, party abbreviation, index into the election's `sources`. */
export type Winner = [string, string, number];
export interface GeneralElection {
    date: string;
    sources: string[];
    parties: Record<string, string>;
    seats: Record<SeatKey, Record<string, Winner>>;
}
export interface AllianceMember {
    party: string;
    party_name: string;
    joined: string;
    left: string | null;
    how_left: string | null;
    notes: string | null;
    source_url: string;
}
export type AllianceKind =
    | 'coalition_registered'
    | 'merger'
    | 'electoral_pact'
    | 'government_arrangement';
export interface Alliance {
    id: string;
    name: string;
    short_name: string;
    /** The name it goes by today, if it has been renamed since. */
    short_name_now: string | null;
    kind: AllianceKind;
    formed: string;
    ended: string | null;
    election_year: number | null;
    candidate: string | null;
    notes: string | null;
    source_url: string;
    source_ref: string;
    members: AllianceMember[];
}
export interface AllianceEvent {
    date: string;
    kind: string;
    title: string;
    detail: string | null;
    parties: string[];
    source_url: string;
    second_source_url: string | null;
}
/** How many people IEBC cleared to stand for one kind of seat, in all of Kenya. */
export interface Contest {
    year: number;
    seat: BallotSeat;
    seats: number;
    candidates: number;
    independents: number;
    women: number | null;
    source_url: string;
    source_ref: string;
}
export interface ElectionsData {
    presidential: PresidentialElection[];
    winners: GeneralElection[];
    contests: Contest[];
    alliances: Alliance[];
    events: AllianceEvent[];
}

export const EMPTY_ELECTIONS: ElectionsData = {
    presidential: [],
    winners: [],
    contests: [],
    alliances: [],
    events: [],
};

export async function loadElections(
    url = '/data/elections.json',
): Promise<ElectionsData> {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return { ...EMPTY_ELECTIONS, ...(await res.json()) };
}

/** "2013", "August 2017", "October 2017", "2022": the month only where a year voted twice. */
export function electionName(
    date: string,
    all: readonly { date: string }[],
): string {
    const year = date.slice(0, 4);
    if (all.filter((e) => e.date.startsWith(year)).length < 2) return year;
    const month = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
        month: 'long',
        timeZone: 'UTC',
    });
    return `${month} ${year}`;
}

export interface CandidateResult extends Candidate {
    /** Their place in the election's `candidates`: the key that stays the same everywhere. */
    index: number;
    /** Percent of the valid votes. */
    share: number;
}
export interface AreaResult {
    /** Most votes first. */
    rows: CandidateResult[];
    registered: number | null;
    valid: number;
    rejected: number | null;
    /** Percent of registered voters whose ballot was counted, valid or rejected. */
    turnout: number | null;
}

/** A presidential election in one county, or in Kenya (null); null where no votes are published. */
export function resultIn(
    election: PresidentialElection,
    county: number | null,
): AreaResult | null {
    const votes =
        county === null
            ? election.candidates.map((c) => c.votes)
            : election.votes[county];
    if (!votes) return null;
    const [registered = null, valid = null, rejected = null] =
        (county === null ? election.kenya : election.ballots[county]) ?? [];
    const total = valid ?? votes.reduce((a, b) => a + b, 0);
    return {
        rows: election.candidates
            .map((c, index) => ({
                ...c,
                index,
                votes: votes[index],
                share: total ? (votes[index] / total) * 100 : 0,
            }))
            .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name)),
        registered,
        valid: total,
        rejected,
        turnout: registered
            ? ((total + (rejected ?? 0)) / registered) * 100
            : null,
    };
}

/** "50.5%"; "0.2%"; "Under 0.1%": a share is never written as nothing when there were votes. */
export const formatShare = (share: number): string =>
    share > 0 && share < 0.05 ? 'Under 0.1%' : `${share.toFixed(1)}%`;

// ---- the small maps -----------------------------------------------------------------------

/** The same five steps on every map, so a shade means the same share for every candidate. */
export const SHARE_STEPS = [20, 40, 60, 80] as const;
export const SHARE_LABELS = [
    'Under 20%',
    '20 to 40%',
    '40 to 60%',
    '60 to 80%',
    '80% or more',
] as const;
export const shareStep = (share: number): number =>
    SHARE_STEPS.filter((s) => share >= s).length;

/** The smallest share of Kenya's votes that gets a map of its own; every other bar is still shown. */
export const MAPPED_FROM = 1;
export const mappedCandidates = (e: PresidentialElection): CandidateResult[] =>
    (resultIn(e, null)?.rows ?? []).filter((r) => r.share >= MAPPED_FROM);

/** One candidate's share in every county that has published votes. */
export function sharesByCounty(
    e: PresidentialElection,
    candidate: number,
): Map<number, number> {
    const shares = new Map<number, number>();
    for (const code of Object.keys(e.votes)) {
        if (code === '0') continue;
        const row = resultIn(e, Number(code))?.rows.find(
            (r) => r.index === candidate,
        );
        if (row) shares.set(Number(code), row.share);
    }
    return shares;
}

export interface CountyOutlines {
    width: number;
    height: number;
    counties: Record<string, string>;
}

// ---- what a reader must know about a result -----------------------------------------------

const COURT = 'https://supremecourt.judiciary.go.ke/wp-content/uploads/2026';
const RULING_2013 = `${COURT}/07/Raila-Odinga-Vs-IEBC-3-Others-SC-Presidential-Election-Petition-No.-5-of-2013-as-consolidated-with-Petition-3-4-of-2013-Judgment-on-30th-March-2013-Concural-1.pdf`;
const RULING_AUG_2017 = `${COURT}/06/Raila-Amolo-Odinga-v-Independent-Electoral-and-Boundaries-Commission-Supreme-Court-Election-Petition-No.-1-of-2017-Determination-of-Petition-Without-Reasons-1st-September-2017-1.pdf`;
const RULING_OCT_2017 = `${COURT}/06/Harun-Mwau-vs-IEBC-and-3-others-SC-Presidential-Petition-no.-2-of-2017Determination-of-petition-without-reasons-20th-November-2017.pdf`;
const REASONS_OCT_2017 = `${COURT}/07/Hon.-John-Harun-Mwau-vs-Independent-Electoral-and-Boundaries-Commission-2-Others-SC-Petition-No.-2-and-4-of-2017-11th-December-2017-Judgment-.pdf`;
/** The Supreme Court's judgment of 5 September 2022 (the Timeline cites it too). */
export const RULING_2022 = `${COURT}/07/Raila-Odinga-Martha-Karua-v-William-Ruto-IEBC-SC-Presidential-Election-Petition-No.-E005-of-2022-Consolidated-with-E001–E004-E007-E008-Judgment-5-September-2022-Concurral.pdf`;

/** What the Supreme Court decided about each result, and anything else needed to read it. */
const NOTES: Record<string, { text: Part[]; county?: number }[]> = {
    '2013-03-04': [
        {
            text: [
                'The Supreme Court ',
                { text: 'dismissed the petitions', url: RULING_2013 },
                ' against this result on 30 March 2013.',
            ],
        },
    ],
    '2017-08-08': [
        {
            text: [
                'The Supreme Court ',
                { text: 'annulled this result', url: RULING_AUG_2017 },
                ' on 1 September 2017 and ordered a new election, held on 26 October.',
            ],
        },
        {
            county: 42,
            text: [
                'IEBC’s form for this county has no votes for Nyando constituency.',
            ],
        },
        {
            county: 23,
            text: [
                'IEBC’s form for this county repeats another constituency’s votes in the row for Turkana West.',
            ],
        },
    ],
    '2017-10-26': [
        {
            text: [
                'Raila Odinga told IEBC on 10 October that he was withdrawing, and his name stayed on the ballot. Voting was postponed in 25 constituencies (',
                { text: 'the judgment', url: REASONS_OCT_2017 },
                '). IEBC prints no votes for Siaya and Homa Bay.',
            ],
        },
        {
            text: [
                'The Supreme Court ',
                { text: 'upheld this result', url: RULING_OCT_2017 },
                ' on 20 November 2017.',
            ],
        },
    ],
    '2022-08-09': [
        {
            text: [
                'The Supreme Court ',
                { text: 'upheld this result', url: RULING_2022 },
                ' on 5 September 2022.',
            ],
        },
    ],
};
export const notesFor = (date: string, county: number | null): Part[][] =>
    (NOTES[date] ?? [])
        .filter((n) => n.county === undefined || n.county === county)
        .map((n) => n.text);

// ---- who won a seat ------------------------------------------------------------------------

export interface PastHolder {
    year: string;
    name: string;
    party: string;
    party_name: string;
    source_url: string;
}
/** Who won a seat at each general election, oldest first; null where there is no confirmed record. */
export const wonSeat = (
    winners: readonly GeneralElection[],
    seat: SeatKey,
    code: number,
): { year: string; won: PastHolder | null }[] =>
    winners.map((e) => {
        const year = e.date.slice(0, 4);
        const w = e.seats[seat]?.[code];
        return {
            year,
            won: w
                ? {
                      year,
                      name: w[0],
                      party: w[1],
                      party_name: e.parties[w[1]] ?? w[1],
                      source_url: e.sources[w[2]],
                  }
                : null,
        };
    });
