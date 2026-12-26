<script setup lang="ts">
// The info box opened up: every place behind the map in one table. A press on a heading puts the
// rows in that order (again: the other way round), the filters are the ones of the Places section,
// and a press on a row goes to the place. On a phone it fills the screen; the names stay put while
// the figures scroll sideways under their headings.
import { useIntersectionObserver } from '@vueuse/core';
import {
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogOverlay,
    DialogPortal,
    DialogRoot,
    DialogTitle,
} from 'reka-ui';
import { computed, nextTick, ref, shallowRef, watch } from 'vue';
import FilterBar from '@/components/filters/FilterBar.vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import { useBackCloses } from '@/composables/useBackCloses';
import { siteUrl } from '@/lib/export/format';
import { downloadBlob } from '@/lib/export/share';
import { SEAT_LABEL } from '@/lib/legend';
import type { ColourKey } from '@/lib/map/colouring';
import type { MapLevel } from '@/lib/map/levels';
import {
    LEVEL_PLURAL,
    type PlacesFilter,
    partyShort,
    withLevel,
} from '@/lib/places';
import { type SeatsData, partyColours } from '@/lib/seats';
import type { Part } from '@/lib/sources';
import {
    MEASURES,
    type MeasureKey,
    type StatsData,
    formatMeasure,
    measureSourceParts,
} from '@/lib/stats';
import {
    type SortKey,
    type TableSort,
    type TableStart,
    tableMeasures,
    tableRows,
    totalsFor,
} from '@/lib/table';
import { tableCsv, tableFilename } from '@/lib/tableFile';
import type { Unit, UnitIndex } from '@/lib/units';
import { vacancyShort } from '@/lib/vacancy';

const props = defineProps<{
    index: UnitIndex;
    seats: SeatsData;
    stats: StatsData;
    /** The view it was opened from, and how it starts (lib/table.ts). */
    view: ColourKey;
    start: TableStart;
    focus: { level: MapLevel; code: number } | null;
    /** The source line of the seats, as the info box has it. */
    seatNote?: string;
}>();
const emit = defineEmits<{ pick: [unit: Unit] }>();
const open = defineModel<boolean>('open', { required: true });
useBackCloses(open);

const filter = ref<PlacesFilter>(props.start.filter);
const sort = ref<TableSort>(props.start.sort);
const LEVEL_LABEL: Record<MapLevel, string> = {
    county: 'Counties',
    constituency: 'Constituencies',
    ward: 'Wards',
};
const LEVEL_ONE: Record<MapLevel, string> = {
    county: 'County',
    constituency: 'Constituency',
    ward: 'Ward',
};
const measures = computed(() =>
    tableMeasures(props.stats, filter.value.level, props.view),
);
function setLevel(level: MapLevel) {
    filter.value = withLevel(props.index, props.seats, filter.value, level);
    // The census columns are for counties only: without them the voters lead.
    const { key } = sort.value;
    if (key in MEASURES && !measures.value.includes(key as MeasureKey))
        sort.value = { key: measures.value[0] ?? 'name', reversed: false };
}

const result = computed(() =>
    tableRows(
        props,
        filter.value,
        props.start.seats,
        measures.value,
        sort.value,
    ),
);
const totals = computed(() =>
    totalsFor(props.stats, filter.value.within, measures.value),
);
const areaName = computed(() => {
    const w = filter.value.within;
    return w ? (props.index.get(w.level, w.code)?.n ?? '') : 'Kenya';
});
const colours = computed(() => partyColours(props.seats));

const title = computed(() => {
    const { seats } = props.start;
    if (seats.length > 1) return 'County leaders and voters';
    if (seats.length === 1)
        return `Every ${SEAT_LABEL[seats[0]]} and their voters`;
    return 'Voters and people, place by place';
});
const count = computed(() => {
    const { rows, of } = result.value;
    const n = (x: number) => x.toLocaleString('en-GB');
    const { level } = filter.value;
    const what = of === 1 ? level : LEVEL_PLURAL[level];
    return rows.length === of
        ? `${n(of)} ${what}`
        : `${n(rows.length)} of ${n(of)} ${what}`;
});

