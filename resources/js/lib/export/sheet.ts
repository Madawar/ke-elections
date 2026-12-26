// The drawing kit of the newer share cards. A card is a list of marks (a box, a line of text, a
// shape, a place for a map) that one component draws (SheetCard.vue), inside the frame, headline
// and footer every share card has. So a new card is one file: what it says, and where it goes.
//
// `blocks` names the areas a card is made of. They never overlap, whatever the place: the tests
// check that for every card, with every line of text inside its card (tests/js/export/sheets).
import type { Box, FooterFonts, TextItem } from './layout';
import type { ViewSize } from './sizes';
import { textWidth, wrapText } from './text';
import type { StripSegment } from './viewLayout';
import { balanced, box, cardFrame, strip, titleBlock } from './viewLayout';
import type { ViewMapSpec } from './viewMap';
import type { ThemeName } from '@/lib/map/theme';
import type { SeatKey } from '@/lib/map/colouring';
import type { SeatsData } from '@/lib/seats';
import type { UnitIndex } from '@/lib/units';

/** A colour of the card's theme by name, or a colour of its own ("#2E8B57"). */
export type Paint =
    | 'ink'
    | 'muted'
    | 'hairline'
    | 'surface'
    | 'land'
    | 'ground'
    | 'noData'
    | `#${string}`;

export interface RectMark extends Box {
    k: 'rect';
    fill: Paint;
    r?: number;
    stroke?: Paint;
    opacity?: number;
}
/** More words on the same line, in their own size and colour, straight after the first. */
export interface Tail {
    text: string;
    size: number;
    fill?: Paint;
    weight?: number;
}
export interface TextMark extends Omit<TextItem, 'tone' | 'anchor'> {
    k: 'text';
    tail?: Tail;
    fill: Paint;
    anchor?: 'start' | 'middle' | 'end';
}
export interface PathMark {
    k: 'path';
    d: string;
    x: number;
    y: number;
    scale: number;
    fill: Paint;
    stroke?: Paint;
    /** In pixels of the card, whatever the scale. */
    strokeW?: number;
}
export interface CircleMark {
    k: 'circle';
    cx: number;
    cy: number;
    r: number;
    fill: Paint;
    stroke?: Paint;
}
/** A map the share dialog draws (`SheetDef.maps` says what is on it). */
export interface MapMark extends Box {
    k: 'map';
    key: string;
}
export type Mark = RectMark | TextMark | PathMark | CircleMark | MapMark;

/** What every one of these cards carries, besides its own numbers. */
export interface SheetView {
    kind: string;
    theme: ThemeName;
    /** "YYYY-MM-DD": the date the data describes. */
    asOf: string | null;
    source: string;
    sources: string[];
    sample: boolean;
    /** The link to what the card shows. */
    path: string;
}

export interface SheetText {
    headline: string;
    url: string;
    mapAspect: number;
}

export interface SheetLayout {
    w: number;
    h: number;
    strip: StripSegment[];
    headline: Box;
    headlineLines: TextItem[];
    scopeLines: TextItem[];
    marks: Mark[];
    blocks: Box[];
    footerBox: Box;
    footerFonts: FooterFonts;
    attribution: string;
}

export interface SheetContext {
    seats: SeatsData;
    index: UnitIndex;
}

/** One card: its words, its picture, and what the share dialog needs to know about it. */
export interface SheetDef<V extends SheetView> {
    key: string;
    sizes: readonly ViewSize[];
    /** False: the headline is a fixed template, so the card stays neutral. */
    editable?: boolean;
    /** Its name in the row of cards: one to three words. */
    label(view: V): string;
    headline(view: V): string;
    /** The facts of the card for the caption that goes with it, one to a line. */
    lines(view: V): string[];
    draw(size: ViewSize, view: V, text: SheetText): SheetLayout;
    /** What the map marked `key` shows. */
    map?(key: string, view: V): ViewMapSpec;
    aspect?(view: V): number;
    /** The same card in another theme, where more than `theme` changes with it. */
    inTheme?(view: V, theme: ThemeName, ctx: SheetContext): V;
    /** The part of the file name after "kenya-electoral-map-". */
    file(view: V): string;
}

export const ALL: readonly ViewSize[] = ['square', 'portrait', 'story', 'x'];
export const TALL: readonly ViewSize[] = ['square', 'portrait', 'story'];

/** The size of ordinary text on a card, which everything else is measured from. */
const BASE: Record<ViewSize, number> = {
    square: 28,
    portrait: 30,
    story: 34,
    x: 27,
};

export const fmt = (n: number): string => n.toLocaleString('en-GB');

