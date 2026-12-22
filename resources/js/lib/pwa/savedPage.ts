// With no connection the service worker answers any of the map's addresses with a page it saved:
// that address's own, without its query, or the home page for a place never opened before. The
// page then says which address it was made for, and Inertia would put that one in the address bar
// and show it. Everything a place needs is on the device already, so the page is told the address
// the person actually asked for before Inertia reads it.
import { parsePartyPath, parseUnitPath } from '@/lib/map/urls';
import { MAP_PAGE } from './warmPages';

interface SavedPage {
    component: string;
    url: string;
    props: Record<string, unknown>;
}

/**
 * The page for `address` (path and query), made from the one that came in its place; the same page
 * when it is the right one already, or is not the map. A name the server would have given is left
 * empty: the map page fills it in from the list of places.
 */
export function pageForAddress(page: SavedPage, address: string): SavedPage {
    const path = address.split('?')[0];
    if (
        page.component !== 'Map' ||
        page.url === address ||
        !MAP_PAGE.test(path)
    )
        return page;
    if (page.url.split('?')[0] === path) return { ...page, url: address };
    const unit = parseUnitPath(path);
    const party = parsePartyPath(address);
    return {
        ...page,
        url: address,
        props: {
            ...page.props,
            unit: unit && { ...unit, name: '', ancestors: [] },
            party: party && { abbrev: party.abbrev, name: '' },
        },
    };
}

/** Call it before `createInertiaApp`, which reads the page from this element. */
export function adoptAddress(
    doc: Document = document,
    address: string = location.pathname + location.search,
): void {
    const el = doc.querySelector('script[data-page][type="application/json"]');
    if (!el?.textContent) return;
    try {
        const page = JSON.parse(el.textContent) as SavedPage;
        const own = pageForAddress(page, address);
        if (own !== page) el.textContent = JSON.stringify(own);
    } catch {
        // Not a page we can read: leave it to Inertia.
    }
}
