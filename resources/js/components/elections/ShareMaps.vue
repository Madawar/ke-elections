<script setup lang="ts">
// A small map of Kenya for each candidate, shaded by their share of each county's votes on one
// scale, so a shade means the same on every map. Shares, not winners: a county that split evenly
// looks split. Press a county to read it on all the maps at once.
import { computed, ref, watch } from 'vue';
import {
    type CountyOutlines,
    MAPPED_FROM,
    type PresidentialElection,
    SHARE_LABELS,
    formatShare,
    mappedCandidates,
    shareStep,
    sharesByCounty,
} from '@/lib/elections';
import type { ThemeName } from '@/lib/map/theme';
import { STAT_RAMPS } from '@/lib/stats';
import type { Unit, UnitIndex } from '@/lib/units';

const props = defineProps<{
    election: PresidentialElection;
    outlines: CountyOutlines;
    index: UnitIndex;
    theme: ThemeName;
    county: number | null;
}>();
const emit = defineEmits<{ go: [unit: Unit] }>();

const picked = ref<number | null>(props.county);
watch(
    () => props.county,
    (c) => (picked.value = c),
);
const pickedUnit = computed(() =>
    picked.value === null ? null : props.index.get('county', picked.value),
);
const maps = computed(() =>
    mappedCandidates(props.election).map((c) => ({
        ...c,
        shares: sharesByCounty(props.election, c.index),
    })),
);
const ramp = computed(() => STAT_RAMPS[props.theme]);
const codes = computed(() => Object.keys(props.outlines.counties).map(Number));
const noData = computed(() =>
    maps.value.some((m) => m.shares.size < codes.value.length),
);
const fill = (shares: Map<number, number>, code: number) => {
    const share = shares.get(code);
    return share === undefined
        ? 'var(--no-votes)'
        : ramp.value[shareStep(share)];
};
const box = computed(
    () => `-6 -6 ${props.outlines.width + 12} ${props.outlines.height + 12}`,
);
const inPicked = (shares: Map<number, number>) => {
    const share = picked.value === null ? undefined : shares.get(picked.value);
    return share === undefined ? 'no votes printed' : formatShare(share);
};
/** Which county is under the finger, wherever on the drawing it is pressed. */
function pick(e: MouseEvent) {
    const code = (e.target as Element).getAttribute('data-county');
    if (code)
        picked.value = picked.value === Number(code) ? null : Number(code);
}
</script>

<template>
    <section v-if="maps.length" data-chart="share-maps">
        <h2 class="text-[18px] leading-snug font-semibold">
            Where the votes came from
        </h2>
        <p class="mt-1 text-[14px] text-muted-ink">
            Each candidate’s share of the votes in every county. Press a county
            to compare.
        </p>
        <div
            class="mt-3 grid gap-x-3 gap-y-4"
            :class="maps.length === 1 ? 'grid-cols-1' : 'grid-cols-2'"
        >
            <figure
                v-for="m in maps"
                :key="m.index"
                class="m-0 min-w-0"
                :class="maps.length === 1 ? 'mx-auto w-3/5' : ''"
                data-share-map
            >
                <figcaption class="text-[14px] leading-tight font-medium">
                    {{ m.name }}
                </figcaption>
                <p class="text-[13px] text-muted-ink tabular-nums">
                    <template v-if="pickedUnit"
                        ><span class="font-semibold text-ink">{{
                            inPicked(m.shares)
                        }}</span>
                        in {{ pickedUnit.n }}</template
                    ><template v-else
                        >{{ formatShare(m.share) }} in Kenya</template
                    >
                </p>
                <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events -->
                <svg
                    :viewBox="box"
                    class="mt-1 block w-full touch-manipulation"
                    aria-hidden="true"
                    @click="pick"
                >
                    <path
                        v-for="code in codes"
                        :key="code"
                        :data-county="code"
                        :d="outlines.counties[code]"
                        :fill="fill(m.shares, code)"
                        class="cursor-pointer stroke-surface"
                        stroke-width="3"
                        stroke-linejoin="round"
                    />
                    <path
                        v-if="picked !== null"
                        :d="outlines.counties[picked]"
                        class="pointer-events-none fill-none stroke-ink"
                        stroke-width="9"
                        stroke-linejoin="round"
                    />
                </svg>
            </figure>
        </div>
        <ul class="mt-3 flex text-[12px] text-muted-ink" aria-label="Shades">
            <li
                v-for="(label, i) in SHARE_LABELS"
                :key="label"
                class="min-w-0 flex-1 pr-1 leading-tight"
            >
                <span
                    class="mb-1 block h-2.5"
                    :style="{ background: ramp[i] }"
                    aria-hidden="true"
                />{{ label }}
            </li>
        </ul>
        <p v-if="noData" class="mt-2 text-[13px] text-muted-ink">
            The palest counties have no votes printed by IEBC.
        </p>
        <div class="mt-1 flex flex-wrap items-center gap-x-5">
            <button
                v-if="pickedUnit && picked !== county"
                type="button"
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="emit('go', pickedUnit)"
            >
                See every vote in {{ pickedUnit.n }}
            </button>
            <button
                v-if="picked !== null"
                type="button"
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="picked = null"
            >
                All of Kenya
            </button>
        </div>
        <details class="mt-1">
            <summary
                class="flex min-h-11 cursor-pointer items-center text-[14px] underline underline-offset-4"
            >
                As a table
            </summary>
            <table class="w-full text-[13px]">
                <thead>
                    <tr class="border-b border-ink text-left align-bottom">
                        <th scope="col" class="py-1.5 pr-2 font-medium">
                            County
                        </th>
                        <th
                            v-for="m in maps"
                            :key="m.index"
                            scope="col"
                            class="py-1.5 pl-2 text-right font-medium"
                        >
                            {{ m.name }}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="code in codes"
                        :key="code"
                        class="border-b border-hairline"
                    >
                        <th
                            scope="row"
                            class="py-1.5 pr-2 text-left font-normal"
                        >
                            {{ index.get('county', code)?.n }}
                        </th>
                        <td
                            v-for="m in maps"
                            :key="m.index"
                            class="py-1.5 pl-2 text-right tabular-nums"
                        >
                            {{
                                m.shares.has(code)
                                    ? formatShare(m.shares.get(code)!)
                                    : 'None printed'
                            }}
                        </td>
                    </tr>
                </tbody>
            </table>
        </details>
        <p class="mt-1 text-[12px] text-muted-ink">
            Candidates with less than {{ MAPPED_FROM }}% of Kenya’s votes are in
            the list above, without a map.
        </p>
    </section>
</template>

<style scoped>
section {
    --no-votes: color-mix(in oklab, var(--color-hairline) 45%, transparent);
}
</style>
