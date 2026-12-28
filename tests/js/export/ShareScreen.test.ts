// What the share screen does with a row of cards: opens on the one asked for, goes from card to
// card with a swipe, puts another place beside this one, and makes a county's whole set.
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

vi.mock('@/lib/export/viewMap', async (actual) => ({
    ...(await actual<typeof import('@/lib/export/viewMap')>()),
    renderViewMap: vi.fn(async () => 'data:image/png;base64,MAP'),
}));
const png = () => new Blob(['png'], { type: 'image/png' });
vi.mock('@/lib/export/rasterize', async (actual) => ({
    ...(await actual<typeof import('@/lib/export/rasterize')>()),
    svgToPng: vi.fn(async () => png()),
}));
vi.mock('@/lib/export/share', async (actual) => ({
    ...(await actual<typeof import('@/lib/export/share')>()),
    canShareFiles: vi.fn(() => true),
    shareOrDownload: vi.fn(async () => 'shared'),
}));

import ShareViewDialog from '@/components/export/ShareViewDialog.vue';
import { svgToPng } from '@/lib/export/rasterize';
import { shareOrDownload } from '@/lib/export/share';
import { cardsHere } from '@/lib/export/shareLists';
import {
    MIXED_SEATS as seats,
    REAL_STATS as stats,
    index,
} from './sheetsFixtures';

const cards = cardsHere(
    { seats, index, stats, theme: 'light' },
    {
        colour: 'none',
        focus: { level: 'county', code: 47 },
        only: [],
        showSurroundings: false,
        mpOutlines: true,
        onlyMp: [],
        sized: null,
        level: 'county',
    },
);
const context = {
    manifest: {},
    provinceOfCounty: new Map<number, number>(),
    index,
    seats,
} as never;

async function settle() {
    for (let i = 0; i < 12; i++) {
        await flushPromises();
        await nextTick();
    }
}
const open = async (at = 0) => {
    const w = mount(ShareViewDialog, {
        props: { view: cards[at].view, cards, context, open: true },
        attachTo: document.body,
    });
    await settle();
    return w;
};
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const chosen = () =>
    $<HTMLInputElement>('input[name="view-card"]:checked').value;
const headline = () => $<HTMLInputElement>('#view-headline').value;
function swipe(dx: number, dy = 0) {
    const touch = (type: string, x: number, y: number, key: string) =>
        $('[data-preview]').dispatchEvent(
            Object.assign(new Event(type, { bubbles: true }), {
                [key]: [{ clientX: x, clientY: y }],
            }),
        );
    touch('touchstart', 200, 200, 'touches');
    touch('touchend', 200 + dx, 200 + dy, 'changedTouches');
}

beforeEach(() => {
    localStorage.setItem('km.viewSize', 'square');
    vi.mocked(svgToPng).mockClear();
    vi.mocked(shareOrDownload).mockClear();
});
afterEach(() => {
    document.body.innerHTML = '';
});

describe('the share screen', () => {
    it('opens on the card it was asked for, with the others beside it', async () => {
        const w = await open(3);
        expect(chosen()).toBe('mca');
        expect(
            document.querySelectorAll('input[name="view-card"]'),
        ).toHaveLength(cards.length);
        w.unmount();
    });

    it('can scroll its row of cards on a phone', async () => {
        const w = await open();
        // A fieldset is never narrower than what is in it unless it is told it may be.
        const row = $('input[name="view-card"]').closest('fieldset')!;
        expect([...row.classList]).toEqual(
            expect.arrayContaining(['min-w-0', 'overflow-x-auto']),
        );
        w.unmount();
    });

    it('goes to the next card and back with a swipe, not with a scroll', async () => {
        const w = await open();
        swipe(-120);
        await settle();
        expect(chosen()).toBe('leaders');
        swipe(-60, 200); // down the page
        await settle();
        expect(chosen()).toBe('leaders');
        swipe(120);
        await settle();
        expect(chosen()).toBe('cover');
        swipe(120); // the first has none before it
        await settle();
        expect(chosen()).toBe('cover');
        w.unmount();
    });

    it('puts the place that is picked beside this one, with its own headline and link', async () => {
        const w = await open(cards.findIndex((c) => c.compare));
        expect(headline()).toBe('Nairobi City and Kiambu, side by side');
        expect($('[data-compare]').textContent).toContain('Kiambu');
        $('[data-compare]').click();
        await settle();
        const picker = w.findAllComponents({ name: 'PickerSheet' })[0];
        expect(picker.props('open')).toBe(true);
        picker.vm.$emit('pick', '1');
        await settle();
        expect(headline()).toBe('Nairobi City and Mombasa, side by side');
        expect($('[data-compare]').textContent).toContain('Mombasa');
        // Another card has nobody beside it.
        swipe(120);
        await settle();
        expect(document.querySelector('[data-compare]')).toBeNull();
        w.unmount();
    });

    it('makes a county’s four pictures with one tap and shares them with the next', async () => {
        const w = await open();
        const button = () => $<HTMLButtonElement>('[data-share-set]');
        expect(button().textContent!.trim()).toBe(
            'Make all 4 pictures, to swipe through',
        );
        button().click();
        await settle();
        await settle();
        expect(button().textContent!.trim()).toBe('Share the 4 pictures now');
        expect(shareOrDownload).not.toHaveBeenCalled();
        button().click();
        await settle();
        const [pictures, title, text] =
            vi.mocked(shareOrDownload).mock.calls[0];
        expect(pictures.map((p) => p.filename)).toEqual([
            expect.stringContaining('cover'),
            expect.stringContaining('leaders'),
            expect.stringContaining('mp'),
            expect.stringContaining('mca'),
        ]);
        expect(new Set(pictures.map((p) => p.filename)).size).toBe(4);
        expect(title).toContain('Nairobi City');
        expect(text).toContain('Source: ');
        // Another shape needs them made again.
        $<HTMLInputElement>('input[name="view-size"][value="story"]').click();
        await settle();
        expect(button().textContent!.trim()).toBe(
            'Make all 4 pictures, to swipe through',
        );
        w.unmount();
    });

    it('says so when a picture could not be made, and lets the person try again', async () => {
        const w = await open();
        vi.mocked(svgToPng).mockRejectedValueOnce(new Error('no canvas'));
        const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
        $('[data-share-set]').click();
        await settle();
        expect($('[data-message]').textContent).toContain(
            'could not all be made',
        );
        expect($('[data-share-set]').textContent!.trim()).toBe(
            'Make all 4 pictures, to swipe through',
        );
        quiet.mockRestore();
        w.unmount();
    });
});
