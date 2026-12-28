// The pieces every card's layout is made of: boxes in card pixels, set text, and the footer.
import { fitFontSize, textWidth, wrapText } from './text';

export interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface FooterFonts {
    text: number;
    small: number;
    url: number;
}

export interface TextItem {
    x: number;
    y: number; // baseline
    text: string;
    size: number;
    weight?: number;
    anchor?: 'start' | 'end';
    tone: 'ink' | 'muted';
}

export interface FooterInput {
    source: string;
    asOf: string | null; // already formatted
    attribution: string;
    url: string; // shown without the protocol
}

const BRAND = 'Kenya Electoral Map';

/** The footer's lines: source and date, the attribution, then the site name and deep link. */
export function footerBlock(
    area: Box,
    fonts: FooterFonts,
    input: FooterInput,
): { rule: number; lines: TextItem[]; bottom: number } {
    const lines: TextItem[] = [];
    const lead = (s: number) => s * 1.35;
    let y = area.y + Math.round(fonts.text * 0.7);
    const source = `Source: ${input.source}.${input.asOf ? ` Data as of ${input.asOf}.` : ''}`;
    for (const text of wrapText(source, area.w, fonts.text, 2)) {
        y += lead(fonts.text);
        lines.push({ x: area.x, y, text, size: fonts.text, tone: 'ink' });
    }
    y += fonts.small * 0.3;
    // Keep each line's trailing space so the text content still reads as one sentence.
    const attribution = wrapText(input.attribution, area.w, fonts.small, 3);
    attribution.forEach((text, i) => {
        y += lead(fonts.small);
        lines.push({
            x: area.x,
            y,
            text: i < attribution.length - 1 ? `${text} ` : text,
            size: fonts.small,
            tone: 'muted',
        });
    });
    y += fonts.url * 0.45 + lead(fonts.url);
    // A deep link is never cut: a long one shrinks further than other text, and when even the
    // floor size is too wide the footer shows the plain page address without the query.
    const floor = Math.round(fonts.small * 0.75);
    let url = input.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (textWidth(url, floor, true) > area.w)
        url = url.replace(/[?#].*$/, '').replace(/\/$/, '');
    const urlSize = fitFontSize(
        url,
        area.w,
        fonts.url,
        floor,
        true, // drawn at weight 600
    );
    const brandFits =
        textWidth(BRAND, fonts.url, true) +
            textWidth(url, urlSize, true) +
            fonts.url * 1.5 <=
        area.w;
    if (brandFits)
        lines.push({
            x: area.x,
            y,
            text: BRAND,
            size: fonts.url,
            weight: 600,
            tone: 'ink',
        });
    lines.push({
        x: brandFits ? area.x + area.w : area.x,
        y,
        text: url,
        size: urlSize,
        weight: 600,
        anchor: brandFits ? 'end' : 'start',
        tone: 'ink',
    });
    return { rule: area.y, lines, bottom: y + fonts.url * 0.25 };
}
