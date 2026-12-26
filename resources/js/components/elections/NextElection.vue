<script setup lang="ts">
// The coming election: how long is left, who is recorded as standing for each seat on this
// place's ballots, and what it takes for a name to be recorded. Nothing is guessed: a seat with
// nobody proved says so, with the day it was last checked.
import PartyLink from '@/components/PartyLink.vue';
import { computed, onActivated, ref } from 'vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import { formatAsOf } from '@/lib/export/format';
import {
    ELECTION_DAY,
    KEY_DATES,
    daysBetween,
    spanLabel,
    statusOf,
    todayInKenya,
    whenLabel,
} from '@/lib/handbook';
import type { SeatKey } from '@/lib/map/colouring';
import { SEAT_COLOURS } from '@/lib/map/theme';
import {
    BALLOT_LABEL,
    LADDER,
    type NominationsData,
    type Nominee,
    STATUS_LABEL,
    nomineesFor,
    racesIn,
} from '@/lib/nominations';
import { findParty } from '@/lib/party';
import {
    type PartyRecords,
    runningMate,
    runningMateText,
    sourceOf,
} from '@/lib/partyRecord';
import { type SeatsData, currentHolder } from '@/lib/seats';
import type { Contest } from '@/lib/elections';
import type { Unit, UnitIndex } from '@/lib/units';
import PastNominations from './PastNominations.vue';

const props = defineProps<{
    index: UnitIndex;
    seats: SeatsData;
    nominations: NominationsData | null;
    records: PartyRecords | null;
    contests: readonly Contest[];
    unit: Unit | null;
}>();
const emit = defineEmits<{ handbook: []; places: []; share: [] }>();

const today = ref(todayInKenya());
onActivated(() => (today.value = todayInKenya()));
const days = computed(() => daysBetween(today.value, ELECTION_DAY));
const countdown = computed(() =>
    days.value > 1
        ? `${days.value} days to the general election`
        : days.value === 1
          ? 'Kenya votes tomorrow'
          : days.value === 0
            ? 'Kenya votes today'
            : 'Kenya voted on 10 August 2027',
);
/** What is on now, or what comes next. */
const next = computed(() =>
    KEY_DATES.filter((d) => statusOf(d, today.value) !== 'past').slice(0, 2),
);

/** In a place, the president's list is its names alone at first: the seats of the place come next. */
const wholeList = ref(false);
const races = computed(() =>
    racesIn(props.index, props.unit).map((race) => {
        const holder =
            race.unit && race.seat !== 'president'
                ? currentHolder(props.seats, race.seat as SeatKey, race.unit.c)
                : undefined;
        const people = props.nominations
            ? nomineesFor(props.nominations, race)
            : [];
        return {
            ...race,
            short:
                race.seat === 'president' &&
                props.unit !== null &&
                people.length > 3 &&
                !wholeList.value,
            names: `${new Intl.ListFormat('en-GB').format(people.map((n) => n.name))}.`,
            title: BALLOT_LABEL[race.seat],
            colour: SEAT_COLOURS[race.seat],
            place: race.unit && race.unit !== props.unit ? race.unit.n : '',
            holder,
            holderParty: holder?.party
                ? (findParty(props.seats, holder.party)?.name ?? holder.party)
                : 'Independent',
            people,
        };
    }),
);
/** Only where somebody has named one: a line saying "not yet" under every name would say nothing. */
const ticketOf = (n: Nominee) =>
    n.seat === 'president'
        ? runningMate(props.records, ELECTION_DAY, n.name)
        : undefined;
const partyOf = (n: Nominee) => n.party_name ?? 'party not recorded yet';
const evidence = (n: Nominee) => [
    `${STATUS_LABEL[n.status]}${n.on ? ` on ${formatAsOf(n.on)}` : ''}: `,
    { text: n.source_ref ?? 'the document', url: n.source_url },
    ...(n.second_source_url
        ? [
              ' and ',
              {
                  text: new URL(n.second_source_url).hostname.replace(
                      /^www\./,
                      '',
                  ),
                  url: n.second_source_url,
              },
          ]
        : []),
];
const clearedYet = computed(() =>
    props.nominations?.nominations.some((n) => n.status === 'cleared')
        ? ''
        : 'IEBC has not cleared anyone yet.',
);
const checked = computed(() => formatAsOf(props.nominations?.checked_on));
</script>

