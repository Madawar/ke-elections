// What changed since the 2022 election: the elected seats that fell vacant before the next one, who
// held them and who holds them now. For all of Kenya the parties are counted, was and now; for a
// county every seat is named. "Was" and "now" are always written out.
import {
    type Paint,
    Sheet,
    type SheetDef,
    type SheetText,
    type SheetView,
    TALL,
    fmt,
    largest,
    wordRows,
} from '../sheet';
import { formatAsOf, sourceLine, sourceParts } from '../format';
import type { ViewSize } from '../sizes';
import { textWidth } from '../text';
import { box } from '../viewLayout';
import { seatsInTheme } from '../viewState';
import { noteUnder } from '../sheet';
import type { FocusSelection } from '@/lib/map/focus';
import { inside } from '@/lib/map/focus';
import type { SeatKey } from '@/lib/map/colouring';
import { CODES_CREDIT, SEAT_COLOURS } from '@/lib/map/theme';
import { unitPath } from '@/lib/map/urls';
import {
    INDEPENDENT,
    type SeatsData,
    currentHolder,
    partyColours,
} from '@/lib/seats';
import type { UnitIndex } from '@/lib/units';

export interface ChangedSeat {
    seat: SeatKey;
    code: number;
    place: string;
    on: string;
    was: { name: string; party: string };
    now: { name: string; party: string; how: string } | null;
}
export interface PartyChange {
    party: string;
    colour: `#${string}`;
    was: number;
    now: number;
}
export interface ChangesView extends SheetView {
    kind: 'changes';
    /** The county's name; empty for all of Kenya. */
    place: string;
    code: number | null;
    seats: ChangedSeat[];
    parties: PartyChange[];
}

const ORDER: SeatKey[] = ['governor', 'senator', 'woman_rep', 'mp', 'mca'];
const ONE: Record<SeatKey, string> = {
    governor: 'Governor',
    senator: 'Senator',
    woman_rep: 'Woman Rep',
    mp: 'MP',
    mca: 'MCA',
};
const HOW: Record<string, string> = {
    by_election: 'by-election',
    succession: 'took over',
};
const partyName = (p: string) => (p === INDEPENDENT ? 'Independent' : p);
const monthOf = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });

/** Null where no seat has changed: there is nothing to show. */
export function changesView({
    seats,
    index,
    focus,
    theme,
    sample = false,
}: {
    seats: SeatsData;
    index: UnitIndex;
    focus: FocusSelection | null;
    theme: SheetView['theme'];
    sample?: boolean;
}): ChangesView | null {
    if (focus && focus.level !== 'county') return null;
    const within = focus && inside(focus, index);
    const here = (seat: SeatKey, code: number) =>
        !within
            ? true
            : seat === 'mca'
              ? within.wards.includes(code)
              : seat === 'mp'
                ? within.constituencies.includes(code)
                : code === focus!.code;
    const ended = (seats.ended ?? []).filter((t) => here(t.seat, t.code));
    if (!ended.length) return null;
    const urls: string[] = [];
    const changed = ended
        .map((t): ChangedSeat => {
            const now = currentHolder(seats, t.seat, t.code);
            if (t.source_url) urls.push(t.source_url);
            if (now?.source_url) urls.push(now.source_url);
            const unit = index.get(
                t.level as 'county' | 'constituency' | 'ward',
                t.code,
            );
            return {
                seat: t.seat,
                code: t.code,
                place: `${unit?.n ?? ''}${t.level === 'ward' ? ' ward' : ''}`,
                on: t.ended_on,
                was: { name: t.name, party: t.party },
                now: now
                    ? {
                          name: now.name,
                          party: now.party ?? INDEPENDENT,
                          how: `${HOW[now.basis ?? ''] ?? 'since'}${now.started_on ? `, ${monthOf(now.started_on)}` : ''}`,
                      }
                    : null,
            };
        })
        .sort(
            (a, b) =>
                ORDER.indexOf(a.seat) - ORDER.indexOf(b.seat) || a.code - b.code,
        );
    const colours = partyColours(seatsInTheme(seats, theme));
    const names = [
        ...new Set(
            changed.flatMap((c) => [c.was.party, ...(c.now ? [c.now.party] : [])]),
        ),
    ];
    const parties = names
        .map((party) => ({
            party,
            colour: (colours.get(party) ?? '#9AA5A0') as `#${string}`,
            was: changed.filter((c) => c.was.party === party).length,
            now: changed.filter((c) => c.now?.party === party).length,
        }))
        .sort((a, b) => b.was - a.was || a.party.localeCompare(b.party));
    const unit = focus && index.get('county', focus.code);
    return {
        kind: 'changes',
        theme,
        place: unit?.n ?? '',
        code: focus?.code ?? null,
        seats: changed,
        parties,
        asOf: seats.data_as_of ?? seats.as_of,
        source: sourceLine(urls),
        sources: sourceParts(urls),
        sample,
        path: focus ? unitPath('county', focus.code) : '/',
    };
}

const countOf = (view: ChangesView) =>
    ORDER.map((s) => [s, view.seats.filter((c) => c.seat === s).length] as const)
        .filter(([, n]) => n > 0)
        .map(([s, n]) => `${n} ${ONE[s]}${n === 1 ? '' : 's'}`);
