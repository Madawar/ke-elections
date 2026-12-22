#!/usr/bin/env node
// Turns IEBC's register of voters as at 8 December 2026 into the CSV that
// `php artisan data:import voters` reads, and checks it on the way:
//
//   data/sources/stats/registered_voters_2026_ward.csv           per ward, by sex and age band
//   data/sources/stats/registered_voters_outside_wards.csv       diaspora and prison voters
//
// It reads the text of two IEBC PDFs (made with `pdftotext -layout`; the PDFs are 14 MB, so only
// their text is in git, with their addresses and checksums in data/sources/README.md):
//
//   the ward tables of 17 December 2026, and the press release of 15 December 2026, whose annexes
//   give the same register per constituency and per county.
//
// Units are matched to data/reference/iebc_wards_2027_gn13771.csv by code. Names are only
// compared, never used to join. The script stops (exit 1) and writes nothing when any check fails:
// a ward is missing or repeated, a code does not match its parents, a row does not add up, or the
// wards do not add up, group by group, to IEBC's own constituency, county and national figures.
//
// Run from the repo root: node scripts/data/extract-register-2026.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const RAW = 'data/sources/raw_stats';
const OUT = 'data/sources/stats';
const AS_OF = '2026-12-08';
const WARD_URL = 'https://www.iebc.or.ke/uploads/resources/ea094a75621fc8d8.pdf';
const RELEASE_URL = 'https://www.iebc.or.ke/uploads/resources/5b068272ae82138e.pdf';
const SOURCE_REF = 'IEBC, voter registration statistics by county assembly ward (interim register)';

const problems = [];
const fail = (msg) => problems.push(msg);
const num = (s) => Number(s.replaceAll(',', ''));
const key = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const lines = (file) => readFileSync(`${RAW}/${file}`, 'utf8').split('\n');

/** The columns of every table, in printed order, less the subtotals and the total. */
const GROUPS = ['male_18_35', 'female_18_35', 'others_18_35', 'male_36_plus', 'female_36_plus', 'others_36_plus'];
const total = (v) => v.reduce((a, b) => a + b, 0);

/**
 * A row's printed numbers as its six groups. The ward tables leave a zero "others" cell empty, so
 * seven or eight numbers can be read more than one way; only the reading whose subtotals and
 * total add up is taken, and a row with none, or with two, is an error.
 */
function groupsOf(n, where) {
    const readings = [];
    for (const young of [0, 1])
        for (const older of [0, 1]) {
            if (n.length !== 7 + young + older) continue;
            const q = [...n];
            const [m1, f1] = [q.shift(), q.shift()];
            const o1 = young ? q.shift() : 0;
            const sub1 = q.shift();
            const [m2, f2] = [q.shift(), q.shift()];
            const o2 = older ? q.shift() : 0;
            const [sub2, all] = [q.shift(), q.shift()];
            if (m1 + f1 + o1 === sub1 && m2 + f2 + o2 === sub2 && sub1 + sub2 === all)
                readings.push([m1, f1, o1, m2, f2, o2]);
        }
    if (readings.length !== 1) {
        fail(`${where}: ${readings.length} ways to read "${n.join(' ')}"`);
        return null;
    }
    return readings[0];
}
/** The numbers at the end of a line. A page number the PDF ran into a row is not one of them. */
const tail = (line) => {
    const m = line.replace(/Page \d+/, '').match(/((?:\s+[\d,]+)+)\s*$/);
    return m ? m[1].trim().split(/\s+/).map(num) : [];
};

// ---------------------------------------------------------------- reference units
const ref = new Map(
    readFileSync('data/reference/iebc_wards_2027_gn13771.csv', 'utf8')
        .trim()
        .split('\n')
        .slice(1)
        .map((line) => {
            const c = line.split(',');
            return [Number(c[4]), { county: Number(c[0]), const: Number(c[2]), name: c[5] }];
        }),
);

// ---------------------------------------------------------------- the ward tables
const wardLines = lines('iebc-2026-12-08-register-by-ward.txt');
const wards = new Map();
const nameNotes = [];
for (const line of wardLines) {
    const m = line.match(/^\s*(\d{3})\s+(.+?)\s+(\d{3})\s+(.+?)\s+(\d{4})\s+(\D+?)\s+[\d,]+\s/);
    if (!m) continue;
    const [county, constituency, code, name] = [Number(m[1]), Number(m[3]), Number(m[5]), m[6].trim()];
    const r = ref.get(code);
    if (!r) {
        fail(`ward ${code} (${name}) is not in the reference list`);
        continue;
    }
    if (wards.has(code)) fail(`ward ${code} appears twice`);
    if (r.const !== constituency || r.county !== county)
        fail(`ward ${code} (${name}): IEBC puts it in ${county}/${constituency}, the reference in ${r.county}/${r.const}`);
    if (key(r.name) !== key(name)) nameNotes.push(`${code}: IEBC 2026 "${name}", reference "${r.name}"`);
    const groups = groupsOf(tail(line), `ward ${code}`);
    if (groups) wards.set(code, groups);
}
if (wards.size !== 1450) fail(`wards: ${wards.size} rows, expected 1450`);

