// The app's four sections. The map is home; the others are pages of the same screen, each with its
// own address (`?view=places`), so the phone's back gesture leaves them and an installed app's
// shortcuts can open them.
export const TABS = ['map', 'places', 'numbers', 'handbook'] as const;
export type Tab = (typeof TABS)[number];
/** A section other than the map: the ones an address can name. */
export type TabPage = Exclude<Tab, 'map'>;

export const TAB_LABEL: Record<Tab, string> = {
    map: 'Map',
    places: 'Places',
    numbers: 'Numbers',
    handbook: 'Handbook',
};

const isPage = (v: string | null): v is TabPage =>
    v !== null && v !== 'map' && (TABS as readonly string[]).includes(v);

/** The section an address's `?view=` names; null for the map. */
export function tabPageFrom(path: string): TabPage | null {
    const query = path.split('?')[1]?.split('#')[0] ?? '';
    const view = new URLSearchParams(query).get('view');
    return isPage(view) ? view : null;
}

/** The address of a section over a path that has no query of its own. */
export const withTabPage = (path: string, page: TabPage | null): string =>
    page ? `${path}?view=${page}` : path;