<template>
    <div class="space-y-9">
        <section data-chart="countdown">
            <h2
                class="text-[25px] leading-[1.2] font-semibold text-balance"
                style="font-variation-settings: 'wdth' 100"
            >
                {{ countdown }}
            </h2>
            <dl v-if="next.length" class="mt-3 border-t border-ink">
                <div
                    v-for="d in next"
                    :key="d.title"
                    class="border-b border-hairline py-2.5"
                >
                    <dt class="text-[15px] font-medium">{{ d.title }}</dt>
                    <dd class="m-0 text-[14px] text-muted-ink">
                        {{ spanLabel(d) }}, {{ whenLabel(d, today) }}
                    </dd>
                </div>
            </dl>
            <button
                type="button"
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="emit('handbook')"
            >
                All the key dates
            </button>
        </section>

        <section data-chart="nominees">
            <h2 class="text-[18px] leading-snug font-semibold">
                Who is standing{{ unit ? ` in ${unit.n}` : '' }}
            </h2>
            <p class="mt-1 text-[14px] text-muted-ink">
                Only names with proof, in alphabetical order of first name.
                {{ clearedYet
                }}<template v-if="checked">
                    Last checked {{ checked }}.</template
                >
            </p>
            <p v-if="!nominations" class="mt-3 text-[15px]">
                The list has not loaded. Connect to the internet and open this
                page again; after that it works offline too.
            </p>
            <div v-else class="mt-3">
                <article
                    v-for="r in races"
                    :key="r.seat"
                    :data-race="r.seat"
                    class="grid grid-cols-[0.5rem_1fr] gap-x-3 border-b border-hairline py-3 first:border-t"
                >
                    <span
                        class="rounded-[2px]"
                        :style="{ background: r.colour }"
                        aria-hidden="true"
                    />
                    <div class="min-w-0">
                        <h3 class="text-[16px] leading-snug font-medium">
                            {{ r.title
                            }}<span
                                v-if="r.place"
                                class="font-normal text-muted-ink"
                            >
                                for {{ r.place }}</span
                            >
                        </h3>
                        <p
                            v-if="r.holder"
                            class="text-[13px] text-muted-ink"
                            data-holder
                        >
                            Now held by {{ r.holder.name }},
                            {{ r.holderParty }}
                        </p>
                        <template v-if="r.short">
                            <p class="mt-1 text-[14px]" data-names>
                                {{ r.names }}
                            </p>
                            <button
                                type="button"
                                data-president-list
                                class="min-h-11 text-[14px] underline underline-offset-4"
                                @click="wholeList = true"
                            >
                                Their parties and the proof
                            </button>
                        </template>
                        <ul
                            v-else-if="r.people.length"
                            class="mt-2 space-y-2.5"
                        >
                            <li v-for="n in r.people" :key="n.name">
                                <p class="text-[15px] leading-snug">
                                    <span class="font-semibold">{{
                                        n.name
                                    }}</span
                                    >,
                                    <PartyLink :abbrev="n.party">{{
                                        partyOf(n)
                                    }}</PartyLink>
                                </p>
                                <SourceNote
                                    class="!text-[13px]"
                                    :parts="evidence(n)"
                                />
                                <p v-if="n.notes" class="text-[13px]">
                                    {{ n.notes }}
                                </p>
                                <template v-if="ticketOf(n)">
                                    <p class="text-[13px]" data-running-mate>
                                        {{
                                            runningMateText(
                                                records,
                                                n,
                                                ELECTION_DAY,
                                            )
                                        }}
                                        {{ ticketOf(n)!.notes }}
                                    </p>
                                    <SourceNote
                                        class="!text-[13px]"
                                        :parts="sourceOf(ticketOf(n)!)"
                                    />
                                </template>
                            </li>
                        </ul>
                        <p v-else class="mt-1 text-[14px]">
                            Nobody recorded yet
                        </p>
                    </div>
                </article>
                <button
                    v-if="!unit || unit.l !== 'ward'"
                    type="button"
                    data-choose-place
                    class="mt-3 min-h-11 rounded-md border border-ink px-4 text-[15px] font-medium"
                    @click="emit('places')"
                >
                    {{
                        unit
                            ? 'Find a constituency or ward'
                            : 'Find your ward to see all six ballots'
                    }}
                </button>
            </div>
            <button
                v-if="nominations"
                type="button"
                data-share-race
                class="mt-3 min-h-11 rounded-md border border-ink px-4 text-[15px] font-medium"
                @click="emit('share')"
            >
                Share a picture
            </button>
        </section>

        <section data-chart="ladder">
            <h2 class="text-[18px] leading-snug font-semibold">
                What it takes to be on this list
            </h2>
            <ol class="mt-3">
                <li
                    v-for="(s, i) in LADDER"
                    :key="s.status"
                    class="relative pb-4 pl-9 last:pb-0"
                >
                    <span
                        v-if="i < LADDER.length - 1"
                        class="absolute top-7 bottom-0 left-[11px] w-px bg-hairline"
                        aria-hidden="true"
                    />
                    <span
                        class="absolute top-0 left-0 flex size-6 items-center justify-center rounded-full border border-ink text-[13px] font-medium tabular-nums"
                        aria-hidden="true"
                        >{{ i + 1 }}</span
                    >
                    <p class="text-[15px] font-medium">{{ s.title }}</p>
                    <p class="text-[14px] text-muted-ink">{{ s.proof }}</p>
                </li>
            </ol>
            <p class="mt-4 text-[14px]">
                A person who withdraws or is disqualified stays on the list,
                marked as such. Polls, rumours and posters are never used.
            </p>
        </section>

        <PastNominations v-if="contests.length" :contests="contests" />
    </div>
</template>
