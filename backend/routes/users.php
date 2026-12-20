<?php
// /users - account data, ADMIN ONLY ($requireAdmin is defined in public/index.php). Passwords are never returned.
// A normal user reads and changes their own account through /auth/me instead.

Flight::route('GET /users', function () {
    respond((new UserService())->getAll(), 'Users loaded');
})->addMiddleware($requireAdmin);

Flight::route('GET /users/@id', function ($id) {
    respond((new UserService())->getById(Validator::id($id)), 'User loaded');
})->addMiddleware($requireAdmin);

Flight::route('POST /users', function () {
    respond((new UserService())->create(jsonBody()), 'User created successfully', 201);
})->addMiddleware($requireAdmin);

Flight::route('PUT /users/@id', function ($id) {
    $id = Validator::id($id);
    $data = jsonBody();
    // An admin must not lock themselves out by accident (then nobody might be left to manage the app).
    if ($id === currentUser()['id'] && (($data['role'] ?? 'admin') !== 'admin' || ($data['isActive'] ?? true) === false)) {
        throw ApiException::conflict('You cannot remove your own admin role or deactivate your own account');
    }
    respond((new UserService())->update($id, $data), 'User updated successfully');
})->addMiddleware($requireAdmin);

Flight::route('DELETE /users/@id', function ($id) {
    $id = Validator::id($id);
    if ($id === currentUser()['id']) {
        throw ApiException::conflict('You cannot delete your own account');
    }
    (new UserService())->delete($id);
    respond(null, 'User deleted successfully');
})->addMiddleware($requireAdmin);
