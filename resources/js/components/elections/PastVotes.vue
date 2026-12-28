<script setup lang="ts">
// How a place voted: the presidential elections since 2013, then who won its seats. Presidential
// results are published county by county, so inside a county they are the county's.
import { computed, ref, watch } from 'vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import {
    type CountyOutlines,
    type ElectionsData,
    electionName,
} from '@/lib/elections';
import { SEAT_LABEL } from '@/lib/legend';
import type { SeatKey } from '@/lib/map/colouring';
import type { MapLevel } from '@/lib/map/levels';
import type { ThemeName } from '@/lib/map/theme';
import { LEVEL_PLURAL } from '@/lib/places';
import { flowColours } from '@/lib/seatFlow';
import type { PartyRecords } from '@/lib/partyRecord';
import type { SeatsData } from '@/lib/seats';
import type { Unit, UnitIndex } from '@/lib/units';
import PresidentialResult from './PresidentialResult.vue';
import SeatFlowChart from './SeatFlowChart.vue';
import SeatGrid from './SeatGrid.vue';
import SeatHistory from './SeatHistory.vue';
import ShareMaps from './ShareMaps.vue';
import TurnoutBars from './TurnoutBars.vue';

const props = defineProps<{
    index: UnitIndex;
    seats: SeatsData;
    elections: ElectionsData;
    outlines: CountyOutlines | null;
    theme: ThemeName;
    unit: Unit | null;
    records?: PartyRecords | null;
}>();
const emit = defineEmits<{
    go: [unit: Unit | null];
    /** "Share a picture" of the election on screen, in the county the figures are for. */
    share: [date: string, county: Unit | null];
}>();

/** The county the presidential figures are for: the place, or the one it is in. */
const county = computed<Unit | null>(() => {
    const u = props.unit;
    if (!u || u.l === 'province') return null;
    return u.l === 'county'
        ? u
        : (props.index.ancestors(u.l, u.c).find((a) => a.l === 'county') ??
              null);
});
const countyName = computed(() =>
    county.value ? `${county.value.n} county` : 'Kenya',
);

const votes = computed(() => props.elections.presidential);
const date = ref(votes.value[votes.value.length - 1]?.date ?? '');
const election = computed(
    () =>
        votes.value.find((e) => e.date === date.value) ??
        votes.value[votes.value.length - 1],
);

// ---- the seats --------------------------------------------------------------------------
/** Which seats a place has many of: all of Kenya's, a county's MPs and MCAs, a constituency's MCAs. */
const choices = computed<SeatKey[]>(() =>
    !props.unit || props.unit.l === 'province'
        ? ['governor', 'senator', 'woman_rep', 'mp', 'mca']
        : props.unit.l === 'county'
          ? ['mp', 'mca']
          : props.unit.l === 'constituency'
            ? ['mca']
            : [],
);
const chosen = ref<SeatKey>('mp');
const seat = computed(() =>
    choices.value.includes(chosen.value) ? chosen.value : choices.value[0],
);
const LEVEL_OF: Record<SeatKey, MapLevel> = {
    governor: 'county',
    senator: 'county',
    woman_rep: 'county',
    mp: 'constituency',
    mca: 'ward',
};
const NOUN: Record<SeatKey, string> = {
    governor: 'governors',
    senator: 'senators',
    woman_rep: 'Woman Reps',
    mp: 'MPs',
    mca: 'MCAs',
};
const units = computed<Unit[]>(() => {
    const u = props.unit;
    const level = seat.value && LEVEL_OF[seat.value];
    if (!level) return [];
    return props.index
        .all()
        .filter(
            (x) =>
                x.l === level &&
                (!u ||
                    u.l === 'province' ||
                    props.index
                        .ancestors(x.l, x.c)
                        .some((a) => a.l === u.l && a.c === u.c)),
        )
        .sort((a, b) => a.c - b.c);
});
const codes = computed(() => units.value.map((u) => u.c));
/** Under this many seats the flow is a few slabs; the list below says it better. */
const FLOW_FROM = 6;
/** All 1,450 wards in one list would be endless on a phone: that is what choosing a county is for. */
const LIST_UP_TO = 300;
const colourOf = computed(() => flowColours(props.seats));
const seatsTitle = computed(() =>
    seat.value
        ? `Which parties won the ${NOUN[seat.value]}’ seats${props.unit ? ` in ${props.unit.n}` : ''}`
        : '',
);
const seatSources = computed(() => [
    'Source: IEBC declarations in the Kenya Gazette, ',
    ...props.elections.winners.flatMap((e, i) => [
        ...(i ? [', '] : []),
        { text: e.date.slice(0, 4), url: e.sources[0] },
    ]),
    '. As declared after each general election, before any by-election.',
]);
watch(choices, (c) => {
    if (c.length && !c.includes(chosen.value)) chosen.value = c[0];
});
</script>

