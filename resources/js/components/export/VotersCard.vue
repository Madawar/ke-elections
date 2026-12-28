<script setup lang="ts">
// "If they were 100 people": the register as ten rows of ten people. Drawn as SVG at the card's
// pixel size, shown as the live preview and rasterised to PNG, in the same look as the other
// share cards: their strip, headline and footer.
import { computed } from 'vue';
import CardFooter from './CardFooter.vue';
import CardGround from './CardGround.vue';
import SampleWatermark from './SampleWatermark.vue';
import { CARD_FONT_FAMILY } from '@/lib/export/fonts';
import { formatAsOf } from '@/lib/export/format';
import type { ViewSize } from '@/lib/export/sizes';
import { type VotersCardView, votersColours } from '@/lib/export/votersCard';
import { votersLayout } from '@/lib/export/votersLayout';
import { type MapTheme, SEAT_COLOURS, THEMES } from '@/lib/map/theme';
import { PERSON_PATH } from '@/lib/numbers';

const props = withDefaults(
    defineProps<{
        view: VotersCardView;
        size: ViewSize;
        headline: string;
        /** The card's deep link. */
        url: string;
        theme?: MapTheme;
        // The share dialog gives every card these; this card has no map, so it uses none of them.
        mapImage?: string | null;
        mapImages?: Record<string, string>;
        mapPlaceholder?: string;
        mapAspect?: number;
    }>(),
    { theme: () => THEMES.dark },
);

const layout = computed(() =>
    votersLayout(props.size, props.view, {
        headline: props.headline,
        url: props.url,
    }),
);
const colours = computed(() => votersColours(props.view));
const asOfText = computed(() => formatAsOf(props.view.asOf));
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
                    :stroke="
                        s.colour === SEAT_COLOURS.president
                            ? theme.hairline
                            : undefined
                    "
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
                data-scope
                :x="layout.scopeLine.x"
                :y="layout.scopeLine.y"
                :font-size="layout.scopeLine.size"
                :fill="theme.muted"
            >
                {{ layout.scopeLine.text }}
            </text>

            <path
                v-for="(p, i) in layout.people"
                :key="`p${i}`"
                :data-person="p.key"
                :d="PERSON_PATH"
                :transform="`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${(p.w / 16).toFixed(4)})`"
                :fill="colours[p.key]"
            />

            <g v-for="g in layout.legend" :key="g.key" :data-group="g.key">
                <rect
                    :x="g.bar.x"
                    :y="g.bar.y"
                    :width="g.bar.w"
                    :height="g.bar.h"
                    rx="2"
                    :fill="colours[g.key]"
                />
                <text
                    :x="g.number.x"
                    :y="g.number.y"
                    :font-size="g.number.size"
                    :font-weight="g.number.weight"
                    text-anchor="end"
                    :fill="theme.ink"
                >
                    {{ g.number.text }}
                </text>
                <text
                    v-for="line in g.label"
                    :key="line.y"
                    :x="line.x"
                    :y="line.y"
                    :font-size="line.size"
                    font-weight="700"
                    :fill="theme.ink"
                >
                    {{ line.text }}
                </text>
                <text
                    :x="g.voters.x"
                    :y="g.voters.y"
                    :font-size="g.voters.size"
                    :fill="theme.muted"
                >
                    {{ g.voters.text }}
                </text>
            </g>

            <g v-for="(v, i) in layout.years" :key="v.year.text" data-year>
                <text
                    :x="v.year.x"
                    :y="v.year.y"
                    :font-size="v.year.size"
                    :fill="theme.ink"
                >
                    {{ v.year.text }}
                </text>
                <rect
                    :x="v.bar.x"
                    :y="v.bar.y"
                    :width="v.bar.w"
                    :height="v.bar.h"
                    rx="4"
                    :fill="
                        i === layout.years.length - 1
                            ? theme.ink
                            : theme.hairline
                    "
                />
                <text
                    :x="v.value.x"
                    :y="v.value.y"
                    :font-size="v.value.size"
                    font-weight="700"
                    :fill="
                        i === layout.years.length - 1 ? theme.land : theme.ink
                    "
                >
                    {{ v.value.text }}
                </text>
            </g>

            <text
                data-note
                :font-size="layout.note[0]?.size"
                :fill="theme.muted"
            >
                <tspan
                    v-for="(line, i) in layout.note"
                    :key="i"
                    :x="line.x"
                    :y="line.y"
                    >{{
                        i < layout.note.length - 1 ? `${line.text} ` : line.text
                    }}</tspan
                >
            </text>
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
