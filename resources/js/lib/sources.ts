// Where every number and name in the app comes from: one entry per dataset, with links to the
// documents themselves. The registers and the census take their link and date from the data on
// screen, so importing a newer one updates this list too. data/sources/README.md says how each
// file was made from its source.
import { formatAsOf } from '@/lib/export/format';
import type { SeatsData } from './seats';
import type { StatsData } from './stats';

/** Text with links in it: a plain string, or a link's words and address. */
export type Part = string | { text: string; url: string };
export const partsText = (parts: readonly Part[]): string =>
    parts.map((p) => (typeof p === 'string' ? p : p.text)).join('');

export interface SourceLink {
    title: string;
    url: string;
}
export interface DataSource {
    id: string;
    title: string;
    /** Who published it. */
    publisher: string;
    /** The day the data stands for, in words. */
    date?: string;
    /** What the app takes from it, and what to know when reading it. */
    about: string;
    links: readonly SourceLink[];
}
export interface SourceGroup {
    title: string;
    sources: DataSource[];
}

const iebc = (file: string) =>
    `https://www.iebc.or.ke/uploads/resources/${file}.pdf`;

const ELECTION_DATA_2013 =
    'https://www.iebc.or.ke/docs/4TH%20MARCH%202013%20GENERAL%20ELECTION%20DATA.pdf';

