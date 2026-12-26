<script setup lang="ts">
// The Places section: every county, constituency or ward, narrowed by name, place or party, and put
// in order of any figure. It is also the way in when the map cannot be drawn, so it works with
// nothing but the list of places loaded.
import { useIntersectionObserver } from '@vueuse/core';
import { computed, ref, watch } from 'vue';
import type { MapLevel } from '@/lib/map/levels';
import {
    LEVEL_PLURAL,
    LEVEL_SEAT,
    type PlacesFilter,
    listPlaces,
    matchesElsewhere,
    partyShort,
    withLevel,
} from '@/lib/places';
import { SEAT_LABEL } from '@/lib/legend';
import { type SeatsData, partyColours } from '@/lib/seats';
import {
    MEASURES,
    type MeasureKey,
    type StatKey,
    type StatsData,
    formatMeasure,
    isStatKey,
    measureSourceParts,
    measuresAt,
} from '@/lib/stats';
import type { Unit, UnitIndex } from '@/lib/units';
import { midSentence, vacancyShort } from '@/lib/vacancy';
import SourceNote from '@/components/sources/SourceNote.vue';
import FilterBar from '@/components/filters/FilterBar.vue';

const props = defineProps<{
    index: UnitIndex;
    seats: SeatsData;
    stats: StatsData;
    /** What the map is showing, offered as a filter. */
    focus: { level: MapLevel; code: number } | null;
}>();
const emit = defineEmits<{
    pick: [unit: Unit];
    showOnMap: [stat: StatKey, level: MapLevel];
    /** "All sources": the list of every dataset. */
    sources: [];
}>();

const LEVELS: { key: MapLevel; label: string }[] = [
    { key: 'county', label: 'Counties' },
    { key: 'constituency', label: 'Constituencies' },
    { key: 'ward', label: 'Wards' },
];

const filter = ref<PlacesFilter>({
    level: 'county',
    within: null,
    query: '',
    parties: [],
    sort: 'voters',
    reversed: false,
});

function setLevel(level: MapLevel) {
    const { sort } = filter.value;
    filter.value = {
        ...withLevel(props.index, props.seats, filter.value, level),
        sort:
            sort === 'name' || measuresAt(props.stats, level).includes(sort)
                ? sort
                : 'voters',
    };
}

// ---- the choices ------------------------------------------------------------------------
const measures = computed(() => measuresAt(props.stats, filter.value.level));
const seatLabel = computed(() => SEAT_LABEL[LEVEL_SEAT[filter.value.level]]);
const LEVEL_WORD = {
    county: 'county',
    constituency: 'constituency',
    ward: 'ward',
} as const;
const elsewhere = computed(() =>
    matchesElsewhere(props.index, filter.value.query),
);
/** The same name at another level, in all of Kenya. */
function lookIn(level: MapLevel) {
    filter.value = { ...filter.value, within: null, parties: [] };
    setLevel(level);
}
function clearAll() {
    filter.value = { ...filter.value, within: null, parties: [], query: '' };
}

// ---- the list ---------------------------------------------------------------------------
const result = computed(() => listPlaces(props, filter.value));
const PAGE = 60;
const top = ref<HTMLElement | null>(null);
const barEl = ref<HTMLElement | null>(null);
const shown = ref(PAGE);
watch(
    filter,
    () => {
        shown.value = PAGE;
        // Another list starts at its top, not half way down where the last one was.
        const at = top.value?.getBoundingClientRect?.().top ?? 0;
        const bar = barEl.value?.getBoundingClientRect?.().top ?? 0;
        if (at < bar) top.value?.scrollIntoView?.({ block: 'start' });
    },
    { deep: true },
);
const rows = computed(() => result.value.rows.slice(0, shown.value));
const sentinel = ref<HTMLElement | null>(null);
useIntersectionObserver(
    sentinel,
    ([entry]) => {
        if (entry?.isIntersecting) shown.value += PAGE;
    },
    { rootMargin: '600px 0px' },
);

const measure = computed<MeasureKey>(() =>
    filter.value.sort === 'name' ? 'voters' : filter.value.sort,
);
const largest = computed(() =>
    Math.max(0, ...result.value.rows.map((r) => Math.abs(r.value ?? 0))),
);
const barWidth = (value: number | null) =>
    value === null || !largest.value
        ? 0
        : (Math.abs(value) / largest.value) * 100;
const colours = computed(() => partyColours(props.seats));
const count = computed(() => {
    const { rows: all, of } = result.value;
    const total = of.toLocaleString('en-GB');
    const what = LEVEL_PLURAL[filter.value.level];
    return all.length === of
        ? `${total} ${of === 1 ? filter.value.level : what}`
        : `${all.length.toLocaleString('en-GB')} of ${total} ${what}`;
});
const hasFigures = computed(() => measures.value.length > 0);
</script>

