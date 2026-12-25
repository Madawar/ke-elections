<script setup lang="ts">
// Who won each seat that covers a place, at every general election since 2013, and who holds it
// now if that has changed since.
import PartyLink from '@/components/PartyLink.vue';
import { computed } from 'vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import {
    type GeneralElection,
    type PastHolder,
    wonSeat,
} from '@/lib/elections';
import type { SeatKey } from '@/lib/map/colouring';
import { BALLOT_LABEL, racesIn } from '@/lib/nominations';
import { findParty } from '@/lib/party';
import { type SeatsData, currentHolder } from '@/lib/seats';
import type { Unit, UnitIndex } from '@/lib/units';

const props = defineProps<{
    winners: readonly GeneralElection[];
    index: UnitIndex;
    seats: SeatsData;
    unit: Unit;
    colourOf: (party: string) => string;
}>();

const DEPTH: Record<Unit['l'], number> = {
    province: 0,
    county: 1,
    constituency: 2,
    ward: 3,
};
interface Line {
    when: string;
    won: PastHolder | null;
}
const blocks = computed(() =>
    racesIn(props.index, props.unit)
        .filter((r) => r.unit !== null)
        // The seat closest to the place first: a ward opens on its MCA. A county's own three stay
        // in the order of the ballot papers.
        .sort((a, b) => DEPTH[b.unit!.l] - DEPTH[a.unit!.l])
        .map(({ seat, unit }) => {
            const key = seat as SeatKey;
            const lines: Line[] = wonSeat(props.winners, key, unit!.c).map(
                (w) => ({ when: w.year, won: w.won }),
            );
            const now = currentHolder(props.seats, key, unit!.c);
            if (now && now.basis !== 'elected')
                lines.push({
                    when: 'Now',
                    won: {
                        year: 'now',
                        name: now.name,
                        party: now.party ?? 'IND',
                        party_name:
                            (now.party &&
                                findParty(props.seats, now.party)?.name) ||
                            'Independent',
                        source_url: now.source_url,
                    },
                });
            return {
                seat: key,
                title: BALLOT_LABEL[seat],
                place:
                    unit!.c === props.unit.c && unit!.l === props.unit.l
                        ? ''
                        : unit!.n,
                lines,
            };
        }),
);
/** The documents the names come from, once each. */
const sources = computed(() => {
    const parts: (string | { text: string; url: string })[] = ['Source: IEBC'];
    for (const e of props.winners) {
        const year = e.date.slice(0, 4);
        const urls = new Set(
            blocks.value.flatMap((b) =>
                b.lines.flatMap((l) =>
                    l.when === year && l.won ? [l.won.source_url] : [],
                ),
            ),
        );
        [...urls].forEach((url, i) =>
            parts.push(', ', {
                text: `${year} declaration${urls.size > 1 ? ` ${i + 1}` : ''}`,
                url,
            }),
        );
    }
    parts.push('. Changes after an election are not listed for 2013 and 2017.');
    return parts;
});
</script>

<template>
    <section data-chart="seat-history">
        <h2 class="text-[18px] leading-snug font-semibold">
            Who won each seat here
        </h2>
        <div
            v-for="b in blocks"
            :key="b.seat"
            class="mt-4"
            :data-history="b.seat"
        >
            <h3 class="text-[15px] font-medium">
                {{ b.title
                }}<span v-if="b.place" class="font-normal text-muted-ink">
                    for {{ b.place }}</span
                >
            </h3>
            <ol class="mt-1 border-t border-hairline">
                <li
                    v-for="l in b.lines"
                    :key="l.when"
                    class="grid grid-cols-[3rem_1fr_6.25rem] items-baseline gap-x-2 border-b border-hairline py-2 text-[14px]"
                >
                    <span class="text-muted-ink tabular-nums">{{
                        l.when
                    }}</span>
                    <template v-if="l.won">
                        <span class="min-w-0 leading-snug break-words">{{
                            l.won.name
                        }}</span>
                        <span
                            class="flex items-center gap-1.5"
                            :title="l.won.party_name"
                        >
                            <span
                                class="size-2.5 shrink-0"
                                :style="{ background: colourOf(l.won.party) }"
                                aria-hidden="true"
                            />
                            <PartyLink :abbrev="l.won.party">{{
                                l.won.party === 'IND'
                                    ? 'Independent'
                                    : l.won.party
                            }}</PartyLink>
                        </span>
                    </template>
                    <span v-else class="col-span-2 text-muted-ink"
                        >No confirmed record</span
                    >
                </li>
            </ol>
        </div>
        <SourceNote class="mt-3" :parts="sources" />
    </section>
</template>
