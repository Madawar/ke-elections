<script setup lang="ts">
// One figure for every county, constituency or ward in Kenya, each a mark on the same line, with
// this place picked out. Run a finger (or the pointer) along it to read any mark.
import { computed, ref } from 'vue';
import { type Strip, nearestPoint, ordinal } from '@/lib/numbers';
import { LEVEL_PLURAL } from '@/lib/places';
import type { MapLevel } from '@/lib/map/levels';
import { MEASURES, formatMeasure } from '@/lib/stats';
import type { UnitIndex } from '@/lib/units';

const props = defineProps<{
    strip: Strip;
    level: MapLevel;
    index: UnitIndex;
}>();

const nameOf = (code: number) => props.index.get(props.level, code)?.n ?? '';
const format = (v: number) => formatMeasure(props.strip.key, v);
const lowest = computed(() => props.strip.points[0]);
const highest = computed(
    () => props.strip.points[props.strip.points.length - 1],
);

const track = ref<HTMLElement | null>(null);
const read = ref<Strip['points'][number] | null>(null);
function onMove(e: PointerEvent) {
    const box = track.value?.getBoundingClientRect();
    if (!box?.width) return;
    read.value = nearestPoint(
        props.strip,
        ((e.clientX - box.left) / box.width) * 100,
    );
}
/** Arrow keys step from mark to mark. */
function onKey(e: KeyboardEvent) {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const { points, own } = props.strip;
    const at = read.value
        ? points.indexOf(read.value)
        : own
          ? points.findIndex((p) => p.value === own.value)
          : 0;
    read.value = points[Math.min(points.length - 1, Math.max(0, at + by))];
}
const standing = computed(() => {
    const { own } = props.strip;
    return own
        ? `${ordinal(own.rank)} of ${own.of.toLocaleString('en-GB')} ${LEVEL_PLURAL[props.level]}`
        : '';
});
</script>

<template>
    <figure class="m-0" :data-strip="strip.key">
        <figcaption class="flex items-baseline justify-between gap-3">
            <span class="text-[15px] font-medium">{{
                MEASURES[strip.key].label
            }}</span>
            <span
                class="min-w-0 truncate text-right text-[14px] tabular-nums"
                aria-live="polite"
            >
                <template v-if="read"
                    >{{ nameOf(read.code) }}, {{ format(read.value) }}</template
                >
                <template v-else-if="strip.own"
                    ><strong class="font-semibold">{{
                        format(strip.own.value)
                    }}</strong
                    ><span class="text-muted-ink"
                        >, {{ standing }}</span
                    ></template
                >
            </span>
        </figcaption>
        <div
            ref="track"
            class="relative mt-1 h-11 cursor-crosshair focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            style="touch-action: pan-y"
            role="slider"
            tabindex="0"
            :aria-label="`${MEASURES[strip.key].label}, every one of Kenya's ${LEVEL_PLURAL[level]}`"
            aria-valuemin="1"
            :aria-valuemax="strip.points.length"
            :aria-valuenow="
                read
                    ? strip.points.indexOf(read) + 1
                    : strip.own
                      ? strip.own.of - strip.own.rank + 1
                      : 1
            "
            :aria-valuetext="
                read
                    ? `${nameOf(read.code)}, ${format(read.value)}`
                    : strip.own
                      ? `${format(strip.own.value)}, ${standing}`
                      : `From ${format(lowest.value)} to ${format(highest.value)}`
            "
            @pointerdown="onMove"
            @pointermove="onMove"
            @pointerleave="read = null"
            @pointercancel="read = null"
            @blur="read = null"
            @keydown="onKey"
        >
            <svg
                viewBox="0 0 100 44"
                preserveAspectRatio="none"
                class="absolute inset-0 size-full overflow-visible"
                aria-hidden="true"
            >
                <path
                    :d="
                        strip.points
                            .map((p) => `M${p.at.toFixed(2)} 13V31`)
                            .join('')
                    "
                    class="stroke-muted-ink"
                    :stroke-width="strip.points.length > 400 ? 1 : 1.5"
                    :stroke-opacity="strip.points.length > 400 ? 0.28 : 0.5"
                    vector-effect="non-scaling-stroke"
                />
            </svg>
            <span
                v-if="strip.reference"
                class="absolute inset-y-1.5 -translate-x-1/2 border-l-[1.5px] border-dashed border-ink"
                :style="{ left: `${strip.reference.at}%` }"
                aria-hidden="true"
            />
            <span
                v-if="strip.own"
                class="absolute inset-y-0.5 w-[5px] -translate-x-1/2 rounded-[2px] bg-ink ring-2 ring-surface"
                :style="{ left: `${strip.own.at}%` }"
                aria-hidden="true"
            />
            <span
                v-if="read"
                class="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-ink"
                :style="{ left: `${read.at}%` }"
                aria-hidden="true"
            />
        </div>
        <div
            class="flex justify-between gap-4 text-[12px] leading-tight text-muted-ink"
        >
            <span
                >{{ nameOf(lowest.code) }}<br />{{ format(lowest.value) }}</span
            >
            <span v-if="strip.reference" class="text-center"
                >{{ strip.reference.label }}<br />{{
                    format(strip.reference.value)
                }}</span
            >
            <span class="text-right"
                >{{ nameOf(highest.code) }}<br />{{
                    format(highest.value)
                }}</span
            >
        </div>
    </figure>
</template>
