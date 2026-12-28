// Layout for "If they were 100 people", square and story, inside the frame the other share cards
// use (cardFrame). Ten rows of ten people fill the left half; beside them each group is named at
// the height of its own rows, with its number and its voters. A story has room for the register
// then and now as two bars under the picture; a square says it in the note.
import type { Box, FooterFonts, TextItem } from './layout';
import type { ViewSize } from './sizes';
import { textWidth, wrapText } from './text';
import {
    type StripSegment,
    balanced,
    box,
    cardFrame,
    strip,
    titleBlock,
} from './viewLayout';
import { type VotersCardView, votersNote, votersScope } from './votersCard';
import { CODES_CREDIT } from '@/lib/map/theme';
import type { GroupKey } from '@/lib/numbers';

export interface VotersLegendItem {
    key: GroupKey;
    box: Box;
    /** The group's colour, down the height of its rows. */
    bar: Box;
    number: TextItem;
    /** One line, or two where one would be smaller than the count under it. */
    label: TextItem[];
    voters: TextItem;
}

export interface VotersLayout {
    w: number;
    h: number;
    strip: StripSegment[];
    headline: Box;
    headlineLines: TextItem[];
    scopeLine: TextItem;
    /** The picture, and each person's place in it, in reading order. */
    grid: Box;
    people: (Box & { key: GroupKey })[];
    legend: VotersLegendItem[];
    /** The register then and now, when there is room for it. */
    years: { year: TextItem; bar: Box; value: TextItem }[];
    noteBox: Box;
    note: TextItem[];
    footerBox: Box;
    footerFonts: FooterFonts;
    attribution: string;
}

const fmt = (n: number) => n.toLocaleString('en-GB');
/** Height over width of one person (PERSON_PATH is drawn in 16 by 20). */
const TALL = 20 / 16;
/** The share of a column a person fills; the rest is the gap to the next. */
const FILL = 0.78;
/** How far apart the rows are, in heights of a person. */
const ROWS = { least: 1.1, most: 1.5 };

/**
 * Each group's share of the picture's height, none less than `least`: a small group still needs
 * room for its words, and takes it from the larger ones.
 */
export function bandHeights(
    people: readonly number[],
    total: number,
    least: number,
): number[] {
    const sum = people.reduce((a, b) => a + b, 0) || 1;
    const small = people.map((p) => (p / sum) * total < least);
    const rest = people.reduce((a, p, i) => a + (small[i] ? 0 : p), 0) || 1;
    const room = total - least * small.filter(Boolean).length;
    return people.map((p, i) => (small[i] ? least : (p / rest) * room));
}

