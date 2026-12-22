<script setup lang="ts">
// "If <place>'s voters were 100 people": ten rows of ten, women then men, with each group named
// beside its own rows. The counts beside it are the table of the picture.
import { computed } from 'vue';
import { votersHeadline } from '@/lib/export/votersCard';
import { GROUP_COLOURS, hundredVoters } from '@/lib/numbers';
import type { ThemeName } from '@/lib/map/theme';
import { type VoterGroups, fmt } from '@/lib/stats';
import PersonGlyph from './PersonGlyph.vue';

const props = defineProps<{
    name: string;
    groups: VoterGroups;
    theme: ThemeName;
}>();

const picture = computed(() => hundredVoters(props.groups));
const colours = computed(() => GROUP_COLOURS[props.theme]);
const people = computed(() =>
    (picture.value?.groups ?? []).flatMap((g) =>
        Array.from({ length: g.people }, () => g.key),
    ),
);
const count = (...keys: string[]) =>
    (picture.value?.groups ?? [])
        .filter((g) => keys.includes(g.key))
        .reduce((a, g) => a + g.people, 0);
const women = computed(() => count('women_young', 'women_older'));
const young = computed(() => count('women_young', 'men_young'));
</script>

<template>
    <section v-if="picture" data-chart="hundred">
        <h2 class="text-[18px] leading-snug font-semibold">
            {{ votersHeadline({ name }) }}
        </h2>
        <p class="mt-1 text-[15px]">
            {{ women }} would be women and {{ 100 - women }} men.
            {{ young }} would be aged 18 to 35.
        </p>
        <div class="mt-4 flex gap-4">
            <div
                class="grid w-[56%] max-w-[230px] shrink-0 grid-cols-10 gap-x-[3px] gap-y-1.5"
                role="img"
                :aria-label="`100 people: ${picture.groups.map((g) => `${g.people} ${g.label}`).join(', ')}.`"
            >
                <PersonGlyph
                    v-for="(key, i) in people"
                    :key="i"
                    class="w-full transition-colors duration-200 motion-reduce:transition-none"
                    :data-person="key"
                    :style="{ color: colours[key] }"
                />
            </div>
            <ul
                class="grid min-w-0 flex-1 text-[13px]"
                :style="{
                    gridTemplateRows: picture.groups
                        .map((g) => `minmax(max-content, ${g.people}fr)`)
                        .join(' '),
                }"
            >
                <li
                    v-for="g in picture.groups"
                    :key="g.key"
                    class="flex gap-2 pb-2"
                >
                    <span
                        class="w-1 shrink-0 rounded-[2px]"
                        :style="{ background: colours[g.key] }"
                        aria-hidden="true"
                    />
                    <span class="min-w-0">
                        <span class="block text-[15px] leading-tight"
                            ><strong class="text-[20px] font-semibold">{{
                                g.people
                            }}</strong>
                            {{ g.label }}</span
                        >
                        <span class="block text-muted-ink tabular-nums"
                            >{{ fmt(g.voters) }} voters</span
                        >
                    </span>
                </li>
            </ul>
        </div>
        <p v-if="picture.others" class="mt-2 text-[13px] text-muted-ink">
            IEBC lists another {{ fmt(picture.others) }}
            {{ picture.others === 1 ? 'voter' : 'voters' }} as others, too few
            to show as one person here.
        </p>
    </section>
</template>
