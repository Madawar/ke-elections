<script setup lang="ts">
// The Elections section: the coming election, how Kenya voted before, and how the parties have
// grouped and regrouped, and what has happened since the last one. Four pages with addresses of
// their own, switched at the top. Its data is fetched the first time the section is opened.
import { computed, onMounted, ref, shallowRef } from 'vue';
import PlaceTrail from '@/components/places/PlaceTrail.vue';
import TimelineView from '@/components/timeline/TimelineView.vue';
import {
    type CountyOutlines,
    type ElectionsData,
    loadElections,
} from '@/lib/elections';
import { raceCards, resultCards } from '@/lib/export/shareLists';
import type { ShareCard } from '@/lib/export/shareView';
import { todayInKenya } from '@/lib/handbook';
import type { ThemeName } from '@/lib/map/theme';
import { type NominationsData, loadNominations } from '@/lib/nominations';
import type { PartyRecords } from '@/lib/partyRecord';
import type { SeatsData } from '@/lib/seats';
import type { TabPage } from '@/lib/tabs';
import type { Unit, UnitIndex } from '@/lib/units';
import NextElection from './NextElection.vue';
import PartyAlliances from './PartyAlliances.vue';
import PastVotes from './PastVotes.vue';

const props = defineProps<{
    page: 'elections' | 'votes' | 'alliances' | 'timeline';
    index: UnitIndex;
    seats: SeatsData;
    theme: ThemeName;
    unit: Unit | null;
    /** The address of the county outlines (public/boundaries/). */
    outlinesUrl: string;
    /** Running mates, among other things; the pages do without until it has loaded. */
    records?: PartyRecords | null;
    /** The party to pick out in Alliances. */
    follow?: string | null;
}>();
const emit = defineEmits<{
    page: [page: TabPage];
    go: [unit: Unit | null];
    /** A place named in the Timeline: open it on the map. */
    place: [unit: Unit];
    places: [];
    /** "Share a picture": the cards, and the key of the one to open on. */
    share: [cards: ShareCard[], start?: string];
}>();

const elections = shallowRef<ElectionsData | null>(null);
const nominations = shallowRef<NominationsData | null>(null);
const outlines = shallowRef<CountyOutlines | null>(null);
const loading = ref(false);
async function load() {
    if (loading.value) return;
    loading.value = true;
    await Promise.all([
        elections.value ??
            loadElections().then((d) => (elections.value = d), console.error),
        nominations.value ??
            loadNominations().then(
                (d) => (nominations.value = d),
                console.error,
            ),
        outlines.value ??
            fetch(props.outlinesUrl)
                .then((r) => {
                    if (!r.ok) throw new Error(`${r.url}: ${r.status}`);
                    return r.json();
                })
                .then((d) => (outlines.value = d), console.error),
    ]);
    loading.value = false;
}
onMounted(load);

const shareRace = () =>
    emit(
        'share',
        raceCards(
            nominations.value,
            props.records ?? null,
            todayInKenya(),
            props.theme,
        ),
    );
function shareResult(date: string, county: Unit | null) {
    if (!elections.value) return;
    const cards = resultCards(
        elections.value,
        county,
        outlines.value,
        props.theme,
    );
    emit(
        'share',
        cards,
        cards.find(
            ({ view }) => view.kind === 'result' && view.election.date === date,
        )?.key,
    );
}

const PAGES = [
    { page: 'elections', label: '2027' },
    { page: 'votes', label: 'Past votes' },
    { page: 'alliances', label: 'Alliances' },
    { page: 'timeline', label: 'Timeline' },
] as const;
const ready = computed(
    () => elections.value !== null && elections.value.presidential.length > 0,
);
</script>

<template>
    <div class="text-ink">
        <div
            class="mb-4 grid grid-cols-4 rounded-md border border-ink p-0.5"
            role="group"
            aria-label="Elections"
        >
            <button
                v-for="p in PAGES"
                :key="p.page"
                type="button"
                :data-elections-page="p.page"
                :aria-pressed="page === p.page"
                class="min-h-11 rounded-[4px] px-0.5 text-[13px] leading-tight min-[360px]:text-[14px]"
                :class="
                    page === p.page ? 'bg-ink font-medium text-surface' : ''
                "
                @click="page !== p.page && emit('page', p.page)"
            >
                {{ p.label }}
            </button>
        </div>
        <PlaceTrail
            v-if="page !== 'alliances' && page !== 'timeline'"
            :index="index"
            :unit="unit"
            @go="(u) => emit('go', u)"
        />

        <NextElection
            v-if="page === 'elections'"
            :index="index"
            :seats="seats"
            :nominations="nominations"
            :records="records ?? null"
            :contests="elections?.contests ?? []"
            :unit="unit"
            @handbook="emit('page', 'handbook')"
            @places="emit('places')"
            @share="shareRace"
        />
        <template v-else-if="ready">
            <PastVotes
                v-if="page === 'votes'"
                :index="index"
                :seats="seats"
                :elections="elections!"
                :outlines="outlines"
                :records="records ?? null"
                :theme="theme"
                :unit="unit"
                @go="(u) => emit('go', u)"
                @share="shareResult"
            />
            <TimelineView
                v-else-if="page === 'timeline'"
                :index="index"
                :seats="seats"
                :elections="elections"
                :records="records ?? null"
                :nominations="nominations"
                @page="(p) => emit('page', p)"
                @place="(u) => emit('place', u)"
            />
            <PartyAlliances
                v-else
                :elections="elections!"
                :seats="seats"
                :checked-on="nominations?.checked_on ?? null"
                :follow="follow"
            />
        </template>
        <p v-else-if="loading" class="py-6 text-[15px] text-muted-ink">
            Loading the results
        </p>
        <div v-else class="py-6 text-[15px]">
            <p>
                The results have not loaded. Connect to the internet and try
                again; after that they work offline too.
            </p>
            <button
                type="button"
                class="mt-3 min-h-11 rounded-md bg-ink px-4 font-medium text-surface"
                @click="load"
            >
                Try again
            </button>
        </div>
        <button
            type="button"
            data-open-sources
            class="mt-8 min-h-11 text-[14px] underline underline-offset-4"
            @click="emit('page', 'sources')"
        >
            All sources
        </button>
    </div>
</template>
