// The first picture of a county's set: how many elected seats it has, and its wards coloured by the
// party of their MCA. The pictures after it name the people (lib/export/shareView.ts has the set).
import {
    type Paint,
    Sheet,
    type SheetDef,
    type SheetText,
    type SheetView,
} from '../sheet';
import { sourceLine, sourceParts } from '../format';
import type { ViewSize } from '../sizes';
import { box } from '../viewLayout';
import { type ViewMapSpec, viewMapAspect } from '../viewMap';
import { seatsInTheme } from '../viewState';
import { type KeyItem, columnsFor, key, keyHeight } from './parts';
import { buildLegend } from '@/lib/legend';
import { ATTRIBUTION } from '@/lib/map/theme';
import { unitPath } from '@/lib/map/urls';
import { type SeatsData, legendScope, seatSources } from '@/lib/seats';
import type { UnitIndex } from '@/lib/units';

export interface CoverView extends SheetView {
    kind: 'cover';
    focus: NonNullable<ViewMapSpec['focus']>;
    mps: number;
    mcas: number;
    items: KeyItem[];
}

export function coverView({
    seats,
    index,
    code,
    theme,
    sample = false,
}: {
    seats: SeatsData;
    index: UnitIndex;
    code: number;
    theme: SheetView['theme'];
    sample?: boolean;
}): CoverView | null {
    const unit = index.get('county', code);
    const focus = { level: 'county' as const, code };
    const scope = legendScope(index, 'mca', focus);
    if (!unit || !scope) return null;
    const themed = seatsInTheme(seats, theme);
    const urls = seatSources(themed, 'mca', scope.codes);
    return {
        kind: 'cover',
        theme,
        focus: { ...focus, name: unit.n, b: unit.b },
        mps: index.children('county', code).length,
        mcas: scope.codes.size,
        items: buildLegend(
            themed,
            'mca',
            { codes: scope.codes, unitName: unit.n },
            [],
        ).rows.map((r) => ({
            colour: r.colour as Paint,
            label: `${r.label} ${r.count}`,
        })),
        asOf: seats.data_as_of ?? seats.as_of,
        source: sourceLine(urls),
        sources: sourceParts(urls),
        sample,
        path: unitPath('county', code),
    };
}

const possessive = (name: string) =>
    name.endsWith('s') ? `${name}’` : `${name}’s`;
const scope = (view: CoverView) =>
    `1 Governor, 1 Senator, 1 Woman Rep, ${view.mps} MPs and ${view.mcas} MCAs. The map shows each ward in the colour of its MCA’s party.`;

function draw(size: ViewSize, view: CoverView, text: SheetText) {
    const sheet = new Sheet(size, view, text, {
        scope: scope(view),
        credit: ATTRIBUTION,
    });
    const { body, base, gap } = sheet;
    const keySize = Math.round(base * 0.95);
    const columns = columnsFor(view.items, body.w, keySize);
    const keyH = keyHeight(view.items.length, columns, keySize);
    const mapH = body.h - keyH - gap * 0.8;
    sheet.map('map', box(body.x, body.y, body.w, mapH));
    key(
        sheet,
        box(body.x, body.y + mapH + gap * 0.8, body.w, keyH),
        view.items,
        keySize,
        columns,
    );
    return sheet.done();
}

export const COVER: SheetDef<CoverView> = {
    key: 'cover',
    sizes: ['square', 'portrait', 'story'],
    label: (view) => `${3 + view.mps + view.mcas} seats`,
    headline: (view) =>
        `Who holds ${possessive(view.focus.name)} ${3 + view.mps + view.mcas} elected seats`,
    lines: (view) => [
        scope(view),
        `MCAs by party: ${view.items.map((i) => i.label).join(', ')}.`,
    ],
    draw,
    map: (_key, view): ViewMapSpec => ({
        seat: 'mca',
        only: [],
        focus: view.focus,
        showSurroundings: false,
    }),
    aspect: (view) => viewMapAspect({ focus: view.focus } as ViewMapSpec),
    inTheme: (view, theme, ctx) =>
        coverView({ ...ctx, code: view.focus.code, theme, sample: view.sample }) ?? {
            ...view,
            theme,
        },
    file: (view) => `county-${view.focus.code}-cover`,
};
