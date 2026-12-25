<script setup lang="ts">
// How many of a place's registered voters voted, at each presidential election on one scale.
import { computed } from 'vue';
import {
    type PresidentialElection,
    electionName,
    resultIn,
} from '@/lib/elections';
import SourceNote from '@/components/sources/SourceNote.vue';

const props = defineProps<{
    elections: readonly PresidentialElection[];
    county: number | null;
}>();
const rows = computed(() =>
    props.elections.map((e) => ({
        date: e.date,
        name: electionName(e.date, props.elections),
        turnout: resultIn(e, props.county)?.turnout ?? null,
    })),
);
const sources = computed(() => [
    'Source: IEBC, ',
    ...props.elections.flatMap((e, i) => [
        ...(i ? [', '] : []),
        { text: electionName(e.date, props.elections), url: e.source_url },
    ]),
    '. Valid and rejected ballots, out of the voters registered for that election.',
]);
</script>

<template>
    <section data-chart="turnout">
        <h2 class="text-[18px] leading-snug font-semibold">
            Out of every 100 registered voters, how many voted
        </h2>
        <dl class="mt-3 space-y-1.5">
            <div
                v-for="r in rows"
                :key="r.date"
                class="grid grid-cols-[6.75rem_1fr] items-center"
            >
                <dt class="text-[14px]">{{ r.name }}</dt>
                <dd class="relative m-0 h-7 bg-ground">
                    <template v-if="r.turnout !== null">
                        <span
                            class="absolute inset-y-0 left-0 rounded-r-[4px] bg-ink"
                            :style="{ width: `${r.turnout}%` }"
                            aria-hidden="true"
                        />
                        <span
                            class="absolute inset-y-0 left-2.5 flex items-center text-[14px] font-medium text-surface tabular-nums"
                            >{{ Math.round(r.turnout) }}</span
                        >
                    </template>
                    <span
                        v-else
                        class="absolute inset-y-0 left-2.5 flex items-center text-[13px] text-muted-ink"
                        >None printed</span
                    >
                </dd>
            </div>
        </dl>
        <SourceNote class="mt-2" :parts="sources" />
    </section>
</template>
