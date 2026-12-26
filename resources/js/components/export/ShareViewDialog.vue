<script setup lang="ts">
// The share screen: the picture first and large, then the few choices it has. A row of cards for
// what is in view, a shape, light or dark; the words can be changed under the picture. The view is
// fixed when it opens, so the card does not change under the person. The PNG is made as soon as the
// preview is ready, so a tap on "Share" reaches the share sheet while the browser still counts it
// as the person's tap.
import { useStorage, watchDebounced } from '@vueuse/core';
import {
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogOverlay,
    DialogPortal,
    DialogRoot,
    DialogTitle,
} from 'reka-ui';
import { computed, h, nextTick, ref, render, shallowRef, watch } from 'vue';
import PickerSheet from '@/components/filters/PickerSheet.vue';
import { useBackCloses } from '@/composables/useBackCloses';
import { CARD_FONTS } from '@/lib/export/fonts';
import { siteUrl } from '@/lib/export/format';
import type { ViewLayout } from '@/lib/export/viewLayout';
import { FontLoadError, svgToPng } from '@/lib/export/rasterize';
import {
    type Picture,
    canShareFiles,
    downloadBlob,
    shareOrDownload,
} from '@/lib/export/share';
import {
    VIEW_SIZES,
    VIEW_SIZE_LABELS,
    VIEW_SIZE_USE,
    type ViewSize,
} from '@/lib/export/sizes';
import {
    type MapSlot,
    type ShareCard,
    type ShareableView,
    aspectOf,
    captionOf,
    componentOf,
    filenameOf,
    headlineEditable,
    headlineWording,
    headlineOf,
    inTheme,
    layoutOf,
    mapSlotsOf,
    shareCards,
    sizesOf,
} from '@/lib/export/shareView';
import { type ViewMapContext, renderViewMap } from '@/lib/export/viewMap';
import { seatsInTheme } from '@/lib/export/viewState';
import { THEMES, type ThemeName } from '@/lib/map/theme';

const props = defineProps<{
    /** The card the dialog opens on: any kind in the registry (`lib/export/shareView.ts`). */
    view: ShareableView;
    /**
     * The row of cards: the ones on offer for what is in view, the first being `view` itself ("This
     * map", then "County leaders", "By the numbers", ...). Absent or one card: no row.
     */
    cards?: readonly ShareCard[];
    context: ViewMapContext;
}>();
const open = defineModel<boolean>('open', { default: false });
useBackCloses(open);

const options = computed<readonly ShareCard[]>(() =>
    props.cards?.length ? props.cards : shareCards([props.view]),
);
const first = () =>
    options.value.find((o) => o.view === props.view)?.key ??
    options.value[0].key;
/** Which card is being made, by its key in `options`. */
const which = ref(first());
const option = computed(() => options.value.find((o) => o.key === which.value));
/** The place picked to compare with, on the card that has one. */
const beside = ref<number | null>(null);
const picking = ref(false);
const comparing = computed(() => {
    const compare = option.value?.compare;
    if (!compare) return null;
    const code = beside.value ?? compare.with;
    return {
        ...compare,
        code,
        name:
            compare.options.find((o) => o.value === String(code))?.label ?? '',
    };
});
const base = computed<ShareableView>(
    () =>
        (beside.value !== null && option.value?.compare?.view(beside.value)) ||
        option.value?.view ||
        props.view,
);

/**
 * The card's sizes. The person's stored size is shown when the card has it; otherwise the card's
 * first size is, and the stored choice stays for the next card that has it.
 */
const sizes = computed(() => sizesOf(base.value));
const stored = useStorage<ViewSize>('km.viewSize', 'square');
const size = computed<ViewSize>({
    get: () =>
        sizes.value.includes(stored.value) ? stored.value : sizes.value[0],
    set: (v) => (stored.value = v),
});
const themeName = ref<ThemeName>(base.value.theme);
const theme = computed(() => THEMES[themeName.value]);
const shown = computed(() =>
    inTheme(base.value, themeName.value, props.context),
);
/** The registry's component for the card; the template gives every card the same props. */
const cardComponent = computed(() => componentOf(shown.value));
/** The seat view alone says when a size leaves rows out (`rowsHint`). */
const seatView = computed(() => {
    const v = shown.value;
    return v.kind === 'party' ? v : null;
});

