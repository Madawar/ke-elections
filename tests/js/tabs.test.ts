import { describe, expect, it } from 'vitest';
import { isStep, tabOf, tabPageFrom, withTabPage } from '@/lib/tabs';

describe('a section’s address', () => {
    it('is read from ?view=, and only for a section there is', () => {
        expect(tabPageFrom('/?view=numbers')).toBe('numbers');
        expect(tabPageFrom('/county/47?seat=mca&view=places#x')).toBe('places');
        for (const path of ['/', '/?view=map', '/?view=admin', '/?view='])
            expect(tabPageFrom(path), path).toBeNull();
    });
    it('is written onto a path, and read back', () => {
        expect(withTabPage('/ward/1445', 'handbook')).toBe(
            '/ward/1445?view=handbook',
        );
        expect(withTabPage('/ward/1445', null)).toBe('/ward/1445');
        expect(tabPageFrom(withTabPage('/', 'places'))).toBe('places');
    });
});

describe('a page under a section', () => {
    it('has its own address, and its section’s tab', () => {
        expect(tabPageFrom('/county/47?view=sources')).toBe('sources');
        expect(tabOf('sources')).toBe('handbook');
        expect(tabOf('numbers')).toBe('numbers');
        expect(tabOf('map')).toBe('map');
        expect(isStep('sources')).toBe(true);
        expect(isStep('handbook')).toBe(false);
    });
    it('switches between the Elections pages without a step back for each', () => {
        for (const page of [
            'elections',
            'votes',
            'alliances',
            'timeline',
        ] as const) {
            expect(tabPageFrom(`/county/47?view=${page}`)).toBe(page);
            expect(tabOf(page)).toBe('elections');
            expect(isStep(page)).toBe(false);
        }
    });
    it('is never read from a name every object has', () => {
        expect(tabPageFrom('/?view=toString')).toBeNull();
        expect(tabPageFrom('/?view=constructor')).toBeNull();
    });
});
