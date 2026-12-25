// County outlines light enough to draw many times on one screen (the small maps of the Elections
// section), as SVG paths. Made from the built county boundaries, so the codes and shapes are the
// map's own. Run with `npm run boundaries:outlines` after `npm run boundaries:build`.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mapshaper from 'mapshaper';

export const OUTLINES_FILE = 'county-outlines.json';
/** The drawing's width; heights follow. One unit is a quarter of a CSS pixel on a small map. */
const WIDTH = 720;

/** Counties, simplified together so neighbours still share their borders. */
export async function simplify(counties) {
    const out = await mapshaper.applyCommands(
        '-i counties.json -simplify visvalingam weighted 12% keep-shapes -clean -o out.json format=geojson precision=0.0001',
        { 'counties.json': counties },
    );
    return JSON.parse(out['out.json'].toString());
}

/**
 * `{ width, height, counties: { "47": "M…Z" } }`. Kenya lies on the equator, where a degree of
 * longitude and one of latitude are the same length to within half a percent, so degrees are drawn
 * as they are.
 */
export function toOutlines(fc) {
    let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
    const rings = (g) => (g.type === 'Polygon' ? g.coordinates : g.coordinates.flat());
    for (const f of fc.features)
        for (const ring of rings(f.geometry))
            for (const [x, y] of ring) {
                west = Math.min(west, x);
                east = Math.max(east, x);
                south = Math.min(south, y);
                north = Math.max(north, y);
            }
    const scale = WIDTH / (east - west);
    const point = ([x, y]) => [Math.round((x - west) * scale), Math.round((north - y) * scale)];
    const counties = {};
    for (const f of fc.features) {
        const parts = [];
        for (const ring of rings(f.geometry)) {
            const points = ring.map(point).filter((p, i, all) => i === 0 || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
            if (points.length < 4) continue; // an islet smaller than the drawing can show
            const [first, ...rest] = points.slice(0, -1);
            let at = first;
            parts.push(
                `M${first[0]} ${first[1]}l${rest
                    .map((p) => {
                        const step = `${p[0] - at[0]} ${p[1] - at[1]}`;
                        at = p;
                        return step;
                    })
                    .join(' ')}z`,
            );
        }
        counties[f.properties.code] = parts.join('');
    }
    return { width: WIDTH, height: Math.round((north - south) * scale), counties };
}

async function main() {
    const dir = resolve(fileURLToPath(import.meta.url), '../../../public/boundaries');
    const outlines = toOutlines(await simplify(readFileSync(resolve(dir, 'counties.geojson'), 'utf8')));
    const missing = Array.from({ length: 47 }, (_, i) => i + 1).filter((c) => !outlines.counties[c]);
    if (missing.length) throw new Error(`No outline for county code(s) ${missing.join(', ')}`);
    const text = `${JSON.stringify(outlines)}\n`;
    writeFileSync(resolve(dir, OUTLINES_FILE), text);

    const manifestPath = resolve(dir, 'manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    manifest[OUTLINES_FILE] = createHash('sha256').update(text).digest('hex').slice(0, 8);
    writeFileSync(manifestPath, `${JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 2)}\n`);
    console.log(`${OUTLINES_FILE}: ${(text.length / 1024).toFixed(1)} kB, ${outlines.width} × ${outlines.height}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
