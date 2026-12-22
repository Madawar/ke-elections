<script setup lang="ts">
// Shown while the browser reports no connection. The service worker keeps serving the precached
// boundaries and the last holder data it saw, so the app still works; this says so plainly, then
// gets out of the way: a handbook read offline should not carry a banner on every page.
import { useOnline } from '@vueuse/core';
import { onBeforeUnmount, ref, watch } from 'vue';

const SHOWN_FOR_MS = 6000;
const online = useOnline();
const shown = ref(false);
let timer = 0;
watch(
    online,
    (on) => {
        window.clearTimeout(timer);
        shown.value = !on;
        if (!on)
            timer = window.setTimeout(
                () => (shown.value = false),
                SHOWN_FOR_MS,
            );
    },
    { immediate: true },
);
onBeforeUnmount(() => window.clearTimeout(timer));
</script>

<template>
    <div role="status" aria-live="polite">
        <p
            v-if="shown"
            class="pointer-events-none fixed inset-x-3 top-16 z-40 rounded-md bg-ink px-3 py-2 font-display text-[14px] text-surface md:right-auto md:left-[400px] md:max-w-md"
            style="font-variation-settings: 'wdth' 92"
        >
            You're offline: showing saved map data
        </p>
    </div>
</template>