const HEADLINE_MAX = 120;
const generated = computed(() => headlineOf(base.value));
/** False for a card whose headline is a fixed template: it is shown, not edited. */
const editable = computed(() => headlineEditable(base.value));
const wording = computed(() => headlineWording(base.value));
const headlineInput = ref(generated.value);
/**
 * The headline on the card. It follows the typing after a short pause, so the map is not redrawn
 * on every key; a headline the dialog sets itself (opening, switching card, "Use the numbers
 * again") goes on at once, so a card never carries the other card's headline while a pause runs.
 */
const headlineTyped = ref(headlineInput.value);
watchDebounced(headlineInput, (text) => (headlineTyped.value = text), {
    debounce: 350,
});
function setHeadline(text: string) {
    headlineInput.value = text;
    headlineTyped.value = text;
}
const headline = computed(() =>
    editable.value
        ? headlineTyped.value.trim().slice(0, HEADLINE_MAX) || generated.value
        : generated.value,
);
const edited = computed(() => headlineInput.value.trim() !== generated.value);

const url = computed(() => siteUrl(base.value.path));
const caption = computed(() =>
    captionOf(
        shown.value,
        url.value,
        size.value === 'x' ? 'x' : 'instagram',
        headline.value,
    ),
);
const mapAspect = computed(() => aspectOf(base.value));
/** When this size has no room for every row, say how many it lists and which size lists all. */
const rowsHint = computed(() => {
    const v = seatView.value;
    if (!v) return '';
    const at = (s: ViewSize) =>
        layoutOf(s, v, {
            headline: headline.value,
            url: url.value,
            mapAspect: mapAspect.value,
        }) as ViewLayout;
    const here = at(size.value);
    if (!here.rowsMore) return '';
    const all = v.mix.rows.length;
    const fits = sizes.value
        .filter((s) => !at(s).rowsMore)
        .map((s) => VIEW_SIZE_LABELS[s]);
    return `This size lists ${here.mixRows.length} of the ${all} ${v.mix.rowWord}.${fits.length ? ` ${fits.join(' and ')} ${fits.length === 1 ? 'lists' : 'list'} them all.` : ''}`;
});
const filename = computed(() => filenameOf(base.value, size.value));

/** The card's map images by slot key; `mapImage` is the one-map cards' "map". */
const mapImages = shallowRef<Record<string, string>>({});
const mapImage = computed(() => mapImages.value.map ?? null);
const mapStatus = ref('Drawing the map…');
const blob = shallowRef<Blob | null>(null);
const status = ref<'drawing' | 'ready' | 'error'>('drawing');
const message = ref('');
const card = ref<HTMLElement | null>(null);
const captionBox = ref<HTMLTextAreaElement | null>(null);
const canShare = ref(false);

// Map images by card, size, theme, slot and box: a changed headline only redraws a map when it
// moves its box, and each card's maps are kept apart.
const images = new Map<string, Promise<string>>();
/** The keys in `images` whose drawing has finished; the others are queued or drawing. */
const finished = new Set<string>();
let token = 0;
/** The maps the latest build is waiting for; a queued drawing of any other map is skipped. */
let wanted = new Set<string>();
// Off-screen maps are drawn one at a time, however fast the person switches.
let queue: Promise<unknown> = Promise.resolve();
class Superseded extends Error {}

async function cardSvg(): Promise<SVGSVGElement | null> {
    await nextTick();
    for (let i = 0; i < 30; i++) {
        const svg = card.value?.querySelector('svg');
        if (svg) return svg;
        await new Promise((r) => requestAnimationFrame(r));
    }
    return null;
}