/** The rows that are in no ward: DIASPORA (048) and PRISONS (049), then the grand total. */
const rowNamed = (re) => tail(wardLines.find((l) => re.test(l)) ?? '');
const diaspora = groupsOf(rowNamed(/^\s*048\s+DIASPORA/), 'diaspora');
const prisons = groupsOf(rowNamed(/^\s*049\s+PRISONS/), 'prisons');
const grand = groupsOf(rowNamed(/^\s*Grand Total/), 'grand total');

// ---------------------------------------------------------------- the press release's annexes
const release = lines('iebc-2026-12-15-press-release-register.txt');
const at = (re) => release.findIndex((l) => re.test(l));
const countyStart = at(/DISSAGGREGATED BY COUNTIES/);
const constStart = at(/DISSAGGREGATED BY CONSTITUENCIES/);
const counties = new Map();
for (const line of release.slice(countyStart, constStart)) {
    const m = line.match(/^\s*(\d{3})\s+[A-Z]/);
    if (m) counties.set(Number(m[1]), groupsOf(tail(line), `county ${Number(m[1])}`));
}
const constituencies = new Map();
const constLines = release.slice(constStart);
constLines.forEach((line, i) => {
    const m = line.match(/^\s*\d{3}\s+(?:\D*?\s)?(\d{3})(?:\s|$)/);
    if (!m) return;
    // A long name wraps the row: its numbers, or the rest of them, are on the next line.
    let n = tail(line.slice(m[0].length - 1));
    if (n.length < 9) n = [...tail(line.replace(/Page \d+/, '').slice(m[0].length)), ...tail(constLines[i + 1])];
    constituencies.set(Number(m[1]), groupsOf(n, `constituency ${Number(m[1])}`));
});
if (counties.size !== 47) fail(`counties: ${counties.size} rows, expected 47`);
if (constituencies.size !== 290) fail(`constituencies: ${constituencies.size} rows, expected 290`);

// ---------------------------------------------------------------- every level adds up
const add = (a, b) => a.map((v, i) => v + b[i]);
const rollUp = (k) => {
    const m = new Map();
    for (const [code, v] of wards) {
        const parent = ref.get(code)[k];
        m.set(parent, m.has(parent) ? add(m.get(parent), v) : v);
    }
    return m;
};
const same = (a, b) => a && b && a.every((v, i) => v === b[i]);
for (const [level, printed, k] of [
    ['constituency', constituencies, 'const'],
    ['county', counties, 'county'],
]) {
    const summed = rollUp(k);
    for (const [code, v] of printed)
        if (!same(summed.get(code), v)) fail(`${level} ${code}: wards add up to ${summed.get(code)}, IEBC says ${v}`);
}
const inWards = [...wards.values()].reduce(add);
if (!same(add(add(inWards, diaspora), prisons), grand))
    fail(`wards, diaspora and prisons add up to ${add(add(inWards, diaspora), prisons)}, IEBC says ${grand}`);

if (problems.length) {
    console.error(problems.map((p) => `- ${p}`).join('\n'));
    console.error(`\n${problems.length} problem(s); nothing written.`);
    process.exit(1);
}

// ---------------------------------------------------------------- write
const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
const csv = (rows) =>
    [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map(cell).join(','))].join('\n') + '\n';

writeFileSync(
    `${OUT}/registered_voters_2026_ward.csv`,
    csv(
        [...wards]
            .sort(([a], [b]) => a - b)
            .map(([code, v]) => ({
                ward_code: code,
                ward_name: ref.get(code).name,
                registered_voters: total(v),
                ...Object.fromEntries(GROUPS.map((g, i) => [g, v[i]])),
                as_of: AS_OF,
                source_url: WARD_URL,
                source_ref: SOURCE_REF,
            })),
    ),
);
writeFileSync(
    `${OUT}/registered_voters_outside_wards.csv`,
    csv([
        {
            as_of: AS_OF,
            diaspora: total(diaspora),
            prisons: total(prisons),
            national_total: total(grand),
            source_url: RELEASE_URL,
        },
    ]),
);

const n = (v) => v.toLocaleString('en');
console.log(`wards: 1450, ${n(total(inWards))} voters; every constituency (290), county (47) and group matches IEBC`);
console.log(`outside the wards: diaspora ${n(total(diaspora))}, prisons ${n(total(prisons))}; all ${n(total(grand))}`);
if (nameNotes.length)
    console.log(`\nward names that differ in spelling (codes and parents agree):\n${nameNotes.join('\n')}`);
