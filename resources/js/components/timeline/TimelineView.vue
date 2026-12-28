<script setup lang="ts">
// The Timeline page of the Elections section: rulings, seats, parties and IEBC's dates between the
// 2022 general election and the next, in the order they happened. What is to come is first, then
// what nobody has decided yet, then each month back to August 2022. Everything on it comes from
// records the other pages already show (lib/timeline.ts).
import { computed, nextTick, ref } from 'vue';
import PartyLink from '@/components/PartyLink.vue';
import type { ElectionsData } from '@/lib/elections';
import { formatAsOf } from '@/lib/export/format';
import { roughDate } from '@/lib/alliances';
import { spanLabel, todayInKenya, whenLabel } from '@/lib/handbook';
import type { MapLevel } from '@/lib/map/levels';
import type { NominationsData } from '@/lib/nominations';
import type { PartyRecords } from '@/lib/partyRecord';
import { scrollToTopOf } from '@/lib/scroll';
import type { SeatsData } from '@/lib/seats';
import type { TabPage } from '@/lib/tabs';
import {
    KINDS,
    KIND_ABOUT,
    KIND_LABEL,
    type TimelineItem,
    type TimelineKind,
    buildTimeline,
    openCases,
    splitTimeline,
    stripOf,
} from '@/lib/timeline';
import type { Unit, UnitIndex } from '@/lib/units';
import TimelineEntry from './TimelineEntry.vue';
import TimelineMark from './TimelineMark.vue';
import TimelineStrip from './TimelineStrip.vue';

const props = defineProps<{
    index: UnitIndex;
    seats: SeatsData;
    elections: ElectionsData | null;
    records: PartyRecords | null;
    nominations: NominationsData | null;
}>();
const emit = defineEmits<{
    page: [page: TabPage];
    /** A place named in an entry: open it on the map. */
    place: [unit: Unit];
}>();

const today = todayInKenya();
const all = computed(() =>
    buildTimeline(
        {
            seats: props.seats,
            index: props.index,
            elections: props.elections,
            records: props.records,
            nominations: props.nominations,
        },
        today,
    ),
);
const strip = computed(() => stripOf(all.value, today));

/** The one kind to show; null for all of them. */
const only = ref<TimelineKind | null>(null);
const CHOICES = [null, ...KINDS] as const;
const count = (kind: TimelineKind | null) =>
    kind ? all.value.filter((i) => i.kind === kind).length : all.value.length;
const shown = computed(() =>
    only.value ? all.value.filter((i) => i.kind === only.value) : all.value,
);
const split = computed(() => splitTimeline(shown.value, today));
const cases = computed(() =>
    only.value === null || only.value === 'ruling'
        ? openCases(props.records)
        : [],
);
const checked = computed(() => formatAsOf(props.records?.checked_on));

const when = (item: TimelineItem) => {
    // A month is all that is known of some: no count of days for those.
    if (item.date.length < 10) return roughDate(item.date);
    const span = { from: item.date, to: item.to, title: item.title };
    return `${spanLabel(span)}, ${whenLabel(span, today)}`;
};
/** IEBC's dates share their sources, which the Handbook lists: one link under them all. */
const datesAhead = computed(() =>
    split.value.ahead.some((i) => i.link?.page === 'handbook'),
);

const root = ref<HTMLElement | null>(null);
/** Move the list to a month: the nearest one before it that has an entry, or what is to come. */
async function jump(month: string) {
    const ahead = month > today.slice(0, 7) && split.value.ahead.length > 0;
    const at =
        split.value.months.find((m) => m.key <= month) ??
        split.value.months[split.value.months.length - 1];
    const id = ahead ? 'timeline-ahead' : at && `timeline-${at.key}`;
    if (!id) return;
    await nextTick();
    const heading = root.value?.querySelector<HTMLElement>(`#${id}`);
    if (!heading) return;
    // The section, and not its heading: a heading that is stuck to the top is not where it starts.
    scrollToTopOf(heading.parentElement ?? heading);
    heading.focus({ preventScroll: true });
}

function place(level: string, code: number) {
    const unit = props.index.get(level as MapLevel, code);
    if (unit) emit('place', unit);
}
</script>

