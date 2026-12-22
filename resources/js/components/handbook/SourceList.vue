<script setup lang="ts">
import type { Source } from '@/lib/handbook';

defineProps<{ sources: readonly Source[] }>();
</script>

<template>
    <p class="text-[13px] text-muted-ink">
        Sources:
        <template v-for="(s, i) in sources" :key="s.url + s.title"
            ><a
                :href="s.url"
                target="_blank"
                rel="noopener"
                class="underline underline-offset-2"
                >{{ s.title }}</a
            >{{ s.where ? `, ${s.where}` : ''
            }}{{ i < sources.length - 1 ? '; ' : '.' }}</template
        >
    </p>
</template>
