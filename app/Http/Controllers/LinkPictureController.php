<?php

namespace App\Http\Controllers;

use App\Support\LinkPicture;
use App\Support\PartyDirectory;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/** GET /og/county/47.png, /og/party/uda.png: the picture a shared link shows (LinkPicture). */
class LinkPictureController extends Controller
{
    public function __construct(private LinkPicture $pictures) {}

    public function unit(string $level, string $code): BinaryFileResponse
    {
        $content = (string) (int) $code === $code ? $this->pictures->unit($level, (int) $code) : null;
        abort_if($content === null, 404);

        return $this->send($this->pictures->file($content));
    }

    public function party(PartyDirectory $parties, string $abbrev): BinaryFileResponse
    {
        $party = $parties->find($abbrev);
        abort_if($party === null, 404);
        $content = $this->pictures->party($party['abbrev']);

        return $this->send($content === null ? null : $this->pictures->file($content));
    }

    /** The site's own picture where this one could not be drawn. */
    private function send(?string $file): BinaryFileResponse
    {
        return response()->file($file ?? public_path('images/og-default.png'), [
            'Content-Type' => 'image/png',
            'Cache-Control' => 'public, max-age='.($file === null ? 300 : 86400),
        ]);
    }
}
