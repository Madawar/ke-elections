<script setup lang="ts">
// "Kenya / Nairobi City / Westlands constituency": where a section's figures are for, with the
// places above it to press.
import { computed } from 'vue';
import { LEVEL_NAME } from '@/lib/map/announce';
import type { Unit, UnitIndex } from '@/lib/units';

const props = defineProps<{ index: UnitIndex; unit: Unit | null }>();
const emit = defineEmits<{ go: [unit: Unit | null] }>();

/** "Kenya", "Nairobi City", … down to the place above this one. */
const above = computed<{ name: string; unit: Unit | null }[]>(() => {
    const unit = props.unit;
    if (!unit) return [];
    return [
        { name: 'Kenya', unit: null },
        ...props.index
            .ancestors(unit.l, unit.c)
            .filter((a) => a.l !== 'province')
            .reverse()
            .map((a) => ({ name: a.n, unit: a })),
    ];
});
</script>

<template>
    <nav
        v-if="unit"
        aria-label="Up to a wider place"
        class="-mt-1 mb-1 flex flex-wrap items-center text-[15px]"
    >
        <template v-for="(a, i) in above" :key="a.name">
            <span v-if="i" class="px-1 text-muted-ink" aria-hidden="true"
                >/</span
            >
            <button
                type="button"
                class="min-h-11 pr-1 underline underline-offset-4"
                @click="emit('go', a.unit)"
            >
                {{ a.name }}
            </button>
        </template>
        <span class="px-1 text-muted-ink" aria-hidden="true">/</span>
        <span class="font-medium"
            >{{ unit.n }}
            <span class="text-muted-ink">{{
                unit.l !== 'province' ? LEVEL_NAME[unit.l] : ''
            }}</span></span
        >
    </nav>
</template>
