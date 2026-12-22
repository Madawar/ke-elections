<script setup lang="ts">
// One person: a head and shoulders. `part` draws only that much of them, from the left.
import { useId } from 'vue';
import { PERSON_PATH } from '@/lib/numbers';

defineProps<{ part?: number }>();
const id = useId();
</script>

<template>
    <svg viewBox="0 0 16 20" aria-hidden="true">
        <defs v-if="part !== undefined && part < 1">
            <clipPath :id="id">
                <rect x="0" y="0" :width="16 * part" height="20" />
            </clipPath>
        </defs>
        <path
            v-if="part !== undefined && part < 1"
            class="fill-hairline"
            :d="PERSON_PATH"
        />
        <path
            :clip-path="
                part !== undefined && part < 1 ? `url(#${id})` : undefined
            "
            fill="currentColor"
            :d="PERSON_PATH"
        />
    </svg>
</template>
