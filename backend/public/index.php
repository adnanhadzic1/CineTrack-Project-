<?php
/**
 * Entry point of the CineTrack API. Start it from the project root with:
 *     php -S localhost:8001 -t backend/public
 *
 * Request flow:  browser -> this file -> Flight route (routes/*.php) -> service (services/*.php)
 *                -> DAO (dao/*.php) -> MySQL, and the JSON answer travels back the same way.
 * Since M4 a protected route first runs its middleware (AuthMiddleware, RoleMiddleware) before the route code.
 */
require_once __DIR__ . '/../bootstrap.php';
require_once __DIR__ . '/../routes/helpers.php';

// ---- Middleware (M4), see backend/middleware/ ----
RequestLogger::register();   // one line in logs/info.log for EVERY request (registered first, so nothing is missed)
ErrorHandler::register();    // every error becomes JSON; unexpected ones are written to logs/error.log

// Route middleware lists. The route files below add them to a route with ->addMiddleware(...):
//   $requireLogin  any logged-in user (a valid JWT is needed)       -> otherwise 401
//   $requireAdmin  a logged-in user with the role "admin"           -> otherwise 401 or 403
$requireLogin = [new AuthMiddleware()];
$requireAdmin = [new AuthMiddleware(), new RoleMiddleware('admin')];

// ---- CORS: lets the frontend (a different address, e.g. http://localhost:8000) call this API ----
Flight::before('start', function () {
    $allowedOrigin = Config::get()['app']['allowed_origin'] ?? '';
    if ($allowedOrigin !== '' && ($_SERVER['HTTP_ORIGIN'] ?? '') === $allowedOrigin) {
        header("Access-Control-Allow-Origin: $allowedOrigin");
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
    }
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
});

// ---- Routes ----
Flight::route('GET /', function () {
    respond(['name' => 'CineTrack API', 'documentation' => '/docs/', 'specification' => '/openapi'], 'CineTrack API is running');
});

// The OpenAPI file lives in backend/openapi.yaml; Swagger UI (public/docs/index.html) loads it from here.
// The URL has no ".yaml" ending on purpose: PHP's built-in server answers URLs that end in a file extension
// with its own 404 page when no such file exists, and never reaches our code.
Flight::route('GET /openapi', function () {
    header('Content-Type: application/yaml; charset=utf-8');
    readfile(__DIR__ . '/../openapi.yaml');
});

foreach (['auth', 'users', 'titles', 'genres', 'title-genres', 'watchlist-items', 'reviews', 'external'] as $name) {
    require __DIR__ . "/../routes/$name.php";
}

Flight::start();
