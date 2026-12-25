// Seats nobody holds: the last term ended and no successor is recorded (/data/seats.json lists
// them). What is said about one is worded here, once, so the panel, the legend and the cards agree.
// A by-election's day passes before its result is imported; from then on the seat is not called
// vacant, and the vote is not announced as still to come.
import { formatAsOf } from './export/format';
import type { SeatKey } from './map/colouring';
import type { MapLevel } from './map/levels';
import { todayInKenya } from './today';

export interface Vacancy {
    seat: SeatKey;
    level: MapLevel;
    code: number;
    /** The day the last term ended (YYYY-MM-DD). */
    since: string;
    /** The day of the by-election, when one is set. */
    by_election_on: string | null;
    /** The notice that says so. */
    source_url: string | null;
}

interface WithVacancies {
    vacancies?: readonly Vacancy[];
}

export const vacancyOf = (
    data: WithVacancies,
    seat: string,
    code: number,
): Vacancy | undefined =>
    data.vacancies?.find((v) => v.seat === seat && v.code === code);

/** The by-election's day is over and its result is not in the data. */
export const awaitingResult = (
    v: Pick<Vacancy, 'by_election_on'>,
    today = todayInKenya(),
): boolean => v.by_election_on !== null && v.by_election_on < today;

/** The seats that are vacant today: those whose by-election has been held are not counted. */
export const vacantNow = (
    data: WithVacancies,
    counts: (seat: SeatKey, code: number) => boolean,
    today = todayInKenya(),
): Vacancy[] =>
    (data.vacancies ?? []).filter(
        (v) => counts(v.seat, v.code) && !awaitingResult(v, today),
    );

/** "Vacant since 6 August 2026. By-election on 12 January 2027." */
export function vacancyLine(v: Vacancy, today = todayInKenya()): string {
    const vote = formatAsOf(v.by_election_on);
    if (awaitingResult(v, today))
        return `By-election was on ${vote}; result not recorded yet.`;
    return `Vacant since ${formatAsOf(v.since)}.${vote ? ` By-election on ${vote}.` : ''}`;
}

/** The same in one short phrase, for a list or a strip. */
export const vacancyShort = (v: Vacancy, today = todayInKenya()): string =>
    awaitingResult(v, today)
        ? 'By-election result not recorded yet'
        : `Vacant since ${formatAsOf(v.since)}`;

/** After a colon in a sentence: "MCA (Migwani ward): vacant since 6 August 2026. ..." */
export const midSentence = (text: string): string =>
    text.charAt(0).toLowerCase() + text.slice(1);

/** What a seat with no holder says when nothing is recorded about it. */
export const NO_HOLDER = 'No approved data yet';

/** "1 seat is vacant.", "3 seats are vacant."; "" for none. */
export const vacantCount = (n: number): string =>
    n === 0
        ? ''
        : `${n.toLocaleString('en-GB')} ${n === 1 ? 'seat is' : 'seats are'} vacant.`;
