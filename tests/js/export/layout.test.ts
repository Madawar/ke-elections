import { describe, expect, it } from 'vitest';
import { type Box, footerBlock } from '@/lib/export/layout';
import { textWidth } from '@/lib/export/text';
import { cardFrame } from '@/lib/export/viewLayout';
import { ATTRIBUTION } from '@/lib/map/theme';
import { VIEW_SIZES, type ViewSize } from '@/lib/export/sizes';

const input = {
    source: 'IEBC gazette notices and parliament.go.ke',
    asOf: '12 September 2026',
    attribution: ATTRIBUTION,
    url: 'https://kenya-electoral-map.example.org/constituency/288',
};

describe('footerBlock', () => {
    for (const size of Object.keys(VIEW_SIZES) as ViewSize[])
        it(`fits the footer of the ${size} cards`, () => {
            const frame = cardFrame(size, input, input.url);
            const area: Box = frame.footerBox;
            const block = footerBlock(area, frame.spec.footer, input);
            expect(block.bottom).toBeLessThanOrEqual(area.y + area.h);
            for (const line of block.lines) {
                const text = line.text.trimEnd();
                if (line.anchor === 'end')
                    expect(
                        line.x - textWidth(text, line.size, true),
                    ).toBeGreaterThanOrEqual(area.x - 1);
                else
                    expect(
                        line.x + textWidth(text, line.size),
                    ).toBeLessThanOrEqual(area.x + area.w + 1);
            }
            const text = block.lines.map((x) => x.text).join('');
            expect(text).toContain(ATTRIBUTION);
            expect(text).toContain(
                'kenya-electoral-map.example.org/constituency/288',
            );
        });
});
