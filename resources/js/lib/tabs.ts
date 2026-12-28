// The app's sections. The map is home; the others are pages of the same screen, each with its own
// address (`?view=places`), so the phone's back gesture leaves them and an installed app's
// shortcuts can open them. A page may sit under another section's tab: Sources is part of the
// Handbook, with an address of its own to link to.
export const TABS = [
    'map',
    'places',
    'elections',
    'numbers',
    'handbook',
] as const;
export type Tab = (typeof TABS)[number];

export const TAB_LABEL: Record<Tab, string> = {
    map: 'Map',
    places: 'Places',
    elections: 'Elections',
    numbers: 'Numbers',
    handbook: 'Handbook',
};

interface Page {
    tab: Tab;
    title: string;
    /** Opened by a link inside another page: a step of its own, so Back returns to that page. */
    step?: true;
}
/** The pages an address can name: the tab each is under, and its title. */
const PAGES = {
    places: { tab: 'places', title: 'Places' },
    elections: { tab: 'elections', title: 'The 2027 election' },
    votes: { tab: 'elections', title: 'Past votes' },
    alliances: { tab: 'elections', title: 'Party alliances' },
    timeline: { tab: 'elections', title: 'Timeline' },
    numbers: { tab: 'numbers', title: 'Numbers' },
    handbook: { tab: 'handbook', title: 'Handbook' },
    sources: { tab: 'handbook', title: 'Sources', step: true },
} as const satisfies Record<string, Page>;
export type TabPage = keyof typeof PAGES;
/** What the screen shows: the map, or a page beside it. */
export type View = 'map' | TabPage;

export const pageTitle = (page: TabPage): string => PAGES[page].title;
export const tabOf = (view: View): Tab =>
    view === 'map' ? 'map' : PAGES[view].tab;
/** A page a link opened: a step of its own, so Back returns to what linked it. */
export const isStep = (page: TabPage): boolean => 'step' in PAGES[page];

const isPage = (v: string | null): v is TabPage =>
    v !== null && Object.hasOwn(PAGES, v);

/** The section an address's `?view=` names; null for the map. */
export function tabPageFrom(path: string): TabPage | null {
    const query = path.split('?')[1]?.split('#')[0] ?? '';
    const view = new URLSearchParams(query).get('view');
    return isPage(view) ? view : null;
}

/** The address of a section over a path that has no query of its own. */
export const withTabPage = (path: string, page: TabPage | null): string =>
    page ? `${path}?view=${page}` : path;
