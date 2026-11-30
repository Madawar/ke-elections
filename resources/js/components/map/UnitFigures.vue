<script setup lang="ts">
// "<unit> in numbers": registered voters for any unit (a ward's own, or its wards added up), and
// the census for a county (KNBS publishes no census table for constituencies or wards). Every
// figure is shown with its source and date.
import { computed } from 'vue';
import { formatAsOf } from '@/lib/export/format';
import { STAT_SOURCE, type StatsData, fmt, unitFigures } from '@/lib/stats';
import type { Unit } from '@/lib/units';

const props = defineProps<{ unit: Unit; stats: StatsData }>();

const figures = computed(() =>
    props.unit.l === 'province'
        ? null
        : unitFigures(props.stats, props.unit.l, props.unit.c),
);
const voters = computed(() => figures.value?.voters ?? null);
const census = computed(() => figures.value?.census ?? null);
const votersNote = computed(() => {
    const v = props.stats.voters;
    if (!v) return '';
    const summed =
        props.unit.l === 'ward' ? '' : ' The total adds up its wards.';
    return `Source: ${STAT_SOURCE.voters}, as of ${formatAsOf(v.as_of)}.${summed}`;
});
const censusNote = computed(() =>
    props.stats.census
        ? `Source: ${STAT_SOURCE.population}, census night ${formatAsOf(props.stats.census.census_date)}. Households leave out people in institutions, hotels and travelling.`
        : '',
);
const decimal = (n: number) =>
    n.toLocaleString('en-GB', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    });
</script>

<template>
    <section v-if="voters !== null || census" data-unit-figures>
        <h3 class="mb-1 text-[15px] font-semibold">{{ unit.n }} in numbers</h3>
        <dl
            v-if="voters !== null"
            class="grid grid-cols-[1fr_auto] gap-x-3 text-[14px]"
        >
            <dt class="py-0.5">Registered voters, 2022</dt>
            <dd data-figure="voters" class="py-0.5 text-right tabular-nums">
                {{ fmt(voters) }}
            </dd>
        </dl>
        <p v-if="voters !== null" class="mb-2 text-[12px] text-muted-ink">
            {{ votersNote }}
        </p>
        <template v-if="census">
            <dl class="grid grid-cols-[1fr_auto] gap-x-3 text-[14px]">
                <dt class="py-0.5">Population, 2019 census</dt>
                <dd
                    data-figure="population"
                    class="py-0.5 text-right tabular-nums"
                >
                    {{ fmt(census.population) }}
                </dd>
                <dt class="py-0.5 pl-3 text-muted-ink">Male</dt>
                <dd class="py-0.5 text-right text-muted-ink tabular-nums">
                    {{ fmt(census.male) }}
                </dd>
                <dt class="py-0.5 pl-3 text-muted-ink">Female</dt>
                <dd class="py-0.5 text-right text-muted-ink tabular-nums">
                    {{ fmt(census.female) }}
                </dd>
                <dt class="py-0.5 pl-3 text-muted-ink">Intersex</dt>
                <dd class="py-0.5 text-right text-muted-ink tabular-nums">
                    {{ fmt(census.intersex) }}
                </dd>
                <dt class="py-0.5">Households</dt>
                <dd class="py-0.5 text-right tabular-nums">
                    {{ fmt(census.households) }}
                </dd>
                <dt class="py-0.5">Average household size</dt>
                <dd class="py-0.5 text-right tabular-nums">
                    {{ decimal(census.average_household_size) }}
                </dd>
                <dt class="py-0.5">Land area</dt>
                <dd class="py-0.5 text-right tabular-nums">
                    {{ decimal(census.land_area_sq_km) }} sq km
                </dd>
                <dt class="py-0.5">People per sq km</dt>
                <dd class="py-0.5 text-right tabular-nums">
                    {{ fmt(census.density_per_sq_km) }}
                </dd>
            </dl>
            <p class="text-[12px] text-muted-ink">{{ censusNote }}</p>
        </template>
    </section>
</template>
