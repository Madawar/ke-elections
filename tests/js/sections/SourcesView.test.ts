import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import SourceNote from '@/components/sources/SourceNote.vue';
import SourcesView from '@/components/sources/SourcesView.vue';
import { EMPTY_SEATS } from '@/lib/seats';
import { partsText, sourceGroups } from '@/lib/sources';
import { measureSource, measureSourceParts } from '@/lib/stats';
import { REGISTER } from '../fixtures/register';

const root = resolve(import.meta.dirname, '../../..');
const all = (stats: typeof REGISTER | null) =>
    sourceGroups(stats, EMPTY_SEATS).flatMap((g) => g.sources);

describe('the list of sources', () => {
    it('takes the registers’ and the census’s links and dates from the data', () => {
        const by = Object.fromEntries(all(REGISTER).map((s) => [s.id, s]));
        expect(by.register).toMatchObject({
            title: 'Registered voters, 2026',
            date: 'As of 8 December 2026',
        });
        expect(by.register.about).toContain('not final');
        expect(by.register.links[0].url).toBe(REGISTER.voters!.source_url);
        expect(by['register-before'].links[0].url).toBe(
            REGISTER.voters!.previous!.source_url,
        );
        expect(by.census.links[0].url).toBe(REGISTER.census!.source_url);
    });
    it('leaves out figures that have not loaded, and keeps the rest', () => {
        const ids = all(null).map((s) => s.id);
        expect(ids).not.toContain('register');
        expect(ids).not.toContain('census');
        expect(ids).toContain('holders');
        expect(ids).toContain('boundaries');
    });
    it('links every dataset to a document, each over https', () => {
        for (const s of all(REGISTER)) {
            expect(s.links.length, s.id).toBeGreaterThan(0);
            for (const l of s.links)
                expect(new URL(l.url).protocol, l.url).toBe('https:');
        }
    });
    it('cites the documents the imported files cite', () => {
        const urls = all(REGISTER).flatMap((s) => s.links.map((l) => l.url));
        const read = (f: string) => readFileSync(resolve(root, f), 'utf8');
        for (const [id, file] of [
            ['LR79g5OZJn', 'data/reference/iebc_wards_2027_gn13771.csv'],
            ['p3sivVm8LM', 'data/sources/holders/national_assembly.csv'],
            ['t5KQ6O4YGp', 'data/sources/holders/mca.csv'],
            ['Fully-registered-political-parties', 'data/sources/parties.csv'],
            ['uda.ke', 'data/sources/parties/officials.csv'],
            ['odm.co.ke', 'data/sources/parties/officials.csv'],
            ['4TH%20MARCH', 'data/sources/elections/presidential_county.csv'],
            ['m3f8arLNjp', 'data/sources/elections/presidential_county.csv'],
            ['siEABKREDq', 'data/sources/elections/presidential_county.csv'],
            ['QLTlLJx0Vr', 'data/sources/elections/presidential_county.csv'],
            ['5u4mB7KjYD', 'data/sources/elections/past_winners.csv'],
            ['QtsJ82ENhg', 'data/sources/elections/past_winners.csv'],
            ['0000376484-01', 'data/sources/elections/alliances.csv'],
            ['eu_eom_kenya_2017', 'data/sources/elections/alliances.csv'],
            ['29.05.2013', 'data/sources/elections/alliances.csv'],
            ['bvFbkopWOj', 'data/sources/elections/candidate_counts.csv'],
            ['V9UUoGqVBK', 'data/sources/elections/candidate_counts.csv'],
            ['pabjKTV6Xa', 'data/sources/elections/candidate_counts.csv'],
        ]) {
            const url = urls.find((u) => u.includes(id));
            expect(url, id).toBeDefined();
            expect(read(file), id).toContain(url);
        }
    });
    it('counts the wards drawn from the Red Cross map as the build does', () => {
        const patches = readFileSync(
            resolve(root, 'boundaries/overrides/ward_patches.csv'),
            'utf8',
        )
            .trim()
            .split('\n');
        const boundaries = all(null).find((s) => s.id === 'boundaries')!;
        expect(boundaries.publisher).toContain(`${patches.length - 1} wards`);
        expect(boundaries.about).toContain(`${patches.length - 1} wards`);
    });
});

describe('a figure’s source line', () => {
    it('links the document it names, and reads the same as the plain text', () => {
        const parts = measureSourceParts(REGISTER, 'growth');
        const w = mount(SourceNote, { props: { parts } });
        const links = w.findAll('a').map((a) => a.attributes('href'));
        expect(links).toEqual([
            REGISTER.voters!.source_url,
            REGISTER.voters!.previous!.source_url,
        ]);
        expect(w.text()).toBe(measureSource(REGISTER, 'growth'));
        expect(partsText(measureSourceParts(REGISTER, 'population'))).toMatch(
            /^Source: KNBS, 2019 census, counted on the night of 24 August 2019\.$/,
        );
    });
});

it('the page shows each dataset with its links, opening beside the app', () => {
    const w = mount(SourcesView, {
        props: { seats: EMPTY_SEATS, stats: REGISTER },
    });
    expect(w.findAll('[data-source]')).toHaveLength(all(REGISTER).length);
    for (const a of w.findAll('[data-source] a')) {
        expect(a.attributes('target')).toBe('_blank');
        expect(a.attributes('rel')).toContain('noopener');
    }
});
