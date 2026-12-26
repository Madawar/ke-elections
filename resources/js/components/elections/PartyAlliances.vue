<script setup lang="ts">
// The Alliances page: who stood with whom at each election, every agreement with its document, and
// what changed and when. One choice of party runs through the whole page.
import PartyLink from '@/components/PartyLink.vue';
import { computed, onActivated, ref, watch } from 'vue';
import SelectField from '@/components/places/SelectField.vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import {
    DRAWN_FROM,
    allianceColumns,
    alliancesAt,
    drawnParties,
    eventsFor,
    membersOn,
    mergedInto,
    roughDate,
} from '@/lib/alliances';
import type { Alliance, AllianceKind, ElectionsData } from '@/lib/elections';
import { formatAsOf } from '@/lib/export/format';
import { todayInKenya } from '@/lib/handbook';
import { findParty } from '@/lib/party';
import type { SeatsData } from '@/lib/seats';
import type { Part } from '@/lib/sources';
import AllianceThreads from './AllianceThreads.vue';

const props = defineProps<{
    elections: ElectionsData;
    seats: SeatsData;
    /** The day the research was last checked: "now" is as of that day. */
    checkedOn: string | null;
    /** The party to pick out at first: the page was opened from that party's own. */
    follow?: string | null;
}>();

const today = ref(todayInKenya());
onActivated(() => (today.value = todayInKenya()));

/** The latest name of every party on the page. */
const names = computed(() => {
    const out = new Map<string, string>();
    for (const a of props.elections.alliances)
        for (const m of a.members) out.set(m.party, m.party_name);
    for (const e of props.elections.winners)
        for (const [abbrev, name] of Object.entries(e.parties))
            out.set(abbrev, name);
    for (const p of props.seats.parties) out.set(p.abbrev, p.name);
    return out;
});
const nameOf = (party: string) => names.value.get(party) ?? party;

const columns = computed(() =>
    allianceColumns(props.elections, props.seats, today.value),
);
const drawn = computed(() => drawnParties(props.elections.winners));
/** Everyone the page can say something about: in the drawing, an alliance or an event. */
const options = computed(() => {
    const all = new Set(drawn.value);
    for (const a of props.elections.alliances)
        for (const m of a.members) all.add(m.party);
    for (const e of props.elections.events)
        for (const p of e.parties) if (names.value.has(p)) all.add(p);
    all.delete('IND');
    return [...all]
        .map((party) => ({ party, name: nameOf(party) }))
        .sort((a, b) => a.name.localeCompare(b.name));
});
const picked = ref('');
watch(
    () => props.follow,
    (p) => {
        if (p && options.value.some((o) => o.party === p)) picked.value = p;
    },
    { immediate: true },
);
const party = computed(() => picked.value || null);

/** The chosen party's own story, one line per election. */
const story = computed(() => {
    const p = party.value;
    if (!p) return [];
    const lines: { when: string; text: string; seats: string }[] = [];
    for (const [i, c] of columns.value.entries()) {
        const when = c.now ? 'Now' : c.title;
        const before = columns.value[i - 1];
        const into =
            before &&
            mergedInto(props.elections.alliances, p, before.date, c.date);
        if (into) {
            // The party ends here; its story goes on as the other's.
            lines.push({
                when,
                text: `Became part of ${nameOf(into)}.`,
                seats: '',
            });
            break;
        }
        const alliance = alliancesAt(
            props.elections.alliances,
            c.date,
            c.now,
        ).find((a) => membersOn(a, c.date).some((m) => m.party === p));
        const others = alliance
            ? membersOn(alliance, c.date).filter((m) => m.party !== p)
            : [];
        const listed = others.slice(0, 5).map((m) => m.party);
        const more = others.length - listed.length;
        const withText = listed.length
            ? `, with ${listed.join(', ')}${more ? ` and ${more} more` : ''}`
            : '';
        const name =
            (c.now && alliance?.short_name_now) || alliance?.short_name;
        const election = props.elections.winners[i];
        const seats = election
            ? Object.values(election.seats.mp).filter(
                  // The results have the abbreviation it had then.
                  (w) => (findParty(props.seats, w[1])?.abbrev ?? w[1]) === p,
              ).length
            : null;
        lines.push({
            when,
            text: name
                ? `In ${name}${withText}.`
                : c.now
                  ? 'In no registered alliance.'
                  : 'In no alliance on record.',
            seats:
                seats === null
                    ? ''
                    : `${seats} ${seats === 1 ? 'MP' : 'MPs'} elected.`,
        });
    }
    return lines;
});

