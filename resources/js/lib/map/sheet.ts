// The arithmetic of the phone's bottom sheet: how tall each stop is, and which stop a drag or a
// flick ends on. Kept apart from the component so the feel of it can be tested without a screen.
export type Snap = 'peek' | 'half' | 'full';

export const SNAPS: readonly Snap[] = ['peek', 'half', 'full'];

/** Collapsed: the grip, the place's name and one line about it. */
export const PEEK_PX = 84;
/** Fully open, this much of the map (and the search bar) stays in view above the sheet. */
export const TOP_GAP_PX = 72;
const HALF_SHARE = 0.52;

/** The sheet's height at each stop, on a screen this tall with a tab bar this tall under it. */
export function snapHeight(
    snap: Snap,
    viewport: number,
    tabBar: number,
): number {
    if (snap === 'peek') return PEEK_PX;
    const full = Math.max(PEEK_PX, viewport - TOP_GAP_PX - tabBar);
    if (snap === 'full') return full;
    return Math.min(
        full,
        Math.max(PEEK_PX, Math.round(viewport * HALF_SHARE) - tabBar),
    );
}

/** Faster than this (px per ms) is a flick: the sheet goes at least one stop that way. */
const FLICK = 0.4;
/** How far a flick carries: the distance it would cover in this many ms. */
const CARRY_MS = 160;

/**
 * Where a drag let go at `height` px, moving at `velocity` px/ms (upwards is positive), comes to
 * rest: the stop nearest to where it is heading, and never back against a clear flick.
 */
export function restingSnap(
    height: number,
    velocity: number,
    heights: Record<Snap, number>,
): Snap {
    const nearest = (px: number, among: readonly Snap[]) =>
        among.reduce((best, s) =>
            Math.abs(heights[s] - px) < Math.abs(heights[best] - px) ? s : best,
        );
    const target = height + velocity * CARRY_MS;
    if (Math.abs(velocity) < FLICK) return nearest(height, SNAPS);
    const ahead = SNAPS.filter((s) =>
        velocity > 0 ? heights[s] > height : heights[s] < height,
    );
    return nearest(target, ahead.length ? ahead : SNAPS);
}

/** What a finger moving on the sheet's content does: scroll it, or move the sheet itself. */
export function contentGesture(
    { dx, dy }: { dx: number; dy: number },
    snap: Snap,
    scrollTop: number,
): 'wait' | 'scroll' | 'sheet' {
    if (dx === 0 && dy === 0) return 'wait';
    // Sideways is for the rows that scroll sideways.
    if (Math.abs(dx) > Math.abs(dy)) return 'scroll';
    // Up: first the sheet opens fully, then its content scrolls.
    if (dy < 0) return snap === 'full' ? 'scroll' : 'sheet';
    // Down: the content first scrolls back to its top, then the sheet comes down.
    return scrollTop > 0 ? 'scroll' : 'sheet';
}
