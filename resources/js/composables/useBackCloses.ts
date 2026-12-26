// The phone's back gesture closes what is open on top of the page (a picker, the table) before it
// leaves the page. Browsers offer that as CloseWatcher; without it nothing changes: Back does what
// it did, and Escape and the Close button still work.
import { type Ref, onScopeDispose, watch } from 'vue';

interface Watcher {
    onclose: (() => void) | null;
    destroy(): void;
}
type WatcherClass = new () => Watcher;

export function useBackCloses(open: Ref<boolean>) {
    let watcher: Watcher | null = null;
    const stop = () => {
        const w = watcher;
        watcher = null;
        w?.destroy();
    };
    watch(
        open,
        (on) => {
            if (!on) return stop();
            const CloseWatcher = (globalThis as { CloseWatcher?: WatcherClass })
                .CloseWatcher;
            if (!CloseWatcher || watcher) return;
            try {
                watcher = new CloseWatcher();
                watcher.onclose = () => {
                    watcher = null;
                    open.value = false;
                };
            } catch {
                // Not allowed here: Back keeps its usual meaning.
            }
        },
        { immediate: true },
    );
    onScopeDispose(stop);
}
