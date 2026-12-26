<script setup lang="ts">
// The Handbook section: what happens before, on and after 10 August 2027, and how this app works.
// Text and rules only, so it reads offline; the facts and their sources are in lib/handbook.ts.
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue';
import AboutApp from './AboutApp.vue';
import { formatAsOf } from '@/lib/export/format';
import {
    BALLOTS,
    BALLOT_SOURCES,
    CHAPTERS,
    DATES_CHECKED,
    ELECTION_DAY,
    ELECTION_DAY_NOTE,
    HANDBOOK_CHECKED,
    KEY_DATES,
    KEY_DATE_SOURCES,
    daysBetween,
    spanLabel,
    statusOf,
    todayInKenya,
    whenLabel,
} from '@/lib/handbook';
import { SEAT_COLOURS } from '@/lib/map/theme';
import InstallCard from './InstallCard.vue';
import SourceList from './SourceList.vue';

defineEmits<{
    showTips: [];
    sources: [];
    /** "Share a picture" of the dates, the ballot papers, or the steps of a chapter. */
    share: [card: 'dates' | 'ballots' | 'station'];
}>();

// An installed app can stay open for days: read the date again whenever it is looked at.
const today = ref(todayInKenya());
const refresh = () => {
    if (!document.hidden) today.value = todayInKenya();
};
onActivated(refresh);
onMounted(() => document.addEventListener('visibilitychange', refresh));
onBeforeUnmount(() =>
    document.removeEventListener('visibilitychange', refresh),
);
const countdown = () => {
    const days = daysBetween(today.value, ELECTION_DAY);
    if (days > 1) return `Kenya votes in ${days} days`;
    if (days === 1) return 'Kenya votes tomorrow';
    if (days === 0) return 'Kenya votes today';
    return 'Kenya voted on 10 August 2027';
};
const hostOf = (url: string) => new URL(url).hostname;
const papers = BALLOTS.map((b) => ({
    ...b,
    colour: SEAT_COLOURS[b.seat],
}));
</script>

