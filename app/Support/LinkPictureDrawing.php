<?php

namespace App\Support;

use GdImage;
use RuntimeException;

/**
 * Draws a link's picture with GD, 1,200 by 630: the ballot-paper strip, the name, a row for each
 * seat, and where the county is in Kenya. Words are measured before they are drawn: a long name
 * takes a smaller size, then a second line, and is never cut.
 *
 * @phpstan-import-type Content from LinkPicture
 */
class LinkPictureDrawing
{
    public const WIDTH = 1200;

    public const HEIGHT = 630;

    private const PAD = 56;

    /** The IEBC ballot colours, as on the share cards. */
    private const SEATS = [
        'president' => '#FFFFFF', 'governor' => '#3E8FD0', 'senator' => '#F2C230',
        'woman_rep' => '#7A4FA0', 'mp' => '#2E8B57', 'mca' => '#C8A97E',
    ];

    private const GROUND = '#EEF1EF';

    private const INK = '#12233A';

    private const MUTED = '#4C5C6B';

    private const LINE = '#C9D2CE';

    private const LAND = '#DCE3DF';

    /** The map is drawn this many times larger and shrunk: GD's own edges are jagged. */
    private const FINE = 3;

    public function __construct(private string $fonts, private string $outlines) {}

    public function available(): bool
    {
        return function_exists('imagettftext') && is_file("{$this->fonts}/Archivo-Bold.ttf");
    }

    /** @param  Content  $content */
    public function png(array $content): string
    {
        $im = imagecreatetruecolor(self::WIDTH, self::HEIGHT) ?: throw new RuntimeException('No image');
        imagefill($im, 0, 0, $this->colour($im, self::GROUND));
        $each = self::WIDTH / count(self::SEATS);
        foreach (array_values(self::SEATS) as $i => $hex) {
            $this->box($im, $i * $each, 0, $each, 14, $hex);
        }

        $right = self::WIDTH - self::PAD;
        if ($content['county'] !== null) {
            $right -= $this->kenya($im, $content['county'], $right, 62, 470) + 48;
        }
        $width = $right - self::PAD;

        [$size, $lines] = $this->fit($content['title'], $width, 60, 38, 2);
        $y = 62;
        foreach ($lines as $line) {
            $this->text($im, $line, self::PAD, $y + $size * 0.95, $size, self::INK, true);
            $y += $size * 1.1;
        }
        [$small, $lines] = $this->fit($content['sub'], $width, 27, 20, 2, false);
        $y += 8;
        foreach ($lines as $line) {
            $this->text($im, $line, self::PAD, $y + $small, $small, self::MUTED);
            $y += $small * 1.35;
        }

        $foot = self::HEIGHT - 84;
        $top = $y + 18;
        $pitch = min(92, ($foot - 14 - $top) / max(1, count($content['rows'])));
        foreach ($content['rows'] as $i => $row) {
            $this->row($im, $row, $top + $i * $pitch, $pitch, $width);
        }

        $this->box($im, self::PAD, $foot, self::WIDTH - 2 * self::PAD, 2, self::LINE);
        $site = 24;
        $siteWidth = $this->width($content['site'], $site, true);
        $this->text($im, $content['site'], self::WIDTH - self::PAD - $siteWidth, $foot + 46, $site, self::INK, true);
        [$at, $lines] = $this->fit($content['source'], self::WIDTH - 2 * self::PAD - $siteWidth - 40, 21, 17, 2, false);
        foreach ($lines as $i => $line) {
            $this->text($im, $line, self::PAD, $foot + (count($lines) > 1 ? 32 : 45) + $i * $at * 1.35, $at, self::MUTED);
        }

        ob_start();
        imagepng($im, null, 9);

        return (string) ob_get_clean();
    }

    /** @param  array{seat: string, label: string, text: string, note: string, held?: int, of?: int}  $row */
    private function row(GdImage $im, array $row, float $y, float $h, float $width): void
    {
        $this->box($im, self::PAD, $y + 5, 9, $h - 10, self::SEATS[$row['seat']]);
        $x = self::PAD + 26;
        $size = min(29, $h * 0.42);
        if (isset($row['held'], $row['of'])) {
            // A party: its seats as a bar of all there are.
            $line = $y + $h / 2 + $size * 0.36;
            $this->text($im, $row['label'], $x, $line, $size, self::INK);
            $from = $x + 190;
            $words = 230;
            $bar = $width - ($from - self::PAD) - $words;
            $this->box($im, $from, $y + $h / 2 - 13, $bar, 26, self::LAND);
            if ($row['held'] > 0) {
                $this->box($im, $from, $y + $h / 2 - 13, max(3, $bar * $row['held'] / $row['of']), 26, self::INK);
            }
            $end = $from + $bar + 22;
            $this->text($im, $row['text'], $end, $line, $size, self::INK, true);
            $this->text($im, $row['note'], $end + $this->width($row['text'], $size, true) + 9, $line, $size, self::MUTED);

            return;
        }
        $label = min(20, $h * 0.3);
        $this->text($im, $row['label'], $x, $y + $h / 2 - $label * 0.45, $label, self::MUTED);
        $note = $row['note'] === '' ? 0 : $this->width($row['note'], $size * 0.86) + 14;
        [$at] = $this->fit($row['text'], $width - 26 - $note, $size, 17, 1);
        $line = $y + $h / 2 + $size * 0.95;
        $this->text($im, $row['text'], $x, $line, $at, self::INK, true);
        $this->text($im, $row['note'], $x + $this->width($row['text'], $at, true) + 14, $line, $size * 0.86, self::MUTED);
    }

