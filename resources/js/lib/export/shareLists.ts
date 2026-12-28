// Which cards the share screen offers for what is on screen, in the order of its row. One place
// decides it, so every "Share" button of a place offers the same pictures; the button only says
// which one it opens on.
import { ballotsCardView } from './ballotsCard';
import { fiveSeatsCardView } from './fiveSeatsCard';
import { leadersCardView } from './leadersCard';
import { numbersCardView } from './numbersCard';
import { type Compare, type ShareCard, shareCard, shareCards } from './shareView';
import { changesView } from './sheets/changes';
import { coverView } from './sheets/cover';
import { type NumberMapView, numberMapView } from './sheets/numberMap';
import { parliamentView } from './sheets/parliament';
import { resultView } from './sheets/result';
import { isCountySeat, seatTiles, statTiles } from './sheets/tiles';
import { type VersusSeat, closest, versusView } from './sheets/versus';
import { ballotsWords, datesCard, raceCard, stepsCard } from './sheets/words';
import { topCountiesCardView } from './topCountiesCard';
import {
    type SizedSeats,
    type SnapshotInput,
    snapshotView,
} from './viewState';
import { votersCardView } from './votersCard';
import type { CountyOutlines, ElectionsData } from '@/lib/elections';
import { CHAPTERS } from '@/lib/handbook';
import type { ColourKey } from '@/lib/map/colouring';
import { COUNTY_SEATS, SEAT_LEVEL } from '@/lib/map/colouring';
import type { FocusSelection } from '@/lib/map/focus';
import type { MapLevel } from '@/lib/map/levels';
import type { ThemeName } from '@/lib/map/theme';
import type { NominationsData } from '@/lib/nominations';
import type { PartyRecords } from '@/lib/partyRecord';
import type { PickOption } from '@/lib/places';
import type { SeatsData } from '@/lib/seats';
import { type StatsData, isStatKey } from '@/lib/stats';
import type { SeatKey, Unit, UnitIndex } from '@/lib/units';

export interface ShareData {
    seats: SeatsData;
    index: UnitIndex;
    stats: StatsData;
    theme: ThemeName;
}
/** The map as it is: what colours it, where it is, and what is picked out on it. */
export interface MapNow {
    colour: ColourKey;
    focus: FocusSelection | null;
    only: readonly string[];
    showSurroundings: boolean;
    mpOutlines: boolean;
    onlyMp: readonly string[];
    /** The circles on it, if it has them. */
    sized: SizedSeats | null;
    /** The places a map of a figure is coloured by. */
    level: MapLevel;
}

const isSeat = (k: ColourKey): k is SeatKey => k in SEAT_LEVEL;

/** The map on screen as a card; null where it has none (no colours, provinces, a single place). */
export function mapCard(d: ShareData, now: MapNow): ShareCard | null {
    const { colour } = now;
    if (isStatKey(colour)) {
        const view: NumberMapView | null = numberMapView({
            ...d,
            stat: colour,
            level: now.level,
            focus: now.focus,
            circles: now.sized !== null,
        });
        return view && shareCard(view);
    }
    if (!isSeat(colour)) return null;
    return shareCard(
        snapshotView({ ...d, ...now, seat: colour } satisfies SnapshotInput),
    );
}

/**
 * "Top 10 counties" for all of Kenya: a seat a county has more than one of (MP, MCA) and exactly
 * one group highlighted (a party or the independents) that holds any of it; otherwise null.
 */
export function topCounties(
    d: ShareData,
    seat: ColourKey,
    only: readonly string[],
) {
    if ((seat !== 'mp' && seat !== 'mca') || only.length !== 1) return null;
    const card = topCountiesCardView({ ...d, seat, group: only[0] });
    return card.rows.length ? card : null;
}

/** A place beside another of its kind; the person picks which. */
function sideBySide(d: ShareData, focus: FocusSelection, seat: VersusSeat) {
    const level = focus.level;
    if (level === 'ward') return null;
    const unit = d.index.get(level, focus.code);
    const other = unit && closest(d.index, d.stats, unit);
    if (!unit || !other) return null;
    const view = (code: number) =>
        versusView({ ...d, seat, level, codes: [focus.code, code] });
    const first = view(other.c);
    const compare: Compare = {
        with: other.c,
        view,
        options: d.index
            .all()
            .filter((u) => u.l === level && u.c !== focus.code)
            .sort((a, b) => a.c - b.c)
            .map(
                (u): PickOption => ({
                    value: String(u.c),
                    label: u.n,
                    hint:
                        level === 'county'
                            ? undefined
                            : d.index
                                  .ancestors(level, u.c)
                                  .find((a) => a.l === 'county')?.n,
                }),
            ),
    };
    return first && shareCard(first, { compare });
}

