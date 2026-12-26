// The map legend as data: the rows, what each row stands for, which parties are highlighted and
// how the heading and chip describe that. The page only wires this to the legend and the map.
import {
    COUNTY_SEATS,
    type ColourKey,
    type SeatKey,
    type SeatMode,
    isSeatMode,
} from './map/colouring';
import { OTHER, PROVINCE_TINTS } from './map/theme';
import { sourceLine } from './export/format';
import {
    INDEPENDENT,
    hasOwnColour,
    legendTitle,
    seatLegend,
    seatSources,
    seatVacancies,
    type SeatsData,
} from './seats';
import type { Part } from './sources';
import { awaitingResult, vacancyLine, vacantCount } from './vacancy';

export interface LegendRow {
    key: string;
    /** What the row shows: a party abbreviation, or a province name. */
    label: string;
    /** The full name, read out by assistive technology (defaults to the label). */
    name?: string;
    colour: string;
    count?: number;
    /** Sorts after every other row whatever its count ("Other parties"). */
    last?: boolean;
    /** How many parties a grouped row stands for ("Other parties (9)" in accessible text). */
    parties?: number;
    /** The party abbreviation whose profile the row opens; none for "Other parties" and independents. */
    party?: string;
}

export const SEAT_LABEL: Record<SeatKey, string> = {
    governor: 'Governor',
    senator: 'Senator',
    woman_rep: 'Woman Rep',
    mp: 'MP',
    mca: 'MCA',
};

/** A share of the seats in view, in whole percent; "<1%" for a share under one half. */
export function shareOf(count: number, total: number): string {
    const p = (count / (total || 1)) * 100;
    return count > 0 && p < 0.5 ? '<1%' : `${Math.round(p)}%`;
}

/** A circle in the key of a map drawn as circles: a real place, its number and its size. */
export interface LegendSize {
    name: string;
    value: string;
    /** In pixels at the zoom the circles were made for (`Circles.zoom`). */
    radius: number;
}

export interface LegendModel {
    title: string;
    /** The collapsed chip says what is highlighted, so a phone shows it with the legend closed. */
    chipLabel: string;
    /** One or two plain sentences under the heading: what the colours or circles mean. */
    lead?: string;
    rows: LegendRow[];
    /** The parties each row stands for ("other" is every party folded into it). */
    members: Record<string, string[]>;
    /** The keys of the rows that are on: every party they stand for is highlighted. */
    highlighted: string[];
    /** What the person pressed, by row label, plus highlighted parties no row shows. */
    showing: string[];
    /** Some highlight is on (even one no row stands for). */
    filtered: boolean;
    note?: string;
    /** The same note with its sources as links, when it has them. */
    noteParts?: readonly Part[];
}

/**
 * The legend for a seat. `scope` limits the counts to the seats inside a focused unit (and names
 * it in the heading); without it the counts are national. `only` is the set of highlighted parties.
 */
export function buildLegend(
    seats: SeatsData,
    seat: SeatMode,
    scope: { codes: Set<number>; unitName: string } | null,
    only: readonly string[],
    asOf: string | null = '',
    /**
     * Source links of whatever else the legend box shows with these counts (the "Leaders here"
     * strip, the MP outlines' list), so its one source line covers all of it.
     */
    alsoShown: readonly string[] = [],
): LegendModel {
    const label = seat === COUNTY_SEATS ? COUNTY_SEATS_LABEL : SEAT_LABEL[seat];
    // The sources of the holders counted here, and of the others in the box: IEBC gazette
    // notices, then any other site by name.
    const source = sourceLine([
        ...seatSources(seats, seat, scope?.codes),
        ...alsoShown,
    ]);
    // "MP seats", but "County seats": the label already says seats.
    const subject = seat === COUNTY_SEATS ? label : `${label} seats`;
    const rows = seatLegend(seats, seat, scope?.codes);
    // Every party drawn in a colour of its own on the map has a row (party_colours.csv is a
    // curated list), and so do independents; "Other parties" is only the parties without one.
    const shown = rows.filter((r) => hasOwnColour(r.abbrev, r.colour));
    const folded = rows.filter((r) => !shown.includes(r));
    const other = folded.reduce((n, r) => n + r.seats, 0);
    const profiled = new Set(seats.parties.map((p) => p.abbrev));
    const mapped: LegendRow[] = shown.map((r) => ({
        key: r.abbrev,
        label: r.abbrev === INDEPENDENT ? 'Independent' : r.abbrev,
        name: r.name,
        colour: r.colour,
        count: r.seats,
        // Independents are not a party, so they have no profile.
        ...(r.abbrev !== INDEPENDENT && profiled.has(r.abbrev)
            ? { party: r.abbrev }
            : {}),
    }));
    if (other)
        mapped.push({
            key: 'other',
            label: 'Other parties',
            name: 'Other parties',
            colour: OTHER,
            count: other,
            last: true,
            parties: folded.length,
        });
    // A row is on when every party it stands for is highlighted.
    const members: Record<string, string[]> = Object.fromEntries(
        shown.map((r) => [r.abbrev, [r.abbrev]]),
    );
    if (other) members.other = folded.map((r) => r.abbrev);
    const chosen = new Set(only);
    const on = mapped.filter((r) => members[r.key].every((a) => chosen.has(a)));
    const covered = new Set(on.flatMap((r) => members[r.key]));
    const showing = [
        ...on.map((r) => r.label),
        ...[...chosen].filter((a) => !covered.has(a)),
    ];
    // Seats nobody holds are in no row: say so, or the counts would seem to be short.
    const vacancies = seatVacancies(seats, seat, scope?.codes);
    const empty =
        scope?.codes.size === 1 && seat !== COUNTY_SEATS && vacancies.length
            ? vacancyLine(vacancies[0])
            : vacantCount(vacancies.filter((v) => !awaitingResult(v)).length) ||
              (mapped.length ? '' : 'No approved holder for this seat yet.');
    return {
        title: legendTitle(label, scope?.unitName, showing, subject),
        chipLabel: `${subject}${showing.length ? `: ${showing.length > 3 ? `${showing.length} parties` : showing.join(', ')}` : ''}`,
        rows: mapped,
        members,
        highlighted: on.map((r) => r.key),
        showing,
        filtered: chosen.size > 0,
        note: `${seat === COUNTY_SEATS ? `${COUNTY_SEATS_NOTE} ` : ''}${empty ? `${empty} ` : ''}Winners of the 2022 election, with later changes. Source: ${source}${asOf ? `, as of ${asOf}` : ''}`,
    };
}

