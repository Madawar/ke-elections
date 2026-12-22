import { describe, expect, it } from 'vitest';
import { adoptAddress, pageForAddress } from '@/lib/pwa/savedPage';

const home = {
    component: 'Map',
    url: '/',
    props: { name: 'Kenya Electoral Map', unit: null },
};

describe('pageForAddress', () => {
    it('leaves a page that is the one asked for', () => {
        expect(pageForAddress(home, '/')).toBe(home);
    });
    it('keeps the section or the seat an address names', () => {
        expect(pageForAddress(home, '/?view=numbers')).toEqual({
            ...home,
            url: '/?view=numbers',
        });
    });
    it('makes the home page into a place’s, when it stands in for one never opened', () => {
        expect(pageForAddress(home, '/ward/1445?view=numbers')).toEqual({
            component: 'Map',
            url: '/ward/1445?view=numbers',
            props: {
                name: 'Kenya Electoral Map',
                unit: { level: 'ward', code: 1445, name: '', ancestors: [] },
                party: null,
            },
        });
    });
    it('makes it into a party’s', () => {
        expect(
            pageForAddress(home, '/party/uda?in=county-47').props,
        ).toMatchObject({ unit: null, party: { abbrev: 'uda' } });
    });
    it('touches no other page, and no other address', () => {
        const login = { ...home, component: 'auth/Login' };
        expect(pageForAddress(login, '/county/47')).toBe(login);
        expect(pageForAddress(home, '/settings/profile')).toBe(home);
    });
});

describe('adoptAddress', () => {
    const doc = (json: string) => {
        const d = document.implementation.createHTMLDocument();
        const el = d.createElement('script');
        el.setAttribute('type', 'application/json');
        el.setAttribute('data-page', 'app');
        el.textContent = json;
        d.body.appendChild(el);
        return { d, el };
    };
    it('writes the page back where Inertia reads it', () => {
        const { d, el } = doc(JSON.stringify(home));
        adoptAddress(d, '/county/47');
        expect(JSON.parse(el.textContent!)).toMatchObject({
            url: '/county/47',
            props: { unit: { level: 'county', code: 47 } },
        });
    });
    it('leaves what it cannot read, and a document without one', () => {
        const { d, el } = doc('{oops');
        adoptAddress(d, '/county/47');
        expect(el.textContent).toBe('{oops');
        expect(() =>
            adoptAddress(document.implementation.createHTMLDocument(), '/'),
        ).not.toThrow();
    });
});