    /** Kenya with one county picked out, its right edge at `$right`; returns its width. */
    private function kenya(GdImage $im, int $county, float $right, int $top, int $height): float
    {
        /** @var array{width: int, height: int, counties: array<string, string>} $map */
        $map = json_decode((string) file_get_contents($this->outlines), true, flags: JSON_THROW_ON_ERROR);
        $scale = $height / $map['height'];
        $w = max(1, (int) ceil($map['width'] * $scale));
        $fine = imagecreatetruecolor($w * self::FINE, $height * self::FINE) ?: throw new RuntimeException('No image');
        imagefill($fine, 0, 0, $this->colour($fine, self::GROUND));
        imagesetthickness($fine, self::FINE);
        foreach ($map['counties'] as $code => $d) {
            $here = (int) $code === $county;
            foreach ($this->rings($d, $scale * self::FINE) as $ring) {
                imagefilledpolygon($fine, $ring, $this->colour($fine, $here ? self::INK : self::LAND));
                imagepolygon($fine, $ring, $this->colour($fine, $here ? self::INK : '#A9B6B1'));
            }
        }
        imagecopyresampled($im, $fine, (int) round($right - $w), $top, 0, 0, $w, $height, $w * self::FINE, $height * self::FINE);

        return $w;
    }

    /**
     * The rings of an outline as the boundary pipeline writes it: `M`, then `l` with steps, `z`.
     *
     * @return list<list<int>> each ring as x, y, x, y, ...
     */
    private function rings(string $d, float $scale): array
    {
        $rings = [];
        foreach (explode('M', $d) as $part) {
            preg_match_all('/-?\d+(?:\.\d+)?/', $part, $m);
            $n = array_map(floatval(...), $m[0]);
            if (count($n) < 6) {
                continue;
            }
            [$x, $y] = [0.0, 0.0];
            $ring = [];
            for ($i = 0; $i + 1 < count($n); $i += 2) {
                $x += $n[$i];
                $y += $n[$i + 1];
                array_push($ring, (int) round($x * $scale), (int) round($y * $scale));
            }
            $rings[] = $ring;
        }

        return $rings;
    }

    // ---- words ---------------------------------------------------------------------------------

    /**
     * The largest size at which the words take at most `$max` lines of this width, and the lines.
     *
     * @return array{float, list<string>}
     */
    public function fit(string $text, float $width, float $from, float $least, int $max, bool $bold = true): array
    {
        for ($size = $from; ; $size -= 1) {
            $lines = [''];
            foreach (preg_split('/\s+/', trim($text)) ?: [] as $word) {
                $last = $lines[count($lines) - 1];
                $longer = $last === '' ? $word : "{$last} {$word}";
                if ($last === '' || $this->width($longer, $size, $bold) <= $width) {
                    $lines[count($lines) - 1] = $longer;
                } else {
                    $lines[] = $word;
                }
            }
            $wide = max(array_map(fn (string $l) => $this->width($l, $size, $bold), $lines));
            if ((count($lines) <= $max && $wide <= $width) || $size <= $least) {
                return [$size, $lines];
            }
        }
    }

    public function width(string $text, float $size, bool $bold = false): float
    {
        // GD counts in points at 96 to the inch: three quarters of a pixel size.
        $b = imagettfbbox($size * 0.75, 0, $this->font($bold), $text) ?: throw new RuntimeException('No font');

        return $b[2] - $b[0];
    }

    private function text(GdImage $im, string $text, float $x, float $y, float $size, string $hex, bool $bold = false): void
    {
        imagettftext($im, $size * 0.75, 0, (int) round($x), (int) round($y), $this->colour($im, $hex), $this->font($bold), $text);
    }

    private function font(bool $bold): string
    {
        return $this->fonts.($bold ? '/Archivo-Bold.ttf' : '/Archivo-Regular.ttf');
    }

    private function box(GdImage $im, float $x, float $y, float $w, float $h, string $hex): void
    {
        imagefilledrectangle($im, (int) round($x), (int) round($y), (int) round($x + $w) - 1, (int) round($y + $h) - 1, $this->colour($im, $hex));
    }

    private function colour(GdImage $im, string $hex): int
    {
        $rgb = (int) hexdec(substr($hex, 1));

        return (int) imagecolorallocate($im, ($rgb >> 16) & 0xFF, ($rgb >> 8) & 0xFF, $rgb & 0xFF);
    }
}
