<script setup lang="ts">
// The nominations before this one: how crowded each race was, how many stood without a party, and
// how many disputes followed. Kenya-wide; IEBC published nothing comparable by county.
import { computed } from 'vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import type { Contest } from '@/lib/elections';
import { BALLOT_LABEL } from '@/lib/nominations';
import { ROUNDS, perSeat, totalsByYear } from '@/lib/pastNominations';
import type { Part } from '@/lib/sources';
import { fmt } from '@/lib/stats';

const props = defineProps<{ contests: readonly Contest[] }>();

const totals = computed(() => totalsByYear(props.contests));
const years = computed(() => totals.value.map((t) => t.year));
const rows = computed(() => {
    const seats = [...new Set(props.contests.map((c) => c.seat))];
    return seats.map((seat) => ({
        seat,
        title: BALLOT_LABEL[seat],
        cells: years.value.map((year) =>
            props.contests.find((c) => c.year === year && c.seat === seat)!,
        ),
    }));
});
const most = computed(() => Math.max(1, ...props.contests.map(perSeat)));
const one = (c: Contest) =>
    c.seat === 'president' ? String(c.candidates) : perSeat(c).toFixed(1);
const parts = computed<Part[]>(() => {
    const seen = new Map(props.contests.map((c) => [c.year, c]));
    return [
        'Source: ',
        ...[...seen.values()].flatMap((c, i) => [
            ...(i ? ['; '] : []),
            { text: c.source_ref, url: c.source_url },
        ]),
        '. IEBC’s own tables differ by a few candidates.',
    ];
});
</script>

<template>
    <section data-chart="past-nominations">
        <h2 class="text-[18px] leading-snug font-semibold">
            How crowded the ballot has been
        </h2>
        <p class="mt-1 text-[14px] text-muted-ink">
            People cleared to stand, for each seat in Kenya, on average.
        </p>
        <table class="mt-3 w-full table-fixed border-collapse text-[14px]">
            <colgroup>
                <col class="w-[37%]" />
                <col v-for="y in years" :key="y" />
            </colgroup>
            <thead>
                <tr class="border-b border-ink text-left">
                    <th scope="col"><span class="sr-only">Seat</span></th>
                    <th
                        v-for="y in years"
                        :key="y"
                        scope="col"
                        class="pb-1 font-semibold tabular-nums"
                    >
                        {{ y }}
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="r in rows"
                    :key="r.seat"
                    class="border-b border-hairline"
                >
                    <th
                        scope="row"
                        class="py-2 pr-2 text-left leading-snug font-normal"
                    >
                        {{ r.title }}
                    </th>
                    <td
                        v-for="c in r.cells"
                        :key="c.year"
                        class="py-2 pr-3 align-middle tabular-nums"
                        :title="`${fmt(c.candidates)} candidates, ${fmt(c.independents)} of them independent`"
                    >
                        {{ one(c) }}
                        <span
                            class="mt-1 block h-1.5 rounded-r-[3px] bg-ink"
                            :style="{ width: `${(perSeat(c) / most) * 100}%` }"
                            aria-hidden="true"
                        />
                    </td>
                </tr>
            </tbody>
        </table>

        <h3 class="mt-7 text-[16px] font-semibold">
            Out of every 100 candidates, how many stood without a party
        </h3>
        <dl class="mt-2 space-y-1.5">
            <div
                v-for="t in totals"
                :key="t.year"
                class="grid grid-cols-[3rem_1fr] items-center"
                :data-independents="t.year"
            >
                <dt class="text-[14px] tabular-nums">{{ t.year }}</dt>
                <dd class="relative m-0 h-7 bg-ground">
                    <span
                        class="absolute inset-y-0 left-0 rounded-r-[4px] bg-ink"
                        :style="{ width: `${t.per100}%` }"
                        aria-hidden="true"
                    />
                    <span
                        class="absolute inset-y-0 flex items-center text-[14px] tabular-nums"
                        :style="{ left: `calc(${t.per100}% + 0.6rem)` }"
                    >
                        <span class="font-medium">{{
                            Math.round(t.per100)
                        }}</span>
                        <span class="ml-2 text-[13px] text-muted-ink"
                            >{{ fmt(t.independents) }} of
                            {{ fmt(t.candidates) }}</span
                        >
                    </span>
                </dd>
            </div>
        </dl>
        <SourceNote class="mt-2" :parts="parts" />

        <h3 class="mt-7 text-[16px] font-semibold">
            Party primaries and the disputes after them
        </h3>
        <dl class="mt-2 border-t border-hairline">
            <div
                v-for="r in ROUNDS"
                :key="r.year"
                class="grid grid-cols-[3rem_1fr] border-b border-hairline py-2.5 text-[14px]"
            >
                <dt class="font-medium tabular-nums">{{ r.year }}</dt>
                <dd class="m-0">
                    {{ r.primaries }} {{ r.tribunal }} {{ r.commission }}
                    <SourceNote
                        class="mt-0.5"
                        :parts="['Source: ', ...r.sources]"
                    />
                </dd>
            </div>
        </dl>
        <p class="mt-3 text-[14px]">
            No party has published how many people applied for its tickets, or
            how many it gave without a primary.
        </p>
    </section>
</template>
