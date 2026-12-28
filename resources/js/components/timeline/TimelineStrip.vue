<script setup lang="ts">
// The five years between two general elections as one small chart: a row for each kind of entry, a
// bar for each month, today marked. It is a way in, not the record: pressing a month or a year
// moves the list below to that time. The drawing is stretched sideways to the width it is given,
// so the words sit beside and under it in the page, and nothing in it is measured.
import { computed, ref } from 'vue';
import { roughDate } from '@/lib/alliances';
import {
    KINDS,
    KIND_LABEL,
    type Strip,
    type TimelineKind,
} from '@/lib/timeline';
import TimelineMark from './TimelineMark.vue';

const props = defineProps<{
    strip: Strip;
    /** The one kind the list is narrowed to; the other rows step back. */
    only: TimelineKind | null;
}>();
const emit = defineEmits<{ jump: [month: string] }>();

const LANE = 30;
const ROOM = 24;
const height = KINDS.length * LANE;
const n = computed(() => props.strip.months.length);
const pct = (months: number) => `${(months / n.value) * 100}%`;

const bars = computed(() =>
    KINDS.map((kind, row) => ({
        kind,
        base: (row + 1) * LANE - 1,
        marks: props.strip.counts[kind].flatMap((count, i) =>
            count
                ? [
                      {
                          i,
                          h: Math.max(
                              4,
                              Math.round(
                                  (count / (props.strip.max || 1)) * ROOM,
                              ),
                          ),
                      },
                  ]
                : [],
        ),
    })),
);

/** The month under a point of the drawing. */
function monthAt(e: MouseEvent): string {
    const box = (e.currentTarget as Element).getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / (box.width || 1)) * n.value);
    return props.strip.months[Math.min(n.value - 1, Math.max(0, i))];
}
const over = ref<string | null>(null);
const said = computed(() => {
    const month = over.value;
    if (!month)
        return 'Each bar is one month. A taller bar means more happened in it. Press the chart or a year to go to that time.';
    const i = props.strip.months.indexOf(month);
    const counts = KINDS.filter((k) => props.strip.counts[k][i] > 0).map(
        (k) => `${props.strip.counts[k][i]} under ${KIND_LABEL[k]}`,
    );
    return `${roughDate(month)}: ${counts.length ? counts.join(', ') : 'nothing on record'}.`;
});
const summary = computed(
    () =>
        `Entries in each month from ${roughDate(props.strip.months[0])} to ${roughDate(props.strip.months[n.value - 1])}, in ${KINDS.length} rows: ${KINDS.map((k) => `${KIND_LABEL[k]}, ${props.strip.counts[k].reduce((a, b) => a + b, 0)}`).join('; ')}. The list below has every entry.`,
);
</script>

<template>
    <figure data-chart="timeline-strip" class="m-0">
        <div class="grid grid-cols-[5.25rem_minmax(0,1fr)] gap-x-2">
            <div />
            <div class="relative h-5 text-[12px]">
                <span
                    class="absolute bottom-0 -translate-x-1/2 font-medium whitespace-nowrap"
                    :style="{ left: pct(strip.today) }"
                    data-today
                    >Today</span
                >
            </div>

            <ul class="m-0 list-none p-0" aria-hidden="true">
                <li
                    v-for="kind in KINDS"
                    :key="kind"
                    class="flex items-end gap-1.5 pb-px text-[12px] leading-none transition-opacity"
                    :class="only && only !== kind ? 'opacity-35' : ''"
                    :style="{ height: `${LANE}px` }"
                >
                    <TimelineMark :kind="kind" class="mb-px" />{{
                        KIND_LABEL[kind]
                    }}
                </li>
            </ul>
            <svg
                :viewBox="`0 0 ${n} ${height}`"
                :height="height"
                width="100%"
                preserveAspectRatio="none"
                role="img"
                :aria-label="summary"
                class="block cursor-pointer touch-manipulation overflow-visible"
                data-strip
                @click="emit('jump', monthAt($event))"
                @mousemove="over = monthAt($event)"
                @mouseleave="over = null"
            >
                <line
                    v-for="y in strip.years"
                    :key="y.label"
                    :x1="y.at"
                    :x2="y.at"
                    y1="0"
                    :y2="height"
                    class="stroke-hairline"
                    vector-effect="non-scaling-stroke"
                />
                <g
                    v-for="lane in bars"
                    :key="lane.kind"
                    :data-lane="lane.kind"
                    class="transition-opacity"
                    :class="only && only !== lane.kind ? 'opacity-25' : ''"
                >
                    <line
                        x1="0"
                        :x2="n"
                        :y1="lane.base + 0.5"
                        :y2="lane.base + 0.5"
                        class="stroke-hairline"
                        vector-effect="non-scaling-stroke"
                    />
                    <rect
                        v-for="m in lane.marks"
                        :key="m.i"
                        :x="m.i + 0.16"
                        :y="lane.base - m.h"
                        width="0.68"
                        :height="m.h"
                        class="fill-ink"
                    />
                </g>
                <line
                    :x1="strip.today"
                    :x2="strip.today"
                    y1="-2"
                    :y2="height"
                    class="stroke-ink"
                    stroke-width="1.5"
                    vector-effect="non-scaling-stroke"
                />
            </svg>

            <div />
            <div class="relative h-11">
                <button
                    v-for="y in strip.years"
                    :key="y.label"
                    type="button"
                    :data-year="y.label"
                    class="absolute top-0 h-11 border-l border-hairline pl-1 text-left text-[12px] underline decoration-muted-ink underline-offset-2"
                    :style="{
                        left: pct(y.at),
                        width: pct(Math.min(12, n - y.at)),
                    }"
                    @click="
                        emit('jump', strip.months[Math.min(n - 1, y.at + 11)])
                    "
                >
                    {{ y.label }}
                </button>
            </div>
        </div>
        <figcaption
            class="min-h-[2.6em] text-[12px] text-muted-ink"
            aria-live="polite"
        >
            {{ said }}
        </figcaption>
    </figure>
</template>
