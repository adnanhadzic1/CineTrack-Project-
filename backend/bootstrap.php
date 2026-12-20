<?php
/**
 * Loads everything the API needs. public/index.php requires this file first.
 * The classes are loaded with plain require_once, so no Composer autoload setup is needed for our own code
 * (Composer only installs FlightPHP into vendor/).
 */
require_once __DIR__ . '/vendor/autoload.php';

require_once __DIR__ . '/config/Config.php';
require_once __DIR__ . '/config/Database.php';

// The time zone of the times in logs/*.log. Without config.php this is skipped here; the first request then
// fails with a clean JSON 500 error (and the reason in logs/error.log) instead of a PHP error page.
try {
    date_default_timezone_set(Config::get()['app']['timezone'] ?? 'UTC');
} catch (RuntimeException $missingConfig) {
    date_default_timezone_set('UTC');
}

foreach (['User', 'Title', 'Genre', 'TitleGenre', 'WatchlistItem', 'Review'] as $name) {
    require_once __DIR__ . "/services/{$name}Service.php";   // each service loads the DAOs it needs
}
require_once __DIR__ . '/services/TmdbService.php';
require_once __DIR__ . '/services/AuthService.php';
require_once __DIR__ . '/services/Logger.php';

// Middleware (M4)
foreach (['AuthMiddleware', 'RoleMiddleware', 'RequestLogger', 'ErrorHandler'] as $name) {
    require_once __DIR__ . "/middleware/$name.php";
}
