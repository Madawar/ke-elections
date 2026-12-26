// A presidential result, in Kenya or in one county: every candidate, most votes first, all drawn
// alike, how many voted, and what the Supreme Court decided. Where there is room, a small map for
// each candidate, on the one scale all of them share.
import type { Box } from '../layout';
import {
    type Paint,
    Sheet,
    type SheetDef,
    type SheetText,
    type SheetView,
    TALL,
    fmt,
    largest,
    noteUnder,
} from '../sheet';
import type { ViewSize } from '../sizes';
import { fitFontSize, textWidth, wrapText } from '../text';
import { box } from '../viewLayout';
import {
    type CountyOutlines,
    type PresidentialElection,
    SHARE_LABELS,
    electionName,
    formatShare,
    mappedCandidates,
    notesFor,
    resultIn,
    shareStep,
    sharesByCounty,
} from '@/lib/elections';
import { CODES_CREDIT } from '@/lib/map/theme';
import { partsText } from '@/lib/sources';
import { STAT_RAMPS } from '@/lib/stats';
import { withTabPage } from '@/lib/tabs';
import type { Unit } from '@/lib/units';

export interface ResultView extends SheetView {
    kind: 'result';
    election: PresidentialElection;
    /** "2022", "August 2017". */
    year: string;
    county: { code: number; name: string } | null;
    outlines: CountyOutlines | null;
}

/** Null where IEBC printed no votes for the county. */
export function resultView({
    election,
    all,
    county,
    outlines,
    theme,
}: {
    election: PresidentialElection;
    all: readonly { date: string }[];
    county: Unit | null;
    outlines: CountyOutlines | null;
    theme: SheetView['theme'];
}): ResultView | null {
    if (!resultIn(election, county?.c ?? null)) return null;
    return {
        kind: 'result',
        theme,
        election,
        year: electionName(election.date, all),
        county: county ? { code: county.c, name: county.n } : null,
        outlines,
        asOf: null,
        source: election.source_ref,
        sources: [election.source_ref],
        sample: false,
        path: withTabPage(county ? `/county/${county.c}` : '/', 'votes'),
    };
}

const resultOf = (view: ResultView) =>
    resultIn(view.election, view.county?.code ?? null)!;
const notesOf = (view: ResultView) =>
    notesFor(view.election.date, view.county?.code ?? null).map((parts) =>
        // "(the judgment)" is a link on screen; on a picture it is only words in the way.
        partsText(parts).replace(' (the judgment)', ''),
    );
function scope(view: ResultView): string {
    const r = resultOf(view);
    return `${fmt(r.valid)} valid votes.${r.turnout === null ? '' : ` ${r.turnout.toFixed(1)}% of registered voters voted.`}`;
}

/** Each candidate's share by county, on small maps in one row or two. */
function maps(sheet: Sheet, area: Box, view: ResultView): void {
    const { outlines, election } = view;
    const candidates = mappedCandidates(election);
    if (!outlines || !candidates.length) return;
    const ramp = STAT_RAMPS[view.theme];
    const small = Math.round(sheet.base * 0.78);
    const keyH = Math.round(small * 2.3);
    const n = candidates.length;
    const gap = sheet.gap;
    const w = (area.w - gap * (n - 1)) / n;
    const h = area.h - keyH - small * 2.6;
    const scale = Math.min(w / outlines.width, h / outlines.height);
    candidates.forEach((c, i) => {
        const x = area.x + i * (w + gap);
        const at = fitFontSize(c.name, w, small, 14, true);
        sheet.text(c.name, x, area.y + small * 0.95, at, { weight: 700 });
        const shares = sharesByCounty(election, c.index);
        const left = x + (w - outlines.width * scale) / 2;
        const top = area.y + small * 1.7;
        for (const [code, d] of Object.entries(outlines.counties)) {
            const share = shares.get(Number(code));
            sheet.path({
                d,
                x: Math.round(left),
                y: Math.round(top),
                scale: Number(scale.toFixed(4)),
                fill:
                    share === undefined
                        ? 'noData'
                        : (ramp[shareStep(share)] as Paint),
                stroke: 'land',
                strokeW: 1.2,
            });
        }
        sheet.block(box(x, area.y, w, area.h - keyH));
    });
    const step = area.w / SHARE_LABELS.length;
    const y = area.y + area.h - keyH;
    const label = Math.min(...SHARE_LABELS.map((l) => fitFontSize(l, step - 10, small, 14)));
    SHARE_LABELS.forEach((text, i) => {
        sheet.rect(
            box(Math.round(area.x + i * step), Math.round(y), Math.round(step - 4), Math.round(small * 0.7)),
            ramp[i] as Paint,
        );
        sheet.text(text, area.x + i * step, y + small * 1.9, label, { fill: 'muted' });
    });
    sheet.block(box(area.x, y, area.w, keyH));
}

