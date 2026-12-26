<script setup lang="ts">
// One presidential election in a place: every candidate's share, most votes first, all drawn
// alike, then how many voted, and what the Supreme Court decided about the result.
import PartyLink from '@/components/PartyLink.vue';
import { computed } from 'vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import {
    type PresidentialElection,
    formatShare,
    notesFor,
    resultIn,
} from '@/lib/elections';
import { formatAsOf } from '@/lib/export/format';
import { type PartyRecords, runningMate } from '@/lib/partyRecord';
import { fmt } from '@/lib/stats';

const props = defineProps<{
    election: PresidentialElection;
    /** The county, or null for all of Kenya. */
    county: number | null;
    name: string;
    /** Who stood beside each candidate; the result does without until it has loaded. */
    records?: PartyRecords | null;
}>();
const mateOf = (candidate: string) =>
    runningMate(props.records ?? null, props.election.date, candidate);

const result = computed(() => resultIn(props.election, props.county));
const notes = computed(() => notesFor(props.election.date, props.county));
const day = computed(() => formatAsOf(props.election.date));
</script>

<template>
    <div data-chart="presidential">
        <p v-if="!result" class="text-[15px]">
            IEBC printed no votes for {{ name }} in the election of {{ day }}.
        </p>
        <template v-else>
            <ol class="space-y-2.5" :aria-label="`Votes in ${name}, ${day}`">
                <li v-for="r in result.rows" :key="r.index" data-candidate>
                    <div class="flex items-baseline justify-between gap-3">
                        <span class="min-w-0 text-[15px] leading-tight">
                            <span class="font-medium">{{ r.name }}</span>{{ ' '
                            }}<PartyLink
                                :abbrev="r.party"
                                class="text-[13px] text-muted-ink"
                                >{{ r.party_name }}</PartyLink
                            ><span
                                v-if="mateOf(r.name)"
                                class="block text-[13px] text-muted-ink"
                                data-with
                                >with {{ mateOf(r.name)!.running_mate }}</span
                            >
                        </span>
                        <span
                            class="shrink-0 text-[17px] font-semibold tabular-nums"
                            >{{ formatShare(r.share) }}</span
                        >
                    </div>
                    <div class="mt-1 flex items-center gap-2">
                        <span
                            class="relative h-3 flex-1 bg-ground"
                            aria-hidden="true"
                        >
                            <span
                                class="absolute inset-y-0 left-0 rounded-r-[4px] bg-ink transition-[width] duration-300 motion-reduce:transition-none"
                                :style="{ width: `${r.share}%` }"
                            />
                            <span
                                class="absolute inset-y-0 left-1/2 w-px bg-hairline"
                            />
                        </span>
                        <span
                            class="w-[5.25rem] shrink-0 text-right text-[13px] text-muted-ink tabular-nums"
                            >{{ fmt(r.votes) }}</span
                        >
                    </div>
                </li>
            </ol>
            <p class="mt-4 text-[14px]">
                {{ fmt(result.valid) }} valid votes<template
                    v-if="result.rejected !== null"
                    >, and {{ fmt(result.rejected) }} ballots rejected</template
                >.<template v-if="result.turnout !== null"
                    >{{ ' ' }}{{ result.turnout.toFixed(1) }}% of
                    {{ fmt(result.registered!) }} registered voters
                    voted.</template
                >
            </p>
        </template>
        <SourceNote
            v-for="(n, i) in notes"
            :key="i"
            :parts="n"
            class="mt-2 border-l-2 border-ink pl-3 !text-[14px] !text-ink"
            data-note
        />
        <SourceNote
            class="mt-3"
            :parts="[
                'Source: ',
                { text: election.source_ref, url: election.source_url },
                `. Election of ${day}.`,
            ]"
        />
    </div>
</template>
