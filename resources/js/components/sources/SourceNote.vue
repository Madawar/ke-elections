<script setup lang="ts">
// The line under a figure that says where it comes from, with the document itself a press away.
// Anything more to say about the figure goes in the slot, after the source.
import type { Part } from '@/lib/sources';

defineProps<{ parts: readonly Part[] }>();
</script>

<template>
    <p class="text-[12px] text-muted-ink">
        <template v-for="(p, i) in parts" :key="i"
            ><a
                v-if="typeof p !== 'string'"
                :href="p.url"
                target="_blank"
                rel="noopener"
                class="underline underline-offset-2"
                >{{ p.text }}</a
            ><template v-else>{{ p }}</template></template
        ><slot />
    </p>
</template>
