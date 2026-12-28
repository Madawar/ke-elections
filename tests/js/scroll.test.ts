import { afterEach, describe, expect, it, vi } from 'vitest';
import { scrollToTopOf, scrollerOf } from '@/lib/scroll';

afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

function page() {
    document.body.innerHTML = `
        <div id="frame" style="overflow: hidden">
            <div id="list" style="overflow-y: auto">
                <section><h4 id="month">March 2025</h4></section>
            </div>
        </div>`;
    const list = document.getElementById('list')!;
    const month = document.getElementById('month')!;
    return { list, month };
}

describe('scrolling something to the top of its list', () => {
    it('finds the box that scrolls, not the frame around it', () => {
        const { list, month } = page();
        expect(scrollerOf(month)).toBe(list);
        expect(scrollerOf(list)).toBeNull();
    });

    it('moves that box by how far the element is from its top, and nothing else', () => {
        const { list, month } = page();
        list.scrollTop = 300;
        vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({
            top: 51,
        } as DOMRect);
        vi.spyOn(month, 'getBoundingClientRect').mockReturnValue({
            top: 451,
        } as DOMRect);
        const moved = vi.fn();
        list.scrollTo = moved;
        const frame = vi.fn();
        document.getElementById('frame')!.scrollTo = frame;
        month.scrollIntoView = vi.fn();

        scrollToTopOf(month);
        expect(moved).toHaveBeenCalledWith({ top: 700, behavior: 'smooth' });
        expect(frame).not.toHaveBeenCalled();
        expect(month.scrollIntoView).not.toHaveBeenCalled();
    });

    it('does not glide for someone who asked for less motion', () => {
        const { list, month } = page();
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        const moved = vi.fn();
        list.scrollTo = moved;
        scrollToTopOf(month);
        expect(moved.mock.calls[0][0].behavior).toBe('auto');
        vi.unstubAllGlobals();
    });
});
