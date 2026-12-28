<script setup lang="ts">
// The small shape that says which kind an entry is. A shape and not a colour: colours here already
// stand for parties and for seats, and a ruling is neither.
import type { TimelineKind } from '@/lib/timeline';

defineProps<{ kind: TimelineKind }>();
</script>

<template>
    <svg
        viewBox="0 0 10 10"
        class="inline-block size-[0.65em] shrink-0 fill-current"
        aria-hidden="true"
        :data-mark="kind"
    >
        <path v-if="kind === 'ruling'" d="M5 0 10 5 5 10 0 5Z" />
        <circle v-else-if="kind === 'seat'" cx="5" cy="5" r="4.6" />
        <rect
            v-else-if="kind === 'party'"
            x="0.7"
            y="0.7"
            width="8.6"
            height="8.6"
        />
        <path v-else d="M5 0.6 10 9.4H0Z" />
    </svg>
</template>