export const COUNTY_SEATS_LABEL = 'County seats';
/** What the stripes are: said in the legend of the "County seats" view. */
export const COUNTY_SEATS_NOTE =
    'The stripes in each county are the parties of its Governor, Senator and Woman Rep.';

/**
 * The legend of the "County seats" view: the parties present, with the county seats each holds
 * across all three seat types (141 in all, less the vacancies), from the same rows as every
 * seat legend.
 */
export const buildCountySeatsLegend = (
    seats: SeatsData,
    scope: { codes: Set<number>; unitName: string } | null,
    only: readonly string[],
    asOf: string | null = '',
): LegendModel => buildLegend(seats, COUNTY_SEATS, scope, only, asOf);

/**
 * A row was pressed: the highlighted parties after switching on or off every party the row stands
 * for. "Other" is one press for all the parties folded into it.
 */
export function toggleParty(
    members: Record<string, string[]>,
    only: readonly string[],
    key: string,
): string[] {
    const parties = members[key];
    if (!parties?.length) return [...only];
    const next = new Set(only);
    const allOn = parties.every((a) => next.has(a));
    for (const a of parties) {
        if (allOn) next.delete(a);
        else next.add(a);
    }
    return [...next];
}

/** A different seat keeps the highlighted parties that hold it nationally and drops the rest. */
export function pruneParties(
    seats: SeatsData,
    seat: ColourKey,
    only: readonly string[],
): string[] {
    if (!only.length) return [...only];
    const present = !isSeatMode(seat)
        ? new Set<string>()
        : new Set(seatLegend(seats, seat).map((r) => r.abbrev));
    return only.filter((a) => present.has(a));
}

/** The former-provinces key: a plain list of colours, with nothing to highlight or count. */
export function buildProvinceLegend(
    provinces: { c: number; n: string }[],
): LegendModel {
    return {
        title: 'Former provinces',
        chipLabel: 'Former provinces',
        rows: [...provinces]
            .sort((a, b) => a.c - b.c)
            .map((p) => ({
                key: String(p.c),
                label: p.n,
                colour: PROVINCE_TINTS[(p.c - 1) % PROVINCE_TINTS.length],
            })),
        members: {},
        highlighted: [],
        showing: [],
        filtered: false,
    };
}

/**
 * The badge on the map settings button: how many of the settings behind it are not as they come.
 * What the map is coloured by is on the map itself, so it is not counted here.
 */
export const settingsCount = ({
    provinces,
    mpOutlines,
    overlays,
    usual,
}: {
    provinces: boolean;
    mpOutlines: boolean;
    /** The overlays that are on, and those that are on unless switched off. */
    overlays: readonly string[];
    usual: readonly string[];
}): number =>
    Number(provinces) +
    Number(!mpOutlines) +
    overlays.filter((o) => !usual.includes(o)).length +
    usual.filter((o) => !overlays.includes(o)).length;

/**
 * Whether the legend box is open after the selection changes. On desktop it stays open when a unit
 * is focused (the fitted unit keeps clear of it, see `mapPadding`) unless the person collapsed it;
 * going back to all of Kenya opens it. On a phone every move closes it to its strip, which leaves
 * the map in view.
 */
export function legendOpenAfterSelect(
    open: boolean,
    {
        desktop,
        focusing,
    }: {
        desktop: boolean;
        focusing: boolean;
    },
): boolean {
    return desktop && (!focusing || open);
}
