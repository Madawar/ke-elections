<script setup lang="ts">
// The two things to know first about a party: whether something about it is not settled, and who it
// has for president at the coming election.
import { computed } from 'vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import { formatAsOf } from '@/lib/export/format';
import { ELECTION_DAY } from '@/lib/handbook';
import { type NominationsData, STATUS_LABEL } from '@/lib/nominations';
import {
    type PartyRecords,
    disputesOf,
    isSettled,
    lastStep,
    roughDate,
    runningMate,
    runningMateText,
    sourceOf,
} from '@/lib/partyRecord';

const props = defineProps<{
    abbrev: string;
    records: PartyRecords;
    nominations: NominationsData | null;
    /** One line only: the numbers of one county or constituency are what was asked for. */
    brief?: boolean;
}>();
const emit = defineEmits<{ dispute: [id: string] }>();

const unsettled = computed(() =>
    disputesOf(props.records, props.abbrev).filter((d) => !isSettled(d)),
);
const latest = computed(() => {
    const d = unsettled.value[0];
    const step = d && lastStep(d);
    return step ? { ...d, step } : null;
});
const candidates = computed(() =>
    (props.nominations?.nominations ?? []).filter(
        (n) => n.seat === 'president' && n.party === props.abbrev,
    ),
);
const ticket = (name: string) => runningMate(props.records, ELECTION_DAY, name);
</script>

<template>
    <div class="space-y-5">
        <div
            v-if="latest"
            class="border-l-2 border-ink pl-3 text-[14px]"
            data-unsettled
        >
            <p>
                {{
                    unsettled.length > 1
                        ? `Not settled: ${unsettled.length} questions about this party. The latest is “${latest.title}”.`
                        : `Not settled: “${latest.title}”.`
                }}
                {{
                    latest.state === 'no_case'
                        ? 'No tribunal or court has been asked to decide it.'
                        : `Last step: ${latest.step.body}, ${roughDate(latest.step.date)}.`
                }}
            </p>
            <button
                type="button"
                class="min-h-11 underline underline-offset-4"
                @click="emit('dispute', latest.id)"
            >
                Read each side and the steps
            </button>
        </div>

        <section data-for-president>
            <h3 class="text-[15px] font-semibold">For president in 2027</h3>
            <template v-if="candidates.length">
                <div v-for="n in candidates" :key="n.name" class="mt-1">
                    <p class="text-[15px]">
                        <span class="font-medium">{{ n.name }}</span>,
                        {{ STATUS_LABEL[n.status].toLowerCase()
                        }}{{ n.on ? ` on ${formatAsOf(n.on)}` : '' }}
                    </p>
                    <template v-if="!brief">
                        <p class="text-[14px]" data-running-mate>
                            {{ runningMateText(records, n, ELECTION_DAY) }}
                            {{ ticket(n.name)?.notes }}
                        </p>
                        <SourceNote
                            :parts="[
                                'Source: ',
                                {
                                    text: n.source_ref ?? 'the report',
                                    url: n.source_url,
                                },
                                ...(ticket(n.name)
                                    ? [
                                          '. Running mate: ',
                                          ...sourceOf(ticket(n.name)!),
                                      ]
                                    : []),
                                '.',
                            ]"
                        />
                    </template>
                </div>
            </template>
            <p v-else class="text-[14px]">
                No candidate recorded yet<template v-if="nominations"
                    >, as of {{ formatAsOf(nominations.checked_on) }}</template
                >.
            </p>
        </section>
    </div>
</template>
