// Bringing something to the top of the list it is in. `scrollIntoView` moves every box around the
// element that can move, and on a phone that includes the frame of the app itself, which then sits
// 50px too high with a gap under the tab bar. This moves the nearest scrolling box and nothing else.

/** The nearest box around `el` that scrolls up and down. */
export function scrollerOf(el: Element): HTMLElement | null {
    for (let box = el.parentElement; box; box = box.parentElement) {
        const overflow = getComputedStyle(box).overflowY;
        if (overflow === 'auto' || overflow === 'scroll') return box;
    }
    return null;
}

/** Scroll `el` to the top of its list; gently, unless the person has asked for less motion. */
export function scrollToTopOf(el: Element): void {
    const box = scrollerOf(el);
    if (!box) return;
    const calm =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ??
        false;
    box.scrollTo({
        top:
            box.scrollTop +
            el.getBoundingClientRect().top -
            box.getBoundingClientRect().top,
        behavior: calm ? 'auto' : 'smooth',
    });
}
