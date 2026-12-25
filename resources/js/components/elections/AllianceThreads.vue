<script setup lang="ts">
// The parties grouped as they stood at each election, left to right in time, with a line following
// every party from one grouping to the next. All parties are drawn alike; the one chosen is inked.
import { useElementSize } from '@vueuse/core';
import { computed, ref } from 'vue';
import { type Column, kinOf, layoutColumns } from '@/lib/alliances';
import type { Alliance } from '@/lib/elections';

const props = defineProps<{
    columns: readonly Column[];
    alliances: readonly Alliance[];
    party: string | null;
    nameOf: (party: string) => string;
}>();
const emit = defineEmits<{ pick: [party: string | null] }>();

const box = ref<HTMLElement | null>(null);
const { width: measured } = useElementSize(box, { width: 328, height: 0 });
const width = computed(() => Math.min(measured.value || 328, 560));
const NODE_WIDTH = 60;
const stride = computed(
    () => (width.value - NODE_WIDTH) / Math.max(1, props.columns.length - 1),
);
const plan = computed(() => layoutColumns(props.columns, props.alliances));
const kin = computed(() =>
    props.party ? kinOf(plan.value.threads, props.party) : null,
);
const inked = (party: string) => !kin.value || kin.value.has(party);
const curve = (column: number, y1: number, y2: number) => {
    const x1 = column * stride.value + NODE_WIDTH + 2;
    const x2 = (column + 1) * stride.value - 2;
    const m = (x1 + x2) / 2;
    return `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`;
};
</script>

<template>
    <div ref="box" data-chart="alliance-threads">
        <div class="relative h-7" :style="{ width: `${width}px` }">
            <p
                v-for="(c, i) in plan.columns"
                :key="c.key"
                class="absolute top-0 text-[15px] font-semibold tabular-nums"
                :style="{ left: `${i * stride}px` }"
            >
                {{ c.title }}
            </p>
        </div>
        <div
            class="relative border-t border-ink"
            :style="{ width: `${width}px`, height: `${plan.height + 8}px` }"
        >
            <svg
                class="absolute top-0 left-0"
                :width="width"
                :height="plan.height + 8"
                aria-hidden="true"
            >
                <path
                    v-for="t in plan.threads"
                    :key="`${t.column} ${t.from}`"
                    :d="curve(t.column, t.y1, t.y2)"
                    fill="none"
                    class="transition-[stroke-width] duration-200 motion-reduce:transition-none"
                    :class="
                        kin && inked(t.from) && inked(t.to)
                            ? 'stroke-ink'
                            : kin
                              ? 'stroke-hairline'
                              : 'stroke-muted-ink'
                    "
                    :stroke-width="
                        kin && inked(t.from) && inked(t.to) ? 3 : 1.5
                    "
                    :data-thread="`${t.from} ${t.to}`"
                />
            </svg>
            <template v-for="(c, i) in plan.columns" :key="c.key">
                <div
                    v-for="t in c.titles"
                    :key="t.text"
                    class="absolute"
                    :style="{
                        left: `${i * stride}px`,
                        top: `${t.y}px`,
                        width: `${NODE_WIDTH}px`,
                        height: `${t.height}px`,
                    }"
                    :data-group="`${c.key} ${t.text}`"
                >
                    <p
                        class="flex h-[34px] items-end pb-1 text-[11.5px] leading-[1.15]"
                        :class="t.alliance ? 'font-medium' : 'text-muted-ink'"
                        :style="{ width: `${NODE_WIDTH + 4}px` }"
                    >
                        {{ t.text }}
                    </p>
                    <span
                        v-if="t.alliance"
                        class="block rounded-[4px] bg-ground"
                        :style="{ height: `${t.height - 34}px` }"
                        aria-hidden="true"
                    />
                </div>
                <button
                    v-for="n in c.nodes"
                    :key="n.party"
                    type="button"
                    :data-node="`${c.key} ${n.party}`"
                    :aria-pressed="party === n.party"
                    :aria-label="`${nameOf(n.party)}, ${c.now ? 'now' : c.title}`"
                    class="absolute flex h-[30px] items-center rounded-[4px] px-1 text-[12px] font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ink"
                    :class="[
                        party === n.party ? 'bg-ink text-surface' : 'text-ink',
                        inked(n.party) ? '' : 'opacity-45',
                    ]"
                    :style="{
                        left: `${i * stride}px`,
                        top: `${n.y - 15}px`,
                        width: `${NODE_WIDTH}px`,
                    }"
                    @click="emit('pick', party === n.party ? null : n.party)"
                >
                    {{ n.party }}
                </button>
            </template>
        </div>
    </div>
</template>
