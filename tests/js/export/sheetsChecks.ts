// Every fault of a card made with the drawing kit, as a list of strings: words cut or off the card,
// two things in the same place, a map too small to read, words in the parts of a story the apps
// cover, a footer that does not fit. Empty when the card is sound.
import { type Box, footerBlock } from '@/lib/export/layout';
import { formatAsOf } from '@/lib/export/format';
import type { SheetView, TextMark } from '@/lib/export/sheet';
import { sheetOf } from '@/lib/export/sheets';
import type { ViewSize } from '@/lib/export/sizes';
import { textWidth } from '@/lib/export/text';
import { SPECS, headlineText } from '@/lib/export/viewLayout';
import { apart, inside } from './ballotsChecks';

const bold = (weight: number | undefined) => (weight ?? 400) >= 600;
export function markBox(t: TextMark): Box {
    const own = textWidth(t.text.trimEnd(), t.size, bold(t.weight));
    const w = t.tail
        ? own +
          t.size * 0.4 +
          textWidth(t.tail.text, t.tail.size, bold(t.tail.weight))
        : own;
    const x =
        t.anchor === 'end'
            ? t.x - w
            : t.anchor === 'middle'
              ? t.x - w / 2
              : t.x;
    return { x, y: t.y - t.size * 0.75, w, h: t.size * 0.9 };
}
const squeeze = (t: string) => t.trim().replace(/\s+/g, ' ');

export function sheetFaults(
    view: SheetView,
    size: ViewSize,
    { url = 'https://ke-elections.example.org' + view.path, least = 14 } = {},
): string[] {
    const def = sheetOf(view);
    const headline = def.headline(view);
    const l = def.draw(size, view, {
        headline,
        url,
        mapAspect: def.aspect?.(view) ?? 1,
    });
    const faults: string[] = [];
    const spec = SPECS[size];
    const right = l.w - Math.max(spec.pad, spec.insetRight ?? 0);
    const texts = l.marks.filter((m) => m.k === 'text');
    if (squeeze(headlineText(l.headlineLines)) !== squeeze(headline))
        faults.push('the headline is not whole');
    for (const t of [...l.scopeLines, ...l.headlineLines])
        if (t.text.includes('…')) faults.push(`cut: ${t.text}`);
    for (const t of texts) {
        const b = markBox(t);
        const said = `${t.text}${t.tail?.text ?? ''}`;
        if (said.includes('…')) faults.push(`cut: ${said}`);
        if (t.size < least || (t.tail && t.tail.size < least))
            faults.push(`too small (${t.size}): ${said}`);
        if (b.x < spec.pad - 2 || b.x + b.w > right + 2)
            faults.push(`past the edge: ${said}`);
        if (b.y + b.h > l.footerBox.y + 2)
            faults.push(`in the footer: ${said}`);
    }
    for (let i = 0; i < texts.length; i++)
        for (let j = i + 1; j < texts.length; j++)
            if (!apart(markBox(texts[i]), markBox(texts[j])))
                faults.push(
                    `over each other: ${texts[i].text} / ${texts[j].text}`,
                );
    for (const m of l.marks) {
        if (m.k === 'rect' && (m.w < 0 || m.h < 0))
            faults.push('a negative box');
        if (m.k === 'map' && Math.min(m.w, m.h) < 90)
            faults.push(`map ${m.key} is ${m.w} by ${m.h}`);
        if (m.k === 'circle' && !(m.r > 0)) faults.push('a circle of no size');
    }
    l.blocks.forEach((b, i) => {
        if (!inside(b, l.w, l.footerBox.y))
            faults.push(`block ${i} is off its area`);
        l.blocks.slice(i + 1).forEach((c, j) => {
            if (!apart(b, c))
                faults.push(`blocks ${i} and ${i + 1 + j} overlap`);
        });
    });
    const foot = footerBlock(l.footerBox, l.footerFonts, {
        source: view.source,
        asOf: formatAsOf(view.asOf),
        attribution: l.attribution,
        url,
    });
    if (foot.bottom > l.footerBox.y + l.footerBox.h + 1)
        faults.push('the footer does not fit');
    for (const t of foot.lines)
        if (t.text.includes('…')) faults.push(`cut in the footer: ${t.text}`);
    if (size === 'story' && l.footerBox.y + l.footerBox.h > l.h - 400)
        faults.push('the footer is where the apps put their buttons');
    return faults;
}