// ---- the headings -----------------------------------------------------------------------
interface Heading {
    key: SortKey;
    text: string;
    about?: string;
    /** Letters run A to Z first; figures run from the most. */
    letters: boolean;
}
const headings = computed<Heading[]>(() => [
    { key: 'name', text: LEVEL_ONE[filter.value.level], letters: true },
    ...props.start.seats.map((s) => ({
        key: `party:${s}` as const,
        text: SEAT_LABEL[s],
        about: 'Sorted by party',
        letters: true,
    })),
    ...measures.value.map((m) => ({
        key: m,
        text: MEASURES[m].column,
        about: MEASURES[m].about,
        letters: false,
    })),
]);
function sortBy(key: SortKey) {
    sort.value = {
        key,
        reversed: sort.value.key === key ? !sort.value.reversed : false,
    };
}
/** The words a screen reader has for the order of a column. */
const ariaSort = (h: Heading) => {
    if (sort.value.key !== h.key) return 'none';
    return h.letters !== sort.value.reversed ? 'ascending' : 'descending';
};
const orderSaid = computed(() => {
    const h = headings.value.find((x) => x.key === sort.value.key);
    if (!h) return '';
    const { reversed } = sort.value;
    const how = h.letters
        ? reversed
            ? 'Z to A'
            : 'A to Z'
        : reversed
          ? 'lowest first'
          : 'highest first';
    const what = h.key.startsWith('party:') ? `${h.text}’s party` : h.text;
    return `${what}, ${how}`;
});

// ---- the rows, a screenful at a time --------------------------------------------------------
const PAGE = 60;
const shown = ref(PAGE);
const scroller = ref<HTMLElement | null>(null);
const sentinel = ref<HTMLElement | null>(null);
watch([filter, sort], () => {
    shown.value = PAGE;
    if (scroller.value) scroller.value.scrollTop = 0;
});
watch(
    () => props.start,
    (start) => {
        filter.value = start.filter;
        sort.value = start.sort;
    },
);
const rows = computed(() => result.value.rows.slice(0, shown.value));
useIntersectionObserver(
    sentinel,
    ([entry]) => {
        if (entry?.isIntersecting) shown.value += PAGE;
    },
    { root: scroller, rootMargin: '0px 0px 800px 0px' },
);
// Focus goes to the table itself: a search field would bring a phone's keyboard up over it.
const content = shallowRef<{ $el?: HTMLElement } | null>(null);
function focusTable(e: Event) {
    e.preventDefault();
    void nextTick(() => content.value?.$el?.focus?.());
}

const notes = computed<Part[][]>(() => {
    const has = (m: MeasureKey) => measures.value.includes(m);
    return [
        ...(props.seatNote && props.start.seats.length
            ? [[props.seatNote] as Part[]]
            : []),
        ...(has('growth')
            ? [measureSourceParts(props.stats, 'growth')]
            : has('voters')
              ? [measureSourceParts(props.stats, 'voters')]
              : []),
        ...(has('population')
            ? [measureSourceParts(props.stats, 'population')]
            : []),
    ];
});
/** Every row of the table as it is now, not only the ones scrolled to. */
function download() {
    const { level } = filter.value;
    const csv = tableCsv({
        index: props.index,
        level,
        seats: props.start.seats,
        measures: measures.value,
        rows: result.value.rows,
        notes: notes.value,
        site: siteUrl(),
    });
    downloadBlob(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        tableFilename(LEVEL_PLURAL[level], areaName.value, props.start.seats),
    );
}
function pick(unit: Unit) {
    open.value = false;
    emit('pick', unit);
}
</script>

