<?php

use App\Http\Controllers\Data\ElectionsController;
use App\Http\Controllers\Data\NominationsController;
use App\Http\Controllers\Data\PartiesController;
use App\Http\Controllers\Data\SeatsController;
use App\Http\Controllers\Data\StatsController;
use App\Http\Controllers\LinkPictureController;
use Illuminate\Support\Facades\Route;

/*
| Public, read-only data for the map. Registered in bootstrap/app.php outside the
| `web` group: no session, no cookies, so responses can be cached by browsers and CDNs.
*/

Route::get('/data/seats.json', SeatsController::class)
    ->middleware('cache.headers:public;max_age=300;etag')
    ->name('data.seats');

Route::get('/data/stats.json', StatsController::class)
    ->middleware('cache.headers:public;max_age=300;etag')
    ->name('data.stats');

Route::get('/data/elections.json', ElectionsController::class)
    ->middleware('cache.headers:public;max_age=300;etag')
    ->name('data.elections');

Route::get('/data/nominations.json', NominationsController::class)
    ->middleware('cache.headers:public;max_age=60;etag')
    ->name('data.nominations');

Route::get('/data/parties.json', PartiesController::class)
    ->middleware('cache.headers:public;max_age=300;etag')
    ->name('data.parties');

// The pictures links to the site show in WhatsApp, Facebook and X (App\Support\LinkPicture).
Route::get('/og/{level}/{code}.png', [LinkPictureController::class, 'unit'])
    ->where(['level' => 'county|constituency|ward', 'code' => '[0-9]+'])
    ->name('og.unit');
Route::get('/og/party/{abbrev}.png', [LinkPictureController::class, 'party'])
    ->where('abbrev', '[A-Za-z0-9]+(-[A-Za-z0-9]+)*')
    ->name('og.party');
