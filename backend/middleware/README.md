# middleware/ (Milestone 4)

| File | Kind | Registered in | What it does |
|---|---|---|---|
| `AuthMiddleware.php` | route middleware (`before`) | `$requireLogin`, `$requireAdmin` in `public/index.php` | reads `Authorization: Bearer <token>`, checks the JWT (`services/Jwt.php`), loads the user, `Flight::set('user', ...)`; otherwise 401 |
| `RoleMiddleware.php` | route middleware (`before`), reusable | `$requireAdmin` = `[new AuthMiddleware(), new RoleMiddleware('admin')]` | 403 unless the user has one of the allowed roles |
| `RequestLogger.php` | global, `RequestLogger::register()` | first line after bootstrap in `public/index.php` | one line per request in `logs/info.log` (time, method, route, status, user, role) |
| `ErrorHandler.php` | global, `ErrorHandler::register()` | `public/index.php` | every error becomes JSON; 401/403, database errors and unhandled exceptions go to `logs/error.log` |

A route is protected like this:

```php
Flight::route('POST /titles', function () { ... })->addMiddleware($requireAdmin);
```

Middleware throws `ApiException` (401 or 403); FlightPHP passes it to `ErrorHandler`, which sends the JSON answer and writes the log line.
