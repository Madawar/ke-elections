<script setup lang="ts">
// The 2019 census for a county or for Kenya, drawn to be felt: who shares a square kilometre, and
// who shares a home. One dot is one person.
import { computed } from 'vue';
import { formatAsOf } from '@/lib/export/format';
import { type Place, dotPath, kenyaCensus } from '@/lib/numbers';
import {
    CENSUS_SOURCE,
    type StatsData,
    fmt,
    formatMeasure,
    statValues,
} from '@/lib/stats';
import type { Unit, UnitIndex } from '@/lib/units';
import PersonGlyph from './PersonGlyph.vue';

const props = defineProps<{
    index: UnitIndex;
    stats: StatsData;
    place: Place;
    name: string;
}>();
defineEmits<{ go: [unit: Unit] }>();

const kenya = computed(() => kenyaCensus(props.stats));
const county = computed(() =>
    props.place?.level === 'county'
        ? (props.stats.census?.counties[String(props.place.code)] ?? null)
        : null,
);
const nameOf = (code: number) => props.index.get('county', code)?.n ?? '';
const ends = (key: 'density' | 'household') => {
    const sorted = [...statValues(props.stats, key, 'county')].sort(
        (a, b) => a[1] - b[1] || a[0] - b[0],
    );
    return { low: sorted[0], high: sorted[sorted.length - 1] };
};
/** The county beside Kenya; for Kenya, its emptiest and its most crowded county around it. */
const squares = computed(() => {
    if (!kenya.value) return [];
    const all = { name: 'Kenya', people: kenya.value.density };
    if (county.value)
        return [
            { name: props.name, people: county.value.density_per_sq_km },
            all,
        ];
    const { low, high } = ends('density');
    return [
        { name: nameOf(low[0]), people: low[1] },
        all,
        { name: nameOf(high[0]), people: high[1] },
    ];
});
const homes = computed(() => {
    if (!kenya.value) return [];
    const all = { name: 'Kenya', people: kenya.value.household };
    if (county.value)
        return [
            { name: props.name, people: county.value.average_household_size },
            all,
        ];
    const { low, high } = ends('household');
    return [
        { name: nameOf(low[0]), people: low[1] },
        all,
        { name: nameOf(high[0]), people: high[1] },
    ];
});
/** 2.9 people: two whole ones and nine tenths of another. */
const parts = (people: number) =>
    Array.from({ length: Math.ceil(people - 0.05) }, (_, i) =>
        Math.min(1, people - i),
    );
const night = computed(() =>
    formatAsOf(props.stats.census?.census_date ?? null),
);
/** The county of a constituency or a ward, whose own figures KNBS does not publish. */
const parentCounty = computed(() =>
    props.place && props.place.level !== 'county'
        ? (props.index
              .ancestors(props.place.level, props.place.code)
              .find((a) => a.l === 'county') ?? null)
        : null,
);
</script>

<template>
    <section v-if="kenya" data-chart="census">
        <template v-if="parentCounty">
            <h2 class="text-[18px] leading-snug font-semibold">
                The 2019 census
            </h2>
            <p class="mt-1 text-[15px]">
                KNBS publishes the census by county, so {{ name }} has no census
                figures of its own.
            </p>
            <button
                type="button"
                class="min-h-11 text-[15px] underline underline-offset-4"
                @click="$emit('go', parentCounty)"
            >
                See the census for {{ parentCounty.n }}
            </button>
        </template>
        <template v-else>
            <h2 class="text-[18px] leading-snug font-semibold">
                One square kilometre of {{ name }}
            </h2>
            <p class="mt-1 text-[15px]">
                <template v-if="county"
                    >{{ fmt(county.population) }} people were counted in
                    {{ name }} at the 2019 census:
                    {{ fmt(county.female) }} female, {{ fmt(county.male) }} male
                    and {{ fmt(county.intersex) }} intersex.</template
                >
                <template v-else
                    >{{ fmt(kenya.population) }} people were counted at the 2019
                    census. Each dot is one of them.</template
                >
            </p>
            <div class="mt-4 flex gap-3">
                <figure
                    v-for="s in squares"
                    :key="s.name"
                    class="m-0 min-w-0 flex-1"
                    data-square
                >
                    <svg
                        viewBox="0 0 100 100"
                        class="block w-full max-w-[180px] border border-hairline bg-ground text-ink"
                        role="img"
                        :aria-label="`${s.name}: ${fmt(s.people)} people in one square kilometre`"
                    >
                        <path
                            :d="dotPath(s.people)"
                            stroke="currentColor"
                            :stroke-width="s.people > 1500 ? 0.8 : 1.6"
                            stroke-linecap="round"
                        />
                    </svg>
                    <figcaption class="mt-1.5 text-[13px] leading-tight">
                        <span class="block text-[17px] font-semibold">{{
                            fmt(s.people)
                        }}</span>
                        <span class="block text-muted-ink">{{ s.name }}</span>
                    </figcaption>
                </figure>
            </div>
            <p class="mt-2 text-[13px] text-muted-ink">
                One dot is one person. The dots are spread evenly; they do not
                show where people live.
            </p>

            <h2 class="mt-8 text-[18px] leading-snug font-semibold">
                The average home
            </h2>
            <ul class="mt-3 space-y-3">
                <li
                    v-for="h in homes"
                    :key="h.name"
                    class="grid grid-cols-[34%_1fr_auto] items-center gap-x-2.5"
                >
                    <span class="text-[14px] leading-tight">{{ h.name }}</span>
                    <span class="flex gap-1" aria-hidden="true">
                        <PersonGlyph
                            v-for="(part, i) in parts(h.people)"
                            :key="i"
                            :part="part"
                            class="w-[18px]"
                        />
                    </span>
                    <span class="text-[14px] tabular-nums"
                        >{{ formatMeasure('household', h.people) }} people</span
                    >
                </li>
            </ul>
            <p class="mt-3 text-[12px] text-muted-ink">
                Source: {{ CENSUS_SOURCE }}, census night {{ night }}. Kenya’s
                people per square kilometre and per home are worked out from the
                county figures.
            </p>
        </template>
    </section>
</template>
