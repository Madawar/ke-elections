<script setup lang="ts">
// The units inside a place, longest bar first, by whichever figure is chosen. Pressing one moves
// the section to it. A share has Kenya's own as a dashed line to read the bars against.
import { computed, ref, watch } from 'vue';
import SelectField from '@/components/places/SelectField.vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import type { MapLevel } from '@/lib/map/levels';
import { type Place, barScale, insideOf } from '@/lib/numbers';
import { LEVEL_PLURAL } from '@/lib/places';
import {
    MEASURES,
    type MeasureKey,
    type StatKey,
    type StatsData,
    formatMeasure,
    isStatKey,
    measureOf,
    measureSourceParts,
    measuresAt,
    statAvailable,
} from '@/lib/stats';
import type { Unit, UnitIndex } from '@/lib/units';

const props = defineProps<{
    index: UnitIndex;
    stats: StatsData;
    place: Place;
}>();
const emit = defineEmits<{ go: [unit: Unit]; showOnMap: [stat: StatKey] }>();

const chosen = ref<MeasureKey>('voters');
const level = computed<MapLevel>(
    () => insideOf(props.index, props.stats, props.place, 'voters').level,
);
const measures = computed(() => measuresAt(props.stats, level.value));
/** The census has nothing for what is inside a county, so there the voters stand in for it. */
const measure = computed({
    get: () =>
        measures.value.includes(chosen.value) ? chosen.value : 'voters',
    set: (m) => (chosen.value = m),
});
const inside = computed(() =>
    insideOf(props.index, props.stats, props.place, measure.value),
);
const kenya = computed(() =>
    MEASURES[measure.value].kind === 'percent'
        ? measureOf(props.stats, measure.value, null)
        : null,
);
const scale = computed(() =>
    barScale(
        inside.value.rows.map((r) => r.value),
        kenya.value,
    ),
);

const FEW = 10;
const all = ref(false);
watch([() => props.place?.level, () => props.place?.code], () => {
    all.value = false;
});
const rows = computed(() => {
    const { rows } = inside.value;
    // One or two more are shown rather than hidden behind a button.
    return all.value || rows.length <= FEW + 2 ? rows : rows.slice(0, FEW);
});
const heading = computed(() => {
    const n = inside.value.rows.length;
    const what = LEVEL_PLURAL[inside.value.level];
    return `The ${n} ${what} of ${inside.value.parent?.n ?? 'Kenya'}`;
});
</script>

<template>
    <section v-if="inside.rows.length" data-chart="ranked">
        <h2 class="mb-3 text-[18px] leading-snug font-semibold">
            {{ heading }}
        </h2>
        <SelectField v-model="measure" label="Ranked by">
            <option v-for="m in measures" :key="m" :value="m">
                {{ MEASURES[m].label }}
            </option>
        </SelectField>
        <p
            v-if="kenya !== null"
            class="mt-3 flex items-center gap-2 text-[13px] text-muted-ink"
        >
            <span
                class="h-4 border-l-[1.5px] border-dashed border-ink"
                aria-hidden="true"
            />
            Kenya, {{ formatMeasure(measure, kenya) }}
        </p>
        <ol class="mt-2">
            <li v-for="r in rows" :key="r.unit.c">
                <button
                    type="button"
                    :data-bar="r.unit.c"
                    :aria-current="r.own ? 'true' : undefined"
                    class="-mx-2 grid min-h-11 w-[calc(100%+1rem)] grid-cols-[34%_1fr_auto] items-stretch gap-x-2.5 rounded-md px-2 text-left active:bg-ground"
                    @click="emit('go', r.unit)"
                >
                    <span
                        class="self-center text-[14px] leading-tight break-words"
                        :class="r.own ? 'font-semibold' : ''"
                        >{{ r.unit.n }}</span
                    >
                    <span class="relative" aria-hidden="true">
                        <span
                            class="absolute top-1/2 h-4 -translate-y-1/2"
                            :class="[
                                r.own ? 'bg-ink' : 'bg-muted-ink',
                                r.value < 0
                                    ? 'rounded-l-[4px]'
                                    : 'rounded-r-[4px]',
                            ]"
                            :style="{
                                left: `${scale.bar(r.value).left}%`,
                                width: `${scale.bar(r.value).width}%`,
                            }"
                        />
                        <span
                            v-if="scale.zero > 0"
                            class="absolute inset-y-0 w-px bg-hairline"
                            :style="{ left: `${scale.zero}%` }"
                        />
                        <span
                            v-if="kenya !== null"
                            class="absolute inset-y-0 border-l-[1.5px] border-dashed border-ink"
                            :style="{ left: `${scale.at(kenya)}%` }"
                        />
                    </span>
                    <span class="self-center text-[14px] tabular-nums">{{
                        formatMeasure(measure, r.value)
                    }}</span>
                </button>
            </li>
        </ol>
        <div class="flex flex-wrap gap-x-5">
            <button
                v-if="rows.length < inside.rows.length"
                type="button"
                data-show-all
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="all = true"
            >
                Show all {{ inside.rows.length }}
            </button>
            <button
                v-if="isStatKey(measure) && statAvailable(stats, measure)"
                type="button"
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="emit('showOnMap', measure as StatKey)"
            >
                Colour the map by this
            </button>
        </div>
        <SourceNote :parts="measureSourceParts(stats, measure)" />
    </section>
</template>
