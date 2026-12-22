<script setup lang="ts">
// Phone: a sheet over the map with three stops, sitting on the tab bar. It can be dragged by its
// grip and header, and by its content the way a phone's own map app does it: a swipe up opens the
// sheet and then scrolls what is in it, a swipe down scrolls back to the top and then lowers it.
// As a `page` (the tabs that are not the map) it fills the screen, and only its content scrolls.
// 768px and up: a 380px side panel on the left, full height, whose content scrolls.
import { useMediaQuery, useWindowSize } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
    PEEK_PX,
    SNAPS,
    type Snap,
    contentGesture,
    restingSnap,
    snapHeight,
} from '@/lib/map/sheet';

const SNAP_LABEL: Record<Snap, string> = {
    peek: 'collapsed',
    half: 'half height',
    full: 'full height',
};
const DRAG_THRESHOLD = 6;

const props = withDefaults(
    defineProps<{
        desktop?: boolean;
        /** Fill the screen above the tab bar, with no map showing and nothing to drag. */
        page?: boolean;
        /** How much of the screen's bottom the tab bar takes, in px. */
        tabBar?: number;
        /**
         * What the content is about. Each key keeps its own scroll position, so going back to a
         * place or a tab finds it where it was left; a new key starts at the top.
         */
        scrollKey?: string;
    }>(),
    { desktop: undefined, page: false, tabBar: 0, scrollKey: '' },
);
const snap = defineModel<Snap>('snap', { default: 'peek' });
const emit = defineEmits<{ height: [px: number] }>();

const wideScreen = useMediaQuery('(min-width: 768px)');
const isDesktop = computed(() => props.desktop ?? wideScreen.value);
const { height: viewportHeight } = useWindowSize();

const heights = computed<Record<Snap, number>>(() => {
    const of = (s: Snap) => snapHeight(s, viewportHeight.value, props.tabBar);
    return { peek: of('peek'), half: of('half'), full: of('full') };
});

// How much of the map is covered, tab bar included. A page covers all of it, and says nothing, so
// the map is found as it was left when the person comes back to it.
watch(
    [snap, isDesktop, heights, () => props.page],
    () => {
        if (isDesktop.value) emit('height', 0);
        else if (!props.page)
            emit('height', heights.value[snap.value] + props.tabBar);
    },
    { immediate: true },
);

function step(by: number) {
    const i = SNAPS.indexOf(snap.value) + by;
    snap.value = SNAPS[Math.min(SNAPS.length - 1, Math.max(0, i))];
}

function cycle() {
    snap.value = SNAPS[(SNAPS.indexOf(snap.value) + 1) % SNAPS.length];
}

function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') cycle();
    else if (e.key === 'ArrowUp') step(1);
    else if (e.key === 'ArrowDown') step(-1);
    else return;
    // Enter would otherwise also fire a click on the button and cycle twice.
    e.preventDefault();
}

// ---- moving the sheet -------------------------------------------------------------------
// While a finger is on it the sheet follows; let go, it comes to rest on a stop.
const dragPx = ref<number | null>(null);
let samples: { t: number; y: number }[] = [];

function startMoving(y: number) {
    samples = [{ t: performance.now(), y }];
}
/** Follow the finger. Returns how far it has gone past the fully open sheet. */
function follow(startPx: number, up: number, y: number): number {
    const now = performance.now();
    samples = [...samples.filter((s) => now - s.t < 100), { t: now, y }];
    const px = startPx + up;
    dragPx.value = Math.min(
        heights.value.full,
        Math.max(heights.value.peek, px),
    );
    return Math.max(0, px - heights.value.full);
}
function letGo() {
    if (dragPx.value === null) return;
    const now = performance.now();
    const recent = samples.filter((s) => now - s.t < 100);
    const first = recent[0];
    const last = recent[recent.length - 1];
    const velocity =
        recent.length > 1 && last.t > first.t
            ? (first.y - last.y) / (last.t - first.t)
            : 0;
    snap.value = restingSnap(dragPx.value, velocity, heights.value);
    dragPx.value = null;
}