/** The drawing of one slot's map: the cached one, or a new one queued behind the others. */
function mapOf(slot: MapSlot, key: string, name: ThemeName): Promise<string> {
    const cached = images.get(key);
    if (cached) return cached;
    const drawing: Promise<string> = queue.then(() => {
        // Skip a map nobody waits for any more; a later build may still want this one,
        // even after the build that queued it has moved on. It leaves the cache, so coming
        // back to its card queues it again rather than meeting a skipped drawing.
        if (!wanted.has(key)) {
            if (images.get(key) === drawing) images.delete(key);
            throw new Superseded();
        }
        return renderViewMap(
            slot.spec,
            {
                ...props.context,
                seats: seatsInTheme(props.context.seats, name),
            },
            THEMES[name],
            slot.box,
        ).then((image) => {
            if (images.get(key) === drawing) finished.add(key);
            return image;
        });
    });
    queue = drawing.catch(() => {});
    images.set(key, drawing);
    return drawing;
}

/** Forget one map, so the next build that wants it draws it again. */
function forget(key: string) {
    images.delete(key);
    finished.delete(key);
}

async function build() {
    const t = ++token;
    const s = size.value;
    const name = themeName.value;
    status.value = 'drawing';
    message.value = 'Drawing the card…';
    blob.value = null;
    const slots = mapSlotsOf(s, shown.value, {
        headline: headline.value,
        url: url.value,
        mapAspect: mapAspect.value,
    });
    const keys = slots.map(
        (slot) =>
            `${which.value}|${beside.value ?? ''}|${s}|${name}|${slot.key}|${slot.box.w}x${slot.box.h}`,
    );
    wanted = new Set(keys);
    // Any of this card's maps still to draw: the preview shows none of the maps it had (they may
    // be another card's, under the same slot key), and fills up as this card's are drawn.
    if (keys.some((k) => !finished.has(k))) {
        mapImages.value = {};
        mapStatus.value = 'Drawing the map…';
    }
    // Every slot is queued now, in the layout's order, and the card waits for all of them.
    const pending = slots.map((slot, i) => mapOf(slot, keys[i], name));
    const drawn: Record<string, string> = {};
    for (let i = 0; i < slots.length; i++) {
        try {
            drawn[slots[i].key] = await pending[i];
            if (t !== token) return;
            mapImages.value = { ...drawn };
        } catch (error) {
            if (images.get(keys[i]) === pending[i]) forget(keys[i]);
            if (t !== token) return;
            // Skipped while another card or size was wanted, and wanted again now: draw it.
            if (error instanceof Superseded) return void build();
            console.error(error);
            // Say so in the dialog, never on the card: no image is made without its maps.
            mapImages.value = {};
            mapStatus.value = '';
            status.value = 'error';
            message.value =
                'The map could not be drawn on this device, so no image was made. Try again, or try another browser.';
            return;
        }
    }
    const svg = await cardSvg();
    if (t !== token) return;
    if (!svg) {
        status.value = 'error';
        message.value = 'The card could not be drawn.';
        return;
    }
    try {
        const { w, h } = VIEW_SIZES[s];
        const png = await svgToPng(svg, w, h, CARD_FONTS);
        if (t !== token) return;
        blob.value = png;
        status.value = 'ready';
        message.value = '';
    } catch (error) {
        if (t !== token) return;
        console.error(error);
        status.value = 'error';
        message.value =
            error instanceof FontLoadError
                ? 'The card’s typeface could not be loaded. Reload the page and try again.'
                : 'The image could not be made in this browser. Try another browser, or take a screenshot of the preview.';
    }
}

watch(
    [open, size, themeName, headline, which, beside],
    ([isOpen]) => {
        if (isOpen) {
            canShare.value = canShareFiles();
            void build();
        } else {
            token++;
            // Nobody waits for the queued maps any more: they are skipped, not drawn.
            wanted = new Set();
            images.clear();
            finished.clear();
        }
    },
    { immediate: true },
);
// A new view (opened again from another state) starts on its first card, with that card's own
// headline and theme.
watch(
    () => [props.view, props.cards],
    () => {
        images.clear();
        finished.clear();
        beside.value = null;
        which.value = first();
        themeName.value = base.value.theme;
        setHeadline(headlineOf(base.value));
    },
);
// The other card has its own headline. This runs as the choice changes, before the card is
// built again, so the new card starts from its own headline (its map has its own cache key).
watch(
    which,
    () => {
        beside.value = null;
        setHeadline(headlineOf(base.value));
    },
    { flush: 'sync' },
);
watch(beside, () => setHeadline(headlineOf(base.value)), { flush: 'sync' });

