// "If <place>'s voters were 100 people": the register of a place, or of Kenya, as a picture of a
// hundred people by sex and age band. Its numbers come from the same functions as the Numbers
// section (lib/numbers.ts, lib/stats.ts), so the card and the section cannot disagree, and it
// carries them itself: the share dialog has no register.
import {
    GROUP_COLOURS,
    type HundredGroup,
    hundredVoters,
    placeOf,
} from '@/lib/numbers';
import { LEVEL_NAME } from '@/lib/map/announce';
import type { ThemeName } from '@/lib/map/theme';
import {
    type StatsData,
    fmt,
    formatMeasure,
    measureOf,
    voterGroups,
} from '@/lib/stats';
import { withTabPage } from '@/lib/tabs';
import type { Unit } from '@/lib/units';

export const VOTERS_SOURCE = 'IEBC voter registration statistics by ward';

export interface VotersCardView {
    kind: 'voters';
    theme: ThemeName;
    /** "Nairobi City", "Kenya". */
    name: string;
    /** "county", "ward"; empty for Kenya. */
    level: string;
    /** The unit's code, for the file name; null for Kenya. */
    code: number | null;
    voters: number;
    /** The four groups, in the order they are drawn; their people add up to 100. */
    groups: HundredGroup[];
    /** Voters IEBC lists as others, too few to be one in a hundred. */
    others: number;
    /** The register before this one, oldest first; empty when it is not known. */
    years: { year: string; voters: number }[];
    /** "+11.4%"; empty when there is no earlier register. */
    change: string;
    /** The register is not the final one for the election. */
    interim: boolean;
    asOf: string | null;
    source: string;
    sources: string[];
    sample: boolean;
    path: string;
}

/** Null when the register for the place, or its groups, is not known. */
export function votersCardView({
    stats,
    unit,
    theme,
    sample = false,
}: {
    stats: StatsData;
    unit: Unit | null;
    theme: ThemeName;
    sample?: boolean;
}): VotersCardView | null {
    const place = placeOf(unit);
    const register = stats.voters;
    const voters = measureOf(stats, 'voters', place);
    const picture = hundredVoters(voterGroups(stats, place));
    if (!register || voters === null || !picture) return null;
    const added = measureOf(stats, 'added', place);
    const growth = measureOf(stats, 'growth', place);
    const interim = register.source_ref.includes('interim');
    return {
        kind: 'voters',
        theme,
        name: place ? unit!.n : 'Kenya',
        level: place ? LEVEL_NAME[place.level] : '',
        code: place?.code ?? null,
        voters,
        groups: picture.groups,
        others: picture.others,
        years:
            added === null || !register.previous
                ? []
                : [
                      {
                          year: register.previous.as_of.slice(0, 4),
                          voters: voters - added,
                      },
                      { year: register.as_of.slice(0, 4), voters },
                  ],
        change: growth === null ? '' : formatMeasure('growth', growth),
        interim,
        asOf: register.as_of,
        source: VOTERS_SOURCE,
        sources: [VOTERS_SOURCE],
        sample,
        path: withTabPage(
            place ? `/${place.level}/${place.code}` : '/',
            'numbers',
        ),
    };
}

export const possessive = (name: string): string =>
    name.endsWith('s') ? `${name}’` : `${name}’s`;

/** "If Nairobi City’s voters were 100 people". */
export const votersHeadline = (card: Pick<VotersCardView, 'name'>): string =>
    `If ${possessive(card.name)} voters were 100 people`;

/** "Nairobi City county has 2,690,221 registered voters". */
export const votersScope = (
    card: Pick<VotersCardView, 'name' | 'level' | 'voters'>,
): string =>
    `${[card.name, card.level].filter(Boolean).join(' ')} has ${fmt(card.voters)} registered voters`;

/** The colour of each group on the card. */
export const votersColours = (card: Pick<VotersCardView, 'theme'>) =>
    GROUP_COLOURS[card.theme];

/** What changed, and what the picture leaves out, in plain sentences. */
export function votersNote(
    card: Pick<VotersCardView, 'years' | 'change' | 'others' | 'interim'>,
): string {
    const lines: string[] = [];
    if (card.years.length) {
        const [then, now] = card.years;
        const more = now.voters - then.voters;
        lines.push(
            more === 0
                ? `The same number as in ${then.year}.`
                : `${fmt(Math.abs(more))} ${more > 0 ? 'more' : 'fewer'} than in ${then.year} (${card.change}).`,
        );
    }
    if (card.interim) lines.push('This register is not final.');
    if (card.others)
        lines.push(
            `${fmt(card.others)} listed as others ${card.others === 1 ? 'is' : 'are'} not drawn.`,
        );
    return lines.join(' ');
}

/** "19 women aged 18 to 35 (501,462 voters)". */
export const votersGroupLine = (g: HundredGroup): string =>
    `${g.people} ${g.label} (${fmt(g.voters)} voters)`;
