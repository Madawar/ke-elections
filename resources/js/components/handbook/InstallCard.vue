<script setup lang="ts">
// Keeping the app on the phone: the install button where the browser has one, the steps where it
// does not (iPhone), and whether everything is saved for a day with no signal.
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { isAppleTouch, isStandalone, useInstall } from '@/lib/pwa/install';
import { savedForOffline } from '@/lib/pwa/warmPages';

const { offered, installed, install } = useInstall();
const standalone = ref(isStandalone());
const apple = isAppleTouch();

// Saving goes on in the background after a first visit: look again until it is done.
const saved = ref(false);
let timer = 0;
let tries = 0;
async function check() {
    saved.value = await savedForOffline().catch(() => false);
    if (!saved.value && ++tries < 20) timer = window.setTimeout(check, 1500);
}
onMounted(check);
onBeforeUnmount(() => window.clearTimeout(timer));
</script>

<template>
    <section
        v-if="saved || offered || installed || (apple && !standalone)"
        data-install
        class="border-l-4 border-ink pl-3 text-[15px]"
    >
        <template v-if="installed && !standalone">
            <p class="font-medium">The app is on your home screen.</p>
        </template>
        <template v-else-if="!standalone && offered">
            <p class="font-medium">Keep this in your pocket</p>
            <p>It opens from your home screen, with or without a signal.</p>
            <button
                type="button"
                class="mt-2 min-h-11 rounded-md bg-ink px-4 text-[15px] font-medium text-surface"
                @click="install"
            >
                Install the app
            </button>
        </template>
        <template v-else-if="!standalone && apple">
            <p class="font-medium">Keep this in your pocket</p>
            <p>
                In Safari, press the Share button, then “Add to Home Screen”. It
                then opens like any app, with or without a signal.
            </p>
        </template>
        <p
            v-if="saved"
            class="text-muted-ink"
            :class="standalone ? '' : 'mt-1'"
        >
            Saved on this device: the map, every place, its leaders and figures,
            and this handbook work with no connection.
        </p>
    </section>
</template>
