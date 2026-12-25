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
    type Within,
    levelInside,
    listPlaces,
    matchesElsewhere,
    partyOptions,
    withinFor,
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
import SelectField from './SelectField.vue';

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
    party: '',
    sort: 'voters',
    reversed: false,
});
const filtersOpen = ref(false);

function setLevel(level: MapLevel) {
    const { within, sort } = filter.value;
    filter.value = keepParty({
        ...filter.value,
        level,
        // A county has no constituencies inside a constituency, and so on: widen what cannot hold it.
        within:
            level === 'county'
                ? null
                : level === 'constituency' && within?.level === 'constituency'
                  ? countyOf(within)
                  : within,
        sort:
            sort === 'name' || measuresAt(props.stats, level).includes(sort)
                ? sort
                : 'voters',
    });
}
const countyOf = (within: Within): Within => {
    if (!within || within.level === 'county') return within;
    const code = props.index.get('constituency', within.code)?.p;
    return code ? { level: 'county', code } : null;
};

// ---- the choices ------------------------------------------------------------------------
const measures = computed(() => measuresAt(props.stats, filter.value.level));
const sortValue = computed({
    get: () => filter.value.sort,
    set: (sort) =>
        (filter.value = {
            ...filter.value,
            sort: sort as MeasureKey | 'name',
            reversed: false,
        }),
});
const orderLabel = computed(() => {
    const { sort, reversed } = filter.value;
    if (sort === 'name') return reversed ? 'Z to A' : 'A to Z';
    const most =
        MEASURES[sort].kind === 'count' ? 'Most first' : 'Highest first';
    const least =
        MEASURES[sort].kind === 'count' ? 'Fewest first' : 'Lowest first';
    return reversed ? least : most;
});

const byName = (a: Unit, b: Unit) => a.n.localeCompare(b.n);
const counties = computed(() =>
    props.index
        .all()
        .filter((u) => u.l === 'county')
        .sort(byName),
);
const county = computed({
    get: () => String(countyOf(filter.value.within)?.code ?? ''),
    set: (code) => setWithin(code ? { level: 'county', code: +code } : null),
});
const constituencies = computed(() =>
    county.value
        ? props.index.children('county', +county.value).slice().sort(byName)
        : [],
);
const constituency = computed({
    get: () => {
        const w = filter.value.within;
        return w?.level === 'constituency' ? String(w.code) : '';
    },
    set: (code) =>
        setWithin(
            code
                ? { level: 'constituency', code: +code }
                : { level: 'county', code: +county.value },
        ),
});
function setWithin(within: Within) {
    filter.value = keepParty({ ...filter.value, within });
}
/** The party stays chosen while it holds a seat in what is listed now, and is dropped if not. */
function keepParty(next: PlacesFilter): PlacesFilter {
    const holds = partyOptions(
        props.index,
        props.seats,
        next.level,
        next.within,
    ).some((p) => p.abbrev === next.party);
    return holds ? next : { ...next, party: '' };
}
const parties = computed(() =>
    partyOptions(
        props.index,
        props.seats,
        filter.value.level,
        filter.value.within,
    ),
);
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
    filter.value = { ...filter.value, within: null, party: '' };
    setLevel(level);
}

const nameOf = (within: Within) =>
    (within && props.index.get(within.level, within.code)?.n) ?? '';
/** What narrows the list now, each with the way to drop it. */
const active = computed(() => {
    const { within, party } = filter.value;
    return [
        ...(within
            ? [
                  {
                      key: 'within',
                      label: `In ${nameOf(within)}`,
                      drop: () => setWithin(null),
                  },
              ]
            : []),
        ...(party
            ? [
                  {
                      key: 'party',
                      label: `${seatLabel.value}: ${partyShort(party)}`,
                      drop: () =>
                          (filter.value = { ...filter.value, party: '' }),
                  },
              ]
            : []),
    ];
});
const partyShort = (abbrev: string) =>
    abbrev === 'IND' ? 'Independent' : abbrev;

/** The place on the map, offered while it is not the filter already. */
const suggestion = computed(() => {
    const within = withinFor(props.index, props.focus);
    const now = filter.value.within;
    if (!within || (now?.level === within.level && now.code === within.code))
        return null;
    return { within, name: nameOf(within) };
});
function useSuggestion() {
    if (!suggestion.value) return;
    const { within } = suggestion.value;
    // Wards of a county are as good as its constituencies: only a level it has none of changes.
    setLevel(filter.value.level === 'ward' ? 'ward' : levelInside(within));
    setWithin(within);
}
function clearAll() {
    filter.value = { ...filter.value, within: null, party: '', query: '' };
}

