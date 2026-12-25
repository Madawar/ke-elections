<script lang="ts">
import { reactive } from 'vue';

/** What is unfolded on which party's page: Back returns to the page as it was left. */
const unfolded = reactive(new Set<string>());
</script>

<script setup lang="ts">
// One dispute about a party, folded until it is opened. The same words, in the same order, stand on
// the page of every party in it: what is asked, what each side says with its own source, what
// happened step by step, and what nobody has decided.
import { computed } from 'vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import { formatAsOf } from '@/lib/export/format';
import {
    type Dispute,
    STATE_LABEL,
    lastStep,
    roughDate,
    sourceOf,
} from '@/lib/partyRecord';

const props = defineProps<{
    dispute: Dispute;
    /** The party whose page this is on. */
    page: string;
}>();
const key = computed(() => `${props.page} ${props.dispute.id}`);
function onToggle(e: Event) {
    if ((e.target as HTMLDetailsElement).open) unfolded.add(key.value);
    else unfolded.delete(key.value);
}
</script>

<template>
    <details
        class="group border-b border-hairline first-of-type:border-t"
        :data-dispute="dispute.id"
        :open="unfolded.has(key)"
        @toggle="onToggle"
    >
        <summary
            class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden"
        >
            <span>
                <span class="block text-[15px] leading-snug font-medium">{{
                    dispute.title
                }}</span>
                <span class="block text-[13px] text-muted-ink"
                    >{{ STATE_LABEL[dispute.state]
                    }}<template v-if="lastStep(dispute)"
                        >. Last step
                        {{ roughDate(lastStep(dispute)!.date) }}</template
                    ></span
                >
            </span>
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
        <div class="pb-5">
            <p class="text-[15px]">{{ dispute.question }}</p>

            <h4 class="mt-4 text-[14px] font-semibold">What each side says</h4>
            <p class="text-[12px] text-muted-ink">In alphabetical order.</p>
            <dl>
                <div
                    v-for="s in dispute.sides"
                    :key="s.side"
                    class="mt-2.5"
                    data-side
                >
                    <dt class="text-[14px] font-medium">{{ s.side }}</dt>
                    <dd class="m-0 text-[14px]">
                        {{ s.position }}
                        <SourceNote :parts="sourceOf(s)" />
                    </dd>
                </div>
            </dl>

            <h4 class="mt-5 text-[14px] font-semibold">What happened</h4>
            <ol>
                <li
                    v-for="(s, i) in dispute.steps"
                    :key="i"
                    class="relative mt-2.5 border-l-2 border-hairline pl-3 text-[14px]"
                    data-step
                >
                    <p class="text-[13px] text-muted-ink">
                        <span class="font-medium text-ink">{{
                            roughDate(s.date)
                        }}</span
                        >, {{ s.body }}
                    </p>
                    <p>{{ s.text }}</p>
                    <SourceNote :parts="sourceOf(s)" />
                </li>
            </ol>

            <h4 class="mt-5 text-[14px] font-semibold">What is not known</h4>
            <p class="text-[14px]">{{ dispute.not_decided }}</p>
            <p class="mt-2 text-[12px] text-muted-ink">
                Last checked {{ formatAsOf(dispute.as_of) }}.
            </p>
        </div>
    </details>
</template>