// ---- by the grip and the header ---------------------------------------------------------
const drag = ref<{
    id: number;
    startY: number;
    startPx: number;
    moved: boolean;
    /** The press began on the handle button, whose click the captured pointer may never deliver. */
    onHandle: boolean;
} | null>(null);
// A pointer gesture the sheet has already acted on (a drag, or a tap on the handle): the click
// that follows it, where one reaches the handle at all, is not a second tap.
const CLICK_AFTER_POINTER_MS = 600;
let handledAt = Number.NEGATIVE_INFINITY;

function onPointerDown(e: PointerEvent) {
    if (props.page) return;
    // A button or link in the header gets its own tap: capturing the pointer would send the click
    // to the sheet instead. Only the handle and plain header text drag.
    const target = e.target as Element | null;
    if (target?.closest('button:not([data-sheet-handle]), a, input, select'))
        return;
    drag.value = {
        id: e.pointerId,
        startY: e.clientY,
        startPx: heights.value[snap.value],
        moved: false,
        onHandle: !!target?.closest('[data-sheet-handle]'),
    };
    startMoving(e.clientY);
    (e.currentTarget as Element | null)?.setPointerCapture?.(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
    const d = drag.value;
    if (!d || e.pointerId !== d.id) return;
    const up = d.startY - e.clientY;
    if (Math.abs(up) > DRAG_THRESHOLD) d.moved = true;
    if (d.moved) follow(d.startPx, up, e.clientY);
}

function onPointerUp(e: PointerEvent) {
    const d = drag.value;
    if (!d || e.pointerId !== d.id) return;
    drag.value = null;
    if (d.moved) {
        letGo();
        handledAt = performance.now();
        return;
    }
    if (e.type !== 'pointerup') return;
    // Capturing the pointer on the drag area sends a mouse or pen click to the area, not to the
    // handle button, so a tap is acted on here, on release. Touch taps usually still click the
    // button after this. A tap on the name of a collapsed sheet opens it.
    if (d.onHandle) cycle();
    else if (snap.value === 'peek') snap.value = 'half';
    else return;
    handledAt = performance.now();
}

function onHandleClick(e: MouseEvent) {
    // detail is 0 for a keyboard click (Space), which no pointer gesture has handled.
    if (e.detail > 0 && performance.now() - handledAt < CLICK_AFTER_POINTER_MS)
        return;
    cycle();
}

// ---- by its content ---------------------------------------------------------------------
const content = ref<HTMLElement | null>(null);
let touch: {
    id: number;
    x: number;
    y: number;
    startPx: number;
    startScroll: number;
    doing: 'wait' | 'scroll' | 'sheet';
} | null = null;

function onTouchStart(e: TouchEvent) {
    // A second finger (a pinch) is not a swipe.
    if (props.page || e.touches.length !== 1) {
        letGo();
        touch = null;
        return;
    }
    const t = e.touches[0];
    touch = {
        id: t.identifier,
        x: t.clientX,
        y: t.clientY,
        startPx: heights.value[snap.value],
        startScroll: content.value?.scrollTop ?? 0,
        doing: 'wait',
    };
    startMoving(t.clientY);
}
function onTouchMove(e: TouchEvent) {
    const t = touch && [...e.touches].find((f) => f.identifier === touch!.id);
    if (!touch || !t || !content.value) return;
    const dy = t.clientY - touch.y;
    if (touch.doing === 'wait')
        touch.doing = contentGesture(
            { dx: t.clientX - touch.x, dy },
            snap.value,
            content.value.scrollTop,
        );
    if (touch.doing !== 'sheet') return;
    // The sheet has this swipe: the browser must not scroll with it as well.
    if (e.cancelable) e.preventDefault();
    const past = follow(touch.startPx, -dy, t.clientY);
    // Fully open with the finger still going: the rest of the swipe scrolls, without lifting it.
    content.value.scrollTop = touch.startScroll + past;
}
function onTouchEnd() {
    if (touch?.doing === 'sheet') letGo();
    touch = null;
}
// Vue's own touch listeners are passive, and a passive one could not keep the browser from scrolling.
watch(content, (el, old) => {
    old?.removeEventListener('touchmove', onTouchMove);
    el?.addEventListener('touchmove', onTouchMove, { passive: false });
});
onBeforeUnmount(() =>
    content.value?.removeEventListener('touchmove', onTouchMove),
);
/** Tabbing into a collapsed sheet opens it, so the focus can be seen. */
function onContentFocus() {
    if (!isDesktop.value && !props.page && snap.value === 'peek')
        snap.value = 'half';
}

// ---- where each thing was scrolled to ---------------------------------------------------
const positions = new Map<string, number>();
const scrolled = ref(false);
function onScroll() {
    scrolled.value = (content.value?.scrollTop ?? 0) > 0;
}
watch(
    () => props.scrollKey,
    async (key, old) => {
        if (content.value) positions.set(old, content.value.scrollTop);
        await nextTick();
        if (content.value) content.value.scrollTop = positions.get(key) ?? 0;
        onScroll();
    },
);
defineExpose({
    /** Start this one at the top the next time it is shown (it is being opened afresh). */
    forgetScroll: (key: string) => positions.delete(key),
    scrollToTop() {
        content.value?.scrollTo?.({ top: 0, behavior: 'smooth' });
    },
});

const sheetStyle = computed(() => {
    const bottom = `${props.tabBar}px`;
    if (props.page) return { bottom, height: `calc(100% - ${bottom})` };
    const css: Record<Snap, string> = {
        peek: `${PEEK_PX}px`,
        half: `${heights.value.half}px`,
        full: `${heights.value.full}px`,
    };
    return {
        bottom,
        height: dragPx.value === null ? css[snap.value] : `${dragPx.value}px`,
    };
});
</script>

<template>
    <aside
        v-if="isDesktop"
        data-sheet
        class="absolute inset-y-0 left-0 z-20 flex w-[380px] flex-col border-r border-hairline bg-surface text-ink"
    >
        <header
            class="shrink-0 border-b px-4 pt-3 pb-2"
            :class="scrolled ? 'border-hairline' : 'border-transparent'"
        >
            <slot name="header" />
        </header>
        <div
            ref="content"
            data-sheet-content
            class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6"
            @scroll.passive="onScroll"
        >
            <slot />
        </div>
    </aside>

    <aside
        v-else
        data-sheet
        class="absolute inset-x-0 z-20 flex flex-col border-hairline bg-surface text-ink"
        :class="[
            page
                ? ''
                : 'rounded-t-[12px] border border-b-0 shadow-lg',
            dragPx === null
                ? 'transition-[height] duration-180 ease-out motion-reduce:transition-none'
                : '',
        ]"
        :style="sheetStyle"
    >
        <div
            data-sheet-drag
            class="shrink-0 border-b select-none"
            :class="
                scrolled && (page || snap !== 'peek')
                    ? 'border-hairline'
                    : 'border-transparent'
            "
            :style="{ touchAction: page ? 'auto' : 'none' }"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
        >
            <!-- The grip is 24px of the sheet, and takes a press 20px above its edge too: 44px. -->
            <div v-if="!page" class="relative h-6">
                <button
                    type="button"
                    data-sheet-handle
                    class="absolute inset-x-0 top-0 flex h-6 cursor-grab items-center justify-center rounded-t-[12px] before:absolute before:inset-x-0 before:-top-5 before:h-11 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
                    :aria-label="`Resize panel, now ${SNAP_LABEL[snap]}`"
                    @keydown="onKeydown"
                    @click="onHandleClick"
                >
                    <span
                        class="h-1 w-10 rounded-full bg-hairline"
                        aria-hidden="true"
                    />
                </button>
            </div>
            <header
                class="px-4 pb-2"
                :class="page ? 'pt-3' : ''"
            >
                <slot name="header" />
            </header>
        </div>
        <div
            ref="content"
            data-sheet-content
            class="min-h-0 flex-1 overscroll-contain px-4 pb-6"
            :class="
                page || snap !== 'peek' || dragPx !== null
                    ? 'overflow-y-auto'
                    : 'overflow-hidden'
            "
            @touchstart.passive="onTouchStart"
            @touchend.passive="onTouchEnd"
            @touchcancel.passive="onTouchEnd"
            @scroll.passive="onScroll"
            @focusin="onContentFocus"
        >
            <slot />
        </div>
    </aside>
</template>
