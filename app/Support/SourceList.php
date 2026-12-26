<?php

namespace App\Support;

use DOMDocument;
use DOMElement;
use DOMXPath;
use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;
use Illuminate\Support\Str;
use InvalidArgumentException;

/** Reads the entries of an official list (config/watch.php) out of its web page. */
final class SourceList
{
    /**
     * @param  array{links: string, title?: string, ignore?: string}  $list
     * @return array<string, string> the address of each entry => what it is called, in page order
     */
    public static function entries(string $html, string $pageUrl, array $list): array
    {
        $entries = [];
        foreach (self::parse($html)->getElementsByTagName('a') as $link) {
            $url = self::absolute($link->getAttribute('href'), $pageUrl);
            if ($url === null || preg_match($list['links'], $url) !== 1) {
                continue;
            }
            $title = match ($list['title'] ?? 'link') {
                'row' => self::row($link),
                'address' => str_replace('_', ' ', rawurldecode(parse_url($url, PHP_URL_QUERY) ?: basename($url))),
                default => $link->textContent,
            };
            if ($title === null) {
                continue; // Not in a table, so not an entry: the site's own menu.
            }
            if (isset($list['ignore'])) {
                $title = (string) preg_replace($list['ignore'], ' ', $title);
            }
            $title = Str::limit(self::clean($title), 300);
            // A page often links an entry twice, once by its title and once by a button.
            if (preg_match('/^(download|preview|view|read more)\W*$/i', $title) === 1) {
                $title = '';
            }
            if (($entries[$url] ?? '') === '') {
                $entries[$url] = $title;
            }
        }

        foreach ($entries as $url => $title) {
            $entries[$url] = $title !== '' ? $title : self::clean(rawurldecode(basename($url)));
        }

        return $entries;
    }

    private static function parse(string $html): DOMDocument
    {
        $document = new DOMDocument;
        $before = libxml_use_internal_errors(true); // Real pages are never quite valid.
        $document->loadHTML('<?xml encoding="UTF-8">'.($html ?: '<p>'), LIBXML_NONET | LIBXML_COMPACT);
        libxml_clear_errors();
        libxml_use_internal_errors($before);

        return $document;
    }

    private static function absolute(string $href, string $pageUrl): ?string
    {
        try {
            $url = UriResolver::resolve(new Uri($pageUrl), new Uri(trim($href)))->withFragment('');
        } catch (InvalidArgumentException) {
            return null;
        }

        return in_array($url->getScheme(), ['http', 'https'], true) ? (string) $url : null;
    }

    private static function row(DOMElement $link): ?string
    {
        for ($node = $link->parentNode; $node instanceof DOMElement; $node = $node->parentNode) {
            if ($node->tagName === 'tr') {
                // The cells of a row carry no space between them of their own.
                $words = [];
                foreach ((new DOMXPath($node->ownerDocument))->query('.//text()', $node) as $text) {
                    $words[] = $text->nodeValue;
                }

                return implode(' ', $words);
            }
        }

        return null;
    }

    /** One line of plain words: no control or direction characters from a page reach a terminal or a mail. */
    private static function clean(string $text): string
    {
        return Str::squish((string) preg_replace('/[\p{Cc}\p{Cf}]+/u', ' ', $text));
    }
}
