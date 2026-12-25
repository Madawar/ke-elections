<script setup lang="ts">
// Where the seats of one kind went, election by election, read by scrolling down: a bar of the
// seats cut up by party for each year, and between two bars a ribbon for every group of seats that
// passed from one party to another. Press a party to follow its seats.
import { useElementSize } from '@vueuse/core';
import { computed, ref, watch } from 'vue';
import type { GeneralElection } from '@/lib/elections';
import { inkOn } from '@/lib/export/viewMix';
import type { SeatKey } from '@/lib/map/colouring';
import { fmt } from '@/lib/stats';
import {
    type FlowBlock,
    type FlowRibbon,
    OTHERS,
    UNKNOWN,
    flowTable,
    seatFlow,
} from '@/lib/seatFlow';

const props = defineProps<{
    winners: readonly GeneralElection[];
    seat: SeatKey;
    codes: readonly number[];
    colourOf: (party: string) => string;
    /** "MPs", "governors": what the seats are called. */
    noun: string;
}>();

const flow = computed(() => seatFlow(props.winners, props.seat, props.codes));
const table = computed(() => flowTable(props.winners, props.seat, props.codes));
const nameOf = (party: string) =>
    party === OTHERS
        ? 'other parties'
        : party === UNKNOWN
          ? 'seats with no confirmed record'
          : (table.value.find((r) => r.party === party)?.name ?? party);
const labelOf = (party: string) =>
    party === OTHERS ? 'Others' : party === UNKNOWN ? '?' : party;

const plot = ref<HTMLElement | null>(null);
const { width } = useElementSize(plot, { width: 328, height: 0 });
const fits = (b: FlowBlock) =>
    (b.to - b.from) * (width.value || 328) >= labelOf(b.party).length * 7.6 + 8;

/** The pressed block: the party, and the election it was pressed in. */
const chosen = ref<{ row: number; party: string } | null>(null);
watch([() => props.seat, () => props.codes], () => (chosen.value = null));
const press = (row: number, party: string) =>
    (chosen.value =
        chosen.value?.row === row && chosen.value.party === party
            ? null
            : { row, party });
const lit = (r: FlowRibbon) => {
    const c = chosen.value;
    if (!c) return true;
    return (
        (r.row === c.row && r.a === c.party) ||
        (r.row === c.row - 1 && r.b === c.party)
    );
};
const H = 100;
const path = (r: FlowRibbon) => {
    const [a0, a1] = r.top.map((x) => x * 1000);
    const [b0, b1] = r.bottom.map((x) => x * 1000);
    const m = H / 2;
    return `M${a0} 0C${a0} ${m} ${b0} ${m} ${b0} ${H}L${b1} ${H}C${b1} ${m} ${a1} ${m} ${a1} 0Z`;
};
const ribbonsAfter = (row: number) =>
    flow.value.ribbons.filter((r) => r.row === row);
/** "66 to JP, 2 to ODM", biggest first. */
const list = (ribbons: FlowRibbon[], end: 'a' | 'b') =>
    [...ribbons]
        .sort((x, y) => y.seats - x.seats)
        .map(
            (r) =>
                `${fmt(r.seats)} ${labelOf(r[end]).replace('?', 'unknown').replace('Others', 'others')}`,
        )
        .join(', ');
const reading = computed(() => {
    const f = flow.value;
    const c = chosen.value;
    if (!c)
        return {
            title: '',
            lines: f.changed.map(
                (n, i) =>
                    `${fmt(n)} of ${fmt(f.total)} seats changed party between ${f.years[i]} and ${f.years[i + 1]}.`,
            ),
        };
    const block = f.rows[c.row].find((b) => b.party === c.party);
    const before = f.ribbons.filter(
        (r) => r.row === c.row - 1 && r.b === c.party,
    );
    const after = f.ribbons.filter((r) => r.row === c.row && r.a === c.party);
    const others =
        c.party === OTHERS && block
            ? ` (${block.members.map((m) => `${m.party} ${m.seats}`).join(', ')})`
            : '';
    const name = nameOf(c.party);
    return {
        title: `${name.charAt(0).toUpperCase()}${name.slice(1)}: ${fmt(block?.seats ?? 0)} of ${fmt(f.total)} in ${f.years[c.row]}${others}`,
        lines: [
            ...(before.length
                ? [
                      `Who held them after ${f.years[c.row - 1]}: ${list(before, 'a')}.`,
                  ]
                : []),
            ...(after.length
                ? [
                      `Who won them in ${f.years[c.row + 1]}: ${list(after, 'b')}.`,
                  ]
                : []),
        ],
    };
});
</script>

