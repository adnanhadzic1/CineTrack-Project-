<?php
require_once __DIR__ . '/../services/ApiException.php';

/**
 * Authorization middleware: lets a request through only when the logged-in user has one of the allowed roles.
 * It is reusable: the roles are given when the object is created.
 *
 *   new RoleMiddleware('admin')           only administrators
 *   new RoleMiddleware('user', 'admin')   every logged-in user
 *
 * It must come AFTER AuthMiddleware in the list, because AuthMiddleware sets Flight::get('user').
 * A wrong role throws ApiException 403 (JSON answer + a line in error.log).
 * Usage:  Flight::route('POST /titles', ...)->addMiddleware([new AuthMiddleware(), new RoleMiddleware('admin')]);
 */
class RoleMiddleware
{
    private array $allowedRoles;

    public function __construct(string ...$allowedRoles)
    {
        $this->allowedRoles = $allowedRoles;
    }

    public function before(array $params): void
    {
        $user = Flight::get('user');
        if ($user === null) {
            throw ApiException::unauthorized();      // AuthMiddleware was forgotten in front of this one
        }
        if (!in_array($user['role'], $this->allowedRoles, true)) {
            throw ApiException::forbidden('Only ' . implode(' or ', $this->allowedRoles) . ' accounts may do this');
        }
    }
}
