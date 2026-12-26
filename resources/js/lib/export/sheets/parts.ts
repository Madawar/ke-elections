// Pieces several of the cards share: a key of colours, a ranked list, a bar of parts.
import type { Box } from '../layout';
import { type Paint, type Sheet, largest } from '../sheet';
import { fitFontSize, textWidth, wrapText } from '../text';
import { box } from '../viewLayout';

export interface KeyItem {
    colour: Paint;
    label: string;
}

/**
 * A key: a swatch and its words, in as many equal columns as fit across, down to 18px. Returns the
 * height used. `rowH` is in sizes of the text.
 */
export function keyHeight(items: number, columns: number, size: number): number {
    return Math.ceil(Math.ceil(items / columns) * size * 1.55);
}
export function columnsFor(
    items: readonly KeyItem[],
    w: number,
    size: number,
): number {
    const widest = Math.max(
        ...items.map((i) => size * 1.5 + textWidth(i.label, size)),
        1,
    );
    return Math.max(1, Math.min(items.length, Math.floor((w + size) / (widest + size))));
}
/** The key's text size and columns: at least `wanted` columns, a little smaller if it must be. */
export function keyFit(
    lists: readonly (readonly KeyItem[])[],
    w: number,
    from: number,
    least: number,
    wanted: number,
): { size: number; columns: number; h: number } {
    const across = (size: number) =>
        Math.min(...lists.map((l) => columnsFor(l, w, size)));
    const size = largest(from, least, (at) => across(at) >= wanted);
    const columns = across(size);
    const most = Math.max(...lists.map((l) => l.length));
    return { size, columns, h: keyHeight(most, columns, size) };
}
export function key(
    sheet: Sheet,
    area: Box,
    items: readonly KeyItem[],
    size: number,
    columns = columnsFor(items, area.w, size),
): number {
    if (!items.length) return 0;
    const perCol = Math.ceil(items.length / columns);
    const colW = area.w / columns;
    const sw = Math.round(size * 0.8);
    items.forEach((item, i) => {
        const x = area.x + Math.floor(i / perCol) * colW;
        const y = area.y + (i % perCol) * size * 1.55;
        const label = size * 1.5;
        const at = fitFontSize(item.label, colW - label, size, 15);
        sheet.rect(
            box(Math.round(x), Math.round(y + size * 0.2), sw, sw),
            item.colour,
            { r: 2, stroke: item.colour === 'noData' ? 'muted' : undefined },
        );
        sheet.text(item.label, x + label, y + size * 0.95, at);
    });
    const h = keyHeight(items.length, columns, size);
    sheet.block(box(area.x, area.y, area.w, h));
    return h;
}

export interface RankRow {
    name: string;
    /** Where it is: "Kajiado". */
    parents: string;
    value: string;
}
/**
 * A list under its heading: the name, what it is in, and its figure at the right edge. Names are
 * never cut: a long one takes a smaller size.
 */
export function rankList(
    sheet: Sheet,
    area: Box,
    title: string,
    rows: readonly RankRow[],
    size: number,
): void {
    sheet.text(title, area.x, area.y + size * 0.95, size, { weight: 700 });
    const from = area.y + size * 1.5;
    const pitch = rows.length ? (area.h - size * 1.5) / rows.length : 0;
    const nameSize = (r: RankRow) => {
        const w =
            area.w - textWidth(r.value, size, true) - size * 0.8;
        return { w, at: fitFontSize(r.name, w, size, 14) };
    };
    rows.forEach((r, i) => {
        const top = from + i * pitch;
        const y = top + pitch / 2 + size * 0.35;
        const { w, at } = nameSize(r);
        sheet.rect(box(area.x, Math.round(top), area.w, 2), 'hairline');
        sheet.text(r.name, area.x, y, at);
        const used = textWidth(r.name, at) + at * 0.45;
        const small = Math.round(at * 0.76);
        if (r.parents && used + textWidth(r.parents, small) <= w)
            sheet.text(r.parents, area.x + used, y, small, { fill: 'muted' });
        sheet.text(r.value, area.x + area.w, y, size, {
            weight: 700,
            anchor: 'end',
        });
    });
    sheet.block(area);
}

/** The size and lines of a big number and its label, and how much height they take. */
export function numberFit(
    sheet: Sheet,
    w: number,
    number: string,
    label: string,
    size: number,
) {
    const at = fitFontSize(number, w, size, Math.round(size * 0.4), true);
    const small = Math.round(sheet.base * 0.9);
    const lines = wrapText(label, w, small);
    const h = Math.ceil(at * 0.8 + small * 0.45 + lines.length * small * 1.3);
    return { at, small, lines, h };
}
/** A big number with what it counts under it; returns the height used. */
export function bigNumber(
    sheet: Sheet,
    area: Box,
    number: string,
    label: string,
    size: number,
): number {
    const { at, small, lines } = numberFit(sheet, area.w, number, label, size);
    sheet.text(number, area.x, area.y + at * 0.8, at, { weight: 800 });
    const end = sheet.lines(
        lines,
        area.x,
        area.y + at * 0.8 + small * 0.45,
        small,
        { fill: 'muted' },
    );
    const h = Math.ceil(end - area.y);
    sheet.block(box(area.x, area.y, area.w, h));
    return h;
}

export interface Part {
    label: string;
    count: number;
    colour: `#${string}`;
}
/** One bar cut into parts, the count written in each that has room for it. */
export function partsBar(
    sheet: Sheet,
    area: Box,
    parts: readonly Part[],
    ink: (colour: string) => string,
): void {
    const total = parts.reduce((n, p) => n + p.count, 0) || 1;
    const gap = 3;
    const room = area.w - gap * (parts.length - 1);
    const size = Math.round(area.h * 0.58);
    let x = area.x;
    for (const p of parts) {
        const w = (room * p.count) / total;
        sheet.rect(box(x, area.y, w, area.h), p.colour);
        const text = String(p.count);
        if (textWidth(text, size, true) + size * 0.6 <= w)
            sheet.text(text, x + size * 0.35, area.y + area.h / 2 + size * 0.36, size, {
                weight: 700,
                fill: ink(p.colour) as Paint,
            });
        x += w + gap;
    }
    sheet.block(area);
}

/** The largest text size at which a paragraph fits a box. */
export const paragraphSize = (
    text: string,
    w: number,
    h: number,
    from: number,
    least = 18,
): number =>
    largest(from, least, (s) => wrapText(text, w, s).length * s * 1.35 <= h);
