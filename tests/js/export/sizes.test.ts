import { describe, expect, it } from 'vitest';
import {
    VIEW_SIZES,
    VIEW_SIZE_LABELS,
    VIEW_SIZE_USE,
} from '@/lib/export/sizes';

describe('card sizes', () => {
    it('are the shapes Instagram, stories and X take', () => {
        expect(VIEW_SIZES).toEqual({
            square: { w: 1080, h: 1080 },
            portrait: { w: 1080, h: 1350 },
            story: { w: 1080, h: 1920 },
            x: { w: 1600, h: 900 },
        });
    });

    it('each say in plain words where they belong', () => {
        for (const size of Object.keys(VIEW_SIZES)) {
            expect(VIEW_SIZE_LABELS[size as 'square']).toBeTruthy();
            expect(VIEW_SIZE_USE[size as 'square']).toBeTruthy();
        }
    });
});
