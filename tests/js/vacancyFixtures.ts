// The ward card and the leaders caption of the vacancy tests, built on the fixtures of their own.
import {
    ballotsCardView,
    type BallotsCardView,
} from '@/lib/export/ballotsCard';
import { leadersCaption } from '@/lib/export/caption';
import type { LeadersCardView } from '@/lib/export/leadersCard';
import type { Vacancy } from '@/lib/vacancy';
import {
    ISUKHA_WEST,
    index,
    seatsWith,
    wardSeats,
} from './export/ballotsFixtures';

/** Isukha West with its MCA's seat vacant. */
export const ballotsFixtureVacancy = (v: Vacancy): BallotsCardView =>
    ballotsCardView({
        seats: {
            ...seatsWith(wardSeats(ISUKHA_WEST, {}, { mca: null })),
            vacancies: [{ ...v, code: ISUKHA_WEST }],
        },
        index,
        ward: ISUKHA_WEST,
        theme: 'light',
    })!;

export const leadersCaptionOf = (card: LeadersCardView): string =>
    leadersCaption(card, 'https://example.org/');
