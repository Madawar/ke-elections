<script setup lang="ts">
// One entry of the timeline: what happened, the document it rests on, and where the app has more.
import { computed } from 'vue';
import PartyLink from '@/components/PartyLink.vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import type { TabPage } from '@/lib/tabs';
import { KIND_LABEL, type TimelineItem } from '@/lib/timeline';
import TimelineMark from './TimelineMark.vue';

const props = defineProps<{
    item: TimelineItem;
    /** Said above the title in place of the day beside it: "12 January 2027, in 15 days". */
    when?: string;
    /** A page that the list links to once, under itself, and not from each entry. */
    shared?: TabPage;
}>();
const emit = defineEmits<{
    page: [page: TabPage];
    place: [level: string, code: number];
}>();

/** The day of the month; nothing when only the month is on record. */
const day = computed(() =>
    props.item.date.length === 10
        ? String(Number(props.item.date.slice(8)))
        : '',
);
const LINK = 'min-h-11 text-left text-[14px] underline underline-offset-4';
</script>

<template>
    <li
        class="grid gap-x-2 border-b border-hairline py-3"
        :class="when ? '' : 'grid-cols-[1.75rem_minmax(0,1fr)]'"
        :data-entry="item.kind"
    >
        <p
            v-if="!when"
            class="pt-px text-[15px] text-muted-ink tabular-nums"
            data-day
        >
            {{ day
            }}<span v-if="!day" class="sr-only">The day is not on record</span>
        </p>
        <div class="min-w-0">
            <p v-if="when" class="text-[13px] text-muted-ink" data-when>
                {{ when }}
            </p>
            <p class="text-[16px] leading-snug font-medium text-pretty">
                <TimelineMark :kind="item.kind" class="mr-1.5" /><span
                    class="sr-only"
                    >{{ KIND_LABEL[item.kind] }}: </span
                >{{ item.title }}
            </p>
            <p v-if="item.detail" class="mt-0.5 text-[14px] text-pretty">
                {{ item.detail }}
            </p>
            <details v-if="item.rows" class="mt-1" data-rows>
                <summary
                    class="flex min-h-11 cursor-pointer items-center text-[14px] underline underline-offset-4"
                >
                    The {{ item.rows.length }} seats and who won them
                </summary>
                <ul class="m-0 list-none border-t border-hairline p-0">
                    <li
                        v-for="row in item.rows"
                        :key="row.text"
                        class="border-b border-hairline"
                    >
                        <button
                            type="button"
                            class="min-h-11 w-full py-1.5 text-left text-[14px]"
                            @click="
                                emit('place', row.unit.level, row.unit.code)
                            "
                        >
                            {{ row.text }}
                        </button>
                    </li>
                </ul>
            </details>
            <SourceNote
                v-if="item.source.length"
                :parts="['Source: ', ...item.source]"
                class="mt-1"
            />
            <template v-if="item.link">
                <button
                    v-if="item.link.unit"
                    type="button"
                    :class="LINK"
                    data-entry-place
                    @click="
                        emit('place', item.link.unit.level, item.link.unit.code)
                    "
                >
                    See {{ item.link.text }}
                </button>
                <p
                    v-else-if="item.link.party"
                    class="flex min-h-11 items-center text-[14px]"
                >
                    <PartyLink :abbrev="item.link.party">{{
                        item.link.text
                    }}</PartyLink>
                </p>
                <button
                    v-else-if="item.link.page && item.link.page !== shared"
                    type="button"
                    :class="LINK"
                    :data-entry-page="item.link.page"
                    @click="emit('page', item.link.page)"
                >
                    {{ item.link.text }}
                </button>
            </template>
        </div>
    </li>
</template>