<template>
    <div data-chart="seat-flow">
        <div ref="plot" role="group" :aria-label="`Parties of the ${noun}`">
            <template v-for="(row, i) in flow.rows" :key="flow.years[i]">
                <p class="mb-1 text-[14px] font-semibold tabular-nums">
                    {{ flow.years[i] }}
                </p>
                <div class="relative h-11">
                    <button
                        v-for="b in row"
                        :key="b.party"
                        type="button"
                        :data-block="`${flow.years[i]} ${b.party}`"
                        :aria-pressed="
                            chosen?.row === i && chosen.party === b.party
                        "
                        :aria-label="`${nameOf(b.party)}, ${b.seats} in ${flow.years[i]}`"
                        class="absolute inset-y-0 px-px focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ink"
                        :style="{
                            left: `${b.from * 100}%`,
                            width: `${(b.to - b.from) * 100}%`,
                        }"
                        @click="press(i, b.party)"
                    >
                        <span
                            class="flex h-full flex-col justify-center overflow-hidden px-1 text-left leading-none transition-opacity duration-200"
                            :class="[
                                b.party === UNKNOWN
                                    ? 'border border-dashed border-muted-ink !text-ink'
                                    : '',
                                chosen?.row === i && chosen.party === b.party
                                    ? 'outline-2 -outline-offset-2 outline-ink'
                                    : '',
                            ]"
                            :style="
                                b.party === UNKNOWN
                                    ? {}
                                    : {
                                          background: colourOf(b.party),
                                          color: inkOn(colourOf(b.party)),
                                      }
                            "
                        >
                            <template v-if="fits(b)">
                                <span
                                    class="text-[12px] font-semibold whitespace-nowrap"
                                    >{{ labelOf(b.party) }}</span
                                >
                                <span class="mt-1 text-[12px] tabular-nums">{{
                                    b.seats
                                }}</span>
                            </template>
                        </span>
                    </button>
                </div>
                <svg
                    v-if="i < flow.rows.length - 1"
                    :viewBox="`0 0 1000 ${H}`"
                    preserveAspectRatio="none"
                    class="block h-20 w-full"
                    aria-hidden="true"
                >
                    <path
                        v-for="r in ribbonsAfter(i)"
                        :key="`${r.a} ${r.b}`"
                        :d="path(r)"
                        :fill="colourOf(r.a)"
                        class="transition-opacity duration-200 motion-reduce:transition-none"
                        :opacity="lit(r) ? (chosen ? 0.85 : 0.5) : 0.1"
                    />
                </svg>
            </template>
        </div>
        <div class="mt-3 min-h-[4.5rem] text-[14px]" aria-live="polite">
            <p v-if="reading.title" class="font-medium">{{ reading.title }}</p>
            <p v-for="l in reading.lines" :key="l">{{ l }}</p>
        </div>
        <details>
            <summary
                class="flex min-h-11 cursor-pointer items-center text-[14px] underline underline-offset-4"
            >
                As a table
            </summary>
            <table class="w-full text-[14px]">
                <thead>
                    <tr class="border-b border-ink text-left">
                        <th scope="col" class="py-1.5 pr-2 font-medium">
                            Party
                        </th>
                        <th
                            v-for="y in flow.years"
                            :key="y"
                            scope="col"
                            class="py-1.5 pl-3 text-right font-medium tabular-nums"
                        >
                            {{ y }}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="r in table"
                        :key="r.party"
                        class="border-b border-hairline"
                    >
                        <th
                            scope="row"
                            class="py-1.5 pr-2 text-left leading-tight font-normal"
                        >
                            {{ r.name }}
                            <span
                                v-if="r.party !== 'IND'"
                                class="text-muted-ink"
                                >{{ r.party }}</span
                            >
                        </th>
                        <td
                            v-for="(n, i) in r.seats"
                            :key="i"
                            class="py-1.5 pl-3 text-right tabular-nums"
                        >
                            {{ n || '–' }}
                        </td>
                    </tr>
                </tbody>
            </table>
        </details>
    </div>
</template>
