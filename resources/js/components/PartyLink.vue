<script setup lang="ts">
// A party's name wherever it is printed, as a link to the party's page. Without the map page around
// it (or in a new tab) it is an ordinary link; independents are not a party and have no page.
import { computed, inject } from 'vue';
import { OPEN_PARTY, partyPath } from '@/lib/party';
import { INDEPENDENT } from '@/lib/seats';

const props = defineProps<{ abbrev: string | null }>();
const open = inject(OPEN_PARTY, null);
const linked = computed(() =>
    props.abbrev && props.abbrev !== INDEPENDENT ? props.abbrev : null,
);
function go(e: MouseEvent) {
    // A new tab or window is the browser's to open.
    if (!open || !linked.value || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    open(linked.value);
}
</script>

<template>
    <a
        v-if="linked"
        :href="partyPath(linked)"
        :data-party-link="linked"
        class="underline decoration-muted-ink underline-offset-4 hover:decoration-ink"
        @click="go"
        ><slot
    /></a>
    <span v-else><slot /></span>
</template>
