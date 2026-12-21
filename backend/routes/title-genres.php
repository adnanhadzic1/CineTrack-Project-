<?php
// /title-genres - the link table between titles and genres. A link has no id: it is the pair (titleId, genreId).
// Reading is public, writing is ADMIN ONLY ($requireAdmin, see public/index.php).

Flight::route('GET /title-genres', function () {
    respond((new TitleGenreService())->getAll(idQuery('titleId'), idQuery('genreId')), 'Title-genre links loaded');
});

Flight::route('POST /title-genres', function () {
    respond((new TitleGenreService())->add(jsonBody()), 'Genre added to the title', 201);
})->addMiddleware($requireAdmin);

Flight::route('DELETE /title-genres/@titleId/@genreId', function ($titleId, $genreId) {
    (new TitleGenreService())->remove(Validator::id($titleId, 'titleId'), Validator::id($genreId, 'genreId'));
    respond(null, 'Genre removed from the title');
})->addMiddleware($requireAdmin);

// Replace all genres of one title at once: {"genreIds": [1, 4]}
Flight::route('PUT /titles/@titleId/genres', function ($titleId) {
    respond((new TitleGenreService())->replaceForTitle(Validator::id($titleId, 'titleId'), jsonBody()), 'Genres of the title updated successfully');
})->addMiddleware($requireAdmin);
