<script setup lang="ts">
// The map legend box: its heading, the "Leaders here" strip, the rows (LegendRows.vue: a bar chart
// with counts, a plain key without), and the source, "Show all" and "Share this view" under them.
// In the MCA view with MP outlines it has two lists: "MPs (outline)" and "MCAs (fill)".
// On a phone the open box would cover the map it explains, so closed it is a strip instead: the
// parties side by side, to read as a key and to press as a filter with the map still in view.
import { computed, nextTick, ref, useId } from 'vue';
import CircleKey from './CircleKey.vue';
import LeadersStrip from './LeadersStrip.vue';
import LegendRows from './LegendRows.vue';
import type { LeaderRow } from '@/lib/leaders';
import type { LegendRow, LegendSize } from '@/lib/legend';
import type { MapLevel } from '@/lib/map/levels';
import type { Part } from '@/lib/sources';
import SourceNote from '@/components/sources/SourceNote.vue';

const props = defineProps<{
    title: string;
    /** The most height the open legend may take (CSS length), so it never runs under the search bar. */
    maxHeight?: string;
    /** The short name on the collapsed chip, such as "MP seats" (defaults to the title). */
    chipLabel?: string;
    /** What the colours or circles mean, in plain words under the heading. */
    lead?: string;
    rows: LegendRow[];
    note?: string;
    /** The same note with its sources as links, when it has them. */
    noteParts?: readonly Part[];
    /** The keys of the rows whose areas are highlighted on the map; any number, in any order. */
    highlighted?: string[];
    /** Some highlight is on (even one no row stands for): shows "Show all". */
    filtered?: boolean;
    /** Closed, show the parties as a strip (a phone). */
    strip?: boolean;
    /** Offer "See the full table": every place behind the map, in a sortable table. */
    table?: boolean;
    /** Offer "Share this view" (any seat colouring). */
    shareable?: boolean;
    /** Make "Share this view" stand out: parties are highlighted or a unit is focused. */
    shareEmphasis?: boolean;
    /** Who holds each seat that covers the focused unit: the "Leaders here" strip. */
    leaders?: LeaderRow[];
    /**
     * The MCA view with MP outlines: a second list above the rows, for the outlines, with its own
     * counts, shares and highlight. The rows are then headed `fillTitle`.
     */
    outline?: { title: string; rows: LegendRow[]; highlighted: string[] } | null;
    /** The heading of the rows when `outline` is given: "MCAs (fill)". */
    fillTitle?: string;
    /** The map is drawn as circles sized by people: their key. */
    circles?: {
        sizes: LegendSize[];
        scale: number;
        what: string;
        levels: readonly MapLevel[];
        level: MapLevel;
    } | null;
    /** Offer "Size by registered voters" (a seat colouring); null: it means nothing here. */
    sized?: boolean | null;
}>();
const emit = defineEmits<{
    /** A row was pressed: switch that party's highlight on or off. */
    toggle: [key: string];
    /** A row of the outlines' list was pressed: switch that party's outline highlight. */
    toggleOutline: [key: string];
    /** "Show all": clear every highlight. */
    clear: [];
    /** "Share this view": make a social image of the map as it is now. */
    share: [];
    /** "See the full table". */
    table: [];
    /** A row's "Party details" button: open that party's profile (its abbreviation). */
    party: [abbrev: string];
    /** A name in "Leaders here" was pressed: show that person in the panel. */
    leader: [row: LeaderRow];
    /** "Size by registered voters" was switched. */
    size: [on: boolean];
    /** The circles should stand for these units. */
    circleLevel: [level: MapLevel];
}>();
const open = defineModel<boolean>('open', { default: true });
const uid = useId();

// The collapsed chip shows the first few colours, largest first. Steps are shown whole, in their
// own order, between the words for their two ends.
const steps = computed(
    () =>
        props.rows.length > 1 &&
        props.rows.every((r) => r.key.startsWith('step-')),
);
const isOn = (key: string) => props.highlighted?.includes(key) ?? false;
const stripEl = ref<HTMLElement | null>(null);
/** A party of the strip was pressed: one cut off at the edge comes into view. */
async function toggleInStrip(key: string) {
    emit('toggle', key);
    await nextTick();
    stripEl.value
        ?.querySelector(`[data-strip-key="${key}"]`)
        ?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
}
const hasBars = computed(() => props.rows.some((r) => r.count !== undefined));
const sorted = computed(() =>
    hasBars.value
        ? [...props.rows].sort(
              (a, b) =>
                  Number(!!a.last) - Number(!!b.last) ||
                  (b.count ?? 0) - (a.count ?? 0) ||
                  a.label.localeCompare(b.label),
          )
        : props.rows,
);
</script>