<template>
    <DialogRoot v-model:open="open">
        <DialogPortal>
            <DialogOverlay class="fixed inset-0 z-40 bg-black/40" />
            <DialogContent
                ref="content"
                data-table-dialog
                tabindex="-1"
                class="fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] bottom-0 z-50 flex flex-col rounded-t-[12px] border border-b-0 border-hairline bg-surface font-display text-ink shadow-lg outline-none md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(860px,90dvh)] md:w-[min(1040px,94vw)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[12px] md:border-b"
                style="font-variation-settings: 'wdth' 92"
                @open-auto-focus="focusTable"
            >
                <div class="flex items-start gap-2 px-4 pt-3">
                    <div class="min-w-0 flex-1">
                        <DialogTitle
                            class="text-[20px] leading-tight font-semibold"
                            style="font-variation-settings: 'wdth' 100"
                            >{{ title }}</DialogTitle
                        >
                        <DialogDescription class="text-[14px] text-muted-ink">
                            Tap a heading to sort, a place to open it.
                        </DialogDescription>
                    </div>
                    <DialogClose
                        class="min-h-11 px-2 text-[14px] underline underline-offset-4"
                        >Close</DialogClose
                    >
                </div>

                <div
                    class="px-4 pt-2 md:flex md:flex-wrap md:items-center md:gap-3"
                >
                    <div
                        v-if="start.levels.length > 1"
                        role="radiogroup"
                        aria-label="What to list"
                        class="mb-2 flex rounded-md border border-hairline p-0.5 md:mb-0 md:w-[340px]"
                    >
                        <button
                            v-for="l in start.levels"
                            :key="l"
                            type="button"
                            role="radio"
                            :data-table-level="l"
                            :aria-checked="filter.level === l"
                            class="min-h-10 flex-auto rounded-[4px] px-1 text-[15px]"
                            :class="
                                filter.level === l
                                    ? 'bg-ink font-medium text-surface'
                                    : ''
                            "
                            @click="setLevel(l)"
                        >
                            {{ LEVEL_LABEL[l] }}
                        </button>
                    </div>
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
                        class="h-11 w-full rounded-md border border-hairline bg-surface px-3 text-[16px] placeholder:text-muted-ink md:w-[220px]"
                        @keydown.enter="
                            ($event.target as HTMLInputElement).blur()
                        "
                    />
                    <FilterBar
                        v-model="filter"
                        class="mt-1 min-w-0 md:mt-0"
                        :index="index"
                        :seats="seats"
                        :focus="focus"
                        :count="result.rows.length"
                    />
                </div>
                <div class="flex items-center gap-3 px-4">
                    <p
                        class="min-w-0 flex-1 py-1.5 text-[14px] text-muted-ink"
                        aria-live="polite"
                        data-table-count
                    >
                        {{ count }}. Sorted by {{ orderSaid }}.
                    </p>
                    <button
                        v-if="result.rows.length"
                        type="button"
                        data-table-download
                        aria-label="Download this table as a spreadsheet file (CSV)"
                        title="A spreadsheet file (CSV)"
                        class="min-h-11 shrink-0 text-[14px] underline underline-offset-4"
                        @click="download"
                    >
                        Download
                    </button>
                </div>

                <div
                    ref="scroller"
                    class="min-h-0 flex-1 overflow-auto overscroll-contain border-t border-hairline"
                    tabindex="0"
                    role="region"
                    :aria-label="title"
                >
                    <table
                        class="w-full border-separate border-spacing-0 text-[15px]"
                    >
                        <thead>
                            <tr>
                                <th
                                    v-for="(h, i) in headings"
                                    :key="h.key"
                                    scope="col"
                                    :aria-sort="ariaSort(h)"
                                    class="sticky top-0 border-b border-ink bg-surface p-0 align-bottom font-medium"
                                    :class="[
                                        i === 0
                                            ? 'left-0 z-20 w-[9.5rem] min-w-[9.5rem] md:w-[15rem]'
                                            : 'z-10',
                                        h.letters ? 'text-left' : 'text-right',
                                        !h.letters
                                            ? 'min-w-[6.5rem]'
                                            : i
                                              ? 'min-w-[9.5rem]'
                                              : '',
                                    ]"
                                >
                                    <button
                                        type="button"
                                        :data-sort="h.key"
                                        :title="h.about"
                                        class="flex min-h-12 w-full items-end gap-1 px-3 py-2 text-[13px] leading-tight focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
                                        :class="[
                                            h.letters
                                                ? 'text-left'
                                                : 'flex-row-reverse text-right',
                                            sort.key === h.key
                                                ? 'font-semibold text-ink'
                                                : 'text-muted-ink',
                                            i === 0 ? 'pl-4' : '',
                                        ]"
                                        @click="sortBy(h.key)"
                                    >
                                        <span>{{ h.text }}</span>
                                        <svg
                                            viewBox="0 0 10 12"
                                            class="h-3 w-2.5 shrink-0"
                                            aria-hidden="true"
                                        >
                                            <path
                                                v-if="
                                                    sort.key !== h.key ||
                                                    ariaSort(h) === 'ascending'
                                                "
                                                d="M5 1 1.5 5h7Z"
                                                fill="currentColor"
                                                :opacity="
                                                    sort.key === h.key
                                                        ? 1
                                                        : 0.45
                                                "
                                            />
                                            <path
                                                v-if="
                                                    sort.key !== h.key ||
                                                    ariaSort(h) === 'descending'
                                                "
                                                d="M5 11 1.5 7h7Z"
                                                fill="currentColor"
                                                :opacity="
                                                    sort.key === h.key
                                                        ? 1
                                                        : 0.45
                                                "
                                            />
                                        </svg>
                                    </button>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-if="totals.some((t) => t !== null)"
                                data-table-total
                                class="font-semibold"
                            >
                                <th
                                    scope="row"
                                    class="sticky left-0 z-[5] border-b border-hairline bg-ground py-2.5 pr-2 pl-4 text-left"
                                >
                                    All of {{ areaName }}
                                </th>
                                <td
                                    v-for="s in start.seats"
                                    :key="s"
                                    class="border-b border-hairline bg-ground"
                                />
                                <td
                                    v-for="(t, i) in totals"
                                    :key="measures[i]"
                                    class="border-b border-hairline bg-ground px-3 py-2.5 text-right tabular-nums"
                                >
                                    {{
                                        t === null
                                            ? ''
                                            : formatMeasure(measures[i], t)
                                    }}
                                </td>
                            </tr>
                            <tr
                                v-for="r in rows"
                                :key="r.unit.l + r.unit.c"
                                class="group cursor-pointer"
                                @click="pick(r.unit)"
                            >
                                <th
                                    scope="row"
                                    class="sticky left-0 z-[5] border-b border-hairline bg-surface p-0 text-left font-medium group-hover:bg-ground group-active:bg-ground"
                                >
                                    <button
                                        type="button"
                                        :data-row="r.unit.c"
                                        class="block min-h-11 w-full py-2 pr-2 pl-4 text-left leading-snug focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
                                    >
                                        {{ r.unit.n }}
                                        <span
                                            v-if="r.parents"
                                            class="block text-[12px] font-normal text-muted-ink"
                                            >{{ r.parents }}</span
                                        >
                                    </button>
                                </th>
                                <td
                                    v-for="(h, i) in r.holders"
                                    :key="start.seats[i]"
                                    class="border-b border-hairline px-3 py-2 leading-snug group-hover:bg-ground group-active:bg-ground"
                                >
                                    <template v-if="h.holder">
                                        <span class="flex items-center gap-1.5">
                                            <span
                                                class="size-3 shrink-0 rounded-[2px] border border-hairline"
                                                :style="{
                                                    background:
                                                        colours.get(
                                                            h.holder.party ??
                                                                '',
                                                        ) ??
                                                        'var(--km-hairline)',
                                                }"
                                                aria-hidden="true"
                                            />
                                            {{
                                                h.holder.party
                                                    ? partyShort(h.holder.party)
                                                    : 'Party not recorded'
                                            }}
                                        </span>
                                        <span
                                            class="block text-[13px] text-muted-ink"
                                            >{{ h.holder.name }}</span
                                        >
                                    </template>
                                    <span
                                        v-else
                                        class="text-[13px] text-muted-ink"
                                        >{{
                                            h.vacancy
                                                ? vacancyShort(h.vacancy)
                                                : 'No approved data yet'
                                        }}</span
                                    >
                                </td>
                                <td
                                    v-for="(v, i) in r.values"
                                    :key="measures[i]"
                                    class="border-b border-hairline px-3 py-2 text-right tabular-nums group-hover:bg-ground group-active:bg-ground"
                                    :class="
                                        sort.key === measures[i]
                                            ? 'font-medium'
                                            : ''
                                    "
                                >
                                    {{
                                        v === null
                                            ? 'None'
                                            : formatMeasure(measures[i], v)
                                    }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <div
                        v-if="shown < result.rows.length"
                        ref="sentinel"
                        class="h-px"
                        aria-hidden="true"
                    />
                    <p
                        v-if="!result.rows.length"
                        class="sticky left-0 w-fit px-4 py-6 text-[15px]"
                    >
                        No place matches these filters.
                    </p>
                    <div
                        v-else
                        class="sticky left-0 w-[min(100vw,42rem)] space-y-1 px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] md:w-[42rem]"
                    >
                        <SourceNote
                            v-for="(n, i) in notes"
                            :key="i"
                            :parts="n"
                        />
                    </div>
                </div>
            </DialogContent>
        </DialogPortal>
    </DialogRoot>
</template>
