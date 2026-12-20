<?php
// /watchlist-items - one user tracking one title. LOGIN NEEDED ($requireLogin, see public/index.php).
// A normal user only sees and changes their OWN items: the user id comes from the token, not from the request.
// An admin may work with every user's items (?userId=3 or "userId" in the body), as part of "CRUD for all entities".

Flight::route('GET /watchlist-items', function () {
    respond((new WatchlistItemService())->getAll(ownerIdFor(idQuery('userId')), textQuery('status')), 'Watchlist items loaded');
})->addMiddleware($requireLogin);

Flight::route('GET /watchlist-items/@id', function ($id) {
    $item = (new WatchlistItemService())->getById(Validator::id($id));
    requireOwnerOrAdmin($item['userId']);
    respond($item, 'Watchlist item loaded');
})->addMiddleware($requireLogin);

Flight::route('POST /watchlist-items', function () {
    $data = jsonBody();
    $data['userId'] = ownerIdFor($data['userId'] ?? null) ?? currentUser()['id'];
    respond((new WatchlistItemService())->create($data), 'Title added to the watchlist', 201);
})->addMiddleware($requireLogin);

Flight::route('PUT /watchlist-items/@id', function ($id) {
    $service = new WatchlistItemService();
    requireOwnerOrAdmin($service->getById(Validator::id($id))['userId']);
    respond($service->update(Validator::id($id), jsonBody()), 'Watchlist item updated successfully');
})->addMiddleware($requireLogin);

Flight::route('DELETE /watchlist-items/@id', function ($id) {
    $service = new WatchlistItemService();
    requireOwnerOrAdmin($service->getById(Validator::id($id))['userId']);
    $service->delete(Validator::id($id));
    respond(null, 'Title removed from the watchlist');
})->addMiddleware($requireLogin);
