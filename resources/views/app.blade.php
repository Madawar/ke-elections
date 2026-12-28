<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}"  @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- The ground colour of the theme in use, so the first paint is not a white flash --}}
        <style>
            html {
                background-color: #EEF1EF;
            }

            html.dark {
                background-color: #0F2430;
            }
        </style>

        <link rel="icon" href="/icons/favicon-32.png" sizes="32x32" type="image/png">
        <link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/icons/apple-touch-180.png">
        <link rel="manifest" href="/manifest.webmanifest">
        {{-- Browser chrome follows the ground colour of the theme in use (design tokens) --}}
        @if (($appearance ?? 'system') === 'dark')
            <meta name="theme-color" content="#0F2430">
        @elseif (($appearance ?? 'system') === 'light')
            <meta name="theme-color" content="#EEF1EF">
        @else
            <meta name="theme-color" content="#EEF1EF" media="(prefers-color-scheme: light)">
            <meta name="theme-color" content="#0F2430" media="(prefers-color-scheme: dark)">
        @endif

        @fonts

        @vite(['resources/css/app.css', 'resources/js/app.ts', "resources/js/pages/{$page['component']}.vue"])
        @isset($meta)
            <meta name="description" content="{{ $meta['description'] }}">
            <meta property="og:type" content="website">
            <meta property="og:site_name" content="Kenya Electoral Map">
            <meta property="og:title" content="{{ $meta['title'] }}">
            <meta property="og:description" content="{{ $meta['description'] }}">
            <meta property="og:url" content="{{ $meta['url'] }}">
            <meta property="og:image" content="{{ $meta['image'] ?? rtrim(config('app.url'), '/').'/images/og-default.png' }}">
            <meta property="og:image:width" content="1200">
            <meta property="og:image:height" content="630">
            <meta property="og:image:alt" content="{{ isset($meta['image']) ? $meta['image_alt'] : 'A map of Kenya’s 47 counties.' }}">
            <meta name="twitter:card" content="summary_large_image">
            <link rel="canonical" href="{{ $meta['url'] }}">
        @endisset
        <x-inertia::head>
            <title>{{ $meta['title'] ?? config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
