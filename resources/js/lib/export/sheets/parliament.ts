// Parliament by party: the National Assembly and the Senate seat by seat, in the same half circles
// as on screen (lib/hemicycle.ts), each with its key.
import type { Box } from '../layout';
import {
    ALL,
    type Paint,
    Sheet,
    type SheetDef,
    type SheetText,
    type SheetView,
} from '../sheet';
import { sourceLine, sourceParts } from '../format';
import type { ViewSize } from '../sizes';
import { textWidth } from '../text';
import { box } from '../viewLayout';
import { seatsInTheme } from '../viewState';
import { type KeyItem, key, keyFit } from './parts';
import { layoutHemicycle } from '@/lib/hemicycle';
import { CODES_CREDIT } from '@/lib/map/theme';
import { INDEPENDENT, type SeatsData, chamberGroups } from '@/lib/seats';

interface Chamber {
    name: string;
    total: number;
    /** Seats with a holder, party by party; the rest are drawn hollow. */
    groups: { label: string; seats: number; colour: `#${string}` }[];
}
export interface ParliamentView extends SheetView {
    kind: 'parliament';
    chambers: Chamber[];
}

// Seats per chamber, not counting the Speakers (as on the national overview).
const CHAMBERS = [
    { key: 'national_assembly', name: 'National Assembly', total: 349 },
    { key: 'senate', name: 'Senate', total: 67 },
] as const;
const MEMBERS = new Set([
    'mp',
    'woman_rep',
    'nominated_mp',
    'senator',
    'nominated_senator',
]);

export function parliamentView({
    seats,
    theme,
    sample = false,
}: {
    seats: SeatsData;
    theme: SheetView['theme'];
    sample?: boolean;
}): ParliamentView {
    const themed = seatsInTheme(seats, theme);
    const urls = seats.holders
        .filter((h) => MEMBERS.has(h.seat))
        .map((h) => h.source_url);
    return {
        kind: 'parliament',
        theme,
        chambers: CHAMBERS.map((c) => {
            const groups = chamberGroups(themed, c.key).filter(
                (g) => g.seats > 0,
            );
            return {
                name: c.name,
                total: Math.max(
                    c.total,
                    groups.reduce((n, g) => n + g.seats, 0),
                ),
                groups: groups.map((g) => ({
                    label:
                        g.key === 'other'
                            ? 'Other parties'
                            : g.key === INDEPENDENT
                              ? 'Independent'
                              : g.key,
                    seats: g.seats,
                    colour: g.colour as `#${string}`,
                })),
            };
        }),
        asOf: seats.data_as_of ?? seats.as_of,
        source: sourceLine(urls),
        sources: sourceParts(urls),
        sample,
        path: '/',
    };
}

const held = (c: Chamber) => c.groups.reduce((n, g) => n + g.seats, 0);
const itemsOf = (c: Chamber): KeyItem[] => [
    ...c.groups.map((g) => ({ colour: g.colour, label: `${g.label} ${g.seats}` })),
    ...(c.total > held(c)
        ? [{ colour: 'noData' as const, label: `Nobody recorded ${c.total - held(c)}` }]
        : []),
];
const majority = (c: Chamber) => Math.floor(c.total / 2) + 1;

function chamber(sheet: Sheet, area: Box, c: Chamber): void {
    const { base, gap } = sheet;
    const head = Math.round(base * 1.15);
    const small = Math.round(base * 0.85);
    sheet.text(c.name, area.x, area.y + head * 0.9, head, { weight: 700 });
    const about = `${c.total} seats; more than half is ${majority(c)}`;
    const beside = textWidth(c.name, head, true) + head * 0.6;
    const oneLine = beside + textWidth(about, small) <= area.w;
    sheet.text(
        about,
        oneLine ? area.x + beside : area.x,
        area.y + head * 0.9 + (oneLine ? 0 : small * 1.4),
        small,
        { fill: 'muted' },
    );
    const headH = head * 1.5 + (oneLine ? 0 : small * 1.4);
    const items = itemsOf(c);
    const {
        size,
        columns,
        h: keyH,
    } = keyFit(
        [items],
        area.w,
        Math.round(base * 0.85),
        Math.round(base * 0.7),
        items.length <= 6 ? 1 : area.w > 700 ? 3 : 2,
    );
    const room = area.h - headH - keyH - gap * 0.5;
    const radius = Math.min(area.w / 2, room);
    const cx = area.x + area.w / 2;
    const cy = area.y + headH + (room + radius) / 2;
    const fills = c.groups.flatMap((g) =>
        Array<Paint>(g.seats).fill(g.colour),
    );
    layoutHemicycle(c.total).forEach((s, i) => {
        const fill = fills[i];
        sheet.circle({
            cx: Number((cx + s.x * radius).toFixed(1)),
            cy: Number((cy - s.y * radius).toFixed(1)),
            r: Number((s.r * radius).toFixed(1)),
            fill: fill ?? 'noData',
            stroke: fill ? undefined : 'muted',
        });
    });
    sheet.block(box(area.x, area.y, area.w, headH + room));
    key(
        sheet,
        box(area.x, area.y + area.h - keyH, area.w, keyH),
        items,
        size,
        columns,
    );
}

function draw(size: ViewSize, view: ParliamentView, text: SheetText) {
    const sheet = new Sheet(size, view, text, {
        scope: 'Each dot is one member. The Speakers are not counted.',
        credit: CODES_CREDIT,
    });
    const { body, gap } = sheet;
    const [na, senate] = view.chambers;
    if (size === 'x' || size === 'square') {
        const w = (body.w - gap * 1.4) * (size === 'x' ? 0.55 : 0.54);
        chamber(sheet, box(body.x, body.y, w, body.h), na);
        chamber(
            sheet,
            box(body.x + w + gap * 1.4, body.y, body.w - w - gap * 1.4, body.h),
            senate,
        );
        return sheet.done();
    }
    const h = (body.h - gap) * 0.55;
    chamber(sheet, box(body.x, body.y, body.w, h), na);
    chamber(
        sheet,
        box(body.x, body.y + h + gap, body.w, body.h - h - gap),
        senate,
    );
    return sheet.done();
}

export const PARLIAMENT: SheetDef<ParliamentView> = {
    key: 'parliament',
    sizes: ALL,
    label: () => 'Parliament',
    headline: () => 'Who sits in Parliament now, by party',
    lines: (view) =>
        view.chambers.map(
            (c) =>
                `${c.name}, ${c.total} seats: ${itemsOf(c)
                    .map((i) => i.label)
                    .join(', ')}.`,
        ),
    draw,
    inTheme: (view, theme, ctx) =>
        parliamentView({ seats: ctx.seats, theme, sample: view.sample }),
    file: () => 'parliament',
};
