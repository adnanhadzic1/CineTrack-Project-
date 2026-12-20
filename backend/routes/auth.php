<?php
// /auth - registration, login and the logged-in user's own account (M4).
// Logging out needs no server call: the frontend simply forgets the token (a JWT cannot be "deleted" on the server,
// it stops working when it expires - see jwt.ttl_seconds in config.php).

// {"name": "...", "email": "...", "password": "..."}  ->  201 {token, expiresIn, user}. New accounts always get the role "user".
Flight::route('POST /auth/register', function () {
    respond((new AuthService())->register(jsonBody()), 'Account created', 201);
});

// {"email": "...", "password": "..."}  ->  200 {token, expiresIn, user}; wrong data: 401; deactivated account: 403
Flight::route('POST /auth/login', function () {
    respond((new AuthService())->login(jsonBody()), 'Logged in successfully');
});

// The account that belongs to the token
Flight::route('GET /auth/me', function () {
    respond(currentUser(), 'Current user loaded');
})->addMiddleware($requireLogin);

// Change your own name / e-mail, or your password with {"currentPassword": "...", "newPassword": "..."}
Flight::route('PUT /auth/me', function () {
    respond((new AuthService())->updateOwnAccount(currentUser()['id'], jsonBody()), 'Your account was updated');
})->addMiddleware($requireLogin);