<template>
    <div class="text-ink">
        <div
            role="radiogroup"
            aria-label="What to list"
            class="mb-2 grid grid-cols-[1fr_1.4fr_0.8fr] rounded-md border border-hairline p-0.5"
        >
            <button
                v-for="l in LEVELS"
                :key="l.key"
                type="button"
                role="radio"
                :data-level="l.key"
                :aria-checked="filter.level === l.key"
                class="min-h-11 rounded-[4px] px-1 text-[15px]"
                :class="
                    filter.level === l.key
                        ? 'bg-ink font-medium text-surface'
                        : 'text-ink'
                "
                @click="setLevel(l.key)"
            >
                {{ l.label }}
            </button>
        </div>

        <!-- Stays in reach while the list scrolls under it. -->
        <div ref="top" aria-hidden="true" />
        <div
            ref="barEl"
            class="sticky top-0 z-10 -mx-4 bg-surface px-4 pt-2 pb-1"
        >
            <input
                v-model="filter.query"
                type="search"
                inputmode="search"
                enterkeyhint="done"
                autocomplete="off"
                autocorrect="off"
                spellcheck="false"
                aria-label="Filter by name or IEBC code"
                placeholder="Type a name or code"
                class="mb-1 h-11 w-full rounded-md border border-hairline bg-surface px-3 text-[16px] text-ink placeholder:text-muted-ink"
                @keydown.enter="($event.target as HTMLInputElement).blur()"
            />
            <FilterBar
                v-model="filter"
                :index="index"
                :seats="seats"
                :focus="focus"
                :measures="measures"
                :count="result.rows.length"
            />
        </div>

        <div class="flex min-h-11 items-center justify-between gap-3">
            <p class="text-[14px] text-muted-ink" aria-live="polite" data-count>
                {{ count }}
            </p>
            <button
                v-if="isStatKey(filter.sort)"
                type="button"
                data-show-on-map
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="emit('showOnMap', filter.sort, filter.level)"
            >
                Show on the map
            </button>
        </div>

        <ul
            v-if="rows.length"
            data-places
            class="divide-y divide-hairline border-t border-hairline"
        >
            <li v-for="r in rows" :key="r.unit.l + r.unit.c">
                <button
                    type="button"
                    class="-mx-2 block w-[calc(100%+1rem)] rounded-md px-2 py-2.5 text-left active:bg-ground"
                    @click="emit('pick', r.unit)"
                >
                    <span class="flex items-baseline justify-between gap-3">
                        <span class="min-w-0 text-[16px] font-medium">{{
                            r.unit.n
                        }}</span>
                        <span
                            v-if="r.value !== null"
                            class="shrink-0 text-[15px] tabular-nums"
                            >{{ formatMeasure(measure, r.value) }}</span
                        >
                    </span>
                    <span
                        v-if="r.value !== null"
                        class="mt-1.5 block h-1.5"
                        aria-hidden="true"
                    >
                        <span
                            class="block h-full rounded-r-[3px]"
                            :class="
                                r.value < 0 ? 'bg-hairline' : 'bg-muted-ink'
                            "
                            :style="{ width: `${barWidth(r.value)}%` }"
                        />
                    </span>
                    <span
                        class="mt-1 block text-[13px] text-muted-ink"
                        :class="
                            r.parents || r.holder || r.vacancy ? '' : 'hidden'
                        "
                    >
                        <span v-if="r.parents">{{ r.parents }}</span>
                        <span v-if="r.holder" class="flex items-center gap-1.5">
                            <span
                                class="size-2.5 shrink-0 rounded-[2px]"
                                :style="{
                                    background:
                                        colours.get(r.holder.party ?? '') ??
                                        'var(--km-hairline)',
                                }"
                                aria-hidden="true"
                            />
                            <span class="truncate"
                                >{{ seatLabel }} {{ r.holder.name
                                }}{{
                                    r.holder.party
                                        ? `, ${partyShort(r.holder.party)}`
                                        : ''
                                }}</span
                            >
                        </span>
                        <span v-else-if="r.vacancy" class="block"
                            >{{ seatLabel }}
                            {{ midSentence(vacancyShort(r.vacancy)) }}</span
                        >
                    </span>
                </button>
            </li>
        </ul>
        <div v-else class="border-t border-hairline py-6 text-[15px]">
            <template v-if="elsewhere.length">
                <p>
                    Nothing in this list matches “{{ filter.query.trim() }}”. In
                    all of Kenya:
                </p>
                <button
                    v-for="m in elsewhere"
                    :key="m.level"
                    type="button"
                    :data-elsewhere="m.level"
                    class="block min-h-11 underline underline-offset-4"
                    @click="lookIn(m.level)"
                >
                    {{ m.count }}
                    {{
                        m.count === 1
                            ? `${LEVEL_WORD[m.level]} matches`
                            : `${LEVEL_PLURAL[m.level]} match`
                    }}
                </button>
            </template>
            <p v-else>No place matches these filters.</p>
            <button
                type="button"
                class="min-h-11 underline underline-offset-4"
                @click="clearAll"
            >
                Clear the filters
            </button>
        </div>
        <div
            v-if="shown < result.rows.length"
            ref="sentinel"
            class="h-px"
            aria-hidden="true"
        />
        <template v-if="hasFigures">
            <SourceNote
                class="pt-3"
                :parts="measureSourceParts(stats, measure)"
            />
            <button
                type="button"
                data-open-sources
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="emit('sources')"
            >
                All sources
            </button>
        </template>
    </div>
</template>
