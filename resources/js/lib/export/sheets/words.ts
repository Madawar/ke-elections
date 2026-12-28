// The cards made of words: who is standing in 2027, the dates to know, the six ballot papers and
// what happens at the polling station. The words are the Elections and Handbook sections' own.
import {
    type Paint,
    Sheet,
    type SheetDef,
    type SheetText,
    type SheetView,
    TALL,
    type WordRow,
    noteUnder,
    wordRows,
} from '../sheet';
import { formatAsOf } from '../format';
import type { ViewSize } from '../sizes';
import {
    BALLOTS,
    BALLOT_SOURCES,
    type Chapter,
    DATES_CHECKED,
    ELECTION_DAY,
    KEY_DATES,
    KEY_DATE_SOURCES,
    type Source,
    daysBetween,
    spanLabel,
    statusOf,
} from '@/lib/handbook';
import { SEAT_COLOURS } from '@/lib/map/theme';
import {
    type NominationsData,
    STATUS_LABEL,
    nomineesFor,
} from '@/lib/nominations';
import { type PartyRecords, runningMate } from '@/lib/partyRecord';
import { withTabPage } from '@/lib/tabs';

export interface WordsView extends SheetView {
    kind: 'words';
    card: 'race' | 'dates' | 'ballots' | 'station';
    label: string;
    title: string;
    scope: string;
    rows: WordRow[];
    note: string;
}

const list = (items: readonly string[]) =>
    items.length < 2
        ? (items[0] ?? '')
        : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
/** The documents behind a card, each named once, the first few by name. */
function sourcesOf(sources: readonly Source[], most = 2) {
    const titles = [...new Set(sources.map((s) => s.title))];
    const named = titles.slice(0, most);
    const rest = titles.length - named.length;
    return {
        source: rest
            ? `${named.join('; ')}; and ${rest} more in the Handbook`
            : named.join('; '),
        sources: titles,
    };
}

/** Everyone recorded as standing for president, by name. Null while nobody is. */
export function raceCard(
    data: NominationsData,
    records: PartyRecords | null,
    theme: SheetView['theme'],
): WordsView | null {
    const people = nomineesFor(data, { seat: 'president', unit: null });
    if (!people.length) return null;
    const declared = people.every((p) => p.status === 'declared');
    const hosts = [
        ...new Set(
            people.flatMap((p) =>
                [p.source_url, p.second_source_url].flatMap((u) =>
                    u ? [new URL(u).hostname.replace(/^www\./, '')] : [],
                ),
            ),
        ),
    ].sort();
    return {
        kind: 'words',
        card: 'race',
        theme,
        label: 'Standing in 2027',
        title: declared
            ? `${people.length} people say they will run for president in ${data.year}`
            : `Who is standing for president in ${data.year}`,
        scope: `In alphabetical order of first name. ${people.some((p) => p.status === 'cleared') ? '' : 'IEBC has not cleared anyone yet.'}`.trim(),
        rows: people.map((p) => {
            const mate = runningMate(records, ELECTION_DAY, p.name);
            return {
                title: p.name,
                sub: [
                    p.party_name ?? 'Party not named yet',
                    ...(mate ? [`with ${mate.running_mate}`] : []),
                    ...(declared ? [] : [STATUS_LABEL[p.status].toLowerCase()]),
                ].join(', '),
            };
        }),
        note: 'Each name is on the list because two separate news reports say so, or an official document does. This is not a poll.',
        asOf: data.checked_on,
        source: `Statements reported by ${hosts.length > 3 ? `${hosts.slice(0, 3).join(', ')} and ${hosts.length - 3} more` : list(hosts)}`,
        sources: hosts,
        sample: false,
        path: withTabPage('/', 'elections'),
    };
}

/** The dates still to come, and how long is left as of the day the card was made. */
export function datesCard(
    today: string,
    theme: SheetView['theme'],
): WordsView | null {
    const next = KEY_DATES.filter((d) => statusOf(d, today) !== 'past');
    if (!next.length) return null;
    const days = daysBetween(today, ELECTION_DAY);
    return {
        kind: 'words',
        card: 'dates',
        theme,
        label: 'Key dates',
        title: 'Dates to know before the 2027 election',
        scope:
            days > 1
                ? `On ${formatAsOf(today)} there were ${days} days to go.`
                : '',
        rows: next.map((d) => ({ title: spanLabel(d), sub: d.title })),
        note: '',
        asOf: DATES_CHECKED,
        ...sourcesOf(KEY_DATE_SOURCES),
        sample: false,
        path: withTabPage('/', 'handbook'),
    };
}

export function ballotsWords(theme: SheetView['theme']): WordsView {
    return {
        kind: 'words',
        card: 'ballots',
        theme,
        label: 'Six ballots',
        title: 'You get six ballot papers on election day',
        scope: 'Each paper has its own colour. Put it in the box with the lid of the same colour.',
        rows: BALLOTS.map((b) => ({
            title: b.title,
            sub: `${b.job}. ${b.elected}.`,
            edge: SEAT_COLOURS[b.seat] as Paint,
        })),
        note: '',
        asOf: null,
        ...sourcesOf(BALLOT_SOURCES),
        sample: false,
        path: withTabPage('/', 'handbook'),
    };
}

/** A chapter of the Handbook that is a run of steps. */
export function stepsCard(
    chapter: Chapter,
    theme: SheetView['theme'],
): WordsView | null {
    if (!chapter.steps?.length) return null;
    return {
        kind: 'words',
        card: 'station',
        theme,
        label: chapter.title,
        title: chapter.title,
        scope: `${chapter.steps.length} steps, in this order.`,
        rows: chapter.steps.map((s, i) => ({ lead: String(i + 1), title: s })),
        note: '',
        asOf: null,
        ...sourcesOf(chapter.sources),
        sample: false,
        path: withTabPage('/', 'handbook'),
    };
}

function draw(size: ViewSize, view: WordsView, text: SheetText) {
    const sheet = new Sheet(size, view, text, {
        scope: view.scope,
        // Words, not places: nothing here is drawn from IEBC's codes or anyone's boundaries.
        credit: '',
    });
    const area = noteUnder(sheet, sheet.body, view.note);
    // A long list is set in two columns, read down.
    wordRows(sheet, area, view.rows, {
        from: sheet.base * 1.35,
        least: 15,
        columns: view.rows.length > 8 ? 2 : 1,
    });
    return sheet.done();
}

export const WORDS: SheetDef<WordsView> = {
    key: 'words',
    sizes: TALL,
    label: (view) => view.label,
    headline: (view) => view.title,
    lines: (view) => [
        ...(view.scope ? [view.scope] : []),
        ...view.rows.map((r) =>
            [r.lead && `${r.lead}. `, r.title, r.sub && `: ${r.sub}`]
                .filter(Boolean)
                .join(''),
        ),
        ...(view.note ? [view.note] : []),
    ],
    draw,
    file: (view) => view.card,
};