export function sourceGroups(
    stats: StatsData | null,
    seats: SeatsData,
): SourceGroup[] {
    const register = stats?.voters;
    const before = register?.previous;
    const census = stats?.census;
    const interim = register?.source_ref.includes('interim');

    const people: DataSource[] = [];
    if (register)
        people.push({
            id: 'register',
            title: `Registered voters, ${register.as_of.slice(0, 4)}`,
            publisher: 'IEBC',
            date: `As of ${formatAsOf(register.as_of)}`,
            about: `Voters in every ward${register.groups ? ', by sex and age group' : ''}. For constituencies and counties we add their wards together.${interim ? ' This register is not final: more people can register before the 2027 election.' : ''}`,
            links: [
                {
                    title: 'Voter registration statistics by ward',
                    url: register.source_url,
                },
                ...(register.as_of === '2026-12-08'
                    ? [
                          {
                              title: 'Press release, with voters abroad and in prisons',
                              url: iebc('5b068272ae82138e'),
                          },
                      ]
                    : []),
            ],
        });
    if (before)
        people.push({
            id: 'register-before',
            title: `Registered voters, ${before.as_of.slice(0, 4)}`,
            publisher: 'IEBC',
            date: `As of ${formatAsOf(before.as_of)}`,
            about: 'The register used at the 2022 general election, for comparison.',
            links: [
                { title: 'Registered voters per ward', url: before.source_url },
            ],
        });
    if (census)
        people.push({
            id: 'census',
            title: 'Population and households',
            publisher: 'Kenya National Bureau of Statistics (KNBS)',
            date: `Counted on the night of ${formatAsOf(census.census_date)}`,
            about: 'How many people live in each county, how many of them are women and men, how many homes there are, and how big the county is. The results are given for whole counties, not for constituencies or wards.',
            links: [
                {
                    title: '2019 Kenya Population and Housing Census, Volume I',
                    url: census.source_url,
                },
            ],
        });

    const seatsAsOf = seats.data_as_of ?? seats.as_of;
    return [
        ...(people.length ? [{ title: 'People', sources: people }] : []),
        {
            title: 'Leaders and parties',
            sources: [
                {
                    id: 'holders',
                    title: 'Who holds each seat',
                    publisher: 'IEBC, in the Kenya Gazette',
                    ...(seatsAsOf && {
                        date: `Changes up to ${formatAsOf(seatsAsOf)}`,
                    }),
                    about: 'The winners IEBC declared in 2022, then by-elections and other changes since. In a place’s panel, each name links to the notice it comes from.',
                    links: [
                        {
                            title: 'Governors, MPs and Woman Reps, 23 August 2022',
                            url: iebc('p3sivVm8LM'),
                        },
                        {
                            title: 'Senators and MCAs, 24 August 2022',
                            url: iebc('t5KQ6O4YGp'),
                        },
                        {
                            title: 'Nominated MPs and senators, 7 September 2022',
                            url: iebc('yLcuD5a3d6'),
                        },
                        {
                            title: 'By-elections of 27 November 2025',
                            url: iebc('EHWTStffeC'),
                        },
                    ],
                },
                {
                    id: 'parties',
                    title: 'Political parties',
                    publisher: 'Office of the Registrar of Political Parties',
                    about: 'Names, abbreviations and registration. The colours on the map only tell parties apart; they are not the parties’ own.',
                    links: [
                        {
                            title: 'Fully registered political parties, 30 November 2026',
                            url: 'https://orpp.or.ke/wp-content/uploads/2025/08/Fully-registered-political-parties_November_30_2026.pdf',
                        },
                    ],
                },
                {
                    id: 'party-records',
                    title: 'Party officials, running mates and disputes',
                    publisher: 'The parties, tribunal reports and newsrooms',
                    about: 'The Registrar publishes no list of party officials, so a name comes from the party’s own page or from two reports. Each side of a dispute is given with its own source, and each step links to its own. A step that rests on one report says so.',
                    links: [
                        {
                            title: 'UDA, party leadership',
                            url: 'https://uda.ke/about-uda/team/',
                        },
                        {
                            title: 'ODM, party leadership',
                            url: 'https://odm.co.ke/about/leadership',
                        },
                    ],
                },
            ],
        },
        {
            title: 'Elections and alliances',
            sources: [
                {
                    id: 'presidential',
                    title: 'Presidential results by county, 2013 to 2022',
                    publisher: 'IEBC',
                    about: 'Every candidate’s votes in every county, at the four elections since 2013. Kenya’s totals are the ones IEBC declared; its county tables add up to slightly different numbers in some years.',
                    links: [
                        {
                            title: '2013 general election data',
                            url: ELECTION_DATA_2013,
                        },
                        {
                            title: 'Declaration of 11 August 2017',
                            url: iebc('m3f8arLNjp'),
                        },
                        {
                            title: 'Data report of the 2017 elections, with the repeat of October',
                            url: iebc('siEABKREDq'),
                        },
                        {
                            title: 'Declaration of 15 August 2022',
                            url: iebc('QLTlLJx0Vr'),
                        },
                    ],
                },
                {
                    id: 'past-winners',
                    title: 'Who won each seat in 2013 and 2017',
                    publisher: 'IEBC, in the Kenya Gazette',
                    about: 'The winners as first declared, before any petition or by-election. In a few wards the 2013 name could not be confirmed, and the app says so.',
                    links: [
                        {
                            title: 'Winners of 2013, in IEBC’s election data',
                            url: ELECTION_DATA_2013,
                        },
                        {
                            title: 'Governors, senators and Woman Reps, 18 August 2017',
                            url: iebc('5u4mB7KjYD'),
                        },
                        {
                            title: 'MPs and MCAs, 22 August 2017',
                            url: iebc('QtsJ82ENhg'),
                        },
                    ],
                },
                {
                    id: 'alliances',
                    title: 'Party alliances',
                    publisher:
                        'Registrar of Political Parties, election observers and newsrooms',
                    about: 'A party is put in an alliance only where the Registrar, election observers, IFES or two separate reports say so. Each agreement and event on the page links to its own.',
                    links: [
                        {
                            title: 'Status of coalitions at 25 February 2025',
                            url: 'https://orpp.or.ke/wp-content/uploads/2025/02/0000376484-01_OFFICE-OF-THE-REGISTRAR-OF-POLITICAL-PARTIES-ORPP.pdf',
                        },
                        {
                            title: 'EU observers’ final report, 2017',
                            url: 'https://eeas.europa.eu/sites/eeas/files/eu_eom_kenya_2017_final_report.pdf',
                        },
                        {
                            title: 'EU observers’ final report, 2013',
                            url: 'https://www.eods.eu/library/FR%20KENYA%2029.05.2013_en.pdf',
                        },
                    ],
                },
                {
                    id: 'candidates',
                    title: 'How many people stood for each seat',
                    publisher: 'IEBC',
                    about: 'Candidates cleared to stand in 2013, 2017 and 2022, and how many of them had no party. IEBC’s own tables differ by a few candidates.',
                    links: [
                        {
                            title: 'Annual report 2012–13',
                            url: iebc('bvFbkopWOj'),
                        },
                        {
                            title: 'Evaluation report 2017',
                            url: iebc('V9UUoGqVBK'),
                        },
                        {
                            title: 'Evaluation report 2022',
                            url: iebc('pabjKTV6Xa'),
                        },
                    ],
                },
            ],
        },
        {
            title: 'Places',
            sources: [
                {
                    id: 'units',
                    title: 'Names and codes of counties, constituencies and wards',
                    publisher: 'IEBC, in the Kenya Gazette',
                    date: '26 August 2026',
                    about: 'The list for the 2027 election: 47 counties, 290 constituencies and 1,450 wards. Every figure in the app is matched on these codes, never on names.',
                    links: [
                        {
                            title: 'Gazette Notice 13771 of 2026',
                            url: iebc('LR79g5OZJn'),
                        },
                    ],
                },
                {
                    id: 'boundaries',
                    title: 'Boundaries',
                    publisher: 'IEBC, and the American Red Cross for 49 wards',
                    date: 'Drawn in 2012, and still in force',
                    about: 'IEBC’s 2012 boundaries, as published on its website in 2013. In 49 wards that copy is missing or misplaced, and the Red Cross map is used instead (CC BY 4.0). The lines are simplified for phones: they are not a legal survey.',
                    links: [
                        {
                            title: 'IEBC boundaries, copied in 2013',
                            url: 'https://github.com/mikelmaron/kenya-election-data',
                        },
                        {
                            title: 'Administrative wards in Kenya, American Red Cross',
                            url: 'https://data.humdata.org/dataset/administrative-wards-in-kenya-1450',
                        },
                    ],
                },
                {
                    id: 'stations',
                    title: 'Polling stations',
                    publisher: 'IEBC',
                    date: '2013',
                    about: 'Where stations were in 2013. Many have moved or been added since, so check with IEBC before you travel to vote.',
                    links: [
                        {
                            title: 'Polling stations, copied in 2013',
                            url: 'https://github.com/mikelmaron/kenya-election-data',
                        },
                    ],
                },
                {
                    id: 'towns',
                    title: 'Towns',
                    publisher: 'OpenStreetMap contributors',
                    about: 'The names of cities and towns on the map, under the Open Database Licence.',
                    links: [
                        {
                            title: 'Kenya populated places, Humanitarian OpenStreetMap Team',
                            url: 'https://data.humdata.org/dataset/hotosm_ken_populated_places',
                        },
                        {
                            title: 'OpenStreetMap copyright and licence',
                            url: 'https://www.openstreetmap.org/copyright',
                        },
                    ],
                },
            ],
        },
        {
            title: 'Election rules and dates',
            sources: [
                {
                    id: 'timetable',
                    title: 'The 2027 timetable',
                    publisher: 'IEBC, in the Kenya Gazette',
                    date: '20 August 2026, updated 15 December 2026',
                    about: 'The dates in the Handbook. IEBC can change them, and its latest notice always comes first.',
                    links: [
                        {
                            title: 'Gazette Notices 13497 to 13503 of 2026',
                            url: iebc('3MMJlcBEs1'),
                        },
                        {
                            title: 'Press release of 15 December 2026',
                            url: iebc('5b068272ae82138e'),
                        },
                    ],
                },
                {
                    id: 'laws',
                    title: 'How elections work',
                    publisher: 'Parliament of Kenya and IEBC',
                    about: 'The law behind the Handbook. Each part of it names the articles and sections it relies on.',
                    links: [
                        {
                            title: 'Constitution of Kenya, 2010',
                            url: 'https://www.parliament.go.ke/sites/default/files/2023-03/The_Constitution_of_Kenya_2010.pdf',
                        },
                        {
                            title: 'Elections Act, 2011',
                            url: iebc('G16qxyy4rA'),
                        },
                        {
                            title: 'Elections (General) Regulations, 2012',
                            url: iebc('902SFZiDqt'),
                        },
                    ],
                },
            ],
        },
    ];
}