<template>
    <div ref="root" data-timeline>
        <h2
            class="text-[25px] leading-[1.2] font-semibold text-balance"
            style="font-variation-settings: 'wdth' 100"
        >
            From one election to the next
        </h2>
        <p class="mt-1 text-[14px] text-pretty text-muted-ink">
            What courts and the Registrar decided, seats that changed hands,
            what the parties did and IEBC’s dates, in the order they happened.
            Each entry names its source.<template v-if="checked">
                Party records were last checked on {{ checked }}.</template
            >
        </p>

        <TimelineStrip class="mt-5" :strip="strip" :only="only" @jump="jump" />

        <fieldset
            class="-mx-4 mt-4 min-w-0 [scrollbar-width:none] overflow-x-auto px-4 [&::-webkit-scrollbar]:hidden"
            data-kinds
        >
            <legend class="sr-only">Which entries to show</legend>
            <div class="flex w-max gap-2">
                <label
                    v-for="kind in CHOICES"
                    :key="kind ?? 'all'"
                    class="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-[14px] whitespace-nowrap has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink"
                    :class="
                        only === kind
                            ? 'border-ink bg-ink font-medium text-surface'
                            : 'border-hairline'
                    "
                >
                    <input
                        v-model="only"
                        type="radio"
                        name="timeline-kind"
                        class="sr-only"
                        :value="kind"
                    />
                    <TimelineMark v-if="kind" :kind="kind" />{{
                        kind ? KIND_LABEL[kind] : 'Everything'
                    }}
                    <span
                        class="tabular-nums"
                        :class="only === kind ? '' : 'text-muted-ink'"
                        >{{ count(kind) }}</span
                    >
                </label>
            </div>
        </fieldset>
        <p
            v-if="only"
            class="mt-2 text-[13px] text-pretty text-muted-ink"
            data-kind-about
        >
            {{ KIND_LABEL[only] }}: {{ KIND_ABOUT[only] }}.
        </p>

        <section v-if="split.ahead.length" class="mt-7" data-ahead>
            <h3
                id="timeline-ahead"
                tabindex="-1"
                class="border-b border-ink pb-1.5 text-[18px] leading-snug font-semibold outline-none"
            >
                Coming up
            </h3>
            <ul class="m-0 list-none p-0">
                <TimelineEntry
                    v-for="item in split.ahead"
                    :key="item.key"
                    :item="item"
                    :when="when(item)"
                    shared="handbook"
                    @page="(p) => emit('page', p)"
                    @place="place"
                />
            </ul>
            <button
                v-if="datesAhead"
                type="button"
                class="min-h-11 text-left text-[14px] underline underline-offset-4"
                data-dates-sources
                @click="emit('page', 'handbook')"
            >
                Sources for IEBC’s dates, in the Handbook
            </button>
        </section>

        <section v-if="cases.length" class="mt-7" data-open-cases>
            <h3
                class="border-b border-ink pb-1.5 text-[18px] leading-snug font-semibold"
            >
                Not decided yet
            </h3>
            <ul class="m-0 list-none p-0">
                <li
                    v-for="c in cases"
                    :key="c.id"
                    class="border-b border-hairline py-3"
                >
                    <p class="text-[16px] leading-snug font-medium">
                        {{ c.title }}
                        <span class="font-normal text-muted-ink"
                            >({{ c.state.toLowerCase() }})</span
                        >
                    </p>
                    <p class="mt-0.5 text-[14px] text-pretty">{{ c.text }}</p>
                    <p class="text-[12px] text-muted-ink">
                        As of {{ formatAsOf(c.asOf) }}.
                    </p>
                    <p class="flex min-h-11 items-center text-[14px]">
                        <PartyLink :abbrev="c.party"
                            >The whole dispute</PartyLink
                        >
                    </p>
                </li>
            </ul>
        </section>

        <section class="mt-7" data-past>
            <h3 class="text-[18px] leading-snug font-semibold">
                What has happened
            </h3>
            <p
                v-if="!split.months.length"
                class="mt-2 text-[15px] text-muted-ink"
            >
                Nothing of this kind is on record yet.
            </p>
            <section
                v-for="month in split.months"
                :key="month.key"
                :data-month="month.key"
            >
                <h4
                    :id="`timeline-${month.key}`"
                    tabindex="-1"
                    class="sticky top-0 z-[1] -mx-4 border-b border-ink bg-surface px-4 pt-3 pb-1.5 text-[14px] font-semibold outline-none"
                >
                    {{ month.title }}
                </h4>
                <ul class="m-0 list-none p-0">
                    <TimelineEntry
                        v-for="item in month.items"
                        :key="item.key"
                        :item="item"
                        @page="(p) => emit('page', p)"
                        @place="place"
                    />
                </ul>
            </section>
        </section>
    </div>
</template>
