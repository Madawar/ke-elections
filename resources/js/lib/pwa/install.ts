// Installing the app. Chrome and Edge offer it with an event that can only be used once, and that
// may come before any page component exists, so it is caught as the app starts and kept here.
// Safari on an iPhone has no such event: there the person adds it from the Share menu.
import { readonly, ref } from 'vue';

interface InstallPrompt extends Event {
    prompt(): Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const offered = ref<InstallPrompt | null>(null);
const installed = ref(false);
let listening = false;

/** Opened from the home screen, not in a browser tab. */
export const isStandalone = (): boolean =>
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { standalone?: boolean }).standalone === true;

/** An iPhone or iPad (which calls itself a Mac, but has a touch screen). */
export const isAppleTouch = ({
    userAgent,
    maxTouchPoints,
}: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean =>
    /iPhone|iPad|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

export function listenForInstall(target: EventTarget = window): void {
    if (listening) return;
    listening = true;
    target.addEventListener('beforeinstallprompt', (e) => {
        // Kept for the Handbook's own button instead of the browser's banner.
        e.preventDefault();
        offered.value = e as InstallPrompt;
    });
    target.addEventListener('appinstalled', () => {
        offered.value = null;
        installed.value = true;
    });
}

/** Ask the browser to install. The event works once, so a "not now" waits for the next offer. */
async function install(): Promise<void> {
    const event = offered.value;
    if (!event) return;
    offered.value = null;
    await event.prompt();
    if ((await event.userChoice).outcome === 'accepted') installed.value = true;
}

export const useInstall = () => ({
    offered: readonly(offered),
    installed: readonly(installed),
    install,
});
