<script setup lang="ts">
// One seat per line and one election per column: the party that won it each time. Press a line to
// go to that place.
import { computed, ref, watch } from 'vue';
import type { GeneralElection } from '@/lib/elections';
import type { SeatKey } from '@/lib/map/colouring';
import type { Unit } from '@/lib/units';

const props = defineProps<{
    winners: readonly GeneralElection[];
    seat: SeatKey;
    units: readonly Unit[];
    colourOf: (party: string) => string;
}>();
const emit = defineEmits<{ go: [unit: Unit] }>();

const FEW = 10;
const all = ref(false);
watch([() => props.seat, () => props.units], () => (all.value = false));
const shown = computed(() =>
    all.value || props.units.length <= FEW + 2
        ? props.units
        : props.units.slice(0, FEW),
);
const party = (e: GeneralElection, u: Unit) => e.seats[props.seat]?.[u.c]?.[1];
</script>

<template>
    <div data-chart="seat-grid">
        <div
            class="grid grid-cols-[1fr_repeat(3,3.9rem)] gap-x-1 border-b border-ink pb-1.5 text-[13px] font-medium"
            aria-hidden="true"
        >
            <span />
            <span v-for="e in winners" :key="e.date" class="tabular-nums">{{
                e.date.slice(0, 4)
            }}</span>
        </div>
        <ul>
            <li v-for="u in shown" :key="u.c" class="border-b border-hairline">
                <button
                    type="button"
                    :data-seat-row="u.c"
                    class="grid min-h-11 w-full grid-cols-[1fr_repeat(3,3.9rem)] items-center gap-x-1 text-left active:bg-ground"
                    @click="emit('go', u)"
                >
                    <span
                        class="pr-1 text-[14px] leading-tight break-words underline decoration-hairline underline-offset-4"
                        >{{ u.n }}</span
                    >
                    <span
                        v-for="e in winners"
                        :key="e.date"
                        class="flex min-w-0 items-center gap-1 text-[12px]"
                    >
                        <template v-if="party(e, u)">
                            <span
                                class="size-2.5 shrink-0"
                                :style="{ background: colourOf(party(e, u)!) }"
                                aria-hidden="true"
                            />
                            <span class="sr-only"
                                >{{ e.date.slice(0, 4) }}:</span
                            >
                            <span class="truncate">{{ party(e, u) }}</span>
                        </template>
                        <span v-else class="text-muted-ink">No record</span>
                    </span>
                </button>
            </li>
        </ul>
        <button
            v-if="shown.length < units.length"
            type="button"
            class="min-h-11 text-[14px] underline underline-offset-4"
            @click="all = true"
        >
            Show all {{ units.length }}
        </button>
    </div>
</template>