// ---- from card to card ---------------------------------------------------------------------
const row = ref<HTMLElement | null>(null);
watch(
    which,
    () => {
        (row.value as HTMLElement | null)
            ?.querySelector('[data-current]')
            ?.scrollIntoView({ block: 'nearest', inline: 'center' });
    },
    { flush: 'post' },
);
let from: { x: number; y: number } | null = null;
const touchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    from = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
};
/** A swipe across the picture goes to the next card, or the one before. */
function touchEnd(e: TouchEvent) {
    if (!from) return;
    const t = e.changedTouches[0];
    const [dx, dy] = [t.clientX - from.x, t.clientY - from.y];
    from = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const at = options.value.findIndex((o) => o.key === which.value);
    const next = options.value[at + (dx < 0 ? 1 : -1)];
    if (next) which.value = next.key;
}

// ---- a set of pictures ---------------------------------------------------------------------
// A county's pictures, made one after another and shared together, to swipe through in a post.
const set = computed(() => options.value.filter((o) => o.set));
const setState = shallowRef<
    | { step: 'idle' }
    | { step: 'making'; at: number }
    | { step: 'ready'; pictures: Picture[] }
>({ step: 'idle' });
let setToken = 0;
watch([size, themeName, () => props.cards, open], () => {
    setToken++;
    setState.value = { step: 'idle' };
});

/** One card's PNG, drawn off the screen with its own headline. */
async function pictureOf(
    o: ShareCard,
    s: ViewSize,
    name: ThemeName,
): Promise<Picture> {
    const v = inTheme(o.view, name, props.context);
    const text = {
        headline: headlineOf(v),
        url: siteUrl(v.path),
        mapAspect: aspectOf(v),
    };
    const drawn: Record<string, string> = {};
    for (const slot of mapSlotsOf(s, v, text))
        drawn[slot.key] = await renderViewMap(
            slot.spec,
            {
                ...props.context,
                seats: seatsInTheme(props.context.seats, name),
            },
            THEMES[name],
            slot.box,
        );
    const host = document.createElement('div');
    render(
        h(componentOf(v), {
            view: v,
            size: s,
            ...text,
            mapImage: drawn.map ?? null,
            mapImages: drawn,
            mapPlaceholder: '',
            theme: THEMES[name],
        }),
        host,
    );
    try {
        const { w, h: height } = VIEW_SIZES[s];
        return {
            blob: await svgToPng(
                host.querySelector('svg')!,
                w,
                height,
                CARD_FONTS,
            ),
            filename: filenameOf(v, s),
        };
    } finally {
        render(null, host);
    }
}

async function makeSet() {
    const mine = ++setToken;
    const pictures: Picture[] = [];
    // Behind the preview's own maps: one map at a time, whoever asks for it.
    const work = async () => {
        for (const [i, o] of set.value.entries()) {
            if (mine !== setToken) return;
            setState.value = { step: 'making', at: i + 1 };
            const sizes = sizesOf(o.view);
            pictures.push(
                await pictureOf(
                    o,
                    sizes.includes(size.value) ? size.value : sizes[0],
                    themeName.value,
                ),
            );
        }
        if (mine === setToken) setState.value = { step: 'ready', pictures };
    };
    const job = queue.then(work);
    queue = job.catch(() => {});
    try {
        await job;
    } catch (error) {
        console.error(error);
        if (mine !== setToken) return;
        setState.value = { step: 'idle' };
        message.value = 'The pictures could not all be made. Try again.';
    }
}
/** The first press makes them; the second, still the person's own tap, shares them. */
async function shareSet() {
    const state = setState.value;
    if (state.step === 'idle') return void makeSet();
    if (state.step !== 'ready') return;
    const result = await shareOrDownload(
        state.pictures,
        headlineOf(set.value[0].view),
        captionOf(
            set.value[0].view,
            siteUrl(set.value[0].view.path),
            'instagram',
            headlineOf(set.value[0].view),
        ),
    );
    if (result === 'downloaded')
        message.value = `Saved ${state.pictures.length} pictures`;
}

