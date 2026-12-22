import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import InstallCard from '@/components/handbook/InstallCard.vue';
import { isAppleTouch, listenForInstall, useInstall } from '@/lib/pwa/install';

const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const MAC =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';

afterEach(() => vi.unstubAllGlobals());

describe('isAppleTouch', () => {
    it('knows an iPhone, and an iPad that calls itself a Mac', () => {
        expect(isAppleTouch({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe(
            true,
        );
        expect(isAppleTouch({ userAgent: MAC, maxTouchPoints: 5 })).toBe(true);
        expect(isAppleTouch({ userAgent: MAC, maxTouchPoints: 0 })).toBe(false);
    });
});

describe('the install card', () => {
    it('tells an iPhone how to do it, since it has no install button', () => {
        vi.stubGlobal('navigator', { userAgent: IPHONE, maxTouchPoints: 5 });
        const w = mount(InstallCard);
        expect(w.text()).toContain('Add to Home Screen');
        expect(w.find('button').exists()).toBe(false);
        w.unmount();
    });

    it('is not there where the browser cannot install', () => {
        const w = mount(InstallCard);
        expect(w.find('[data-install]').exists()).toBe(false);
        w.unmount();
    });

    it('offers the browser’s own install once it is given one, and uses it once', async () => {
        const target = new EventTarget();
        listenForInstall(target);
        const event = new Event('beforeinstallprompt', { cancelable: true });
        const prompt = vi.fn(async () => {});
        Object.assign(event, {
            prompt,
            userChoice: Promise.resolve({ outcome: 'accepted' }),
        });
        target.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        const w = mount(InstallCard);
        await w.get('button').trigger('click');
        await flushPromises();
        expect(prompt).toHaveBeenCalledOnce();
        expect(useInstall().installed.value).toBe(true);
        expect(w.find('button').exists()).toBe(false);
        expect(w.text()).toContain('on your home screen');
        w.unmount();
    });
});