/** A card being drawn: the frame is there, `body` is the area left for the card's own marks. */
export class Sheet {
    readonly marks: Mark[] = [];
    readonly blocks: Box[] = [];
    readonly body: Box;
    readonly base: number;
    readonly gap: number;
    private readonly frame: ReturnType<typeof cardFrame>;
    private readonly title: ReturnType<typeof titleBlock>;
    private readonly scopeLines: TextItem[];

    constructor(
        readonly size: ViewSize,
        view: SheetView,
        text: SheetText,
        private readonly options: {
            scope: string;
            /** The footer's credit for what the card is drawn from. */
            credit: string;
            seat?: SeatKey;
            /** How many lines the line under the headline may take. */
            scopeMax?: number;
        },
    ) {
        this.frame = cardFrame(size, view, text.url, options.credit);
        const { innerW, top, footerBox, tight } = this.frame;
        // A story is tall: a long place name takes a fourth line there rather than being cut.
        const spec =
            size === 'story'
                ? { ...this.frame.spec, headlineMax: 4 }
                : this.frame.spec;
        this.base = BASE[size];
        this.gap = spec.gap;
        // The title block has one line for the scope; here it may take more, set below it.
        this.title = titleBlock(spec.pad, top, innerW, spec, text.headline, '');
        const lead = Math.round(spec.scope * 1.32);
        const scope = options.scope
            ? wrapText(options.scope, innerW, spec.scope, options.scopeMax ?? 4)
            : [];
        const from = this.title.headline.y + this.title.headline.h;
        this.scopeLines = balanced(
            scope.map((text, i) => ({
                x: spec.pad,
                y: Math.round(from + spec.scope * 1.35 + i * lead),
                text,
                size: spec.scope,
                tone: 'muted' as const,
            })),
            innerW,
        ).map((line, i) =>
            // Two lines read as two words, not one, by a screen reader or a copy.
            i < scope.length - 1 ? { ...line, text: `${line.text} ` } : line,
        );
        const below = scope.length
            ? this.scopeLines[scope.length - 1].y + spec.scope * 0.35
            : from;
        const y = Math.round(below + spec.gap * 0.8);
        this.body = box(spec.pad, y, innerW, Math.round(footerBox.y - tight) - y);
    }

    /** Mark an area as taken; its marks are drawn by the caller. */
    block(b: Box): Box {
        this.blocks.push(b);
        return b;
    }
    rect(b: Box, fill: Paint, more: Partial<RectMark> = {}): void {
        this.marks.push({ k: 'rect', ...b, fill, ...more });
    }
    /** One line of text, its baseline at `y`. */
    text(
        text: string,
        x: number,
        y: number,
        size: number,
        more: Partial<TextMark> = {},
    ): void {
        this.marks.push({
            k: 'text',
            text,
            x: Math.round(x),
            y: Math.round(y),
            size,
            fill: 'ink',
            ...more,
        });
    }
    /** Lines of text from the top `y`; returns where the next thing may start. */
    lines(
        lines: readonly string[],
        x: number,
        y: number,
        size: number,
        more: Partial<TextMark> = {},
        lead = 1.3,
    ): number {
        lines.forEach((line, i) =>
            this.text(
                i < lines.length - 1 ? `${line} ` : line,
                x,
                y + size * 0.95 + i * size * lead,
                size,
                more,
            ),
        );
        return y + lines.length * size * lead;
    }
    path(mark: Omit<PathMark, 'k'>): void {
        this.marks.push({ k: 'path', ...mark });
    }
    circle(mark: Omit<CircleMark, 'k'>): void {
        this.marks.push({ k: 'circle', ...mark });
    }
    /** A place for a map, on whole pixels: the picture is drawn at this size. */
    map(key: string, b: Box): Box {
        const at = box(
            Math.round(b.x),
            Math.round(b.y),
            Math.round(b.w),
            Math.round(b.h),
        );
        this.marks.push({ k: 'map', key, ...at });
        return this.block(at);
    }
    done(): SheetLayout {
        const { w, h, spec, footerBox, innerW } = this.frame;
        return {
            w,
            h,
            strip: strip(w, spec.stripH, this.options.seat),
            headline: this.title.headline,
            headlineLines: balanced(this.title.headlineLines, innerW),
            scopeLines: this.scopeLines,
            marks: this.marks,
            blocks: this.blocks,
            footerBox,
            footerFonts: spec.footer,
            attribution: this.options.credit,
        };
    }
}

/** The largest size from `from` down to `least` that works; `least` where none does. */
export function largest(
    from: number,
    least: number,
    works: (size: number) => boolean,
): number {
    for (let size = from; size > least; size--) if (works(size)) return size;
    return least;
}

/** True when every line fits the width as it is, with nothing cut. */
export const whole = (
    lines: readonly string[],
    text: string,
    w: number,
    size: number,
    bold = false,
): boolean =>
    lines.join(' ') === text.trim().replace(/\s+/g, ' ') &&
    lines.every((l) => textWidth(l, size, bold) <= w);