const KIND: Record<AllianceKind, string> = {
    coalition_registered: 'Registered coalition',
    electoral_pact: 'Alliance for an election',
    merger: 'Merger',
    government_arrangement: 'Agreement to govern together',
};
const lastElection = computed(
    () =>
        props.elections.winners[props.elections.winners.length - 1]?.date ?? '',
);
/** Announced for the coming election, with nothing registered yet. */
const announced = computed(() =>
    props.elections.alliances.filter(
        (a) =>
            a.kind === 'electoral_pact' &&
            a.ended === null &&
            a.formed > lastElection.value,
    ),
);
const agreements = computed(() =>
    props.elections.alliances
        .filter(
            (a) =>
                !party.value || a.members.some((m) => m.party === party.value),
        )
        .reverse(),
);
const kindOf = (a: Alliance) =>
    announced.value.includes(a) ? 'Announced, not registered' : KIND[a.kind];
const span = (a: Alliance) =>
    a.ended
        ? `${roughDate(a.formed)} to ${roughDate(a.ended)}`
        : roughDate(a.formed);

const FEW = 8;
const all = ref(false);
watch(picked, () => (all.value = false));
const events = computed(() => eventsFor(props.elections.events, party.value));
const shownEvents = computed(() =>
    all.value || events.value.length <= FEW + 2
        ? events.value
        : events.value.slice(0, FEW),
);
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');
const eventParts = (e: (typeof events.value)[number]): Part[] => [
    'Source: ',
    { text: hostOf(e.source_url), url: e.source_url },
    ...(e.second_source_url
        ? [
              ' and ',
              { text: hostOf(e.second_source_url), url: e.second_source_url },
          ]
        : []),
];
</script>

