#!/usr/bin/env node
// Turns the official PDFs in data/sources/raw_stats/ into the CSVs that `php artisan data:import`
// reads, and checks them on the way:
//
//   data/sources/stats/census_2019_county.csv        KNBS 2019 census, Volume I, Tables 2.2-2.4
//   data/sources/stats/registered_voters_2022_ward.csv  IEBC register of voters 2022, per ward
//
// Units are matched to data/reference/iebc_wards_2027_gn13771.csv by code. Names are only
// compared, as a check, never used to join. The script stops (exit 1) when a check fails:
// a row is missing, a code does not match its parents, sexes do not add up to the total, or the
// ward figures do not add up exactly to IEBC's own constituency, county and national totals.
//
// Needs `pdftotext` (poppler-utils). Run from the repo root: node scripts/data/extract-stats.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const RAW = 'data/sources/raw_stats';
const OUT = 'data/sources/stats';

const KNBS_URL =
    'https://www.knbs.or.ke/wp-content/uploads/2023/09/2019-Kenya-population-and-Housing-Census-Volume-1-Population-By-County-And-Sub-County.pdf';
const IEBC_WARD_URL = 'https://www.iebc.or.ke/docs/rov_per_caw.pdf';

const problems = [];
const fail = (msg) => problems.push(msg);

const text = (file) =>
    execFileSync('pdftotext', ['-layout', `${RAW}/${file}`, '-'], {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
    });
const num = (s) => Number(s.replaceAll(',', ''));
/** Letters only, lower case: "Taita/Taveta" and "Taita Taveta" compare equal. */
const key = (s) => s.toLowerCase().replace(/[^a-z]/g, '');

// ---------------------------------------------------------------- reference units
const ref = readFileSync('data/reference/iebc_wards_2027_gn13771.csv', 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => {
        // The names never contain commas; the last column (source) may, so split only six times.
        const cols = line.split(',');
        return {
            county: Number(cols[0]),
            countyName: cols[1],
            const: Number(cols[2]),
            constName: cols[3],
            ward: Number(cols[4]),
            wardName: cols[5],
        };
    });
const countyName = new Map(ref.map((r) => [r.county, r.countyName]));
const wardRef = new Map(ref.map((r) => [r.ward, r]));

// ---------------------------------------------------------------- KNBS census, county level
/**
 * The county rows of one table: [name, numbers[]] in printed order. A row whose numbers were
 * pushed to the next line by the PDF layout (Laikipia to Kajiado) is joined back up.
 */
