<script setup lang="ts">
// The Sources page, under the Handbook: every dataset in the app, who published it, the day it
// stands for and the documents to check it against.
import { computed } from 'vue';
import type { SeatsData } from '@/lib/seats';
import { sourceGroups } from '@/lib/sources';
import type { StatsData } from '@/lib/stats';

const props = defineProps<{ seats: SeatsData; stats: StatsData | null }>();
defineEmits<{ handbook: [] }>();
const groups = computed(() => sourceGroups(props.stats, props.seats));
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');
</script>

<template>
    <div class="space-y-9 text-ink">
        <p class="text-[15px]">
            Every name and number in this app comes from a published document.
            These are the documents, so you can check it for yourself.
        </p>
        <section
            v-for="g in groups"
            :key="g.title"
            :aria-label="g.title"
            data-source-group
        >
            <h2 class="border-b border-ink pb-2 text-[18px] font-semibold">
                {{ g.title }}
            </h2>
            <article
                v-for="s in g.sources"
                :key="s.id"
                :data-source="s.id"
                class="border-b border-hairline py-4 last:border-b-0"
            >
                <h3 class="text-[16px] leading-snug font-medium">
                    {{ s.title }}
                </h3>
                <p class="text-[13px] text-muted-ink">{{ s.publisher }}</p>
                <p v-if="s.date" class="text-[13px] text-muted-ink">
                    {{ s.date }}
                </p>
                <p class="mt-1.5 text-[14px]">{{ s.about }}</p>
                <ul class="mt-1">
                    <li v-for="l in s.links" :key="l.url + l.title">
                        <a
                            :href="l.url"
                            target="_blank"
                            rel="noopener"
                            class="flex min-h-11 flex-wrap items-center gap-x-2 py-1.5 text-[14px]"
                        >
                            <span class="underline underline-offset-4">{{
                                l.title
                            }}</span>
                            <span class="text-[13px] text-muted-ink">{{
                                hostOf(l.url)
                            }}</span>
                        </a>
                    </li>
                </ul>
            </article>
        </section>
        <button
            type="button"
            class="min-h-11 text-[14px] underline underline-offset-4"
            @click="$emit('handbook')"
        >
            Back to the Handbook
        </button>
    </div>
</template>