<template>
    <div class="space-y-8 text-ink">
        <InstallCard />

        <section aria-labelledby="dates" data-chapter="dates">
            <h2
                id="dates"
                class="text-[25px] leading-[1.2] font-semibold"
                style="font-variation-settings: 'wdth' 100"
            >
                {{ countdown() }}
            </h2>
            <ol class="mt-4">
                <li
                    v-for="(d, i) in KEY_DATES"
                    :key="d.title"
                    class="relative pb-5 pl-6 last:pb-0"
                    :data-status="statusOf(d, today)"
                >
                    <span
                        v-if="i < KEY_DATES.length - 1"
                        class="absolute top-[9px] bottom-[-9px] left-[5px] w-px bg-hairline"
                        aria-hidden="true"
                    />
                    <span
                        class="absolute top-[5px] left-0 size-[11px] rounded-full border-2"
                        :class="
                            statusOf(d, today) === 'ahead'
                                ? 'border-ink bg-surface'
                                : statusOf(d, today) === 'now'
                                  ? 'border-ink bg-ink'
                                  : 'border-hairline bg-hairline'
                        "
                        aria-hidden="true"
                    />
                    <p
                        class="flex flex-wrap items-baseline justify-between gap-x-3 text-[14px] text-muted-ink"
                    >
                        <span>{{ spanLabel(d) }}</span>
                        <span
                            :class="
                                statusOf(d, today) === 'now'
                                    ? 'font-medium text-ink'
                                    : ''
                            "
                            >{{ whenLabel(d, today) }}</span
                        >
                    </p>
                    <p
                        class="text-[16px] font-medium"
                        :class="
                            statusOf(d, today) === 'past'
                                ? 'text-muted-ink'
                                : ''
                        "
                    >
                        {{ d.title }}
                    </p>
                    <p
                        v-if="d.detail && statusOf(d, today) !== 'past'"
                        class="text-[14px]"
                    >
                        {{ d.detail }}
                    </p>
                </li>
            </ol>
            <p class="mt-4 text-[14px]">{{ ELECTION_DAY_NOTE }}</p>
            <SourceList class="mt-3" :sources="KEY_DATE_SOURCES" />
            <button
                type="button"
                data-share-card="dates"
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="$emit('share', 'dates')"
            >
                Share a picture
            </button>
        </section>

        <section aria-labelledby="ballots" data-chapter="ballots">
            <h2 id="ballots" class="text-[18px] leading-snug font-semibold">
                Six ballot papers
            </h2>
            <p class="mt-1 text-[15px]">
                You get one for each seat, in its own colour. It goes in the box
                with the same colour lid.
            </p>
            <ul class="mt-3 space-y-2">
                <li
                    v-for="b in papers"
                    :key="b.seat"
                    class="flex overflow-hidden rounded-[3px] border border-hairline"
                >
                    <span
                        class="w-7 shrink-0 border-r border-hairline"
                        :style="{ background: b.colour }"
                        aria-hidden="true"
                    />
                    <span class="min-w-0 px-3 py-2">
                        <span class="block text-[16px] font-medium">{{
                            b.title
                        }}</span>
                        <span class="block text-[14px]">{{ b.job }}.</span>
                        <span class="block text-[13px] text-muted-ink"
                            >{{ b.elected }}.</span
                        >
                    </span>
                </li>
            </ul>
            <SourceList class="mt-3" :sources="BALLOT_SOURCES" />
            <button
                type="button"
                data-share-card="ballots"
                class="min-h-11 text-[14px] underline underline-offset-4"
                @click="$emit('share', 'ballots')"
            >
                Share a picture
            </button>
        </section>

        <div class="border-t border-hairline">
            <details
                v-for="c in CHAPTERS"
                :key="c.id"
                class="group border-b border-hairline"
                :data-chapter="c.id"
            >
                <summary
                    class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-medium [&::-webkit-details-marker]:hidden"
                >
                    {{ c.title }}
                    <svg
                        viewBox="0 0 20 20"
                        class="size-4 shrink-0 text-muted-ink group-open:rotate-180"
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
                <div class="space-y-4 pb-5 text-[15px]">
                    <ol
                        v-if="c.steps"
                        class="list-decimal space-y-2 pl-6 marker:font-semibold"
                    >
                        <li v-for="s in c.steps" :key="s" class="pl-1">
                            {{ s }}
                        </li>
                    </ol>
                    <button
                        v-if="c.steps"
                        type="button"
                        data-share-card="station"
                        class="min-h-11 text-[14px] underline underline-offset-4"
                        @click="$emit('share', 'station')"
                    >
                        Share a picture
                    </button>
                    <ol v-if="c.route">
                        <li
                            v-for="(r, i) in c.route"
                            :key="r.place"
                            class="relative pb-4 pl-6 last:pb-0"
                        >
                            <span
                                v-if="i < c.route.length - 1"
                                class="absolute top-[9px] bottom-[-9px] left-[5px] w-px bg-ink"
                                aria-hidden="true"
                            />
                            <span
                                class="absolute top-[5px] left-0 size-[11px] bg-ink"
                                aria-hidden="true"
                            />
                            <span class="block font-medium">{{ r.place }}</span>
                            <span class="block">{{ r.text }}</span>
                        </li>
                    </ol>
                    <dl v-if="c.points" class="space-y-3">
                        <div v-for="p in c.points" :key="p.lead">
                            <dt class="font-medium">{{ p.lead }}</dt>
                            <dd class="m-0">
                                {{ p.text }}
                                <a
                                    v-if="p.url"
                                    :href="p.url"
                                    target="_blank"
                                    rel="noopener"
                                    class="flex min-h-11 w-fit items-center underline underline-offset-4"
                                    >Open {{ hostOf(p.url) }}</a
                                >
                            </dd>
                        </div>
                    </dl>
                    <SourceList :sources="c.sources" />
                </div>
            </details>
        </div>
        <p class="text-[13px] text-muted-ink">
            Laws checked on {{ formatAsOf(HANDBOOK_CHECKED) }}; dates and how to
            register on {{ formatAsOf(DATES_CHECKED) }}. IEBC can change them:
            its latest notice always comes first.
        </p>

        <section data-chapter="about">
            <h2 class="mb-2 text-[18px] leading-snug font-semibold">
                About this app
            </h2>
            <AboutApp
                @show-tips="$emit('showTips')"
                @sources="$emit('sources')"
            />
        </section>
    </div>
</template>