function draw(size: ViewSize, view: ResultView, text: SheetText) {
    const sheet = new Sheet(size, view, text, {
        scope: scope(view),
        credit: CODES_CREDIT,
        seat: undefined,
    });
    const { base, gap } = sheet;
    const { rows } = resultOf(view);
    let area = noteUnder(sheet, sheet.body, notesOf(view).join(' '));
    // The maps are Kenya's: a county's card has none. A square has room for them only when few stood.
    const wanted = !view.county && view.outlines && size !== 'square';
    const least = rows.length * base * 2.2;
    if (wanted) {
        const h = Math.min(area.h * 0.5, area.h - least - gap);
        if (h > base * 9) {
            maps(sheet, box(area.x, area.y + area.h - h, area.w, h), view);
            area = box(area.x, area.y, area.w, area.h - h - gap);
        }
    }
    // Name and party, then a bar from nothing to all of the votes.
    const shares = rows.map((r) => formatShare(r.share));
    const widest = shares.reduce((a, b) =>
        textWidth(b, 100, true) > textWidth(a, 100, true) ? b : a,
    );
    const top = Math.round(base * 1.25);
    // The parties go after the names, or, when one is too long for that, under every name.
    const measured = (s: number, beside: boolean) => {
        const party = Math.round(s * 0.78);
        const w = area.w - textWidth(widest, s, true) - s;
        const set = rows.map((r) => {
            const under = beside ? [] : wrapText(r.party_name, w, party);
            return {
                under,
                h: s * 1.35 + under.length * party * 1.2 + s * 0.65,
            };
        });
        return {
            party,
            set,
            h: set.reduce((n, r) => n + r.h, 0),
            whole:
                !beside ||
                rows.every(
                    (r) =>
                        textWidth(r.name, s, true) +
                            s * 0.4 +
                            textWidth(r.party_name, party) <=
                        w,
                ),
        };
    };
    const sizeOf = (beside: boolean) =>
        largest(top, 15, (n) => {
            const m = measured(n, beside);
            return m.whole && m.h + rows.length * n * 0.45 <= area.h;
        });
    const beside = sizeOf(true) >= sizeOf(false) * 0.85;
    const s = sizeOf(beside);
    const m = measured(s, beside);
    const air = Math.min((area.h - m.h) / rows.length, s * 1.4);
    let y = area.y;
    rows.forEach((r, i) => {
        const set = m.set[i];
        const line = y + s * 0.95;
        sheet.text(r.name, area.x, line, s, {
            weight: 700,
            tail: beside ? { text: r.party_name, size: m.party } : undefined,
        });
        sheet.text(shares[i], area.x + area.w, line, s, {
            weight: 800,
            anchor: 'end',
        });
        const under = sheet.lines(
            set.under,
            area.x,
            y + s * 1.2,
            m.party,
            { fill: 'muted' },
            1.2,
        );
        const barY = Math.round(set.under.length ? under + s * 0.1 : y + s * 1.35);
        const barW = area.w - textWidth('88,888,888', m.party) - s * 0.4;
        const barH = Math.round(s * 0.55);
        sheet.rect(box(area.x, barY, barW, barH), 'ground');
        sheet.rect(
            box(area.x, barY, Math.max(2, (barW * r.share) / 100), barH),
            'ink',
        );
        // Half of the votes.
        sheet.rect(box(Math.round(area.x + barW / 2), barY, 2, barH), 'muted');
        sheet.text(fmt(r.votes), area.x + area.w, barY + barH * 0.95, m.party, {
            fill: 'muted',
            anchor: 'end',
        });
        y += set.h + air;
    });
    sheet.block(box(area.x, area.y, area.w, y - air - area.y));
    return sheet.done();
}

export const RESULT: SheetDef<ResultView> = {
    key: 'result',
    sizes: TALL,
    label: (view) => view.year,
    headline: (view) =>
        `How ${view.county ? `${view.county.name} county` : 'Kenya'} voted for president in ${view.year}`,
    lines: (view) => [
        scope(view),
        ...resultOf(view).rows.map(
            (r) => `${r.name} (${r.party_name}): ${formatShare(r.share)}, ${fmt(r.votes)} votes`,
        ),
        ...notesOf(view),
    ],
    draw,
    file: (view) =>
        `president-${view.election.date}-${view.county ? `county-${view.county.code}` : 'kenya'}`,
};