<template>
    <div v-if="election" class="space-y-10">
        <section>
            <h2
                class="text-[25px] leading-[1.2] font-semibold text-balance"
                style="font-variation-settings: 'wdth' 100"
            >
                How {{ countyName }} voted for president
            </h2>
            <p
                v-if="county && unit && unit.l !== 'county'"
                class="mt-1 text-[14px] text-muted-ink"
            >
                These are the whole county’s votes. IEBC’s county results are
                the smallest area with a confirmed total for every election
                here.
            </p>
            <div
                class="mt-4 flex border-b border-hairline"
                role="group"
                aria-label="Election"
            >
                <button
                    v-for="e in votes"
                    :key="e.date"
                    type="button"
                    :data-election="e.date"
                    :aria-pressed="e.date === election.date"
                    class="relative min-h-11 flex-1 px-0.5 text-[13px] leading-tight"
                    :class="
                        e.date === election.date
                            ? 'font-semibold text-ink'
                            : 'text-muted-ink'
                    "
                    @click="date = e.date"
                >
                    {{ electionName(e.date, votes) }}
                    <span
                        v-if="e.date === election.date"
                        class="absolute inset-x-1 -bottom-px h-[3px] bg-ink"
                        aria-hidden="true"
                    />
                </button>
            </div>
            <PresidentialResult
                class="mt-4"
                :election="election"
                :county="county?.c ?? null"
                :name="countyName"
                :records="records"
            />
            <button
                type="button"
                data-share-result
                class="mt-3 min-h-11 rounded-md border border-ink px-4 text-[15px] font-medium"
                @click="emit('share', election.date, county)"
            >
                Share a picture
            </button>
        </section>

        <ShareMaps
            v-if="outlines"
            :election="election"
            :outlines="outlines"
            :index="index"
            :theme="theme"
            :county="county?.c ?? null"
            @go="(u) => emit('go', u)"
        />

        <TurnoutBars :elections="votes" :county="county?.c ?? null" />

        <SeatHistory
            v-if="unit && unit.l !== 'province'"
            :winners="elections.winners"
            :index="index"
            :seats="seats"
            :unit="unit"
            :colour-of="colourOf"
        />

        <section v-if="seat && units.length" data-chart="seats">
            <h2 class="text-[18px] leading-snug font-semibold text-balance">
                {{ seatsTitle }}
            </h2>
            <div
                v-if="choices.length > 1"
                class="mt-2 flex flex-wrap gap-1.5"
                role="group"
                aria-label="Seat"
            >
                <button
                    v-for="s in choices"
                    :key="s"
                    type="button"
                    :data-seat-choice="s"
                    :aria-pressed="s === seat"
                    class="min-h-11 rounded-md border px-3 text-[14px]"
                    :class="
                        s === seat
                            ? 'border-ink bg-ink font-medium text-surface'
                            : 'border-hairline'
                    "
                    @click="chosen = s"
                >
                    {{ SEAT_LABEL[s] }}
                </button>
            </div>
            <template v-if="units.length >= FLOW_FROM">
                <p class="mt-3 text-[14px] text-muted-ink">
                    Each band is a group of seats, followed down from one
                    election to the next. Press a party to follow its seats.
                </p>
                <SeatFlowChart
                    class="mt-4"
                    :winners="elections.winners"
                    :seat="seat"
                    :codes="codes"
                    :colour-of="colourOf"
                    :noun="NOUN[seat]"
                />
            </template>
            <SourceNote class="mt-2" :parts="seatSources">
                TNA and URP merged into the Jubilee Party (JP) in 2016. A party
                that merged or changed its name counts here as a different
                party.
            </SourceNote>
            <h3 class="mt-6 mb-1 text-[15px] font-medium">
                {{
                    units.length <= LIST_UP_TO
                        ? `The winning party, ${LEVEL_PLURAL[LEVEL_OF[seat]].replace(/ies$/, 'y').replace(/s$/, '')} by ${LEVEL_PLURAL[LEVEL_OF[seat]].replace(/ies$/, 'y').replace(/s$/, '')}`
                        : ''
                }}
            </h3>
            <SeatGrid
                v-if="units.length <= LIST_UP_TO"
                :winners="elections.winners"
                :seat="seat"
                :units="units"
                :colour-of="colourOf"
                @go="(u) => emit('go', u)"
            />
            <p v-else class="text-[14px]">
                For the winner in each ward, press a county on the maps above,
                then “See every vote”.
            </p>
        </section>
    </div>
</template>