// ---- out of the app ------------------------------------------------------------------------
async function share() {
    if (!blob.value) return;
    const result = await shareOrDownload(
        [{ blob: blob.value, filename: filename.value }],
        headline.value,
        caption.value,
    );
    if (result === 'downloaded') message.value = `Saved ${filename.value}`;
}
function download() {
    if (!blob.value) return;
    downloadBlob(blob.value, filename.value);
    message.value = `Saved ${filename.value}`;
}
const words = ref<HTMLDetailsElement | null>(null);
async function copy(text: string, done: string) {
    try {
        await navigator.clipboard.writeText(text);
        message.value = done;
    } catch {
        // No clipboard access: select the text so the person can copy it themselves. It has the link.
        if (words.value) words.value.open = true;
        await nextTick();
        captionBox.value?.focus();
        captionBox.value?.select();
        message.value = 'The text is selected. Copy it from the box above.';
    }
}
</script>

<template>
    <DialogRoot v-model:open="open">
        <DialogPortal>
            <DialogOverlay class="fixed inset-0 z-40 bg-black/40" />
            <DialogContent
                class="fixed inset-x-0 top-[max(8px,env(safe-area-inset-top))] bottom-0 z-50 flex flex-col rounded-t-[12px] border border-b-0 border-hairline bg-surface font-display text-ink shadow-lg md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(860px,94dvh)] md:w-[680px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[12px] md:border-b"
                style="font-variation-settings: 'wdth' 92"
            >
                <div class="flex items-center gap-2 px-4 pt-1.5">
                    <DialogTitle
                        class="min-w-0 flex-1 text-[20px] leading-tight font-semibold"
                        style="font-variation-settings: 'wdth' 100"
                    >
                        Share a picture
                    </DialogTitle>
                    <DialogDescription class="sr-only">
                        {{ headline }}
                    </DialogDescription>
                    <DialogClose
                        class="-mr-2 min-h-11 px-2 text-[14px] underline underline-offset-4"
                    >
                        Close
                    </DialogClose>
                </div>

                <fieldset
                    v-if="options.length > 1"
                    ref="row"
                    class="min-w-0 shrink-0 [scrollbar-width:none] overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden"
                >
                    <legend class="sr-only">Which picture</legend>
                    <div class="flex w-max gap-1.5 px-4 pb-2">
                        <label
                            v-for="o in options"
                            :key="o.key"
                            :data-current="which === o.key ? '' : undefined"
                            class="flex min-h-11 cursor-pointer items-center rounded-md border px-3 text-[14px] whitespace-nowrap has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink"
                            :class="
                                which === o.key
                                    ? 'border-ink bg-ink text-surface'
                                    : 'border-hairline'
                            "
                        >
                            <input
                                v-model="which"
                                type="radio"
                                name="view-card"
                                class="sr-only"
                                :value="o.key"
                            />
                            {{ o.label }}
                        </label>
                    </div>
                </fieldset>

                <div
                    class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
                >
                    <div
                        ref="card"
                        data-preview
                        class="relative min-h-[17rem] flex-1 border-y border-hairline bg-ground [&>svg]:absolute [&>svg]:inset-3 [&>svg]:m-auto [&>svg]:h-auto [&>svg]:max-h-[calc(100%-1.5rem)] [&>svg]:w-auto [&>svg]:max-w-[calc(100%-1.5rem)] [&>svg]:shadow-[0_0_0_1px_var(--hairline)]"
                        @touchstart.passive="touchStart"
                        @touchend.passive="touchEnd"
                    >
                        <component
                            :is="cardComponent"
                            :view="shown"
                            :size="size"
                            :headline="headline"
                            :map-image="mapImage"
                            :map-images="mapImages"
                            :map-placeholder="mapStatus"
                            :map-aspect="mapAspect"
                            :url="url"
                            :theme="theme"
                        />
                        <p
                            data-message
                            aria-live="polite"
                            class="pointer-events-none absolute inset-x-3 bottom-2 text-center text-[13px]"
                        >
                            <span
                                v-if="message"
                                class="inline-block rounded-[4px] border border-hairline bg-surface px-2 py-1"
                                >{{ message }}</span
                            >
                        </p>
                    </div>

                    <div class="shrink-0 px-4">
                        <p
                            v-if="rowsHint"
                            data-rows-hint
                            class="pt-2 text-[13px] text-muted-ink"
                        >
                            {{ rowsHint }}
                        </p>
                        <button
                            v-if="comparing"
                            type="button"
                            data-compare
                            class="mt-2 flex min-h-11 w-full items-center gap-2 rounded-md border border-ink px-3 text-left text-[15px]"
                            @click="picking = true"
                        >
                            <span class="text-muted-ink">Beside</span>
                            <span class="min-w-0 flex-1 truncate font-medium">{{
                                comparing.name
                            }}</span>
                            <span class="underline underline-offset-4"
                                >Change</span
                            >
                        </button>
                        <div class="pt-2">
                            <fieldset
                                class="grid gap-1.5"
                                :style="{
                                    gridTemplateColumns: `repeat(${sizes.length}, minmax(0, 1fr))`,
                                }"
                            >
                                <legend class="sr-only">Shape</legend>
                                <label
                                    v-for="s in sizes"
                                    :key="s"
                                    class="flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-md border px-1 text-center leading-tight has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink"
                                    :class="
                                        size === s
                                            ? 'border-ink bg-ground'
                                            : 'border-hairline'
                                    "
                                >
                                    <input
                                        v-model="size"
                                        type="radio"
                                        name="view-size"
                                        class="sr-only"
                                        :value="s"
                                    />
                                    <span class="text-[14px] font-medium">{{
                                        VIEW_SIZE_LABELS[s]
                                    }}</span>
                                    <span class="text-[12px] text-muted-ink">{{
                                        VIEW_SIZE_USE[s]
                                    }}</span>
                                </label>
                            </fieldset>
                        </div>

                        <div class="relative">
                            <fieldset
                                class="absolute top-2 right-0 flex overflow-hidden rounded-md border border-hairline"
                            >
                                <legend class="sr-only">Colours</legend>
                                <label
                                    v-for="t in ['light', 'dark'] as const"
                                    :key="t"
                                    class="flex min-h-11 w-14 cursor-pointer items-center justify-center text-[14px] has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ink"
                                    :class="
                                        themeName === t
                                            ? 'bg-ink text-surface'
                                            : ''
                                    "
                                >
                                    <input
                                        v-model="themeName"
                                        type="radio"
                                        name="view-theme"
                                        class="sr-only"
                                        :value="t"
                                    />
                                    {{ t === 'dark' ? 'Dark' : 'Light' }}
                                </label>
                            </fieldset>
                            <details ref="words" data-words class="pt-2 pb-1">
                                <summary
                                    class="mr-32 flex min-h-11 cursor-pointer items-center text-[14px] underline underline-offset-4"
                                >
                                    Change the words
                                </summary>
                                <template v-if="editable">
                                    <div
                                        class="flex items-baseline justify-between gap-2"
                                    >
                                        <label
                                            for="view-headline"
                                            class="text-[14px] font-semibold"
                                            >Headline on the picture</label
                                        >
                                        <button
                                            v-if="edited"
                                            type="button"
                                            class="min-h-11 text-[14px] underline underline-offset-4"
                                            data-headline-reset
                                            @click="setHeadline(generated)"
                                        >
                                            {{ wording.reset }}
                                        </button>
                                    </div>
                                    <input
                                        id="view-headline"
                                        v-model="headlineInput"
                                        type="text"
                                        :maxlength="HEADLINE_MAX"
                                        class="mt-1 h-11 w-full rounded-md border border-hairline bg-surface px-3 text-[16px] text-ink focus-visible:outline-2 focus-visible:outline-ink"
                                    />
                                    <p
                                        data-headline-hint
                                        class="mt-1 text-[13px] text-muted-ink"
                                    >
                                        {{ wording.hint }}
                                    </p>
                                </template>
                                <template v-else>
                                    <p data-fixed-headline class="text-[15px]">
                                        {{ headline }}
                                    </p>
                                    <p class="mt-1 text-[13px] text-muted-ink">
                                        This card’s headline is fixed, so it
                                        stays neutral.
                                    </p>
                                </template>
                                <label
                                    for="view-caption"
                                    class="mt-3 block text-[14px] font-semibold"
                                    >Text to post with it{{
                                        size === 'x'
                                            ? ', short enough for X'
                                            : ''
                                    }}</label
                                >
                                <textarea
                                    id="view-caption"
                                    ref="captionBox"
                                    :value="caption"
                                    readonly
                                    rows="7"
                                    class="mt-1 w-full resize-none rounded-md border border-hairline bg-ground px-3 py-2 text-[14px] leading-snug text-ink"
                                />
                            </details>
                        </div>
                    </div>
                </div>

                <div
                    class="shrink-0 border-t border-hairline px-4 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))]"
                >
                    <button
                        v-if="set.length > 1"
                        type="button"
                        data-share-set
                        class="mb-2 flex h-11 w-full items-center justify-center rounded-md border border-ink px-3 text-[15px] font-medium disabled:opacity-60"
                        :disabled="setState.step === 'making'"
                        @click="shareSet"
                    >
                        {{
                            setState.step === 'making'
                                ? `Making picture ${setState.at} of ${set.length}`
                                : setState.step === 'ready'
                                  ? `${canShare ? 'Share' : 'Save'} the ${set.length} pictures now`
                                  : `Make all ${set.length} pictures, to swipe through`
                        }}
                    </button>
                    <div class="flex gap-2">
                        <button
                            v-if="canShare"
                            type="button"
                            data-share-picture
                            class="flex h-12 flex-[1.6] items-center justify-center rounded-md bg-ink px-3 text-[16px] font-medium text-surface disabled:opacity-50"
                            :disabled="status !== 'ready'"
                            @click="share"
                        >
                            Share
                        </button>
                        <button
                            type="button"
                            data-save-picture
                            class="flex h-12 flex-1 items-center justify-center rounded-md px-1 text-[15px] font-medium whitespace-nowrap disabled:opacity-50"
                            :class="
                                canShare
                                    ? 'border border-hairline'
                                    : 'bg-ink text-surface'
                            "
                            :disabled="status !== 'ready'"
                            @click="download"
                        >
                            {{ canShare ? 'Save' : 'Save picture' }}
                        </button>
                        <button
                            type="button"
                            data-copy-text
                            class="flex h-12 flex-1 items-center justify-center rounded-md border border-hairline px-1 text-[15px] font-medium whitespace-nowrap"
                            @click="copy(caption, 'Text copied')"
                        >
                            Copy text
                        </button>
                        <button
                            type="button"
                            data-copy-link
                            class="flex h-12 flex-1 items-center justify-center rounded-md border border-hairline px-1 text-[15px] font-medium whitespace-nowrap"
                            @click="copy(url, 'Link copied')"
                        >
                            Copy link
                        </button>
                    </div>
                </div>
            </DialogContent>
        </DialogPortal>
    </DialogRoot>
    <PickerSheet
        v-if="comparing"
        v-model:open="picking"
        title="Beside which place?"
        description="In the order of IEBC’s codes."
        search="Find a place"
        :options="comparing.options"
        :chosen="[String(comparing.code)]"
        @pick="(v) => (beside = Number(v))"
    />
</template>
