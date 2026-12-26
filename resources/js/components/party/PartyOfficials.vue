<script setup lang="ts">
// Who holds the offices of a party, as far as a document names them. What is not confirmed says so:
// once above the list when that is everybody, else in the person's own row.
import { computed } from 'vue';
import SourceNote from '@/components/sources/SourceNote.vue';
import { formatAsOf } from '@/lib/export/format';
import {
    type PartyRecords,
    disputesOf,
    isSettled,
    officeText,
    officialsOf,
    shortDate,
} from '@/lib/partyRecord';

const props = defineProps<{ abbrev: string; records: PartyRecords }>();

const officials = computed(() => officialsOf(props.records, props.abbrev));
const disputed = computed(() =>
    disputesOf(props.records, props.abbrev).some((d) => !isSettled(d)),
);
const checked = computed(() => formatAsOf(props.records.checked_on));
</script>

<template>
    <section data-officials>
        <h3 class="text-[15px] font-semibold">Officials</h3>
        <template v-if="officials.now.length">
            <p v-if="officials.unconfirmed" class="text-[14px]">
                Named, and not confirmed yet.
            </p>
            <p v-else class="text-[13px] text-muted-ink">
                From the party itself, or from two newsrooms: the Registrar
                publishes no list. An office we could not confirm is left out.
            </p>
            <ul class="mt-2 divide-y divide-hairline border-y border-hairline">
                <li
                    v-for="o in officials.now"
                    :key="`${o.office} ${o.name}`"
                    class="flex items-baseline justify-between gap-3 py-2"
                    :data-office="o.office"
                >
                    <span class="min-w-0">
                        <span class="block text-[15px] leading-snug">{{
                            o.name
                        }}</span>
                        <span
                            class="block text-[13px] leading-snug text-muted-ink"
                            >{{
                                officials.unconfirmed ? o.title : officeText(o)
                            }}</span
                        >
                    </span>
                    <span
                        v-if="o.from && !officials.unconfirmed"
                        class="shrink-0 text-[13px] text-muted-ink"
                        >since {{ shortDate(o.from) }}</span
                    >
                </li>
            </ul>
            <p
                v-for="n in officials.notes"
                :key="n.text"
                class="mt-1.5 text-[13px]"
            >
                <span v-if="n.who" class="font-medium">{{ n.who }}. </span
                >{{ n.text }}
            </p>
            <SourceNote class="mt-1.5" :parts="officials.sources" />
        </template>
        <p v-else class="text-[14px]">
            {{
                disputed
                    ? 'Not recorded while the dispute below is open.'
                    : `None confirmed yet, as of ${checked}. The Registrar publishes no list, and we found no page of the party or two reports that name them.`
            }}
        </p>
        <details v-if="officials.before.length" data-before>
            <summary
                class="flex min-h-11 cursor-pointer list-none items-center text-[14px] underline underline-offset-4 [&::-webkit-details-marker]:hidden"
            >
                Who held these offices before
            </summary>
            <ul class="space-y-1.5 text-[14px]">
                <li
                    v-for="o in officials.before"
                    :key="`${o.office} ${o.name}`"
                >
                    {{ o.name }}, {{ o.title
                    }}{{ o.until ? `, until ${shortDate(o.until)}` : '' }}
                    <SourceNote
                        :parts="[{ text: o.source_ref, url: o.source_url }]"
                    />
                </li>
            </ul>
        </details>
    </section>
</template>
