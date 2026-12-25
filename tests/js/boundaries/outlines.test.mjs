import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const read = (f) =>
    readFileSync(resolve(import.meta.dirname, '../../../public/boundaries', f));

it('the small maps have an outline for each of the 47 counties, small enough to load with the page', () => {
    const file = read('county-outlines.json');
    const { counties, width, height } = JSON.parse(file.toString());
    expect(
        Object.keys(counties)
            .map(Number)
            .sort((a, b) => a - b),
    ).toEqual(Array.from({ length: 47 }, (_, i) => i + 1));
    expect(file.length).toBeLessThan(20_000);
    for (const [code, d] of Object.entries(counties)) {
        expect(d, code).toMatch(/^M.*z$/i);
        const xy = d.match(/-?\d+(\.\d+)?/g).map(Number);
        expect(Math.max(...xy), code).toBeLessThanOrEqual(
            Math.max(width, height),
        );
    }
    expect(
        JSON.parse(read('manifest.json').toString())['county-outlines.json'],
    ).toBe(createHash('sha256').update(file).digest('hex').slice(0, 8));
});
