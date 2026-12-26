<script setup lang="ts">
// The filters of a list, in one row that scrolls sideways: each button says what it is set to and
// opens its choices (PickerSheet.vue). A set filter is filled in, and "Clear" takes them all off.
// Places and the full table use the same row, so filtering is learnt once.
import { computed, ref } from 'vue';
import type { MapLevel } from '@/lib/map/levels';
import {
    LEVEL_PLURAL,
    LEVEL_SEAT,
    type PlacesFilter,
    areaOptions,
    keepParties,
    partyPicks,
    partyShort,
    withinFrom,
    withinKey,
} from '@/lib/places';
import { SEAT_LABEL } from '@/lib/legend';
import type { SeatsData } from '@/lib/seats';
import { MEASURES, type MeasureKey } from '@/lib/stats';
import type { UnitIndex } from '@/lib/units';
import PickerSheet from './PickerSheet.vue';

const props = defineProps<{
    index: UnitIndex;
    seats: SeatsData;
    /** What the map is on, offered first among the places. */
    focus: { level: MapLevel; code: number } | null;
    /** The figures the list can be sorted by; without them it is sorted elsewhere. */
    measures?: readonly MeasureKey[];
    /** How many places are left. */
    count: number;
}>();
const filter = defineModel<PlacesFilter>({ required: true });

type Which = 'area' | 'party' | 'sort';
const which = ref<Which>('area');
const open = ref(false);
function show(w: Which) {
    which.value = w;
    open.value = true;
}
const change = (part: Partial<PlacesFilter>) =>
    (filter.value = keepParties(props.index, props.seats, {
        ...filter.value,
        ...part,
    }));

// ---- the buttons ------------------------------------------------------------------------
const areaName = computed(() => {
    const w = filter.value.within;
    return w ? (props.index.get(w.level, w.code)?.n ?? '') : 'All of Kenya';
});
const partyName = computed(() => {
    const { parties } = filter.value;
    if (!parties.length) return 'Any party';
    return parties.length > 2
        ? `${parties.length} parties`
        : parties.map(partyShort).join(', ');
});
const seatLabel = computed(() => {
    const keys = filter.value.seats ?? [LEVEL_SEAT[filter.value.level]];
    return keys.length > 1 ? 'county leaders' : SEAT_LABEL[keys[0]];
});
const sortName = computed(() =>
    filter.value.sort === 'name' ? 'Name' : MEASURES[filter.value.sort].label,
);
const anySet = computed(
    () => filter.value.within !== null || filter.value.parties.length > 0,
);
const orders = computed(() => {
    const { sort } = filter.value;
    if (sort === 'name') return ['A to Z', 'Z to A'];
    return MEASURES[sort].kind === 'count'
        ? ['Most first', 'Fewest first']
        : ['Highest first', 'Lowest first'];
});
const buttons = computed(() => [
    ...(filter.value.level === 'county'
        ? []
        : [
              {
                  key: 'area' as const,
                  text: areaName.value,
                  say: `Place: ${areaName.value}`,
                  on: filter.value.within !== null,
              },
          ]),
    {
        key: 'party' as const,
        text: partyName.value,
        say: `Party: ${partyName.value}`,
        on: filter.value.parties.length > 0,
    },
    ...(props.measures?.length
        ? [
              {
                  key: 'sort' as const,
                  text: sortName.value,
                  say: `Sorted by ${sortName.value}, ${orders.value[Number(filter.value.reversed)].toLowerCase()}`,
                  on: false,
              },
          ]
        : []),
]);

