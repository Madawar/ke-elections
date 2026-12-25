<?php

namespace App\Support;

/**
 * What a site's robots.txt lets us open (RFC 9309: the longest matching rule wins, Allow on a tie).
 * A page is off limits when the rules for every robot refuse it, and also when those for a
 * well-known AI reader do: the project leaves alone the sites that ask AI to stay out.
 */
final class RobotsTxt
{
    private const NAMES = ['*', 'claudebot', 'claude-user', 'claude-web', 'anthropic-ai', 'gptbot', 'ccbot'];

    /** @var array<string, list<array{bool, string}>> lower-case robot name => [allowed, path pattern] */
    private array $rules = [];

    public function __construct(string $text)
    {
        $names = [];
        $inRules = true;
        foreach (preg_split('/\R/', $text) ?: [] as $line) {
            if (! preg_match('/^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i', $line, $m)) {
                continue;
            }
            $field = strtolower($m[1]);
            $value = trim($m[2]);
            if ($field === 'user-agent') {
                // Names on consecutive lines share the rules below them.
                $names = $inRules ? [strtolower($value)] : [...$names, strtolower($value)];
                $inRules = false;

                continue;
            }
            $inRules = true;
            foreach ($value === '' ? [] : $names as $name) {
                $this->rules[$name][] = [$field === 'allow', $value];
            }
        }
    }

    /** @param  string  $path  the path and query of an address */
    public function allows(string $path): bool
    {
        foreach (self::NAMES as $name) {
            if (! $this->allowsRobot($name, $path)) {
                return false;
            }
        }

        return true;
    }

    private function allowsRobot(string $name, string $path): bool
    {
        $allowed = true;
        $length = -1;
        foreach ($this->rules[$name] ?? [] as [$allow, $pattern]) {
            $end = str_ends_with($pattern, '$') ? '$' : '';
            $regex = '~^'.str_replace('\*', '.*', preg_quote(rtrim($pattern, '$'), '~')).$end.'~';
            if (preg_match($regex, $path) === 1
                && (strlen($pattern) > $length || (strlen($pattern) === $length && $allow))) {
                [$allowed, $length] = [$allow, strlen($pattern)];
            }
        }

        return $allowed;
    }
}
