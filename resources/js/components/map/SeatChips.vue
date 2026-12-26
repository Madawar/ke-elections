<script setup lang="ts">
// What the map shows, in one row floating on it: a switch between "Leaders" (who holds each seat)
// and "Voters" (how many there are), then the views of the one that is on, as chips. Each is a
// radiogroup (arrow keys move and choose); a seat's chip is filled with its ballot colour.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import type { ColourKey } from '@/lib/map/colouring';
import type { MapLevel } from '@/lib/map/levels';
import { STAT_KEYS, type StatKey, isStatKey } from '@/lib/stats';
import { chipStepUp } from '@/lib/map/seatMode';

type ChipKey = Exclude<ColourKey, 'province'>;
type Group = 'leaders' | 'voters';

const props = defineProps<{
    /** Views with no data yet: shown, but they cannot be chosen. */
    unavailable?: ChipKey[];
    /** What is focused: a seat held above it is muted, and leads up to the unit that shows it. */
    focusLevel?: MapLevel | null;
    /** Names of the focused unit's parents, for the muted chips' accessible names. */
    parents?: { county?: string; constituency?: string };
}>();
const emit = defineEmits<{
    /** A muted chip was pressed: go up to that level (and show this seat there). */
    stepUp: [key: ChipKey, level: 'county' | 'constituency'];
    /** "Leaders" or "Voters" was pressed: show the view last used there. */
    group: [group: Group];
}>();
const model = defineModel<ColourKey>({ required: true });

// Fills follow the IEBC ballot colours (`seat-*` tokens; MP's face is a touch darker for contrast).
// The text colours are fixed `seat-ink` and `seat-paper`, not the theme's ink, which turns light
// in dark mode and would vanish on the yellow and beige.
interface Chip {
    key: ChipKey;
    label: string;
    face: string;
}
const SEATS: Chip[] = [
    { key: 'none', label: 'None', face: 'bg-ink text-surface' },
    {
        key: 'governor',
        label: 'Governor',
        face: 'bg-seat-governor text-seat-ink',
    },
    {
        key: 'senator',
        label: 'Senator',
        face: 'bg-seat-senator text-seat-ink',
    },
    {
        key: 'woman_rep',
        label: 'Woman Rep',
        face: 'bg-seat-woman-rep text-seat-paper',
    },
    { key: 'mp', label: 'MP', face: 'bg-seat-mp-chip text-seat-paper' },
    { key: 'mca', label: 'MCA', face: 'bg-seat-mca text-seat-ink' },
    // The three county seats together: no ballot colour of its own, so it carries all three.
    { key: 'county_seats', label: 'County seats', face: 'bg-ink text-surface' },
];
const VOTER_LABEL: Record<StatKey, string> = {
    voters: 'All voters',
    youth: 'Young voters',
    growth: 'Change since 2022',
    population: 'Population',
};
const VOTERS: Chip[] = STAT_KEYS.map((key) => ({
    key,
    label: VOTER_LABEL[key],
    face: 'bg-ink text-surface',
}));
const GROUPS: { key: Group; label: string }[] = [
    { key: 'leaders', label: 'Leaders' },
    { key: 'voters', label: 'Voters' },
];
const group = computed<Group>(() =>
    isStatKey(model.value) ? 'voters' : 'leaders',
);
const chips = computed(() => (group.value === 'voters' ? VOTERS : SEATS));
/** No register or census is in: nothing to show under "Voters". */
const noVoters = computed(() => STAT_KEYS.every((k) => isOff(k)));
const chooseGroup = (g: Group) => {
    if (g !== group.value && !(g === 'voters' && noVoters.value))
        emit('group', g);
};
const groupButtons = ref<HTMLButtonElement[]>([]);
/** Two choices: any arrow goes to the other one. */
async function onGroupKey(e: KeyboardEvent, from: number) {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const to = 1 - from;
    chooseGroup(GROUPS[to].key);
    await nextTick();
    groupButtons.value[to]?.focus();
}
/** The ballot colours on the "County seats" chip, in the order of its stripes. */
const COUNTY_LIDS = ['bg-seat-governor', 'bg-seat-senator', 'bg-seat-woman-rep'];

const buttons = ref<HTMLButtonElement[]>([]);
const isOff = (key: ChipKey) => props.unavailable?.includes(key) ?? false;
const upFor = (key: ChipKey) => chipStepUp(props.focusLevel ?? null, key);
const isMuted = (key: ChipKey) => upFor(key) !== null;
/** "County-wide": the note on a muted chip, and its full name for a screen reader. */
const note = (key: ChipKey) =>
    isStatKey(key)
        ? 'By county'
        : upFor(key) === 'county'
          ? 'County-wide'
          : 'Constituency-wide';
const nameOf = (chip: { key: ChipKey; label: string }) => {
    const up = upFor(chip.key);
    if (!up) return undefined;
    const where = props.parents?.[up] ?? `the ${up}`;
    if (isStatKey(chip.key))
        return `${chip.label}, counted by county: go back to ${where} to see it`;
    return `${chip.label} — ${up}-wide seat; go back to ${where} to see it`;
};
const choose = (key: ChipKey) => {
    const up = upFor(key);
    if (up) emit('stepUp', key, up);
    else if (!isOff(key)) model.value = key;
};
// The chip in the tab order: the active one, or the first when the mode has no chip (provinces).
const tabbable = () => {
    const i = chips.value.findIndex((c) => c.key === model.value);
    return i === -1 ? 0 : i;
};
// Arrow keys walk the chips that can be chosen here; muted ones are reached with Tab.
const skipped = (key: ChipKey) => isOff(key) || isMuted(key);

