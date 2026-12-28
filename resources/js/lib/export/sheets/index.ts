// The cards made with the drawing kit, by kind. A new one is a file here and a line below; the share
// dialog finds it through the registry (lib/export/shareView.ts).
import type { SheetDef, SheetView } from '../sheet';
import { CHANGES, type ChangesView } from './changes';
import { COVER, type CoverView } from './cover';
import { NUMBER_MAP, type NumberMapView } from './numberMap';
import { PARLIAMENT, type ParliamentView } from './parliament';
import { RESULT, type ResultView } from './result';
import { TILES, type TilesView } from './tiles';
import { VERSUS, type VersusView } from './versus';
import { WORDS, type WordsView } from './words';

export type AnySheet =
    | ChangesView
    | CoverView
    | NumberMapView
    | ParliamentView
    | ResultView
    | TilesView
    | VersusView
    | WordsView;
type SheetOfKind = { [V in AnySheet as V['kind']]: V };

export const SHEETS: { [K in AnySheet['kind']]: SheetDef<SheetOfKind[K]> } = {
    changes: CHANGES,
    cover: COVER,
    numberMap: NUMBER_MAP,
    parliament: PARLIAMENT,
    result: RESULT,
    tiles: TILES,
    versus: VERSUS,
    words: WORDS,
};

/** The card a view is drawn with. */
export const sheetOf = (view: SheetView): SheetDef<SheetView> =>
    SHEETS[view.kind as AnySheet['kind']] as unknown as SheetDef<SheetView>;