// ---- what the open one offers -------------------------------------------------------------
const result = computed(() => {
    const n = props.count;
    const { level } = filter.value;
    return n
        ? `Show ${n.toLocaleString('en-GB')} ${n === 1 ? level : LEVEL_PLURAL[level]}`
        : 'Nothing matches';
});
const picker = computed(() => {
    if (which.value === 'area')
        return {
            title: 'Which part of Kenya?',
            options: areaOptions(props.index, filter.value, props.focus),
            chosen: [withinKey(filter.value.within)],
            search:
                filter.value.level === 'ward'
                    ? 'Type a county or constituency'
                    : 'Type a county',
        };
    if (which.value === 'party')
        return {
            title: 'Which party?',
            description: `The party of the ${seatLabel.value} now. Pick one or more.`,
            options: partyPicks(props.index, props.seats, {
                ...filter.value,
                parties: [],
            }),
            chosen: filter.value.parties,
            multiple: true,
            result: result.value,
        };
    return {
        title: 'Which number to show and sort by?',
        options: [
            ...(props.measures ?? []).map((m) => ({
                value: m,
                label: MEASURES[m].label,
                hint: MEASURES[m].about,
            })),
            {
                value: 'name',
                label: 'Name',
                hint: 'In the order of the alphabet',
            },
        ],
        chosen: [filter.value.sort],
    };
});
function pick(value: string) {
    if (which.value === 'area') change({ within: withinFrom(value) });
    else if (which.value === 'sort')
        change({
            sort: value as PlacesFilter['sort'],
            reversed: value === filter.value.sort && filter.value.reversed,
        });
    else {
        const { parties } = filter.value;
        change({
            parties: parties.includes(value)
                ? parties.filter((p) => p !== value)
                : [...parties, value],
        });
    }
}
</script>

<template>
    <div>
        <div
            role="group"
            aria-label="Filters"
            class="-mx-4 flex [scrollbar-width:none] gap-1.5 overflow-x-auto overscroll-x-contain px-4 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
            <button
                v-for="b in buttons"
                :key="b.key"
                type="button"
                :data-filter="b.key"
                :data-on="b.on || undefined"
                class="flex min-h-11 shrink-0 items-center focus-visible:outline-none"
                aria-haspopup="dialog"
                :aria-label="b.say"
                @click="show(b.key)"
            >
                <span
                    class="flex h-9 max-w-[15rem] items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-medium in-focus-visible:ring-2 in-focus-visible:ring-ink in-focus-visible:ring-offset-2 in-focus-visible:ring-offset-surface"
                    :class="
                        b.on
                            ? 'border-ink bg-ink text-surface'
                            : 'border-muted-ink/50 bg-surface text-ink'
                    "
                >
                    <svg
                        v-if="b.key === 'sort'"
                        viewBox="0 0 12 12"
                        class="size-3 shrink-0"
                        :class="filter.reversed ? 'rotate-180' : ''"
                        aria-hidden="true"
                    >
                        <path
                            d="M6 1.5v9M2.5 7 6 10.5 9.5 7"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.5"
                        />
                    </svg>
                    <span class="truncate">{{ b.text }}</span>
                    <svg
                        viewBox="0 0 12 12"
                        class="size-3 shrink-0"
                        aria-hidden="true"
                    >
                        <path
                            d="M2 4.5 6 8l4-3.5"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.5"
                        />
                    </svg>
                </span>
            </button>
            <button
                v-if="anySet"
                type="button"
                data-clear-filters
                class="min-h-11 shrink-0 px-2 text-[14px] underline underline-offset-4"
                @click="change({ within: null, parties: [] })"
            >
                Clear
            </button>
        </div>
        <PickerSheet
            v-model:open="open"
            v-bind="picker"
            @pick="pick"
            @clear="change({ parties: [] })"
        >
            <div
                v-if="which === 'sort'"
                role="group"
                aria-label="Order"
                class="mx-4 mb-2 flex rounded-md border border-hairline p-0.5"
            >
                <button
                    v-for="(o, i) in orders"
                    :key="o"
                    type="button"
                    :data-order="i ? 'reversed' : 'usual'"
                    :aria-pressed="filter.reversed === !!i"
                    class="min-h-10 flex-1 rounded-[4px] text-[15px]"
                    :class="
                        filter.reversed === !!i
                            ? 'bg-ink font-medium text-surface'
                            : ''
                    "
                    @click="change({ reversed: !!i })"
                >
                    {{ o }}
                </button>
            </div>
        </PickerSheet>
    </div>
</template>
