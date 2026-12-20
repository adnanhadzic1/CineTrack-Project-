<?php
// /external - results from TMDB (the external API), fetched by the backend so the access token stays secret.
// LOGIN NEEDED ($requireLogin, see public/index.php), so anonymous visitors cannot use up the server's TMDB quota.

// Search: /external/titles/search?query=matrix&type=movie&page=1   (type: all, movie or tv; default all)
Flight::route('GET /external/titles/search', function () {
    $page = Flight::request()->query['page'] ?? 1;
    $result = (new TmdbService())->search(textQuery('query') ?? '', textQuery('type') ?? 'all', (int) $page);
    respond($result, 'Search results loaded');
})->addMiddleware($requireLogin);

// Details of one title: /external/titles/movie/603
Flight::route('GET /external/titles/@mediaType/@tmdbId', function ($mediaType, $tmdbId) {
    respond((new TmdbService())->details($mediaType, Validator::id($tmdbId, 'tmdbId')), 'Title details loaded');
})->addMiddleware($requireLogin);

// M4: copy a TMDB title into CineTrack so it can be put on a watchlist: {"mediaType": "movie", "tmdbId": 603}
// The title data is read from TMDB by the server, not taken from the request. 201 = added, 200 = it was already there.
Flight::route('POST /external/titles/import', function () {
    $data = jsonBody();
    $errors = [];
    $mediaType = Validator::oneOf($data['mediaType'] ?? null, 'mediaType', ['movie', 'tv'], $errors);
    $tmdbId = Validator::whole($data['tmdbId'] ?? null, 'tmdbId', 1, 4294967295, $errors);
    Validator::throwIfAny($errors);

    $result = (new TitleService())->importFromTmdb($mediaType, $tmdbId);
    respond($result['title'], $result['created'] ? 'Title added to CineTrack' : 'Title was already in CineTrack', $result['created'] ? 201 : 200);
})->addMiddleware($requireLogin);
