<?php
require_once __DIR__ . '/../services/Logger.php';

/**
 * Request logging middleware: writes ONE line per request into logs/info.log, for example
 *   [2026-12-20 20:41:03 +01:00] GET /watchlist-items 200 user=#1 demo.user@example.com role=user 12ms
 *
 * It uses register_shutdown_function() instead of a normal "after" filter on purpose: error answers
 * (respondError -> Flight::jsonHalt) end the script with exit, and an "after" filter would never see them.
 * A shutdown function runs at the very end of every request, so 401, 403, 404 and 500 answers are logged too.
 */
class RequestLogger
{
    public static function register(): void
    {
        $started = microtime(true);
        register_shutdown_function(function () use ($started) {
            $method = $_SERVER['REQUEST_METHOD'] ?? 'CLI';
            $route = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';   // the query string is left out
            $status = http_response_code() ?: 200;
            $user = Flight::get('user');
            $who = $user === null ? 'user=guest role=none' : "user=#{$user['id']} {$user['email']} role={$user['role']}";
            $ms = (int) round((microtime(true) - $started) * 1000);
            Logger::info("$method $route $status $who {$ms}ms");
        });
    }
}