// ---- the list ---------------------------------------------------------------------------
const result = computed(() => listPlaces(props, filter.value));
const PAGE = 60;
const shown = ref(PAGE);
watch(filter, () => (shown.value = PAGE), { deep: true });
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
        <div class="sticky top-0 z-10 -mx-4 bg-surface px-4 py-2">
            <div class="flex gap-2">
                <input
                    v-model="filter.query"
                    type="search"
                    inputmode="search"
                    enterkeyhint="done"
                    autocomplete="off"
                    autocorrect="off"
                    spellcheck="false"
                    aria-label="Filter by name or IEBC code"
                    placeholder="Name or code"
                    class="h-11 min-w-0 flex-1 rounded-md border border-hairline bg-surface px-3 text-[16px] text-ink placeholder:text-muted-ink"
                    @keydown.enter="($event.target as HTMLInputElement).blur()"
                />
                <button
                    type="button"
                    data-filters
                    class="relative flex h-11 shrink-0 items-center gap-1.5 rounded-md border px-3 text-[15px]"
                    :class="filtersOpen ? 'border-ink' : 'border-hairline'"
                    :aria-expanded="filtersOpen"
                    aria-controls="places-filters"
                    @click="filtersOpen = !filtersOpen"
                >
                    Filter
                    <span
                        v-if="active.length"
                        class="flex size-5 items-center justify-center rounded-full bg-ink text-[12px] text-surface tabular-nums"
                        >{{ active.length }}</span
                    >
                </button>
            </div>
        </div>

        <div
            v-if="filtersOpen"
            id="places-filters"
            class="mb-3 grid grid-cols-2 gap-3 border-b border-hairline pb-3"
        >
            <SelectField
                v-if="filter.level !== 'county'"
                v-model="county"
                label="County"
                data-filter="county"
            >
                <option value="">All of Kenya</option>
                <option v-for="c in counties" :key="c.c" :value="String(c.c)">
                    {{ c.n }}
                </option>
            </SelectField>
            <SelectField
                v-if="filter.level === 'ward' && county"
                v-model="constituency"
                label="Constituency"
                data-filter="constituency"
            >
                <option value="">All of them</option>
                <option
                    v-for="c in constituencies"
                    :key="c.c"
                    :value="String(c.c)"
                >
                    {{ c.n }}
                </option>
            </SelectField>
            <SelectField
                v-model="filter.party"
                :label="`${seatLabel}'s party`"
                data-filter="party"
            >
                <option value="">Any party</option>
                <option v-for="p in parties" :key="p.abbrev" :value="p.abbrev">
                    {{ partyShort(p.abbrev) }} ({{ p.count }})
                </option>
            </SelectField>
        </div>

        <div
            v-if="active.length || suggestion"
            class="mb-3 flex flex-wrap items-center gap-2"
        >
            <button
                v-for="f in active"
                :key="f.key"
                type="button"
                :data-active="f.key"
                class="flex min-h-11 items-center gap-2 rounded-md bg-ground px-3 text-[14px]"
                :aria-label="`${f.label}: remove this filter`"
                @click="f.drop()"
            >
                {{ f.label }}
                <svg viewBox="0 0 12 12" class="size-3" aria-hidden="true">
                    <path
                        d="m2 2 8 8M10 2l-8 8"
                        stroke="currentColor"
                        stroke-width="1.6"
                        stroke-linecap="round"
                    />
                </svg>
            </button>
            <button
                v-if="suggestion"
                type="button"
                data-suggestion
                class="min-h-11 rounded-md border border-dashed border-muted-ink/60 px-3 text-[14px]"
                @click="useSuggestion"
            >
                Only in {{ suggestion.name }}
            </button>
        </div>

        <div v-if="hasFigures" class="mb-1 flex items-end gap-2">
            <SelectField
                v-model="sortValue"
                label="Show and sort by"
                class="flex-1"
                data-filter="sort"
            >
                <option v-for="m in measures" :key="m" :value="m">
                    {{ MEASURES[m].label }}
                </option>
                <option value="name">Name</option>
            </SelectField>
            <button
                type="button"
                data-order
                class="h-11 shrink-0 rounded-md border border-hairline px-3 text-[15px]"
                :aria-label="`${orderLabel}. Press to reverse the order`"
                @click="filter = { ...filter, reversed: !filter.reversed }"
            >
                {{ orderLabel }}
            </button>
        </div>

        <div class="flex min-h-11 items-center justify-between gap-3">
            <p class="text-[14px] text-muted-ink" aria-live="polite" data-count>
                {{ count }}
            </p>
            <button
                v-if="isStatKey(filter.sort)"
                type="button"
                data-show-on-map
                class="min-h-11 rounded-md border border-hairline px-3 text-[14px]"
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
