<script setup lang="ts">
// The key of a map drawn as circles: three real places at the size they are on the map right now
// (the most, the middle and the fewest), and which units the circles stand for.
import { computed } from 'vue';
import type { LegendSize } from '@/lib/legend';
import type { MapLevel } from '@/lib/map/levels';

const props = defineProps<{
    sizes: LegendSize[];
    /** How much wider the circles are at the map's zoom than their `radius`. */
    scale: number;
    /** What a circle's number counts: "registered voters". */
    what: string;
    /** The levels that can be chosen, and the one shown; empty when there is no choice. */
    levels?: readonly MapLevel[];
    level?: MapLevel;
}>();
const emit = defineEmits<{ level: [level: MapLevel] }>();

const LABEL: Record<MapLevel, string> = {
    county: 'Counties',
    constituency: 'Constituencies',
    ward: 'Wards',
};
/** Zoomed far in, the map's circles outgrow the key: it then shrinks them all alike. */
const LARGEST = 26;
const drawn = computed(() => {
    const most = Math.max(0, ...props.sizes.map((s) => s.radius));
    const scale = Math.min(props.scale, LARGEST / (most || 1));
    return props.sizes.map((s) => ({
        ...s,
        r: Math.max(1.5, s.radius * scale),
    }));
});
const width = computed(
    () => 2 * Math.ceil(Math.max(0, ...drawn.value.map((d) => d.r))) + 2,
);
</script>

<template>
    <div data-circle-key class="pb-1">
        <div
            v-if="levels?.length"
            role="radiogroup"
            aria-label="One circle for each of the"
            class="mb-2 flex rounded-md border border-hairline p-0.5"
        >
            <button
                v-for="l in levels"
                :key="l"
                type="button"
                role="radio"
                :aria-checked="l === level"
                :data-circle-level="l"
                class="min-h-10 flex-auto rounded-[4px] px-1 text-[13px]"
                :class="l === level ? 'bg-ink font-medium text-surface' : ''"
                @click="emit('level', l)"
            >
                {{ LABEL[l] }}
            </button>
        </div>
        <ul :aria-label="`Size: ${what}`">
            <li
                v-for="d in drawn"
                :key="d.name"
                class="flex items-center gap-2.5 py-0.5"
            >
                <svg
                    :width="width"
                    :height="2 * d.r + 2"
                    class="shrink-0"
                    aria-hidden="true"
                >
                    <circle
                        :cx="width / 2"
                        :cy="d.r + 1"
                        :r="d.r"
                        class="fill-muted-ink"
                    />
                </svg>
                <span class="min-w-0 flex-1 truncate">{{ d.name }}</span>
                <span class="tabular-nums">{{ d.value }}</span>
            </li>
        </ul>
    </div>
</template>