// ---- rows of words -------------------------------------------------------------------------

export interface WordRow {
    /** A number or a date in a column of its own at the start. */
    lead?: string;
    title: string;
    sub?: string;
    /** A colour down the row's left edge (a ballot's). */
    edge?: Paint;
}

/**
 * Rows of words down an area, as large as they fit whole: a title, the line under it, a hairline
 * between rows. In columns they are read down, and the rows of one line up with the next column's.
 * Returns the size used, or null when they do not fit even at the least size.
 */
export function wordRows(
    sheet: Sheet,
    area: Box,
    rows: readonly WordRow[],
    {
        from = sheet.base * 1.25,
        least = 20,
        columns = 1,
    }: { from?: number; least?: number; columns?: number } = {},
): number | null {
    const perCol = Math.ceil(rows.length / columns);
    const between = sheet.gap * 1.2;
    const colW = (area.w - between * (columns - 1)) / columns;
    const measured = (size: number) => {
        const sub = Math.max(18, Math.round(size * 0.8));
        const edge = rows.some((r) => r.edge)
            ? Math.round(size * 0.35) + Math.round(size * 0.6)
            : 0;
        const leads = rows.map((r) =>
            r.lead ? textWidth(r.lead, size, true) : 0,
        );
        const lead = Math.max(0, ...leads);
        const x = edge + (lead ? Math.ceil(lead + size * 0.8) : 0);
        const w = colW - x;
        const set = rows.map((r) => {
            const title = wrapText(r.title, w, size, Infinity, true);
            const under = r.sub ? wrapText(r.sub, w, sub) : [];
            return {
                title,
                under,
                whole:
                    whole(title, r.title, w, size, true) &&
                    (!r.sub || whole(under, r.sub, w, sub)),
                h: title.length * size * 1.18 + under.length * sub * 1.32,
            };
        });
        // The height of each line of rows across the columns.
        const rowH = Array.from({ length: perCol }, (_, i) =>
            Math.max(...set.filter((_r, n) => n % perCol === i).map((r) => r.h)),
        );
        const words = rowH.reduce((n, h) => n + h, 0);
        return { size, sub, edge, x, set, rowH, words, whole: set.every((r) => r.whole) };
    };
    const airOf = (size: number) => size * 0.85;
    const fits = (size: number) => {
        const m = measured(size);
        return m.whole && m.words + perCol * airOf(size) <= area.h;
    };
    const top = Math.round(from);
    const size = largest(top, least, fits);
    if (!fits(size)) return null;
    const m = measured(size);
    // What is left over goes between the rows, up to a point: a short list stays together.
    const air = Math.min((area.h - m.words) / perCol, size * 1.9);
    const tops = m.rowH.map(
        (_h, i) =>
            area.y + m.rowH.slice(0, i).reduce((n, h) => n + h + air, 0),
    );
    rows.forEach((r, i) => {
        const y = tops[i % perCol];
        const x = area.x + Math.floor(i / perCol) * (colW + between);
        if (i % perCol)
            sheet.rect(box(x, Math.round(y), colW, 2), 'hairline');
        const from = y + air / 2;
        if (r.edge)
            sheet.rect(
                box(
                    x,
                    Math.round(from),
                    Math.round(size * 0.35),
                    Math.round(m.set[i].h),
                ),
                r.edge,
                r.edge === '#FFFFFF' ? { stroke: 'hairline' } : {},
            );
        if (r.lead)
            sheet.text(r.lead, x + m.edge, from + size * 0.95, size, {
                weight: 700,
            });
        const under = sheet.lines(
            m.set[i].title,
            x + m.x,
            from,
            size,
            { weight: 700 },
            1.18,
        );
        sheet.lines(m.set[i].under, x + m.x, under, m.sub, { fill: 'muted' }, 1.32);
    });
    const end = tops[perCol - 1] + m.rowH[perCol - 1] + air;
    sheet.block(box(area.x, area.y, area.w, Math.round(end - area.y)));
    return size;
}

/** Small print under a card's picture, from the bottom of the body up; returns what is left. */
export function noteUnder(sheet: Sheet, area: Box, text: string): Box {
    if (!text) return area;
    const size = Math.max(20, Math.round(sheet.base * 0.78));
    const lines = wrapText(text, area.w, size);
    const h = Math.ceil(lines.length * size * 1.35);
    const y = area.y + area.h - h;
    sheet.lines(lines, area.x, y, size, { fill: 'muted' }, 1.35);
    sheet.block(box(area.x, y, area.w, h));
    return box(area.x, area.y, area.w, h ? y - sheet.gap * 0.7 - area.y : area.h);
}