const list = (items: string[]) =>
    items.length < 2
        ? (items[0] ?? '')
        : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

function headline(view: ChangesView): string {
    const n = view.seats.length;
    return `${fmt(n)} elected ${n === 1 ? 'seat' : 'seats'}${view.place ? ` in ${view.place}` : ''} fell vacant after the 2022 election`;
}
function scope(view: ChangesView): string {
    const filled = view.seats.filter((s) => s.now).length;
    const left = view.seats.length - filled;
    const state = !left
        ? view.seats.length === 1
            ? 'It has been filled.'
            : 'All have been filled.'
        : !filled
          ? view.seats.length === 1
              ? 'It is still vacant.'
              : 'All are still vacant.'
          : `${filled} have been filled and ${left} ${left === 1 ? 'is' : 'are'} still vacant.`;
    const counts = countOf(view);
    return view.place ? state : `${list(counts)}. ${state}`;
}

const NOTE =
    'Seats fall vacant when someone dies, resigns, takes another office or loses it in court. Parties are listed by the seats they held before; ties by abbreviation.';
const COUNTY_NOTE =
    'Seats fall vacant when someone dies, resigns, takes another office or loses it in court.';

function draw(size: ViewSize, view: ChangesView, text: SheetText) {
    const sheet = new Sheet(size, view, text, {
        scope: scope(view),
        credit: CODES_CREDIT,
    });
    const { base } = sheet;
    if (view.place) {
        const area = noteUnder(sheet, sheet.body, COUNTY_NOTE);
        wordRows(
            sheet,
            area,
            view.seats.map((c) => ({
                title: `${ONE[c.seat]}, ${c.place}`,
                sub: `${nowWas(c)}`,
                edge: SEAT_COLOURS[c.seat] as Paint,
            })),
            { from: base * 1.2, least: 18 },
        );
        return sheet.done();
    }
    const area = noteUnder(sheet, sheet.body, NOTE);
    const rows = view.parties;
    // Two bars from one line, was above now, so a row reads as a pair.
    const s = largest(
        Math.round(base * 1.05),
        16,
        (n) => rows.length * n * 2.3 + n * 1.6 <= area.h,
    );
    const pitch = Math.min((area.h - s * 1.6) / rows.length, s * 3);
    const nameW =
        Math.max(...rows.map((r) => textWidth(partyName(r.party), s, true))) +
        s * 1.6;
    const wordW = textWidth('was', s * 0.85) + s * 0.6;
    const x = area.x + nameW + wordW;
    const countW = textWidth('00', s, true) + s * 0.6;
    const most = Math.max(...rows.flatMap((r) => [r.was, r.now]), 1);
    const barW = area.x + area.w - x - countW;
    rows.forEach((r, i) => {
        const y = area.y + i * pitch;
        const h = Math.min(pitch * 0.38, s * 0.9);
        if (i) sheet.rect(box(area.x, Math.round(y), area.w, 2), 'hairline');
        const mid = y + pitch / 2;
        sheet.rect(
            box(area.x, Math.round(mid - s * 0.4), Math.round(s * 0.8), Math.round(s * 0.8)),
            r.colour,
            { r: 2 },
        );
        sheet.text(partyName(r.party), area.x + s * 1.2, mid + s * 0.36, s, {
            weight: 700,
        });
        (
            [
                ['was', r.was, mid - h - 2],
                ['now', r.now, mid + 2],
            ] as const
        ).forEach(([word, n, top]) => {
            const small = Math.round(Math.min(s * 0.85, h * 1.05));
            const line = top + h / 2 + small * 0.35;
            sheet.text(word, area.x + nameW, line, small, { fill: 'muted' });
            const w = (barW * n) / most;
            if (n)
                sheet.rect(
                    box(x, Math.round(top), Math.max(3, w), Math.round(h)),
                    word === 'now' ? 'ink' : 'muted',
                );
            sheet.text(String(n), x + w + s * 0.4, line, small, {
                weight: 700,
            });
        });
    });
    sheet.block(box(area.x, area.y, area.w, rows.length * pitch));
    return sheet.done();
}

const who = (p: { name: string; party: string }) =>
    `${p.name} (${partyName(p.party)})`;
const nowWas = (c: ChangedSeat) =>
    `Was ${who(c.was)}, until ${formatAsOf(c.on)}. ${c.now ? `Now ${who(c.now)}, ${c.now.how}.` : 'Now vacant.'}`;

export const CHANGES: SheetDef<ChangesView> = {
    key: 'changes',
    sizes: TALL,
    label: () => 'Since 2022',
    headline,
    lines: (view) =>
        view.place
            ? view.seats.map((c) => `${ONE[c.seat]}, ${c.place}: ${nowWas(c)}`)
            : [
                  scope(view),
                  ...view.parties.map(
                      (p) => `${partyName(p.party)}: was ${p.was}, now ${p.now}`,
                  ),
              ],
    draw,
    inTheme: (view, theme, ctx) =>
        changesView({
            seats: ctx.seats,
            index: ctx.index,
            focus:
                view.code === null
                    ? null
                    : { level: 'county', code: view.code },
            theme,
            sample: view.sample,
        }) ?? { ...view, theme },
    file: (view) =>
        `since-2022-${view.code === null ? 'kenya' : `county-${view.code}`}`,
};
