// The first visit loads before the service worker controls the page, so the network-first
// "pages" route never sees that HTML. Saving it (and the home page, the offline fallback for
// pages never opened) once the worker is ready lets the next visit open offline.
//
// Only the signed-out version of a page is ever saved: pages carry the signed-in user in their
// Inertia props, so they are fetched without cookies and stored only when the server marks the
// response public (PUBLIC_PAGE_HEADER, sent to guests by the MarkPublicPage middleware).

/** Must match the runtime cache name for navigations in vite.config.ts. */
export const PAGES_CACHE = 'pages';

/** Must match App\Http\Middleware\MarkPublicPage and the cacheWillUpdate check in vite.config.ts. */
export const PUBLIC_PAGE_HEADER = 'X-Public-Page';

/** The public map pages; mirrors the "pages" route pattern in vite.config.ts. */
export const MAP_PAGE =
    /^\/((county|constituency|ward)\/\d+|party\/[a-z0-9]+(-[a-z0-9]+)*)?$/i;

type PageCache = Pick<Cache, 'match' | 'put'>;
type Fetcher = (request: Request) => Promise<Response>;

export async function warmPages(
    cache: PageCache,
    path: string,
    fetcher: Fetcher = (r) => fetch(r),
): Promise<void> {
    for (const url of new Set(['/', path])) {
        if (!MAP_PAGE.test(url)) continue;
        try {
            if (await cache.match(url)) continue;
            const response = await fetcher(
                new Request(url, { credentials: 'omit' }),
            );
            if (response.ok && response.headers.get(PUBLIC_PAGE_HEADER) === '1')
                await cache.put(url, response);
        } catch {
            // Offline: nothing to save.
        }
    }
}

/**
 * The figures and office holders, by the runtime cache that serves them (vite.config.ts). A first
 * visit fetches them before the worker is in charge, so without this the app would open offline
 * with a map and nothing to say about it.
 */
export const DATA_FILES: readonly { cache: string; url: string }[] = [
    { cache: 'seats', url: '/data/seats.json' },
    { cache: 'stats', url: '/data/stats.json' },
    { cache: 'elections', url: '/data/elections.json' },
    { cache: 'nominations', url: '/data/nominations.json' },
    { cache: 'parties', url: '/data/parties.json' },
];

export async function warmData(
    open: (cacheName: string) => Promise<PageCache>,
    fetcher: Fetcher = (r) => fetch(r),
): Promise<void> {
    await Promise.all(
        DATA_FILES.map(async ({ cache: name, url }) => {
            try {
                const cache = await open(name);
                if (await cache.match(url)) return;
                const response = await fetcher(
                    new Request(url, { credentials: 'omit' }),
                );
                if (response.ok) await cache.put(url, response);
            } catch {
                // Offline, or no room: the next visit tries again.
            }
        }),
    );
}

/** Everything the app needs to open with no connection is on this device. */
export async function savedForOffline(
    storage: Pick<CacheStorage, 'match'> | undefined = globalThis.caches,
): Promise<boolean> {
    if (!storage || !navigator.serviceWorker?.controller) return false;
    const saved = await Promise.all([
        storage.match('/', { cacheName: PAGES_CACHE }),
        ...DATA_FILES.map(({ cache, url }) =>
            storage.match(url, { cacheName: cache }),
        ),
    ]);
    return saved.every(Boolean);
}
