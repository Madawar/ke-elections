<script setup lang="ts">
// A labelled native select: on a phone it opens the phone's own picker, which beats any list we
// could draw. 16px text on phones, or iOS zooms the page in when it is pressed.
import { useId } from 'vue';

defineProps<{ label: string }>();
const model = defineModel<string>({ required: true });
const id = useId();
</script>

<template>
    <div class="min-w-0">
        <label :for="id" class="mb-1 block text-[13px] text-muted-ink">{{
            label
        }}</label>
        <div class="relative">
            <select
                :id="id"
                v-model="model"
                class="h-11 w-full appearance-none truncate rounded-md border border-hairline bg-surface pr-8 pl-3 text-[16px] text-ink md:text-[15px]"
            >
                <slot />
            </select>
            <svg
                viewBox="0 0 20 20"
                class="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-ink"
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
        </div>
    </div>
</template>
