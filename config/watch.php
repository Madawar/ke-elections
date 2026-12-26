<?php

return [

    /*
    | `php artisan watch:sources` looks at the official lists below, tells the owner what is new since
    | its last look, and does nothing else: it never imports, changes or publishes anything. A person
    | reads the document and updates our files. What it saw, and every report with something in it,
    | is kept in storage/app/private/watch/. Runs weekly where the scheduler runs (routes/console.php).
    */

    /*
    | Who the weekly report is mailed to when it has something in it. Empty: nobody.
    */

    'mail_to' => env('WATCH_MAIL_TO'),

    /*
    | Sent with every request. Keep it plain: no name of ours, no address, not a browser's.
    */

    'user_agent' => 'SourceCheck/1.0',

    /*
    | The lists, by a short key (its saved copy is <key>.json; delete that file to start it again).
    |
    |   url     the page
    |   links   which links on it are entries (a pattern, matched against the whole address)
    |   title   what an entry is called: 'link' (the link's own words, the default), 'row' (the whole
    |           table row, so a change in any column is noticed) or 'address' (for a page that cuts
    |           titles short but has them in full in the address)
    |   ignore  words to leave out of the title, such as a download counter (a pattern)
    |   pages   the name of the page number in the address, when the list has more than one page
    |   rolls   true for a page that shows only its latest entries: older ones dropping off is no news
    |   check   what of ours a new entry may change
    |
    | Do not add a site that refuses robots or AI readers. Its robots.txt is read before every look, but
    | some say it only in their terms or answer with an error: new.kenyalaw.org, cog.go.ke, nation.africa,
    | standardmedia.co.ke, capitalfm.co.ke, kenyans.co.ke, eastleighvoice.co.ke and hivileo.co.ke are
    | left out for that reason. Governors, court rulings and bills therefore still need a person
    | (docs/research/monitor/README.md).
    */

    'lists' => [

        'iebc-gazette' => [
            'name' => 'IEBC gazette notices',
            'url' => 'https://www.iebc.or.ke/resources/?Gazette_Notices=',
            'links' => '~/uploads/resources/~',
            'title' => 'row',
            'ignore' => '~No of downloads: \d+|View / Download~',
            'check' => 'key dates (resources/js/lib/handbook.ts), by-elections and winners (data/sources/holders/), '
                .'names for 2027 (data/sources/elections/nominations_2027.csv).',
        ],

        'iebc-news' => [
            'name' => 'IEBC news',
            'url' => 'https://www.iebc.or.ke/news/',
            'links' => '~/news/\?.~',
            'title' => 'address',
            'rolls' => true,
            'check' => 'key dates and how to register (resources/js/lib/handbook.ts), registered voters (data/sources/stats/).',
        ],

        'iebc-reports' => [
            'name' => 'IEBC publications and reports',
            'url' => 'https://www.iebc.or.ke/resources/?Publications_/_Reports',
            'links' => '~/uploads/resources/~',
            'title' => 'row',
            'ignore' => '~No of downloads: \d+|View / Download~',
            'check' => 'registered voters (data/sources/stats/), the register audit and key dates (resources/js/lib/handbook.ts).',
        ],

        'iebc-laws' => [
            'name' => 'IEBC electoral laws and regulations',
            'url' => 'https://www.iebc.or.ke/resources/?Electoral_Laws_and_Regulations',
            'links' => '~/uploads/resources/~',
            'title' => 'row',
            'ignore' => '~No of downloads: \d+|View / Download~',
            'check' => 'the rules in the handbook (resources/js/lib/handbook.ts).',
        ],

        'iebc-boundaries' => [
            'name' => 'IEBC boundary delimitation',
            'url' => 'https://www.iebc.or.ke/resources/?Boundary_Delimitation',
            'links' => '~/uploads/resources/~',
            'title' => 'row',
            'ignore' => '~No of downloads: \d+|View / Download~',
            'check' => 'counties, constituencies and wards (data/reference/, public/boundaries/).',
        ],

        'parties-register' => [
            'name' => 'Registrar of Political Parties: registered parties',
            'url' => 'https://orpp.or.ke/list-of-political-parties/',
            'links' => '~/party/.|/uploads/[^?]*parties[^/]*\.pdf$~i',
            'check' => 'party names and codes (data/sources/parties.csv).',
        ],

        'parties-notices' => [
            'name' => 'Registrar of Political Parties: notices',
            'url' => 'https://orpp.or.ke/notices-and-announcements/',
            'links' => '~/document/.~',
            'rolls' => true,
            'check' => 'new parties and changes of name (data/sources/parties.csv), officials (data/sources/parties/officials.csv).',
        ],

        'parties-gazette' => [
            'name' => 'Registrar of Political Parties: gazette notices',
            'url' => 'https://orpp.or.ke/gazette-notices/',
            'links' => '~/document/.~',
            'rolls' => true,
            'check' => 'party officials (data/sources/parties/officials.csv).',
        ],

        'parties-news' => [
            'name' => 'Registrar of Political Parties: news',
            'url' => 'https://orpp.or.ke/news/',
            // News has no folder of its own in the address; what sets it apart is its long title.
            'links' => '~^https://orpp\.or\.ke/([^/-]+-){4,}[^/-]+/$~',
            'rolls' => true,
            'check' => 'party names, coalitions and officials (data/sources/parties.csv, parties/, elections/alliance*.csv).',
        ],

        'members-assembly' => [
            'name' => 'Members of the National Assembly',
            'url' => 'https://www.parliament.go.ke/the-national-assembly/mps',
            'links' => '~parliament\.go\.ke/(?!sites/)[^?]+$~',
            'title' => 'row',
            'ignore' => '~More\.\.\.~',
            'pages' => 'page',
            'check' => 'MPs and woman representatives (data/sources/holders/). This list runs weeks behind and has old '
                .'entries in it: confirm a change in the Gazette first.',
        ],

        'members-senate' => [
            'name' => 'Members of the Senate',
            'url' => 'https://www.parliament.go.ke/the-senate/senators',
            'links' => '~parliament\.go\.ke/(?!sites/)[^?]+$~',
            'title' => 'row',
            'ignore' => '~More Info~',
            'pages' => 'page',
            'check' => 'senators (data/sources/holders/county_seats.csv). This list runs weeks behind: confirm a change in the Gazette first.',
        ],

    ],

];
