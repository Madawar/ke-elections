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
import ElectionsView from '@/components/elections/ElectionsView.vue';
import ShareViewDialog from '@/components/export/ShareViewDialog.vue';
import NumbersView from '@/components/numbers/NumbersView.vue';
import BottomSheet from '@/components/map/BottomSheet.vue';
import Legend from '@/components/map/Legend.vue';
import MapView from '@/components/map/MapView.vue';
import PlacesView from '@/components/places/PlacesView.vue';
import SearchBox from '@/components/map/SearchBox.vue';
import { scopeLineFor } from '@/lib/export/viewState';
import type { Colouring } from '@/lib/map/colouring';
import { installPopStateGate } from '@/lib/map/history';
import Map from '@/pages/Map.vue';
import { ELECTIONS, NOMINATIONS } from '../fixtures/elections';
import { RECORDS } from '../fixtures/parties';
import { REGISTER } from '../fixtures/register';
import { LEADERS_SEATS } from '../leadersFixtures';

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
                  : url.includes('parties.json')
                    ? JSON.stringify(RECORDS)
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
async function mountPage(
    path = '/',
    unit: object | null = null,
    party: object | null = null,
) {
    entries = [path];
    at = 0;
    setLocation(path);
    const w = mount(Map, {
        props: { unit: unit as never, party: party as never },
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

    describe('the map as circles sized by voters', () => {
        // A seat can only be picked once it has holders: placeholders, never real names.
        const seats = {
            ...LEADERS_SEATS,
            totals: { governor: { UDA: 1 }, mp: { ODM: 1, JP: 1 } },
        };
        beforeEach(() => {
            vi.stubGlobal(
                'fetch',
                vi.fn((url: string) =>
                    url.includes('seats.json')
                        ? Promise.resolve(
                              new Response(JSON.stringify(seats)),
                          )
                        : fakeFetch(url),
                ),
            );
        });
        const drawn = (w: Page) =>
            (
                w.findComponent(MapView).vm.$attrs as {
                    colouring: Colouring;
                }
            ).colouring;
        const chip = async (w: Page, text: string) => {
            await w
                .findAll('[role="radio"]')
                .find((b) => b.text() === text)!
                .trigger('click');
            await flushPromises();
        };
        const fromPlaces = async (level: 'county' | 'ward' = 'county') => {
            const w = await mountPage('/?view=places');
            w.findComponent(PlacesView).vm.$emit('showOnMap', 'voters', level);
            await flushPromises();
            return w;
        };

        it('draws the voters as circles, for the level Places was on', async () => {
            const counties = drawn(await fromPlaces());
            expect(counties.circles?.level).toBe('county');
            expect(counties.circles?.radius.size).toBe(47);
            const wards = drawn(await fromPlaces('ward'));
            expect(wards.circles?.level).toBe('ward');
            expect(wards.circles?.radius.size).toBe(1450);
        });

        const group = async (w: Page, key: 'leaders' | 'voters') => {
            await w.get(`[data-group="${key}"]`).trigger('click');
            await flushPromises();
        };
        const sizeSwitch = async (w: Page) => {
            if (!w.find('[data-size-by-voters]').exists())
                await w
                    .findComponent(Legend)
                    .get('button[aria-expanded]')
                    .trigger('click');
            return w.get('[data-size-by-voters]');
        };

        it('goes from the leaders to the voters and back with one press, each as it was left', async () => {
            const w = await mountPage('/?seat=mp');
            await group(w, 'voters');
            expect(drawn(w).mode).toMatchObject({ kind: 'stat', stat: 'voters' });
            expect(drawn(w).circles?.colour).not.toBeNull();
            await chip(w, 'Young voters');
            await group(w, 'leaders');
            // The MPs, and filled areas, as before.
            expect(drawn(w).mode).toEqual({ kind: 'seat', seat: 'mp' });
            expect(drawn(w).circles).toBeUndefined();
            await group(w, 'voters');
            expect(drawn(w).mode).toMatchObject({ kind: 'stat', stat: 'youth' });
        });

        it('sizes a seat’s circles by voters with the switch, and keeps them over a look at the voters', async () => {
            const w = await mountPage('/?seat=governor');
            expect((await sizeSwitch(w)).attributes('aria-checked')).toBe(
                'false',
            );
            await (await sizeSwitch(w)).trigger('click');
            await flushPromises();
            expect(drawn(w).circles?.colour).toBeNull();
            await group(w, 'voters');
            await group(w, 'leaders');
            expect(drawn(w).mode).toEqual({ kind: 'seat', seat: 'governor' });
            expect(drawn(w).circles?.colour).toBeNull();
            await chip(w, 'MP');
            expect(drawn(w).circles?.radius.size).toBe(290);
            await chip(w, 'None');
            await chip(w, 'Governor');
            expect(drawn(w).circles).toBeUndefined();
        });

        it('opens the full table of what is on the map, and goes to the place pressed in it', async () => {
            const w = await mountPage('/?seat=mp');
            w.findComponent(Legend).vm.$emit('toggle', 'ODM');
            await flushPromises();
            w.findComponent(Legend).vm.$emit('table');
            await flushPromises();
            const dialog = document.querySelector('[data-table-dialog]')!;
            expect(dialog.textContent).toContain('Every MP and their voters');
            // Narrowed to the party picked on the map.
            expect(
                dialog.querySelector('[data-table-count]')?.textContent,
            ).toContain('1 of 290 constituencies');
            const row = dialog.querySelector<HTMLElement>('[data-row]')!;
            const name = row.firstChild!.textContent!.trim();
            row.click();
            await flushPromises();
            expect(document.querySelector('[data-table-dialog]')).toBeNull();
            expect(w.find('h1').text()).toBe(name);
        });

        it('leaves percentages as shading: a share is not an amount', async () => {
            const w = await mountPage('/?view=places');
            w.findComponent(PlacesView).vm.$emit('showOnMap', 'youth', 'county');
            await flushPromises();
            expect(drawn(w).circles).toBeUndefined();
        });

        it('inside a county, circles its constituencies only', async () => {
            const w = await mountPage('/county/32?view=places', {
                level: 'county',
                code: 32,
                name: 'Nakuru',
                ancestors: [],
            });
            w.findComponent(PlacesView).vm.$emit(
                'showOnMap',
                'voters',
                'constituency',
            );
            await flushPromises();
            expect(drawn(w).circles?.level).toBe('constituency');
            expect(drawn(w).circles?.radius.size).toBe(11);
        });

        it('opens a shared link with its circles, and tidies the address', async () => {
            const w = await mountPage('/?seat=mp&size=voters');
            expect(drawn(w).circles?.level).toBe('constituency');
            expect(path()).toBe('/');
        });

        it('shares what is on screen, saying what the size means', async () => {
            const w = await mountPage('/?seat=mp&size=voters');
            if (!w.find('[data-share-view]').exists())
                await w
                    .findComponent(Legend)
                    .get('button[aria-expanded]')
                    .trigger('click');
            await w.get('[data-share-view]').trigger('click');
            await flushPromises();
            const view = w.findComponent(ShareViewDialog).props('view') as never;
            expect(scopeLineFor(view)).toContain(
                'circles sized by registered voters',
            );
            expect((view as { source: string }).source).toContain(
                'IEBC voter register (8 December 2026)',
            );
            expect((view as { path: string }).path).toBe(
                '/?seat=mp&size=voters',
            );
        });
    });

    it('opens a party from a page to read, and goes back to that page', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn((url: string) => {
                const body = url.includes('seats.json')
                    ? LEADERS_SEATS
                    : url.includes('nominations.json')
                      ? {
                            ...NOMINATIONS,
                            nominations: NOMINATIONS.nominations.map((n) => ({
                                ...n,
                                party: 'ODM',
                            })),
                        }
                      : null;
                return body
                    ? Promise.resolve(new Response(JSON.stringify(body)))
                    : fakeFetch(url);
            }),
        );
        const w = await mountPage('/?view=elections');
        const link = await vi.waitFor(() => w.get('[data-party-link="ODM"]'));
        await link.trigger('click');
        await flushPromises();
        expect(title(w)).toBe('Orange Democratic Movement');
        expect(path()).toBe('/party/odm');
        expect(w.getComponent(BottomSheet).props('snap')).toBe('full');
        window.history.back();
        await flushPromises();
        expect(path()).toBe('/?view=elections');
        expect(current(w)).toBe('elections');
        expect(title(w)).not.toBe('Orange Democratic Movement');
        // The map is in sight again once the page is left.
        await tab(w, 'map');
        expect(w.getComponent(BottomSheet).props('snap')).not.toBe('full');
    });

    describe('a party that is only in past results', () => {
        const withRecords = () =>
            vi.stubGlobal(
                'fetch',
                vi.fn((url: string) => {
                    const body = url.includes('seats.json')
                        ? LEADERS_SEATS
                        : url.includes('parties.json')
                          ? RECORDS
                          : url.includes('elections.json')
                            ? ELECTIONS
                            : null;
                    return body
                        ? Promise.resolve(new Response(JSON.stringify(body)))
                        : fakeFetch(url);
                }),
            );

        it('has a page from its address, even one saved without its name', async () => {
            withRecords();
            const w = await mountPage('/party/tna', null, {
                abbrev: 'tna',
                name: '',
            });
            await vi.waitFor(() =>
                expect(title(w)).toBe('Sample Party of 2013'),
            );
            expect(w.find('[data-past-party]').exists()).toBe(true);
            expect(path()).toBe('/party/tna');
        });

        it('leads to its alliances, and back', async () => {
            withRecords();
            const w = await mountPage('/party/uda', null, {
                abbrev: 'UDA',
                name: 'United Democratic Alliance',
            });
            const link = await vi.waitFor(() => w.get('[data-alliances]'));
            await link.trigger('click');
            await flushPromises();
            expect(path()).toBe('/?view=alliances');
            expect(w.getComponent(ElectionsView).props('follow')).toBe('UDA');
            window.history.back();
            await flushPromises();
            expect(path()).toBe('/party/uda');
            expect(title(w)).toBe('United Democratic Alliance');
        });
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
