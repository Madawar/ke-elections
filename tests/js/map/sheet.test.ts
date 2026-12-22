import { describe, expect, it } from 'vitest';
import {
    PEEK_PX,
    type Snap,
    TOP_GAP_PX,
    contentGesture,
    restingSnap,
    snapHeight,
} from '@/lib/map/sheet';

const TAB = 56;
const heights: Record<Snap, number> = {
    peek: snapHeight('peek', 780, TAB),
    half: snapHeight('half', 780, TAB),
    full: snapHeight('full', 780, TAB),
};

describe('snapHeight', () => {
    it('sits the three stops on the tab bar, with the search bar in view at full', () => {
        expect(heights).toEqual({
            peek: PEEK_PX,
            half: 406 - TAB,
            full: 780 - TOP_GAP_PX - TAB,
        });
    });
    it('keeps the stops in order on a very short screen (a phone on its side)', () => {
        const at = (s: Snap) => snapHeight(s, 200, TAB);
        expect(at('peek')).toBeLessThanOrEqual(at('half'));
        expect(at('half')).toBeLessThanOrEqual(at('full'));
    });
});

describe('restingSnap', () => {
    it('goes to the nearest stop when let go slowly', () => {
        expect(restingSnap(heights.half + 40, 0, heights)).toBe('half');
        expect(restingSnap(heights.full - 40, 0.1, heights)).toBe('full');
        expect(restingSnap(heights.peek + 30, -0.1, heights)).toBe('peek');
    });
    it('goes at least one stop the way it was flicked, however short the flick', () => {
        expect(restingSnap(heights.half + 10, 0.6, heights)).toBe('full');
        expect(restingSnap(heights.half - 10, -0.6, heights)).toBe('peek');
        expect(restingSnap(heights.peek + 10, 0.6, heights)).toBe('half');
    });
    it('carries a hard flick past the next stop', () => {
        expect(restingSnap(heights.peek + 60, 4, heights)).toBe('full');
        expect(restingSnap(heights.full - 60, -4, heights)).toBe('peek');
    });
    it('stays at an end when flicked past it', () => {
        expect(restingSnap(heights.full, 3, heights)).toBe('full');
        expect(restingSnap(heights.peek, -3, heights)).toBe('peek');
    });
});

describe('contentGesture', () => {
    const up = { dx: 2, dy: -20 };
    const down = { dx: 2, dy: 20 };
    it('opens the sheet fully before it scrolls the content', () => {
        expect(contentGesture(up, 'half', 0)).toBe('sheet');
        expect(contentGesture(up, 'full', 0)).toBe('scroll');
    });
    it('scrolls the content back to its top before it lowers the sheet', () => {
        expect(contentGesture(down, 'full', 120)).toBe('scroll');
        expect(contentGesture(down, 'full', 0)).toBe('sheet');
        expect(contentGesture(down, 'half', 0)).toBe('sheet');
    });
    it('leaves sideways swipes alone, and waits for a first move', () => {
        expect(contentGesture({ dx: 30, dy: -20 }, 'half', 0)).toBe('scroll');
        expect(contentGesture({ dx: 0, dy: 0 }, 'half', 0)).toBe('wait');
    });
});
