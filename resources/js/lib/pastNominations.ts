// How nominations went at the last three general elections: the days the parties had, and how many
// disputes followed. The numbers of candidates come with /data/elections.json; these few facts are
// here with their documents, like the Handbook's key dates. Research: docs/research/nominations.
import type { Contest } from './elections';
import type { Part } from './sources';

export interface NominationRound {
    year: number;
    primaries: string;
    /** Disputes over party nominations taken to the Political Parties Disputes Tribunal. */
    tribunal: string;
    /** Disputes over the registration of candidates decided by IEBC's own committee. */
    commission: string;
    sources: Part[];
}
const ANNUAL_2013 = {
    text: 'IEBC annual report 2012–13',
    url: 'https://www.iebc.or.ke/uploads/resources/bvFbkopWOj.pdf',
};
const EU_2013 = {
    text: 'EU observers 2013',
    url: 'https://www.eods.eu/library/eu-eom-kenya-2013-final-report_en.pdf',
};
const EVALUATION_2017 = {
    text: 'IEBC evaluation report 2017',
    url: 'https://www.iebc.or.ke/uploads/resources/V9UUoGqVBK.pdf',
};
const EU_2017 = {
    text: 'EU observers 2017',
    url: 'https://www.eeas.europa.eu/sites/default/files/eu_eom_kenya_2017_final_report_0.pdf',
};
const ANNUAL_2022 = {
    text: 'IEBC annual report 2021–22',
    url: 'https://www.iebc.or.ke/uploads/resources/gqNlpLUkQW.pdf',
};
const EU_2022 = {
    text: 'EU observers 2022',
    url: 'https://www.eeas.europa.eu/sites/default/files/documents/EU_EOM_Kenya_2022_EN.pdf',
};
const GAZETTE_2022 = {
    text: 'Kenya Gazette, 22 April 2022',
    url: 'https://www.iebc.or.ke/uploads/resources/oL58gti6SK.pdf',
};
export const ROUNDS: readonly NominationRound[] = [
    {
        year: 2013,
        primaries: 'Primaries on 17 and 18 January, two days in all.',
        tribunal: 'No final count of tribunal cases was published.',
        commission: 'IEBC’s committee decided 206 disputes.',
        sources: [ANNUAL_2013, ', ', EU_2013],
    },
    {
        year: 2017,
        primaries: 'Primaries from 13 to 26 April.',
        tribunal: 'The tribunal decided about 300 cases.',
        commission: 'IEBC’s committee decided 350 disputes.',
        sources: [EVALUATION_2017, ', ', EU_2017],
    },
    {
        year: 2022,
        primaries:
            'Primaries until 22 April. For the first time the names of those contesting them were printed in the Gazette.',
        tribunal: 'The tribunal decided 199 cases.',
        commission:
            'IEBC’s committee decided 325 disputes: 39 allowed, 269 dismissed, 17 withdrawn.',
        sources: [GAZETTE_2022, ', ', ANNUAL_2022, ', ', EU_2022],
    },
];

export interface YearTotal {
    year: number;
    candidates: number;
    independents: number;
    /** Of every 100 candidates, how many stood without a party. */
    per100: number;
}
export function totalsByYear(contests: readonly Contest[]): YearTotal[] {
    const years = [...new Set(contests.map((c) => c.year))].sort();
    return years.map((year) => {
        const of = contests.filter((c) => c.year === year);
        const candidates = of.reduce((n, c) => n + c.candidates, 0);
        const independents = of.reduce((n, c) => n + c.independents, 0);
        return {
            year,
            candidates,
            independents,
            per100: (independents / candidates) * 100,
        };
    });
}
/** How many people stood for each seat of a kind, on average: 12,998 for 1,450 wards is 9.0. */
export const perSeat = (c: Contest) => c.candidates / c.seats;
