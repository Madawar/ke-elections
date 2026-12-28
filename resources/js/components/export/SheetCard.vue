<script setup lang="ts">
// Draws any card made with the drawing kit (lib/export/sheet.ts): its marks, in the frame every
// share card has. Shown as the live preview and rasterised to PNG at the card's pixel size.
import { computed } from 'vue';
import CardFooter from './CardFooter.vue';
import CardGround from './CardGround.vue';
import SampleWatermark from './SampleWatermark.vue';
import { CARD_FONT_FAMILY } from '@/lib/export/fonts';
import { formatAsOf } from '@/lib/export/format';
import type { Paint, SheetView } from '@/lib/export/sheet';
import { sheetOf } from '@/lib/export/sheets';
import type { ViewSize } from '@/lib/export/sizes';
import { type MapTheme, THEMES } from '@/lib/map/theme';

const props = withDefaults(
    defineProps<{
        view: SheetView;
        size: ViewSize;
        headline: string;
        url: string;
        theme?: MapTheme;
        mapImage?: string | null;
        /** The maps drawn so far, by the key of their mark. */
        mapImages?: Record<string, string>;
        mapPlaceholder?: string;
        mapAspect?: number;
    }>(),
    {
        theme: () => THEMES.dark,
        mapImage: null,
        mapImages: () => ({}),
        mapPlaceholder: '',
        mapAspect: 1,
    },
);

const layout = computed(() =>
    sheetOf(props.view).draw(props.size, props.view, {
        headline: props.headline,
        url: props.url,
        mapAspect: props.mapAspect,
    }),
);
const asOfText = computed(() => formatAsOf(props.view.asOf));
const paint = (p: Paint | undefined): string | undefined =>
    p === undefined || p.startsWith('#')
        ? p
        : props.theme[p as Exclude<Paint, `#${string}`>];
</script>

<template>
    <svg
        xmlns="http://www.w3.org/2000/svg"
        :viewBox="`0 0 ${layout.w} ${layout.h}`"
        :width="layout.w"
        :height="layout.h"
        role="img"
        :aria-label="headline"
    >
        <g
            :font-family="CARD_FONT_FAMILY"
            style="font-variation-settings: 'wdth' 92"
        >
            <CardGround :layout="layout" :theme="theme" />
            <g data-strip>
                <rect
                    v-for="(s, i) in layout.strip"
                    :key="i"
                    :x="s.x"
                    :y="s.y"
                    :width="s.w"
                    :height="s.h"
                    :fill="s.colour"
                />
            </g>
            <text
                v-for="(line, i) in layout.headlineLines"
                :key="`h${i}`"
                data-headline
                :x="line.x"
                :y="line.y"
                :font-size="line.size"
                font-weight="700"
                :fill="theme.ink"
                style="font-variation-settings: 'wdth' 100"
            >
                {{ line.text }}
            </text>
            <text
                v-for="(line, i) in layout.scopeLines"
                :key="`s${i}`"
                data-scope
                :x="line.x"
                :y="line.y"
                :font-size="line.size"
                :fill="theme.muted"
            >
                {{ line.text }}
            </text>
            <template v-for="(m, i) in layout.marks" :key="i">
                <rect
                    v-if="m.k === 'rect'"
                    :x="m.x"
                    :y="m.y"
                    :width="m.w"
                    :height="m.h"
                    :rx="m.r"
                    :fill="paint(m.fill)"
                    :fill-opacity="m.opacity"
                    :stroke="paint(m.stroke)"
                    :stroke-width="m.stroke ? 2 : undefined"
                />
                <text
                    v-else-if="m.k === 'text'"
                    :x="m.x"
                    :y="m.y"
                    :font-size="m.size"
                    :font-weight="m.weight"
                    :text-anchor="m.anchor"
                    :fill="paint(m.fill)"
                >
                    {{ m.text
                    }}<tspan
                        v-if="m.tail"
                        :dx="Math.round(m.size * 0.4)"
                        :font-size="m.tail.size"
                        :font-weight="m.tail.weight ?? 400"
                        :fill="paint(m.tail.fill ?? 'muted')"
                        >{{ m.tail.text }}</tspan
                    >
                </text>
                <path
                    v-else-if="m.k === 'path'"
                    :d="m.d"
                    :transform="`translate(${m.x} ${m.y}) scale(${m.scale})`"
                    :fill="paint(m.fill)"
                    :stroke="paint(m.stroke)"
                    :stroke-width="
                        m.stroke ? (m.strokeW ?? 1) / m.scale : undefined
                    "
                    stroke-linejoin="round"
                />
                <circle
                    v-else-if="m.k === 'circle'"
                    :cx="m.cx"
                    :cy="m.cy"
                    :r="m.r"
                    :fill="paint(m.fill)"
                    :stroke="paint(m.stroke)"
                    :stroke-width="m.stroke ? 2 : undefined"
                />
                <template v-else>
                    <image
                        v-if="mapImages[m.key]"
                        :data-map="m.key"
                        :href="mapImages[m.key]"
                        :x="m.x"
                        :y="m.y"
                        :width="m.w"
                        :height="m.h"
                    />
                    <text
                        v-else
                        data-map-placeholder
                        :x="m.x + m.w / 2"
                        :y="m.y + m.h / 2"
                        text-anchor="middle"
                        :font-size="layout.footerFonts.text"
                        :fill="theme.muted"
                    >
                        {{ mapPlaceholder }}
                    </text>
                </template>
            </template>
            <CardFooter
                :box="layout.footerBox"
                :fonts="layout.footerFonts"
                :source="view.source"
                :as-of="asOfText"
                :url="url"
                :theme="theme"
                :attribution="layout.attribution"
            />
            <SampleWatermark
                v-if="view.sample"
                :w="layout.w"
                :h="layout.h"
                :theme="theme"
            />
        </g>
    </svg>
</template>
