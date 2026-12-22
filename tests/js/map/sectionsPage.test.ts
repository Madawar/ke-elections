// The four sections on the map page: the tab bar, their addresses and the back button, with a
// stand-in for the map itself and the real register.
import { flushPromises, mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

vi.mock('@inertiajs/vue3', () => ({
    Head: defineComponent({ render: () => null }),
    router: { replace: vi.fn(), push: vi.fn() },
}));
vi.mock('@/components/map/MapView.vue', () => ({
    default: defineComponent({
        setup(_p, { expose }) {
            expose({
                ready: false,
                setFocus: () => {},
                setShowSurroundings: () => {},
                setPadding: () => {},
                clearSelection: () => {},
                fitKenya: () => {},
                select: () => {},
                zoomOutStep: () => {},
            });
            return () => h('div', { 'data-testid': 'map' });
        },
    }),
}));

import { router } from '@inertiajs/vue3';
import ShareViewDialog from '@/components/export/ShareViewDialog.vue';
import NumbersView from '@/components/numbers/NumbersView.vue';
import PlacesView from '@/components/places/PlacesView.vue';
import SearchBox from '@/components/map/SearchBox.vue';
import { installPopStateGate } from '@/lib/map/history';
import Map from '@/pages/Map.vue';
import { REGISTER } from '../fixtures/register';

installPopStateGate();

const boundaries = (file: string) =>
    readFileSync(
        resolve(import.meta.dirname, '../../../public/boundaries', file),
        'utf8',
    );
const fakeFetch = (url: string) =>
    Promise.resolve(
        new Response(
            url.includes('units.json')
                ? boundaries('units.json')
                : url.includes('manifest.json')
                  ? boundaries('manifest.json')
                  : url.includes('stats.json')
                    ? JSON.stringify(REGISTER)
                    : url.includes('seats.json')
                      ? JSON.stringify({
                            as_of: '2026-11-01',
                            data_as_of: '2026-11-01',
                            parties: [],
                            holders: [],
                            totals: {},
                            chambers: { national_assembly: {}, senate: {} },
                        })
                      : '{"features":[]}',
            { status: 200 },
        ),
    );

const mounted: { unmount(): void }[] = [];
let entries: string[] = ['/'];
let at = 0;
const setLocation = (path: string) => window.history.replaceState({}, '', path);
async function browserGo(to: number) {
    at = to;
    setLocation(entries[at]);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await flushPromises();
}
async function mountPage(path = '/', unit: object | null = null) {
    entries = [path];
    at = 0;
    setLocation(path);
    const w = mount(Map, {
        props: { unit: unit as never },
        attachTo: document.body,
    });
    await vi.waitFor(() => expect(w.find('h1').text()).not.toBe(''));
    await flushPromises();
    mounted.push(w);
    return w;
}
type Page = Awaited<ReturnType<typeof mountPage>>;
const tab = async (w: Page, name: string) => {
    await w.get(`[data-tab="${name}"]`).trigger('click');
    await flushPromises();
};
const current = (w: Page) =>
    w.get('[data-tab][aria-current="page"]').attributes('data-tab');
const title = (w: Page) => w.get('h1').text();
const path = () => location.pathname + location.search;

beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('kem.onboarded.v1', '1');
    vi.mocked(router.push).mockReset();
    vi.mocked(router.replace).mockReset();
    vi.mocked(router.push).mockImplementation((({ url }: { url: string }) => {
        entries.splice(at + 1);
        entries.push(url);
        at++;
        setLocation(url);
    }) as never);
    vi.mocked(router.replace).mockImplementation((({
        url,
    }: {
        url: string;
    }) => {
        entries[at] = url;
        setLocation(url);
    }) as never);
    vi.spyOn(window.history, 'back').mockImplementation(() => {
        if (at > 0) void browserGo(at - 1);
    });
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    window.matchMedia = ((q: string) => ({
        matches: false,
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
    })) as never;
});
afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount());
    vi.mocked(window.history.back).mockRestore();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('the sections of the app', () => {
    it('opens each from the tab bar, full screen on a phone, with its own address', async () => {
        const w = await mountPage();
        expect(current(w)).toBe('map');
        for (const [name, heading] of [
            ['places', 'Places'],
            ['numbers', 'Kenya in numbers'],
            ['handbook', 'Handbook'],
        ]) {
            await tab(w, name);
            expect(current(w)).toBe(name);
            expect(title(w)).toBe(heading);
            expect(path()).toBe(`/?view=${name}`);
            // Nothing to drag, and the map's own controls are out of the way.
            expect(w.find('[data-sheet-handle]').exists()).toBe(false);
        }
        await tab(w, 'map');
        expect(title(w)).toBe('Kenya');
        expect(path()).toBe('/');
        expect(w.find('[data-sheet-handle]').exists()).toBe(true);
    });

    it('opens a section straight from its address', async () => {
        const w = await mountPage('/?view=handbook');
        expect(current(w)).toBe('handbook');
        expect(w.text()).toContain('Six ballot papers');
    });

    it('leaves a section with the back button, for the place it was opened on', async () => {
        const w = await mountPage();
        w.findComponent(SearchBox).vm.$emit('pick', {
            l: 'county',
            c: 47,
            n: 'Nairobi City',
            p: 6,
            b: [36.6, -1.4, 37.1, -1.1],
        });
        await flushPromises();
        expect(title(w)).toBe('Nairobi City');
        await tab(w, 'numbers');
        expect(title(w)).toBe('Nairobi City in numbers');
        expect(path()).toBe('/county/47?view=numbers');
        await browserGo(at - 1);
        expect(current(w)).toBe('map');
        expect(title(w)).toBe('Nairobi City');
    });

    it('goes to a place on the map when it is picked in Places', async () => {
        const w = await mountPage('/?view=places');
        const places = w.findComponent(PlacesView);
        await places.get('[data-places] button').trigger('click');
        await flushPromises();
        expect(current(w)).toBe('map');
        expect(title(w)).toBe('Nairobi City');
    });

    it('stays in the Numbers when a place is picked there, and steps back through them', async () => {
        const w = await mountPage('/?view=numbers');
        const numbers = w.findComponent(NumbersView);
        await numbers.get('[data-bar="47"]').trigger('click');
        await flushPromises();
        expect(current(w)).toBe('numbers');
        expect(title(w)).toBe('Nairobi City in numbers');
        expect(path()).toBe('/county/47?view=numbers');
        await browserGo(at - 1);
        expect(title(w)).toBe('Kenya in numbers');
    });

    it('colours the map by the figure a chart shows, and goes to it', async () => {
        const w = await mountPage('/?view=numbers');
        w.findComponent(NumbersView).vm.$emit('showOnMap', 'youth');
        await flushPromises();
        expect(current(w)).toBe('map');
        expect(w.text()).toContain('aged 18 to 35');
    });

    it('shares the numbers of the place on show', async () => {
        const w = await mountPage('/?view=numbers');
        await w.get('[data-share-numbers]').trigger('click');
        await flushPromises();
        expect(w.findComponent(ShareViewDialog).props('view')).toMatchObject({
            kind: 'voters',
            name: 'Kenya',
        });
    });

    it('opens a place offline from a saved page that knows only its code', async () => {
        const w = await mountPage('/ward/1445?view=numbers', {
            level: 'ward',
            code: 1445,
            name: '',
            ancestors: [],
        });
        await vi.waitFor(() => expect(title(w)).toBe('Hospital in numbers'));
        const call = vi.mocked(router.replace).mock.calls[0][0] as unknown as {
            url: string;
            props(current: object): { unit: { name: string } };
        };
        expect(call.url).toBe('/ward/1445?view=numbers');
        expect(call.props({}).unit.name).toBe('Hospital');
    });
});
