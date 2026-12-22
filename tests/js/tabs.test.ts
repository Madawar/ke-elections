import { describe, expect, it } from 'vitest';
import { tabPageFrom, withTabPage } from '@/lib/tabs';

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
