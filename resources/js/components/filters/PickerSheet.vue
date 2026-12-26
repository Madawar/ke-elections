<script setup lang="ts">
// One filter's choices, as a list with room for a thumb: it rises from the bottom of a phone, and
// opens in the middle of a wider screen. A single choice is made with one press and closes; with
// `multiple`, the list stays open while choices are added, and the button says what is left.
import { SearchIcon } from '@lucide/vue';
import {
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogOverlay,
    DialogPortal,
    DialogRoot,
    DialogTitle,
} from 'reka-ui';
import { computed, ref, watch } from 'vue';
import { useBackCloses } from '@/composables/useBackCloses';
import { type PickOption, searchOptions } from '@/lib/places';

const props = defineProps<{
    title: string;
    /** A line under the title. */
    description?: string;
    options: readonly PickOption[];
    /** The chosen values; for a single choice, one. */
    chosen: readonly string[];
    multiple?: boolean;
    /** Offer to find a choice by typing (the placeholder says what to type). */
    search?: string;
    /** What the list behind shows now, for the button: "Show 23 wards". */
    result?: string;
}>();
const emit = defineEmits<{ pick: [value: string]; clear: [] }>();
const open = defineModel<boolean>('open', { required: true });
useBackCloses(open);

const query = ref('');
watch(open, () => (query.value = ''));
const shown = computed(() => searchOptions(props.options, query.value));
const isOn = (value: string) => props.chosen.includes(value);
function pick(value: string) {
    emit('pick', value);
    if (!props.multiple) open.value = false;
}
const content = ref<{ $el?: HTMLElement } | null>(null);
/** Focus goes to the list itself: a search field would bring the keyboard up over it. */
function focusList(e: Event) {
    e.preventDefault();
    content.value?.$el?.focus?.();
}
</script>

<template>
    <DialogRoot v-model:open="open">
        <DialogPortal>
            <DialogOverlay class="fixed inset-0 z-[60] bg-black/40" />
            <DialogContent
                ref="content"
                data-picker
                tabindex="-1"
                class="fixed inset-x-0 bottom-0 z-[70] flex max-h-[80dvh] flex-col rounded-t-[12px] border border-b-0 border-hairline bg-surface font-display text-ink shadow-lg outline-none md:inset-auto md:top-1/2 md:left-1/2 md:w-[420px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[12px] md:border-b"
                style="font-variation-settings: 'wdth' 92"
                @open-auto-focus="focusList"
            >
                <div class="flex items-start gap-2 px-4 pt-3 pb-1">
                    <div class="min-w-0 flex-1">
                        <DialogTitle
                            class="py-2 text-[18px] leading-tight font-semibold"
                            style="font-variation-settings: 'wdth' 100"
                            >{{ title }}</DialogTitle
                        >
                        <DialogDescription
                            :class="
                                description
                                    ? '-mt-1.5 pb-1 text-[14px] text-muted-ink'
                                    : 'sr-only'
                            "
                            >{{ description ?? title }}</DialogDescription
                        >
                    </div>
                    <DialogClose
                        class="min-h-11 px-2 text-[14px] underline underline-offset-4"
                        >Close</DialogClose
                    >
                </div>
                <label
                    v-if="search"
                    class="mx-4 mb-2 flex h-11 shrink-0 items-center gap-2 rounded-md border border-hairline px-3 focus-within:border-ink"
                >
                    <SearchIcon
                        class="size-4 shrink-0 text-muted-ink"
                        aria-hidden="true"
                    />
                    <input
                        v-model="query"
                        type="search"
                        enterkeyhint="done"
                        autocomplete="off"
                        autocorrect="off"
                        spellcheck="false"
                        :aria-label="search"
                        :placeholder="search"
                        class="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-ink"
                        @keydown.enter="
                            ($event.target as HTMLInputElement).blur()
                        "
                    />
                </label>
                <slot />
                <ul
                    class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2"
                    :class="
                        multiple
                            ? 'pb-2'
                            : 'pb-[calc(0.75rem+env(safe-area-inset-bottom))]'
                    "
                >
                    <li v-for="(o, i) in shown" :key="`${o.value} ${i}`">
                        <button
                            type="button"
                            :role="multiple ? 'checkbox' : undefined"
                            :aria-checked="multiple ? isOn(o.value) : undefined"
                            :aria-current="
                                !multiple && isOn(o.value) ? 'true' : undefined
                            "
                            :data-pick="o.value"
                            class="flex min-h-12 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left active:bg-ground"
                            :class="[
                                isOn(o.value) ? 'bg-ground font-medium' : '',
                                o.inside && !query ? 'pl-7' : '',
                            ]"
                            @click="pick(o.value)"
                        >
                            <span
                                v-if="multiple"
                                class="flex size-5 shrink-0 items-center justify-center rounded-[4px] border"
                                :class="
                                    isOn(o.value)
                                        ? 'border-ink bg-ink text-surface'
                                        : 'border-muted-ink'
                                "
                                aria-hidden="true"
                            >
                                <svg
                                    v-if="isOn(o.value)"
                                    viewBox="0 0 12 12"
                                    class="size-3"
                                >
                                    <path
                                        d="m2 6.5 2.7 2.7L10 3.5"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="1.8"
                                    />
                                </svg>
                            </span>
                            <span
                                v-if="o.colour"
                                class="size-3 shrink-0 rounded-[2px] border border-hairline"
                                :style="{ background: o.colour }"
                                aria-hidden="true"
                            />
                            <span class="min-w-0 flex-1">
                                <span class="block text-[16px] leading-snug">{{
                                    o.label
                                }}</span>
                                <span
                                    v-if="o.hint && !(o.inside && !query)"
                                    class="block text-[13px] leading-snug font-normal text-muted-ink"
                                    >{{ o.hint }}</span
                                >
                            </span>
                            <span
                                v-if="o.count !== undefined"
                                class="shrink-0 text-[15px] font-normal text-muted-ink tabular-nums"
                                >{{ o.count.toLocaleString('en-GB') }}</span
                            >
                            <svg
                                v-if="!multiple && isOn(o.value)"
                                viewBox="0 0 12 12"
                                class="size-4 shrink-0"
                                aria-hidden="true"
                            >
                                <path
                                    d="m2 6.5 2.7 2.7L10 3.5"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.6"
                                />
                            </svg>
                        </button>
                    </li>
                    <li
                        v-if="!shown.length"
                        class="px-2 py-4 text-[15px] text-muted-ink"
                    >
                        Nothing here has that name.
                    </li>
                </ul>
                <div
                    v-if="multiple"
                    class="flex gap-2 border-t border-hairline px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
                >
                    <button
                        type="button"
                        data-picker-clear
                        class="min-h-11 rounded-md border border-hairline px-4 text-[15px] disabled:opacity-50"
                        :disabled="!chosen.length"
                        @click="emit('clear')"
                    >
                        Clear
                    </button>
                    <button
                        type="button"
                        data-picker-done
                        class="min-h-11 flex-1 rounded-md bg-ink px-4 text-[15px] font-medium text-surface"
                        @click="open = false"
                    >
                        {{ result ?? 'Done' }}
                    </button>
                </div>
            </DialogContent>
        </DialogPortal>
    </DialogRoot>
</template>
