<script setup lang="ts">
// The Numbers section: the register and the census as pictures, for whatever place the map is on.
// Pressing a place in a chart moves the whole section (and the map behind it) to that place.
import { computed } from 'vue';
import { LEVEL_NAME } from '@/lib/map/announce';
import type { MapLevel } from '@/lib/map/levels';
import type { ThemeName } from '@/lib/map/theme';
import { placeOf, stripFor } from '@/lib/numbers';
import { LEVEL_PLURAL } from '@/lib/places';
import {
    type MeasureKey,
    OUTSIDE_WARDS,
    type StatKey,
    type StatsData,
    fmt,
    formatMeasure,
    measureOf,
    measureSourceParts,
    voterGroups,
} from '@/lib/stats';
import type { Unit, UnitIndex } from '@/lib/units';
import PlaceTrail from '@/components/places/PlaceTrail.vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import CensusFigures from './CensusFigures.vue';
import CompareStrip from './CompareStrip.vue';
import HundredVoters from './HundredVoters.vue';
import RankedBars from './RankedBars.vue';

const props = defineProps<{
    index: UnitIndex;
    stats: StatsData;
    theme: ThemeName;
    /** The place on the map; null for all of Kenya. */
    unit: Unit | null;
}>();
const emit = defineEmits<{
    go: [unit: Unit | null];
    showOnMap: [stat: StatKey];
    share: [];
    /** "All sources": the list of every dataset. */
    sources: [];
}>();

const place = computed(() => placeOf(props.unit));
const name = computed(() => (place.value ? props.unit!.n : 'Kenya'));

const register = computed(() => props.stats.voters);
const voters = computed(() => measureOf(props.stats, 'voters', place.value));
const added = computed(() => measureOf(props.stats, 'added', place.value));
const growth = computed(() => measureOf(props.stats, 'growth', place.value));
const kenyaGrowth = computed(() => measureOf(props.stats, 'growth', null));
const year = (date: string | undefined) => date?.slice(0, 4) ?? '';
/** Then and now, as two bars from zero on the same scale. */
const thenAndNow = computed(() => {
    const now = voters.value;
    if (now === null || added.value === null || !register.value) return null;
    const then = now - added.value;
    const most = Math.max(now, then) || 1;
    return [
        {
            year: year(register.value.previous?.as_of),
            value: then,
            width: (then / most) * 100,
        },
        {
            year: year(register.value.as_of),
            value: now,
            width: (now / most) * 100,
        },
    ];
});
const headline = computed(() => {
    if (voters.value === null) return null;
    const base = `${name.value} has ${fmt(voters.value)} registered voters`;
    const a = added.value;
    if (a === null) return `${base}.`;
    const then = year(register.value?.previous?.as_of);
    return a === 0
        ? `${base}, the same as in ${then}.`
        : `${base}, ${fmt(Math.abs(a))} ${a > 0 ? 'more' : 'fewer'} than in ${then}.`;
});
/** "The number of voters went up by 11.4%. In all of Kenya it went up by 15.0%." */
const grew = (pct: number) =>
    pct === 0
        ? 'did not change'
        : `went ${pct > 0 ? 'up' : 'down'} by ${formatMeasure('growth', pct).replace(/^[+−-]/, '')}`;
const pace = computed(() => {
    if (growth.value === null || kenyaGrowth.value === null) return '';
    const own = `The number of voters ${grew(growth.value)}.`;
    return place.value
        ? `${own} In all of Kenya it ${grew(kenyaGrowth.value)}.`
        : own;
});
/** Why Kenya's figure here is a little under the one IEBC announces. */
const outside = computed(() => {
    const v = register.value;
    const o = v && !place.value ? OUTSIDE_WARDS[v.as_of] : undefined;
    return o && v
        ? `IEBC’s own total is ${fmt(v.kenya + o.diaspora + o.prisons)}. It also counts ${fmt(o.diaspora)} voters who live outside Kenya and ${fmt(o.prisons)} in prisons.`
        : '';
});
const groups = computed(() => voterGroups(props.stats, place.value));