function knbsRows(all, startMarker, endMarker) {
    // The first match is the table of contents; the table itself is the last.
    const start = all.lastIndexOf(startMarker);
    const end = all.indexOf(endMarker, start);
    if (start < 0 || end < 0) throw new Error(`table not found: ${startMarker}`);
    const lines = all.slice(start, end).split('\n');
    const rows = [];
    let pending = null;
    let inCounties = false;
    for (const raw of lines) {
        const line = raw.replace(/…+|\.{2,}/g, ' ');
        const name = line.match(/^\s*([A-Za-z][A-Za-z'/ -]*[A-Za-z])/)?.[1]?.trim();
        const numbers = [...line.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => m[0]);
        if (name === 'County' && numbers.length === 0) {
            inCounties = true;
            continue;
        }
        if (!inCounties) continue;
        if (name && numbers.length === 0) {
            pending = name;
            continue;
        }
        // Page numbers and running heads ("2019 Kenya Population ...") carry no county name.
        if (numbers.length < 3 || !(name ?? pending)) continue;
        rows.push([name ?? pending, numbers]);
        pending = null;
    }
    return rows;
}

const knbs = text('knbs-2019-kphc-volume-1-population-by-county-and-sub-county.pdf');
const bySex = knbsRows(knbs, 'Table 2. 2: Distribution of Population by Sex and County', 'Figure 2. 3');
const households = knbsRows(knbs, 'Table 2. 3: Distribution of Population, Number of Households', 'Table 2. 4:');
const area = knbsRows(
    knbs,
    'Table 2. 4: Distribution of Population, Land Area and Population Density by County',
    'Figure 2. 4',
);

for (const [label, rows] of [
    ['Table 2.2', bySex],
    ['Table 2.3', households],
    ['Table 2.4', area],
]) {
    if (rows.length !== 47) fail(`${label}: ${rows.length} county rows, expected 47`);
}

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}

// KNBS lists the counties in the order of their codes (First Schedule of the Constitution),
// which are the IEBC county codes. The name check below catches any slip in that order.
const census = [];
for (let i = 0; i < 47; i++) {
    const code = i + 1;
    const [name2, [male, female, intersex, total]] = bySex[i];
    const [name3, [hhPop, hh, hhSize]] = households[i];
    const [name4, [pop4, land, density]] = area[i];
    for (const [table, name] of [
        ['2.2', name2],
        ['2.3', name3],
        ['2.4', name4],
    ]) {
        if (key(name) !== key(countyName.get(code)))
            fail(`Table ${table} row ${code}: "${name}" is not "${countyName.get(code)}"`);
    }
    if (num(male) + num(female) + num(intersex) !== num(total)) fail(`${name2}: male + female + intersex != total`);
    if (num(pop4) !== num(total)) fail(`${name2}: Table 2.4 population ${pop4} != Table 2.2 total ${total}`);
    const computed = num(total) / Number(land.replaceAll(',', ''));
    if (Math.abs(computed - num(density)) > 1)
        fail(`${name2}: density ${density} but population / area = ${computed.toFixed(1)}`);
    census.push({
        county_code: code,
        county_name: countyName.get(code),
        population: num(total),
        male: num(male),
        female: num(female),
        intersex: num(intersex),
        household_population: num(hhPop),
        households: num(hh),
        average_household_size: hhSize,
        land_area_sq_km: land.replaceAll(',', ''),
        density_per_sq_km: num(density),
        census_date: '2019-08-24',
        source_url: KNBS_URL,
        source_ref: 'KNBS 2019 Kenya Population and Housing Census Volume I (Nov 2019), Tables 2.2, 2.3 and 2.4',
    });
}

// National rows, to check the county rows add up.
const kenyaTotal = num(knbs.match(/Kenya[….]+\s*([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)/)[4]);
const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
if (sum(census, 'population') !== kenyaTotal)
    fail(`census: counties add up to ${sum(census, 'population')}, Kenya row says ${kenyaTotal}`);
const kenyaHouseholds = knbs.match(/Kenya[….]+\s*([\d,]+)\s+([\d,]+)\s+([\d.]+)\s*\n/);
if (!kenyaHouseholds) fail('census: Kenya row of Table 2.3 not found');
else if (sum(census, 'households') !== num(kenyaHouseholds[2]))
    fail(`census: households add up to ${sum(census, 'households')}, Kenya row says ${kenyaHouseholds[2]}`);

// ---------------------------------------------------------------- IEBC registered voters 2022
const iebcRows = (file, re) =>
    text(file)
        .split('\n')
        .map((l) => l.match(re))
        .filter(Boolean);
const printedTotal = (file) => num(text(file).match(/Total\s+([\d,]+)/)[1]);

const wards = iebcRows(
    'iebc-2022-rov_per_caw.pdf',
    /^\s*(\d{3})\s+(.+?)\s+(\d{3})\s+(.+?)\s+(\d{4})\s+(.+?)\s+([\d,]+)\s*$/,
).map((m) => ({
    county: Number(m[1]),
    const: Number(m[3]),
    ward: Number(m[5]),
    name: m[6].trim(),
    voters: num(m[7]),
}));
const constituencies = iebcRows(
    'iebc-2022-rov_per_constituency.pdf',
    /^\s*(\d{3})\s+(.+?)\s+(\d{3})\s+(.+?)\s+([\d,]+)\s*$/,
).map((m) => ({
    county: Number(m[1]),
    const: Number(m[3]),
    voters: num(m[5]),
}));
const counties = iebcRows('iebc-2022-rov_per_county.pdf', /^\s*(\d{3})\s+([A-Z][A-Z'/ -]+?)\s+([\d,]+)\s*$/).map(
    (m) => ({ county: Number(m[1]), voters: num(m[3]) }),
);

if (wards.length !== 1450) fail(`wards: ${wards.length} rows, expected 1450`);
if (constituencies.length !== 290) fail(`constituencies: ${constituencies.length} rows, expected 290`);
if (counties.length !== 47) fail(`counties: ${counties.length} rows, expected 47`);

const nameNotes = [];
const seen = new Set();
for (const w of wards) {
    const r = wardRef.get(w.ward);
    if (!r) {
        fail(`ward ${w.ward} (${w.name}) is not in the reference list`);
        continue;
    }
    if (seen.has(w.ward)) fail(`ward ${w.ward} appears twice`);
    seen.add(w.ward);
    if (r.const !== w.const || r.county !== w.county)
        fail(
            `ward ${w.ward} (${w.name}): IEBC 2022 puts it in ${w.county}/${w.const}, the reference in ${r.county}/${r.const}`,
        );
    if (key(r.wardName) !== key(w.name)) nameNotes.push(`${w.ward}: IEBC 2022 "${w.name}", reference "${r.wardName}"`);
}

const roll = (rows, k) => {
    const m = new Map();
    for (const r of rows) m.set(r[k], (m.get(r[k]) ?? 0) + r.voters);
    return m;
};
const wardsByConst = roll(wards, 'const');
const wardsByCounty = roll(wards, 'county');
for (const c of constituencies)
    if (wardsByConst.get(c.const) !== c.voters)
        fail(`constituency ${c.const}: wards add up to ${wardsByConst.get(c.const)}, IEBC says ${c.voters}`);
for (const c of counties)
    if (wardsByCounty.get(c.county) !== c.voters)
        fail(`county ${c.county}: wards add up to ${wardsByCounty.get(c.county)}, IEBC says ${c.voters}`);
const wardTotal = wards.reduce((s, w) => s + w.voters, 0);
for (const f of ['iebc-2022-rov_per_caw.pdf', 'iebc-2022-rov_per_constituency.pdf', 'iebc-2022-rov_per_county.pdf'])
    if (printedTotal(f) !== wardTotal) fail(`${f}: printed total ${printedTotal(f)}, wards add up to ${wardTotal}`);

// ---------------------------------------------------------------- write
if (problems.length) {
    console.error(problems.map((p) => `- ${p}`).join('\n'));
    console.error(`\n${problems.length} problem(s); nothing written.`);
    process.exit(1);
}

const csv = (rows) => {
    const cols = Object.keys(rows[0]);
    const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
    return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
};

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/census_2019_county.csv`, csv(census));
writeFileSync(
    `${OUT}/registered_voters_2022_ward.csv`,
    csv(
        wards
            .sort((a, b) => a.ward - b.ward)
            .map((w) => ({
                ward_code: w.ward,
                ward_name: wardRef.get(w.ward).wardName,
                registered_voters: w.voters,
                // The IEBC PDFs carry no date of their own; this is when IEBC produced them (PDF metadata).
                as_of: '2022-06-23',
                source_url: IEBC_WARD_URL,
                source_ref: 'IEBC, Registered voters per county assembly ward for the 2022 General Election',
            })),
    ),
);

console.log(`census: 47 counties, ${kenyaTotal.toLocaleString('en')} people (matches the Kenya row)`);
console.log(
    `voters: 1450 wards, ${wardTotal.toLocaleString('en')} voters; every constituency, county and printed total matches`,
);
console.log(
    `outside the wards (not written): diaspora ${printedTotal('iebc-2022-rov_for_citizens_residing_outside_Kenya.pdf').toLocaleString('en')}, prisons ${printedTotal('iebc-2022-rov_per_prison.pdf').toLocaleString('en')}`,
);
if (nameNotes.length)
    console.log(`\nward names that differ in spelling (codes and parents agree):\n${nameNotes.join('\n')}`);