<template>
    <div
        v-if="!open && strip"
        data-legend-strip
        class="flex max-w-full flex-wrap items-center gap-1.5 text-[13px] text-ink"
    >
        <!-- With parties picked: the way back, and the table of just their seats. -->
        <div v-if="filtered" class="flex w-full gap-1.5">
            <button
                type="button"
                data-strip-clear
                data-onboarding="legend-clear"
                class="flex min-h-11 items-center rounded-md border border-ink bg-ink px-3 font-medium text-surface shadow-sm"
                @click="emit('clear')"
            >
                Show all
            </button>
            <button
                v-if="table"
                type="button"
                data-strip-table
                class="flex min-h-11 items-center rounded-md border border-hairline bg-surface px-3 font-medium shadow-sm"
                @click="emit('table')"
            >
                See these in a table
            </button>
        </div>
        <button
            type="button"
            class="flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-hairline bg-surface px-3 text-left font-semibold shadow-sm [word-spacing:0.12em]"
            :class="hasBars ? '' : 'min-w-0 shrink'"
            aria-expanded="false"
            @click="open = true"
        >
            <svg
                v-if="circles"
                width="30"
                height="16"
                class="shrink-0 fill-muted-ink"
                aria-hidden="true"
            >
                <circle cx="8" cy="8" r="7.5" />
                <circle cx="21" cy="11" r="4.5" />
                <circle cx="28" cy="13.5" r="2" />
            </svg>
            <span class="min-w-0">
                <span class="block leading-tight">{{ chipLabel ?? title }}</span>
                <span
                    v-if="steps"
                    data-strip-steps
                    class="mt-0.5 flex items-center gap-1.5 text-[12px] leading-tight font-normal"
                >
                    Less
                    <span class="flex" aria-hidden="true">
                        <span
                            v-for="r in rows"
                            :key="r.key"
                            class="h-2.5 w-4"
                            :style="{ background: r.colour }"
                        />
                    </span>
                    More
                </span>
            </span>
            <svg viewBox="0 0 12 12" class="size-3 shrink-0" aria-hidden="true">
                <path
                    d="M2 7.5 6 4l4 3.5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.6"
                />
            </svg>
        </button>
        <div
            v-if="hasBars"
            ref="stripEl"
            role="group"
            aria-label="Show only these parties"
            data-legend-parties
            class="flex min-w-0 flex-1 gap-1.5 overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
            <button
                v-for="r in sorted"
                :key="r.key"
                type="button"
                :data-strip-key="r.key"
                :aria-pressed="isOn(r.key)"
                :aria-label="`${r.name ?? r.label}: ${r.count}. Show only these`"
                class="flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border bg-surface px-2.5 shadow-sm"
                :class="
                    isOn(r.key)
                        ? 'border-ink font-semibold ring-1 ring-ink ring-inset'
                        : 'border-hairline'
                "
                @click="toggleInStrip(r.key)"
            >
                <span
                    class="size-3 rounded-[2px] border border-hairline"
                    :style="{ background: r.colour }"
                    aria-hidden="true"
                />
                {{ r.label }}
                <span class="text-muted-ink tabular-nums">{{ r.count }}</span>
            </button>
            <button
                v-if="table && !filtered"
                type="button"
                data-strip-table
                class="flex min-h-11 shrink-0 items-center rounded-md border border-hairline bg-surface px-3 font-medium shadow-sm"
                @click="emit('table')"
            >
                Table
            </button>
        </div>
        <button
            v-if="table && !hasBars"
            type="button"
            data-strip-table
            class="flex min-h-11 shrink-0 items-center rounded-md border border-hairline bg-surface px-3 font-medium shadow-sm"
            @click="emit('table')"
        >
            Table
        </button>
    </div>
    <div
        v-else
        class="flex flex-col rounded-md border border-hairline bg-surface text-[13px] text-ink shadow-sm"
        :class="open ? 'w-80 max-w-[calc(100vw-1.5rem)]' : 'max-w-[16rem]'"
        :style="open && maxHeight ? { maxHeight } : undefined"
    >
        <button
            type="button"
            class="flex min-h-11 w-full shrink-0 items-center gap-2 px-3 text-left font-semibold [word-spacing:0.12em]"
            :aria-expanded="open"
            @click="open = !open"
        >
            <svg
                v-if="!open && circles"
                width="30"
                height="16"
                class="shrink-0 fill-muted-ink"
                aria-hidden="true"
            >
                <circle cx="8" cy="8" r="7.5" />
                <circle cx="21" cy="11" r="4.5" />
                <circle cx="28" cy="13.5" r="2" />
            </svg>
            <span
                v-if="!open && !circles"
                class="flex -space-x-0.5"
                aria-hidden="true"
            >
                <span
                    v-for="r in sorted.slice(0, 4)"
                    :key="r.key"
                    class="size-3 rounded-[2px] border border-surface"
                    :style="{ background: r.colour }"
                />
            </span>
            <span class="flex-1">{{
                open ? title : (chipLabel ?? title)
            }}</span>
            <svg
                viewBox="0 0 12 12"
                class="size-3 transition-transform"
                :class="open ? 'rotate-180' : ''"
                aria-hidden="true"
            >
                <path
                    d="M2 4.5 6 8l4-3.5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.6"
                />
            </svg>
        </button>
        <div v-if="open" class="min-h-0 flex-1 overflow-y-auto px-3 pb-1">
            <p v-if="lead" data-legend-lead class="pb-2 text-[14px] leading-snug">
                {{ lead }}
            </p>
            <button
                v-if="sized != null"
                type="button"
                role="switch"
                :aria-checked="sized"
                data-size-by-voters
                class="flex min-h-11 w-full items-center justify-between gap-3 text-left text-[14px]"
                @click="emit('size', !sized)"
            >
                Show as circles, sized by voters
                <span
                    class="flex h-6 w-10 shrink-0 items-center rounded-full border border-ink p-[3px]"
                    :class="sized ? 'justify-end bg-ink' : ''"
                    aria-hidden="true"
                    ><span
                        class="size-4 rounded-full"
                        :class="sized ? 'bg-surface' : 'bg-ink'"
                /></span>
            </button>
            <p v-if="sized" class="pb-1.5" data-size-note>
                The colour is the party that holds the seat. A bigger circle
                means more registered voters there. It does not mean more votes
                for that party.
            </p>
            <CircleKey
                v-if="circles"
                v-bind="circles"
                @level="(l) => emit('circleLevel', l)"
            />
            <LeadersStrip
                v-if="leaders?.length"
                :rows="leaders"
                @pick="(row) => emit('leader', row)"
            />
            <template v-if="outline">
                <!-- The MCA view: the MPs' outlines, then the MCAs' fills, each with its own counts -->
                <section
                    data-legend-section="outline"
                    class="mb-1.5"
                    :aria-labelledby="`${uid}-outline`"
                >
                    <h4
                        :id="`${uid}-outline`"
                        class="flex items-center gap-1.5 py-1 font-semibold"
                    >
                        <span
                            class="inline-block size-3 shrink-0 rounded-[2px] border-[3px] border-muted-ink"
                            aria-hidden="true"
                        />{{ outline.title }}
                    </h4>
                    <LegendRows
                        :rows="outline.rows"
                        :highlighted="outline.highlighted"
                        what="outlines"
                        seat="MP"
                        @toggle="(key) => emit('toggleOutline', key)"
                        @party="(abbrev) => emit('party', abbrev)"
                    />
                </section>
                <section data-legend-section="fill" :aria-labelledby="`${uid}-fill`">
                    <h4
                        :id="`${uid}-fill`"
                        class="flex items-center gap-1.5 py-1 font-semibold"
                    >
                        <span
                            class="inline-block size-3 shrink-0 rounded-[2px] bg-muted-ink"
                            aria-hidden="true"
                        />{{ fillTitle }}
                    </h4>
                    <LegendRows
                        :rows="rows"
                        :highlighted="highlighted"
                        seat="MCA"
                        @toggle="(key) => emit('toggle', key)"
                        @party="(abbrev) => emit('party', abbrev)"
                    />
                </section>
            </template>
            <LegendRows
                v-else-if="rows.length"
                :rows="rows"
                :highlighted="highlighted"
                @toggle="(key) => emit('toggle', key)"
                @party="(abbrev) => emit('party', abbrev)"
            />
        </div>
        <!-- Outside the scrolling rows, so the source, "Show all" and "Share this view" stay in view when the legend is capped -->
        <div
            v-if="open && (filtered || note || shareable || table)"
            class="shrink-0 px-3 pb-2"
        >
            <div
                v-if="filtered || shareable || table"
                class="flex flex-wrap items-center gap-2"
            >
                <button
                    v-if="filtered"
                    type="button"
                    data-onboarding="legend-clear"
                    class="min-h-11 w-full text-left text-[14px] underline underline-offset-4"
                    @click="emit('clear')"
                >
                    Show all
                </button>
                <button
                    v-if="table"
                    type="button"
                    data-open-table
                    class="flex min-h-11 flex-auto items-center justify-center gap-2 rounded-md border border-ink px-3 text-[14px] font-medium hover:bg-ground"
                    @click="emit('table')"
                >
                    <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true">
                        <path
                            d="M1.8 2.8h12.4v10.4H1.8zM1.8 6.3h12.4M1.8 9.8h12.4M6.6 6.3v6.9"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.3"
                        />
                    </svg>
                    See the full table
                </button>
                <button
                    v-if="shareable"
                    type="button"
                    data-share-view
                    data-onboarding="share-view"
                    class="flex min-h-11 flex-auto items-center justify-center rounded-md px-3 text-[14px] font-medium"
                    :class="
                        shareEmphasis
                            ? 'bg-ink text-surface'
                            : 'border border-hairline text-ink hover:bg-ground'
                    "
                    @click="emit('share')"
                >
                    Share this view
                </button>
            </div>
            <SourceNote v-if="noteParts" class="mt-1" :parts="noteParts" />
            <p v-else-if="note" class="mt-1 text-[12px] text-muted-ink">
                {{ note }}
            </p>
        </div>
    </div>
</template>
