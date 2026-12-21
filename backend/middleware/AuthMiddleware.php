<?php
require_once __DIR__ . '/../services/ApiException.php';
require_once __DIR__ . '/../services/Jwt.php';
require_once __DIR__ . '/../services/AuthService.php';
require_once __DIR__ . '/../services/UserService.php';

/**
 * Authentication middleware: runs BEFORE every protected route.
 *
 *   1. reads the header   Authorization: Bearer <token>
 *   2. checks the token's signature and expiry time (Jwt::decode)
 *   3. loads the user from the database, so a deleted or deactivated account, or a changed role,
 *      takes effect at once (not only when the token expires)
 *   4. stores the user with Flight::set('user', ...) for the route and for RoleMiddleware
 *
 * Any problem throws ApiException 401; the error handler turns it into JSON and writes it to error.log.
 * Usage:  Flight::route('GET /auth/me', ...)->addMiddleware([new AuthMiddleware()]);
 */
class AuthMiddleware
{
    public function before(array $params): void
    {
        $header = Flight::request()->getHeader('Authorization');
        if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $match)) {
            throw ApiException::unauthorized('Missing token. Please log in.');
        }

        $payload = Jwt::decode($match[1], AuthService::jwtSettings()['secret']);   // 401 when invalid or expired

        try {
            $user = (new UserService())->getById((int) ($payload['sub'] ?? 0));
        } catch (ApiException $notFound) {
            throw ApiException::unauthorized('This account no longer exists');
        }
        if (!$user['isActive']) {
            throw ApiException::unauthorized('This account has been deactivated');
        }
        Flight::set('user', $user);
    }
}