// A narrow row scrolls sideways: keep the chosen chip in view, wherever the choice came from. The
// chips of the other group start at their beginning.
const row = ref<HTMLElement | null>(null);
const showActive = () =>
    row.value
        ?.querySelector('[aria-checked="true"]')
        ?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
onMounted(showActive);
watch(
    [group, model],
    ([now], [before]) => {
        if (now !== before && row.value) row.value.scrollLeft = 0;
        showActive();
    },
    { flush: 'post' },
);

async function onKey(e: KeyboardEvent, from: number) {
    const step =
        e.key === 'ArrowRight' || e.key === 'ArrowDown'
            ? 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
              ? -1
              : e.key === 'Home'
                ? 'first'
                : e.key === 'End'
                  ? 'last'
                  : 0;
    if (!step) return;
    e.preventDefault();
    const n = chips.value.length;
    let to = from;
    if (step === 'first') to = 0;
    else if (step === 'last') to = n - 1;
    else
        for (let k = 1; k <= n; k++) {
            const i = (from + step * k + n * k) % n;
            if (!skipped(chips.value[i].key)) {
                to = i;
                break;
            }
        }
    // Home and End land on a chip that can be chosen.
    if (skipped(chips.value[to].key)) return;
    choose(chips.value[to].key);
    await nextTick();
    buttons.value[to]?.focus();
}
</script>

<template>
    <div
        data-onboarding="seat-chips"
        class="pointer-events-none flex w-fit max-w-full items-center gap-1.5"
    >
        <!-- Stays put while the chips scroll beside it, so the voters are never out of sight. -->
        <div
            role="radiogroup"
            aria-label="What the map shows"
            class="pointer-events-auto flex h-9 shrink-0 rounded-full border border-ink bg-surface p-[2px] shadow-sm"
        >
            <button
                v-for="(g, i) in GROUPS"
                :key="g.key"
                ref="groupButtons"
                type="button"
                role="radio"
                :data-group="g.key"
                :aria-checked="group === g.key"
                :aria-disabled="(g.key === 'voters' && noVoters) || undefined"
                :tabindex="group === g.key ? 0 : -1"
                class="relative rounded-full px-2.5 text-[14px] font-semibold before:absolute before:-inset-y-1.5 before:inset-x-0 focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
                :class="[
                    group === g.key ? 'bg-ink text-surface' : 'text-ink',
                    g.key === 'voters' && noVoters ? 'opacity-50' : '',
                ]"
                @click="chooseGroup(g.key)"
                @keydown="onGroupKey($event, i)"
            >
                {{ g.label }}
            </button>
        </div>
        <div
            ref="row"
            role="radiogroup"
            :aria-label="
                group === 'voters' ? 'Which numbers' : 'Whose seats'
            "
            data-chips
            class="flex min-w-0 gap-1.5 overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
            <button
                v-for="(chip, i) in chips"
                :key="chip.key"
                ref="buttons"
                type="button"
                role="radio"
                class="pointer-events-auto flex min-h-11 shrink-0 items-center focus-visible:outline-none"
                :aria-checked="model === chip.key"
                :aria-disabled="isOff(chip.key) || undefined"
                :aria-label="nameOf(chip)"
                :data-muted="isMuted(chip.key) || undefined"
                :tabindex="i === tabbable() || isMuted(chip.key) ? 0 : -1"
                @click="choose(chip.key)"
                @keydown="onKey($event, i)"
            >
                <span
                    data-chip-face
                    class="flex h-9 items-center rounded-full border px-3.5 text-[14px] font-semibold shadow-sm [word-spacing:0.12em]"
                    :class="[
                        model === chip.key
                            ? [chip.face, 'border-ink']
                            : 'border-hairline bg-surface text-ink',
                        isOff(chip.key) ? 'opacity-50' : '',
                        isMuted(chip.key) ? 'border-dashed text-muted-ink' : '',
                        'in-focus-visible:ring-2 in-focus-visible:ring-ink in-focus-visible:ring-offset-2 in-focus-visible:ring-offset-surface',
                    ]"
                >
                    <span
                        v-if="chip.key === 'county_seats'"
                        data-chip-lids
                        class="mr-1.5 flex h-4 overflow-hidden rounded-[2px] border border-hairline"
                        aria-hidden="true"
                    >
                        <span
                            v-for="lid in COUNTY_LIDS"
                            :key="lid"
                            class="w-1.5"
                            :class="lid"
                        />
                    </span>
                    <span class="flex flex-col items-center leading-none">
                        <span data-chip-label>{{ chip.label }}</span>
                        <span
                            v-if="isMuted(chip.key)"
                            class="mt-0.5 text-[11px] font-normal"
                            >{{ note(chip.key) }}</span
                        >
                    </span>
                </span>
            </button>
        </div>
    </div>
</template>
