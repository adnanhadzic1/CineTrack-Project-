<?php
// /reviews - LOGIN NEEDED ($requireLogin, see public/index.php).
// Reading: every logged-in user may read all reviews (view-only), for example the reviews of one title.
// Writing: a normal user creates, changes and deletes only their OWN reviews (the user id comes from the token);
// an admin may do this for every review (moderation).

Flight::route('GET /reviews', function () {
    respond((new ReviewService())->getAll(idQuery('userId'), idQuery('titleId')), 'Reviews loaded');
})->addMiddleware($requireLogin);

Flight::route('GET /reviews/@id', function ($id) {
    respond((new ReviewService())->getById(Validator::id($id)), 'Review loaded');
})->addMiddleware($requireLogin);

Flight::route('POST /reviews', function () {
    $data = jsonBody();
    $data['userId'] = ownerIdFor($data['userId'] ?? null) ?? currentUser()['id'];
    respond((new ReviewService())->create($data), 'Review created successfully', 201);
})->addMiddleware($requireLogin);

Flight::route('PUT /reviews/@id', function ($id) {
    $service = new ReviewService();
    requireOwnerOrAdmin($service->getById(Validator::id($id))['userId']);
    respond($service->update(Validator::id($id), jsonBody()), 'Review updated successfully');
})->addMiddleware($requireLogin);

Flight::route('DELETE /reviews/@id', function ($id) {
    $service = new ReviewService();
    requireOwnerOrAdmin($service->getById(Validator::id($id))['userId']);
    $service->delete(Validator::id($id));
    respond(null, 'Review deleted successfully');
})->addMiddleware($requireLogin);
