<script setup lang="ts">
// The record of a party beside its seats: what has been disputed, and what it did at past elections,
// with a way to its alliances.
import { computed } from 'vue';
import {
    type PartyRecords,
    candidacyText,
    disputesOf,
    electionTitle,
    seatsWon,
} from '@/lib/partyRecord';
import DisputeRecord from './DisputeRecord.vue';

const props = defineProps<{
    abbrev: string;
    /** Its name now: a past election prints the name it had then, if that was another. */
    name: string;
    records: PartyRecords;
    /** The page is about one county or constituency; this record is still all of Kenya's. */
    scoped?: boolean;
}>();
const emit = defineEmits<{ alliances: [abbrev: string] }>();

const disputes = computed(() => disputesOf(props.records, props.abbrev));
const history = computed(() =>
    (props.records.history[props.abbrev] ?? []).filter(
        (e) => e.candidate || seatsWon(e),
    ),
);
</script>

<template>
    <div class="space-y-6">
        <section v-if="disputes.length" data-disputes>
            <h3 class="mb-2 text-[15px] font-semibold">Disputes</h3>
            <DisputeRecord
                v-for="d in disputes"
                :key="d.id"
                :dispute="d"
                :page="abbrev"
            />
        </section>

        <section v-if="history.length" data-history>
            <h3 class="text-[15px] font-semibold">
                Earlier elections{{ scoped ? ', across Kenya' : '' }}
            </h3>
            <ul class="mt-2 divide-y divide-hairline border-y border-hairline">
                <li v-for="e in history" :key="e.date" class="py-2 text-[14px]">
                    <p class="font-medium">
                        {{ electionTitle(e.date)
                        }}<span
                            v-if="e.name && e.name !== name"
                            class="font-normal text-muted-ink"
                            >, as {{ e.name }}</span
                        >
                    </p>
                    <p v-if="e.candidate" data-candidate>
                        {{ candidacyText(records, e) }}
                    </p>
                    <p v-if="seatsWon(e)">Won {{ seatsWon(e) }}.</p>
                </li>
            </ul>
        </section>

        <button
            v-if="records.allied.includes(abbrev)"
            type="button"
            data-alliances
            class="!-mt-3 block min-h-11 text-[14px] underline underline-offset-4"
            @click="emit('alliances', abbrev)"
        >
            Its alliances, election by election
        </button>
    </div>
</template>
