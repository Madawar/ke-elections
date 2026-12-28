import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TableDialog from '@/components/map/TableDialog.vue';
import type { ColourKey } from '@/lib/map/colouring';
import { EMPTY_SEATS } from '@/lib/seats';
import { tableFor } from '@/lib/table';
import { REGISTER, realIndex as index } from '../fixtures/register';

// happy-dom has no IntersectionObserver.
vi.stubGlobal(
    'IntersectionObserver',
    class {
        observe() {}
        unobserve() {}
        disconnect() {}
    },
);
afterEach(() => {
    document.body.innerHTML = '';
});

const open = async (view: ColourKey = 'voters') => {
    const w = mount(TableDialog, {
        props: {
            open: true,
            index,
            seats: EMPTY_SEATS,
            stats: REGISTER,
            view,
            start: tableFor({ index, stats: REGISTER }, view, 'county', null)!,
            focus: null,
        },
        attachTo: document.body,
    });
    await flushPromises();
    return w;
};
const el = (selector: string) =>
    document.querySelector<HTMLElement>(`[data-table-dialog] ${selector}`)!;
const press = async (selector: string) => {
    el(selector).click();
    await flushPromises();
};
const first = () => el('[data-row]').textContent;
const heading = (key: string) => el(`[data-sort="${key}"]`).closest('th')!;

describe('TableDialog', () => {
    it('downloads every row as it is filtered and sorted, not only the ones on screen', async () => {
        const saved: { blob: Blob; name: string }[] = [];
        const url = vi
            .spyOn(URL, 'createObjectURL')
            .mockImplementation((b) => {
                saved.push({ blob: b as Blob, name: '' });
                return 'blob:x';
            });
        const click = vi
            .spyOn(HTMLAnchorElement.prototype, 'click')
            .mockImplementation(function (this: HTMLAnchorElement) {
                saved[saved.length - 1].name = this.download;
            });
        await open();
        await press('[data-table-level="ward"]');
        await press('[data-table-download]');
        expect(saved[0].name).toBe('kenya-electoral-map-wards-kenya.csv');
        const lines = (await saved[0].blob.text()).split('\r\n');
        expect(lines[0]).toContain('IEBC code,Ward,Constituency,County,');
        expect(lines.indexOf('')).toBe(1451);
        url.mockRestore();
        click.mockRestore();
    });

    it('lists every place with its figures, most voters first, under the total', async () => {
        await open();
        expect(first()).toContain('Nairobi City');
        expect(el('[data-table-total]').textContent).toContain('All of Kenya');
        expect(el('[data-table-total]').textContent).toContain('25,425,975');
        expect(heading('voters').getAttribute('aria-sort')).toBe('descending');
        expect(heading('name').getAttribute('aria-sort')).toBe('none');
        expect(el('[data-table-count]').textContent?.trim()).toBe(
            '47 counties. Sorted by Voters, highest first.',
        );
    });

    it('sorts by the heading pressed, and the other way round when pressed again', async () => {
        await open();
        await press('[data-sort="growth"]');
        expect(first()).toContain('Bomet');
        await press('[data-sort="growth"]');
        expect(first()).toContain('Nyeri');
        expect(heading('growth').getAttribute('aria-sort')).toBe('ascending');
        await press('[data-sort="name"]');
        expect(first()).toContain('Baringo');
        expect(heading('name').getAttribute('aria-sort')).toBe('ascending');
        expect(el('[data-table-count]').textContent).toContain(
            'Sorted by County, A to Z.',
        );
    });

    it('changes level, dropping the columns that level has no figures for', async () => {
        await open('population');
        expect(el('[data-sort="population"]')).not.toBeNull();
        await press('[data-table-level="ward"]');
        expect(el('[data-sort="population"]')).toBeNull();
        expect(el('[data-table-count]').textContent).toContain(
            '1,450 wards. Sorted by Voters',
        );
    });

    it('draws a screenful of a long list, not all of it', async () => {
        await open();
        await press('[data-table-level="ward"]');
        expect(
            document.querySelectorAll('[data-table-dialog] [data-row]'),
        ).toHaveLength(60);
    });

    it('narrows as a name is typed, and says when nothing is left', async () => {
        await open();
        const input = el('input') as HTMLInputElement;
        const type = async (text: string) => {
            input.value = text;
            input.dispatchEvent(new Event('input'));
            await flushPromises();
        };
        await type('kia');
        expect(first()).toContain('Kiambu');
        await type('zzz');
        expect(el('[data-row]')).toBeNull();
        expect(el('table').parentElement?.textContent).toContain(
            'No place matches these filters.',
        );
    });

    it('hands over the place pressed, and closes', async () => {
        const w = await open();
        await press('[data-row="47"]');
        expect(w.emitted('pick')![0][0]).toMatchObject({ l: 'county', c: 47 });
        expect(w.emitted('pick')).toHaveLength(1);
        expect(w.emitted('update:open')).toEqual([[false]]);
    });

    it('says where the figures are from, and when', async () => {
        await open();
        const text = el('table').parentElement!.textContent;
        expect(text).toContain('as of 8 December 2026');
        expect(text).toContain('night of 24 August 2019');
    });
});
