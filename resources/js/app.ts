import { createInertiaApp } from '@inertiajs/vue3';
import { initializeTheme } from '@/composables/useAppearance';
import AppLayout from '@/layouts/AppLayout.vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { initializeFlashToast } from '@/lib/flashToast';
import { installPopStateGate } from '@/lib/map/history';
import { initializePwa } from '@/lib/pwa/register';
import { adoptAddress } from '@/lib/pwa/savedPage';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

// The map page takes the browser's back button itself (see lib/map/history.ts); this has to be
// added before Inertia starts, so that it runs before Inertia's own popstate listener.
installPopStateGate();

// Offline, the page that arrives may be a saved one standing in for the address asked for.
adoptAddress();

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'Welcome' || name === 'Map':
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    withApp: (app) => {
        app.directive('focus', {
            mounted: (el: HTMLElement, shouldFocus) => {
                if (shouldFocus.value !== false) {
                    el.focus();
                }
            },
        });
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on page load...
initializeTheme();

// This will listen for flash toast data from the server...
initializeFlashToast();

// Offline support: service worker (precached boundaries) and the offline banner...
initializePwa();