<template>
    <div class="space-y-10">
        <section>
            <h2
                class="text-[25px] leading-[1.2] font-semibold text-balance"
                style="font-variation-settings: 'wdth' 100"
            >
                Who stood together, election by election
            </h2>
            <p class="mt-1 text-[14px] text-muted-ink">
                Follow a line to see where a party went next. Press a party, or
                choose one, to pick it out.
            </p>
            <SelectField v-model="picked" class="mt-3" label="Follow a party">
                <option value="">Every party</option>
                <option v-for="o in options" :key="o.party" :value="o.party">
                    {{ o.name }} ({{ o.party }})
                </option>
            </SelectField>
            <AllianceThreads
                class="mt-5"
                :columns="columns"
                :alliances="elections.alliances"
                :party="party"
                :name-of="nameOf"
                @pick="(p) => (picked = p ?? '')"
            />
            <div v-if="party" class="mt-4" aria-live="polite" data-story>
                <h3 class="text-[16px] font-semibold">
                    <PartyLink :abbrev="party">{{ nameOf(party) }}</PartyLink>
                </h3>
                <dl class="mt-1">
                    <div
                        v-for="s in story"
                        :key="s.when"
                        class="grid grid-cols-[3rem_1fr] gap-x-2 border-b border-hairline py-2 text-[14px]"
                    >
                        <dt class="text-muted-ink tabular-nums">
                            {{ s.when }}
                        </dt>
                        <dd class="m-0">{{ s.text }} {{ s.seats }}</dd>
                    </div>
                </dl>
            </div>
            <p
                v-for="a in announced"
                :key="a.id"
                class="mt-4 border-l-2 border-ink pl-3 text-[14px]"
                data-announced
            >
                Announced for 2027 and not registered: {{ a.short_name }},
                {{ roughDate(a.formed) }}.
            </p>
            <p class="mt-4 text-[13px] text-muted-ink">
                Drawn here: every party that won {{ DRAWN_FROM }} or more MP
                seats at one of these elections, most seats first. A party
                registered since 2022 has not stood in a general election yet,
                so it is not in the drawing. “None on record” means that we
                found no document naming one.<template v-if="checkedOn">
                    Last checked {{ formatAsOf(checkedOn) }}.</template
                >
            </p>
        </section>

        <section data-chart="events">
            <h2 class="text-[18px] leading-snug font-semibold">
                {{
                    party
                        ? `What changed for ${nameOf(party)}`
                        : 'What changed, and when'
                }}
            </h2>
            <p v-if="!events.length" class="mt-2 text-[14px]">
                No event on record names this party.
            </p>
            <ol class="mt-3">
                <li
                    v-for="e in shownEvents"
                    :key="e.date + e.title"
                    class="border-t border-hairline py-3"
                    data-event
                >
                    <p class="text-[13px] text-muted-ink">
                        {{ roughDate(e.date) }}
                    </p>
                    <h3 class="text-[15px] leading-snug font-medium">
                        {{ e.title }}
                    </h3>
                    <p v-if="e.detail" class="mt-0.5 text-[14px]">
                        {{ e.detail }}
                    </p>
                    <SourceNote class="mt-1" :parts="eventParts(e)" />
                </li>
            </ol>
            <button
                v-if="shownEvents.length < events.length"
                type="button"
                data-all-events
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="all = true"
            >
                Show all {{ events.length }}
            </button>
        </section>

        <section data-chart="agreements">
            <h2 class="text-[18px] leading-snug font-semibold">
                Every agreement on record
            </h2>
            <p class="mt-1 text-[14px] text-muted-ink">
                Newest first. An agreement known from a single news report is
                left out.
            </p>
            <div class="mt-3 border-t border-hairline">
                <details
                    v-for="a in agreements"
                    :key="a.id"
                    class="group border-b border-hairline"
                    :data-agreement="a.id"
                >
                    <summary
                        class="flex min-h-11 cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden"
                    >
                        <span class="min-w-0 flex-1">
                            <span
                                class="block text-[15px] leading-snug font-medium"
                                >{{ a.name }}</span
                            >
                            <span class="block text-[13px] text-muted-ink"
                                >{{ kindOf(a) }}, {{ span(a) }}</span
                            >
                        </span>
                        <svg
                            viewBox="0 0 20 20"
                            class="size-4 shrink-0 text-muted-ink transition-transform group-open:rotate-180 motion-reduce:transition-none"
                            aria-hidden="true"
                        >
                            <path
                                d="m5 8 5 5 5-5"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />
                        </svg>
                    </summary>
                    <div class="pb-4 text-[14px]">
                        <p v-if="a.notes">{{ a.notes }}</p>
                        <p v-if="a.candidate" class="mt-1.5">
                            Its presidential candidate in {{ a.election_year }}:
                            {{ a.candidate }}.
                        </p>
                        <ul v-if="a.members.length" class="mt-2">
                            <li
                                v-for="m in a.members"
                                :key="m.party + m.joined"
                                class="py-0.5 leading-snug"
                            >
                                {{ m.party_name }}
                                <span class="text-muted-ink">{{
                                    m.left && m.left !== a.ended
                                        ? `${m.party}, left ${roughDate(m.left)}`
                                        : m.party
                                }}</span>
                            </li>
                        </ul>
                        <SourceNote
                            class="mt-2"
                            :parts="[
                                'Source: ',
                                { text: a.source_ref, url: a.source_url },
                            ]"
                        />
                    </div>
                </details>
            </div>
        </section>
    </div>
</template>
