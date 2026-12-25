<script setup lang="ts">
// The app's sections: a bar along the bottom of a phone, a row at the top of the side panel on a
// wide screen. Pressing the section you are in goes back to its top.
import { TABS, TAB_LABEL, type Tab } from '@/lib/tabs';

defineProps<{ tab: Tab; wide?: boolean }>();
defineEmits<{ select: [tab: Tab] }>();

const ICON: Record<Tab, string> = {
    map: 'M7.5 4 2.5 6v10.5l5-2 5 2 5-2V4l-5 2-5-2ZM7.5 4v10.5M12.5 6v10.5',
    places: 'M3 5h14M3 10h14M3 15h9',
    // A ballot going into its box.
    elections: 'M3 10.5h2.5m9 0H17v6.5H3v-6.5M6 13h8M7 10.5V3h6v7.5M8.7 6.4l1 1 1.7-2',
    numbers: 'M4.5 16.5v-5M10 16.5v-13M15.5 16.5v-8.5',
    handbook:
        'M10 5.5C8.5 4.3 6 3.8 3 4v11.5c3-.2 5.5.3 7 1.5 1.5-1.2 4-1.7 7-1.5V4c-3-.2-5.5.3-7 1.5ZM10 5.5V17',
};
</script>

<template>
    <nav
        aria-label="Sections"
        data-tab-bar
        :class="
            wide
                ? '-mx-4 mb-3 flex border-b border-hairline px-2'
                : 'flex border-t border-hairline bg-surface pb-[env(safe-area-inset-bottom)] text-ink'
        "
    >
        <button
            v-for="t in TABS"
            :key="t"
            type="button"
            :data-tab="t"
            :aria-current="tab === t ? 'page' : undefined"
            class="relative flex flex-1 items-center justify-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
            :class="[
                wide
                    ? 'min-h-11 text-[14px]'
                    : 'h-14 min-w-0 flex-col gap-0.5 text-[12px]',
                tab === t ? 'font-semibold text-ink' : 'text-muted-ink',
            ]"
            @click="$emit('select', t)"
        >
            <span
                v-if="tab === t"
                class="absolute h-[3px] bg-ink"
                :class="wide ? 'inset-x-2 -bottom-px' : 'inset-x-5 -top-px'"
                aria-hidden="true"
            />
            <svg
                v-if="!wide"
                viewBox="0 0 20 20"
                class="size-5"
                aria-hidden="true"
            >
                <path
                    :d="ICON[t]"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                />
            </svg>
            {{ TAB_LABEL[t] }}
        </button>
    </nav>
</template>
