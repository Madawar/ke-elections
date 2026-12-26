// data/sources/iebc/index.csv lists every IEBC document the app or its research cites, and the copy
// kept of it. This keeps the list whole and the copies as they were downloaded.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCES = 'data/sources';

/** Rows of a CSV with quoted fields, by heading. */
function csv(file: string): Record<string, string>[] {
    const [head, ...lines] = readFileSync(file, 'utf8')
        .trim()
        .split('\n')
        .map((line) =>
            [...line.matchAll(/("((?:[^"]|"")*)"|[^,]*)(,|$)/g)]
                .slice(0, line.endsWith(',') ? undefined : -1)
                .map((m) => (m[2] ?? m[1]).replaceAll('""', '"')),
        );
    return lines.map((cells) =>
        Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ''])),
    );
}
const index = csv(`${SOURCES}/iebc/index.csv`);
const kept = index.filter((r) => r.file);

function files(dir: string, kind: RegExp): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
            ? files(join(dir, e.name), kind)
            : kind.test(e.name)
              ? [join(dir, e.name)]
              : [],
    );
}

describe('the copies of IEBC’s documents', () => {
    it('list every IEBC file cited in the data, the app and the research', () => {
        const listed = new Set(
            index.map((r) => r.source_url.replace('//www.', '//')),
        );
        const cited = new Set(
            [
                ...files('data', /\.(csv|md)$/),
                ...files('resources/js', /\.(ts|vue)$/),
                ...files('docs/research', /\.(csv|md)$/),
            ].flatMap((f) =>
                [
                    ...readFileSync(f, 'utf8').matchAll(
                        /https:\/\/(?:www\.)?(iebc\.or\.ke\/(?:uploads|docs)\/[\w/-]+\.\w{3,4})\b/g,
                    ),
                ].map((m) => `https://${m[1]}`),
            ),
        );
        expect(cited.size).toBeGreaterThan(50);
        expect([...cited].filter((u) => !listed.has(u))).toEqual([]);
    });

    it('are the files that were kept, unchanged', () => {
        for (const r of kept) {
            const bytes = readFileSync(join(SOURCES, r.file));
            expect(
                createHash('sha256').update(bytes).digest('hex'),
                r.file,
            ).toBe(r.sha256);
            // A whole copy is IEBC's own file, byte for byte.
            if (r.pages === 'all')
                expect(r.sha256, r.file).toBe(r.source_sha256);
        }
    });

    it('say why a file, or part of one, is not kept', () => {
        for (const r of index)
            if (r.pages !== 'all') expect(r.note, r.source_url).not.toBe('');
    });

    it('are all in the list', () => {
        const names = new Set(kept.map((r) => join(SOURCES, r.file)));
        expect(
            files(`${SOURCES}/iebc`, /\.(pdf|jpg|png)$/).filter(
                (f) => !names.has(f),
            ),
        ).toEqual([]);
        for (const n of names) expect(existsSync(n), n).toBe(true);
    });
});