export function votersLayout(
    size: ViewSize,
    card: VotersCardView,
    text: { headline: string; url: string },
): VotersLayout {
    const { w, h, spec, innerW, top, footerBox, tight } = cardFrame(
        size,
        card,
        text.url,
        CODES_CREDIT,
    );
    const { pad, gap } = spec;
    const t = titleBlock(
        pad,
        top,
        innerW,
        spec,
        text.headline,
        votersScope(card),
    );
    const bodyTop = Math.round(t.bottom + gap);
    const bodyBottom = Math.round(footerBox.y - tight);

    const noteSize = spec.callout.sub;
    const noteLines = wrapText(votersNote(card), innerW, noteSize);
    const noteLead = Math.round(noteSize * 1.4);
    const noteH = noteLines.length * noteLead;

    // A person as wide as half the card allows, or as tall as the height does.
    const column = Math.floor(innerW * 0.5) / 10;
    const room = bodyBottom - bodyTop - noteH - gap;
    const personW = Math.min(column * FILL, room / 10 / ROWS.least / TALL);
    const personH = personW * TALL;
    const pitchX = personW / FILL;

    const barH = Math.round(spec.callout.label * 1.7);
    const barGap = Math.round(barH * 0.18);
    const yearsH = 2 * barH + barGap;
    const withYears =
        card.years.length > 0 &&
        room - yearsH - gap >= personH * ROWS.least * 10;
    const gridRoom = withYears ? room - yearsH - gap : room;
    const pitchY = Math.min(gridRoom / 10, personH * ROWS.most);
    const gridH = Math.round(pitchY * 10 - (pitchY - personH));
    const grid = box(
        pad,
        bodyTop,
        Math.round(pitchX * 10 - (pitchX - personW)),
        gridH,
    );
    const people = card.groups
        .flatMap((g) => Array.from({ length: g.people }, () => g.key))
        .map((key, i) => ({
            key,
            x: grid.x + (i % 10) * pitchX,
            y: grid.y + Math.floor(i / 10) * pitchY,
            w: personW,
            h: personH,
        }));

    // The legend: a bar the height of the group's rows, the number, then its words beside it.
    const x = grid.x + grid.w + gap;
    const right = pad + innerW;
    const barW = Math.max(8, Math.round(spec.gap * 0.28));
    const space = Math.round(spec.gap * 0.4);
    const numberSize = Math.round(spec.callout.number * 0.75);
    const numberW = Math.ceil(textWidth('00', numberSize, true));
    const textX = x + barW + space + numberW + space;
    const textW = right - textX;
    const least = Math.round(numberSize * 1.12);
    const split = Math.max(6, Math.round(spec.gap * 0.25));
    // The largest size that puts every group's words, on two lines at most, and its voters into
    // the height of the smallest group.
    const wrapped = (at: number) =>
        card.groups.map((g) => {
            const lines = wrapText(g.label, textW, at, Infinity, true);
            // "women aged 18" and "to 35", not "women aged 18 to" and "35".
            return balanced(
                lines.map((text) => ({ x: 0, y: 0, text, size: at, tone: 'ink' })),
                textW,
            ).map((l) => l.text);
        });
    const fits = (at: number) =>
        wrapped(at).every(
            (lines) =>
                lines.length <= 2 &&
                lines.every((l) => textWidth(l, at, true) <= textW) &&
                Math.round(at * (0.95 + 1.15 * (lines.length - 1))) +
                    Math.round(noteSize * 1.6) <=
                    least,
        );
    let labelSize = spec.callout.label;
    while (labelSize > 16 && !fits(labelSize)) labelSize--;
    const labels = wrapped(labelSize);
    const labelLead = Math.round(labelSize * 1.15);
    const votersSize = Math.min(noteSize, labelSize);
    const heights = bandHeights(
        card.groups.map((g) => g.people),
        gridH + split,
        least + split,
    );
    let y = grid.y;
    const legend = card.groups.map((g, i): VotersLegendItem => {
        const b = box(
            x,
            Math.round(y),
            right - x,
            Math.round(heights[i] - split),
        );
        y += heights[i];
        const labelY = b.y + Math.round(labelSize * 0.95);
        return {
            key: g.key,
            box: b,
            bar: box(x, b.y, barW, b.h),
            number: {
                x: x + barW + space + numberW,
                y: b.y + Math.round(numberSize * 0.78),
                text: String(g.people),
                size: numberSize,
                weight: 800,
                anchor: 'end',
                tone: 'ink',
            },
            label: labels[i].map((text, line) => ({
                x: textX,
                y: labelY + line * labelLead,
                text,
                size: labelSize,
                weight: 700,
                tone: 'ink',
            })),
            voters: {
                x: textX,
                y:
                    labelY +
                    (labels[i].length - 1) * labelLead +
                    Math.round(votersSize * 1.35),
                text: `${fmt(g.voters)} voters`,
                size: votersSize,
                tone: 'muted',
            },
        };
    });

    let below = grid.y + grid.h + gap;
    const years: VotersLayout['years'] = [];
    if (withYears) {
        const yearSize = spec.callout.label;
        const yearW = Math.ceil(textWidth('2026', yearSize)) + space;
        const most = Math.max(...card.years.map((v) => v.voters)) || 1;
        for (const v of card.years) {
            const baseline = below + Math.round(barH / 2 + yearSize * 0.35);
            const bar = box(
                pad + yearW,
                below,
                Math.max(1, Math.round(((innerW - yearW) * v.voters) / most)),
                barH,
            );
            years.push({
                year: {
                    x: pad,
                    y: baseline,
                    text: v.year,
                    size: yearSize,
                    tone: 'ink',
                },
                bar,
                value: {
                    x: bar.x + space,
                    y: baseline,
                    text: fmt(v.voters),
                    size: yearSize,
                    weight: 700,
                    tone: 'ink',
                },
            });
            below += barH + barGap;
        }
        below += gap - barGap;
    }
    const note = noteLines.map((line, i): TextItem => ({
        x: pad,
        y: below + Math.round(noteSize * 0.9) + i * noteLead,
        text: line,
        size: noteSize,
        tone: 'muted',
    }));
    return {
        w,
        h,
        strip: strip(w, spec.stripH),
        headline: t.headline,
        headlineLines: t.headlineLines,
        scopeLine: t.scopeLine,
        grid,
        people,
        legend,
        years,
        noteBox: box(pad, below, innerW, noteH),
        note,
        footerBox,
        footerFonts: spec.footer,
        attribution: CODES_CREDIT,
    };
}
