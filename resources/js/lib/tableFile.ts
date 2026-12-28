// The full table as a file any spreadsheet opens (CSV): the rows as they are filtered and sorted on
// screen, each with its IEBC code, then where the figures come from and the day they stand for.
import { SEAT_LABEL } from './legend';
import { MEASURES, type MeasureKey } from './stats';
import type { MapLevel } from './map/levels';
import { partyShort } from './places';
import type { Part } from './sources';
import type { TableRow } from './table';
import type { SeatKey, UnitIndex } from './units';
import { vacancyShort } from './vacancy';

export interface TableFile {
    index: UnitIndex;
    level: MapLevel;
    seats: readonly SeatKey[];
    measures: readonly MeasureKey[];
    rows: readonly TableRow[];
    /** The lines under the table: its sources. In a file a link is written out. */
    notes: readonly (readonly Part[])[];
    /** The address of the app, which made the file. */
    site: string;
}

const ONE: Record<MapLevel, string> = {
    county: 'County',
    constituency: 'Constituency',
    ward: 'Ward',
};
/** The places a unit is inside, the largest last: none for a county. */
const ABOVE: Record<MapLevel, readonly MapLevel[]> = {
    county: [],
    constituency: ['county'],
    ward: ['constituency', 'county'],
};

/** One field. Text that a spreadsheet would run as a formula is kept as text. */
export function csvField(value: string | number | null): string {
    if (value === null) return '';
    if (typeof value === 'number') return String(value);
    const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** A figure's heading, with what it is counted in. */
const heading = (m: MeasureKey) =>
    `${MEASURES[m].label}${MEASURES[m].kind === 'percent' ? ' (%)' : ''}`;
/** As many decimals as the table shows, so the file and the screen agree. */
const figure = (m: MeasureKey, v: number | null) =>
    v === null ? null : Number(v.toFixed(MEASURES[m].kind === 'count' ? 0 : 1));

const written = (parts: readonly Part[]) =>
    parts
        .map((p) => (typeof p === 'string' ? p : `${p.text} (${p.url})`))
        .join('');

export function tableCsv(file: TableFile): string {
    const { index, level, seats, measures } = file;
    const above = ABOVE[level];
    const lines: (string | number | null)[][] = [
        [
            'IEBC code',
            ONE[level],
            ...above.map((l) => ONE[l]),
            ...seats.flatMap((s) => [
                SEAT_LABEL[s],
                `${SEAT_LABEL[s]}’s party`,
            ]),
            ...measures.map(heading),
        ],
        ...file.rows.map((r) => {
            const inside = index.ancestors(level, r.unit.c);
            return [
                r.unit.c,
                r.unit.n,
                ...above.map((l) => inside.find((u) => u.l === l)?.n ?? null),
                ...r.holders.flatMap(({ holder, vacancy }) =>
                    holder
                        ? [
                              holder.name,
                              holder.party
                                  ? partyShort(holder.party)
                                  : 'Not recorded',
                          ]
                        : [
                              vacancy
                                  ? vacancyShort(vacancy)
                                  : 'No approved data yet',
                              null,
                          ],
                ),
                ...r.values.map((v, i) => figure(measures[i], v)),
            ];
        }),
        [],
        ...file.notes.map((n) => [written(n)]),
        [`From Kenya Electoral Map, ${file.site}`],
    ];
    // The mark at the start tells Excel the names are UTF-8.
    return `\uFEFF${lines.map((l) => l.map(csvField).join(',')).join('\r\n')}\r\n`;
}

const slugOf = (text: string) =>
    text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
/** "kenya-electoral-map-wards-kiambu-mca.csv" */
export const tableFilename = (
    plural: string,
    place: string,
    seats: readonly SeatKey[],
): string =>
    `kenya-electoral-map-${[plural, place, ...seats].map(slugOf).join('-')}.csv`;