const level = computed<MapLevel>(() => place.value?.level ?? 'county');
const COMPARED: MeasureKey[] = [
    'voters',
    'growth',
    'youth',
    'women',
    'population',
    'density',
];
const strips = computed(() =>
    COMPARED.flatMap((key) => stripFor(props.stats, key, place.value) ?? []),
);
const compareTitle = computed(() =>
    props.unit
        ? `${name.value} beside Kenya’s other ${LEVEL_PLURAL[level.value]}`
        : 'How the counties compare',
);
/** Both registers, and the census when a strip draws it. */
const compareSource = computed(() => [
    ...measureSourceParts(props.stats, 'growth'),
    ...(strips.value.some((s) => s.key === 'population')
        ? [
              ' Population: ',
              ...measureSourceParts(props.stats, 'population').slice(1),
          ]
        : []),
]);
</script>

<template>
    <div class="text-ink">
        <PlaceTrail :index="index" :unit="unit" @go="(u) => emit('go', u)" />

        <p v-if="!headline" class="py-6 text-[15px]">
            The figures have not loaded. Connect to the internet and open this
            page again; after that they work offline too.
        </p>

        <div v-else class="space-y-10">
            <section data-chart="register">
                <p
                    class="text-[25px] leading-[1.2] font-semibold text-balance"
                    style="font-variation-settings: 'wdth' 100"
                >
                    {{ headline }}
                </p>
                <dl v-if="thenAndNow" class="mt-4 space-y-1.5">
                    <div
                        v-for="(t, i) in thenAndNow"
                        :key="t.year"
                        class="grid grid-cols-[2.75rem_1fr] items-center"
                    >
                        <dt class="text-[14px] tabular-nums">{{ t.year }}</dt>
                        <dd class="relative m-0 h-7">
                            <span
                                class="absolute inset-y-0 left-0 rounded-r-[4px]"
                                :class="i ? 'bg-ink' : 'bg-hairline'"
                                :style="{ width: `${t.width}%` }"
                                aria-hidden="true"
                            />
                            <span
                                class="absolute inset-y-0 left-2.5 flex items-center text-[14px] font-medium tabular-nums"
                                :class="i ? 'text-surface' : 'text-ink'"
                                >{{ fmt(t.value) }}</span
                            >
                        </dd>
                    </div>
                </dl>
                <p v-if="pace" class="mt-3 text-[15px]">{{ pace }}</p>
                <p v-if="outside" class="mt-2 text-[13px] text-muted-ink">
                    {{ outside }}
                </p>
                <SourceNote
                    class="mt-2"
                    :parts="
                        measureSourceParts(
                            stats,
                            added === null ? 'voters' : 'added',
                        )
                    "
                >
                    <template v-if="register?.source_ref.includes('interim')">
                        The {{ year(register.as_of) }} register is not final:
                        more people can register before the 2027
                        election.</template
                    >
                </SourceNote>
                <button
                    v-if="groups"
                    type="button"
                    data-share-numbers
                    class="mt-3 min-h-11 rounded-md bg-ink px-4 text-[15px] font-medium text-surface"
                    @click="emit('share')"
                >
                    Share these numbers
                </button>
            </section>

            <HundredVoters
                v-if="groups"
                :name="name"
                :groups="groups"
                :theme="theme"
            />

            <RankedBars
                :index="index"
                :stats="stats"
                :place="place"
                @go="(u) => emit('go', u)"
                @show-on-map="(s) => emit('showOnMap', s)"
            />

            <section v-if="strips.length" data-chart="compare">
                <h2 class="text-[18px] leading-snug font-semibold">
                    {{ compareTitle }}
                </h2>
                <p class="mt-1 text-[14px] text-muted-ink">
                    Each small mark is one {{ LEVEL_NAME[level] }}. Slide your
                    finger along the marks to see which.
                </p>
                <div class="mt-4 flex flex-col gap-8">
                    <CompareStrip
                        v-for="s in strips"
                        :key="s.key"
                        :strip="s"
                        :level="level"
                        :index="index"
                    />
                </div>
                <SourceNote class="mt-4" :parts="compareSource" />
            </section>

            <CensusFigures
                :index="index"
                :stats="stats"
                :place="place"
                :name="name"
                @go="(u) => emit('go', u)"
            />
            <button
                type="button"
                data-open-sources
                class="min-h-11 self-start text-[14px] underline underline-offset-4"
                @click="emit('sources')"
            >
                All sources
            </button>
        </div>
    </div>
</template>
