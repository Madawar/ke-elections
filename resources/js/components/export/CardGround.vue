<script setup lang="ts">
// What every card stands on. A story keeps its lowest fifth clear for the app's own buttons: from
// the footer down it is a shade of its own, so the space reads as the foot of the card.
import { computed } from 'vue';
import type { Box } from '@/lib/export/layout';
import { VIEW_SIZES } from '@/lib/export/sizes';
import type { MapTheme } from '@/lib/map/theme';

const props = defineProps<{
    layout: { w: number; h: number; footerBox: Box };
    theme: MapTheme;
}>();
const foot = computed(() =>
    props.layout.h === VIEW_SIZES.story.h ? props.layout.footerBox.y : null,
);
</script>

<template>
    <rect :width="layout.w" :height="layout.h" :fill="theme.land" />
    <rect
        v-if="foot !== null"
        data-foot
        :y="foot"
        :width="layout.w"
        :height="layout.h - foot"
        :fill="theme.ground"
    />
</template>
