<?php
/**
 * CineTrack configuration TEMPLATE  (used by backend/config/Database.php since M2).
 *
 * How to use it:
 *   1. Copy this file to backend/config/config.php
 *   2. Replace every placeholder value with your real value
 *   3. NEVER commit config.php - it is listed in .gitignore
 *
 * This template contains placeholders only. Do not put real secrets in it.
 */

return [
    'db' => [
        'host'     => '127.0.0.1',
        'port'     => 3306,
        'name'     => 'cinetrack',
        'user'     => 'CHANGE_ME',
        'password' => 'CHANGE_ME',
        'charset'  => 'utf8mb4',
    ],

    // The browser origin that may call the API (the address where the frontend is served). Used for CORS.
    'app' => [
        'allowed_origin' => 'http://localhost:8000',
        // Time zone of the times written into backend/logs/*.log (M4).
        'timezone'       => 'Europe/Sarajevo',
    ],

    // M4: signs and verifies the login tokens (JWT). The secret must be at least 32 random characters and must stay
    // on the server. Create one with:   php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
    // Anyone who knows the secret can create valid tokens (also admin tokens), so never commit or share it.
    // ttl_seconds: how long a token is valid after login (3600 = 1 hour). After that the user has to log in again.
    'jwt' => [
        'secret'      => 'CHANGE_ME_TO_A_LONG_RANDOM_STRING',
        'ttl_seconds' => 3600,
    ],

    // TMDB (themoviedb.org) integration, used by services/TmdbService.php since M3.
    // Create a free account at themoviedb.org, open Settings > API and copy the "API Read Access Token"
    // (the long one, not the short API key). Keep it on the server only: never in the frontend, never in Git.
    'tmdb' => [
        'api_read_token'  => 'CHANGE_ME',
        'base_url'        => 'https://api.themoviedb.org/3',
        'timeout_seconds' => 5,
    ],
];