/** The seats of one kind in a county, one of its set of pictures. */
const countySeats = (d: ShareData, code: number, seat: VersusSeat) =>
    shareCard(
        snapshotView({
            ...d,
            seat,
            focus: { level: 'county', code },
            only: [],
            showSurroundings: false,
        }),
        {
            set: true,
            key: seat,
            label: seat === 'mp' ? 'MPs' : 'MCAs',
        },
    );

/** Everything there is to share about a place, whatever the map shows. */
function placeCards(d: ShareData, now: MapNow, focus: FocusSelection) {
    const unit = d.index.get(focus.level, focus.code) ?? null;
    const voters = votersCardView({ stats: d.stats, unit, theme: d.theme });
    const seat: VersusSeat = now.colour === 'mp' ? 'mp' : 'mca';
    if (focus.level === 'ward')
        return [ballotsCardView({ ...d, ward: focus.code }), voters];
    const leaders = leadersCardView({ ...d, focus });
    if (focus.level === 'constituency')
        return [leaders, sideBySide(d, focus, seat), voters];
    const cover = coverView({ ...d, code: focus.code });
    return [
        cover && shareCard(cover, { set: true }),
        leaders && shareCard(leaders, { set: true }),
        countySeats(d, focus.code, 'mp'),
        countySeats(d, focus.code, 'mca'),
        voters && shareCard(voters),
        sideBySide(d, focus, seat),
        changesView({ ...d, focus }),
    ];
}

/** The row of cards for the map as it is now, the map itself first where it can be shared. */
export function cardsHere(d: ShareData, now: MapNow): ShareCard[] {
    const { colour, focus } = now;
    const map = mapCard(d, now);
    if (focus) {
        // A county's plain map of its MPs or MCAs is already one of its set.
        const twice =
            focus.level === 'county' &&
            (colour === 'mp' || colour === 'mca') &&
            !now.only.length &&
            !now.onlyMp.length &&
            !now.showSurroundings &&
            now.mpOutlines &&
            !now.sized;
        return shareCards([!twice && map, ...placeCards(d, now, focus)]);
    }
    if (isStatKey(colour))
        return shareCards([
            map,
            statTiles({ ...d, stat: colour }),
            votersCardView({ stats: d.stats, unit: null, theme: d.theme }),
        ]);
    return shareCards([
        map,
        isCountySeat(colour) && seatTiles({ ...d, seat: colour }),
        topCounties(d, colour, now.only),
        fiveSeatsCardView(d),
        numbersCardView(d),
        parliamentView(d),
        changesView({ ...d, focus: null }),
    ]);
}

/** The key of the card a place's "Who represents" opens on. */
export const leadersKey = (cards: readonly ShareCard[]): string | undefined =>
    cards.find((c) => c.view.kind === 'leaders' || c.view.kind === 'ballots')
        ?.key;
/** The key of a plain map of a county's seats, which stands for the map on screen. */
export const mapKey = (
    cards: readonly ShareCard[],
    colour: ColourKey,
): string | undefined =>
    (
        cards.find((c) => c.key === 'view' || c.key === 'numberMap') ??
        cards.find((c) => c.key === colour) ??
        (colour === COUNTY_SEATS
            ? cards.find((c) => c.view.kind === 'leaders')
            : undefined)
    )?.key;

/** How a place voted for president: one card an election, newest first. */
export const resultCards = (
    data: ElectionsData,
    county: Unit | null,
    outlines: CountyOutlines | null,
    theme: ThemeName,
): ShareCard[] =>
    shareCards(
        [...data.presidential]
            .reverse()
            .map((election) =>
                resultView({
                    election,
                    all: data.presidential,
                    county,
                    outlines,
                    theme,
                }),
            ),
    );

/** The words worth passing on: the dates, the ballot papers and the polling station's steps. */
export const handbookCards = (today: string, theme: ThemeName): ShareCard[] =>
    shareCards([
        datesCard(today, theme),
        ballotsWords(theme),
        ...CHAPTERS.map((c) => stepsCard(c, theme)),
    ]);

/** Who says they are standing in 2027, then the dates before it. */
export const raceCards = (
    data: NominationsData | null,
    records: PartyRecords | null,
    today: string,
    theme: ThemeName,
): ShareCard[] =>
    shareCards([
        data && raceCard(data, records, theme),
        datesCard(today, theme),
        ballotsWords(theme),
    ]);
