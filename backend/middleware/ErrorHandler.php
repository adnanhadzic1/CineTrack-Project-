<?php
require_once __DIR__ . '/../services/ApiException.php';
require_once __DIR__ . '/../services/Logger.php';

/**
 * Error-handling middleware: every error becomes a JSON answer, never an HTML page.
 *
 *   ApiException 4xx/5xx  expected problems (validation, not found, 401, 403, TMDB down ...): the message is sent
 *                         to the client; 401 and 403 are also written to error.log as "rejected requests"
 *   PDOException          a database error: logged with its real message, the client only gets a generic 500
 *   anything else         an unhandled exception: logged, the client only gets a generic 500
 *
 * The client NEVER sees a stack trace, an SQL query or a server file path; those stay in logs/error.log.
 */
class ErrorHandler
{
    public static function register(): void
    {
        Flight::set('flight.log_errors', false);   // we log ourselves (logs/error.log)

        Flight::map('error', function (Throwable $error) {
            $request = ($_SERVER['REQUEST_METHOD'] ?? '') . ' ' . (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');

            if ($error instanceof ApiException) {
                $status = $error->getStatusCode();
                if ($status === 401 || $status === 403) {
                    Logger::error("Rejected request ($status): $request - " . $error->getMessage() . ' - ' . self::who());
                }
                respondError($error->getMessage(), $status, $error->getErrors());
                return;
            }

            $where = basename($error->getFile()) . ':' . $error->getLine();
            if ($error instanceof PDOException) {
                Logger::error("Database error: $request - " . $error->getMessage() . " ($where)");
            } else {
                Logger::error('Unhandled exception: ' . $request . ' - ' . get_class($error) . ': ' . $error->getMessage() . " ($where)");
            }
            respondError('Something went wrong on the server.', 500);
        });

        Flight::map('notFound', function () {
            respondError('Route not found', 404);
        });

        Flight::map('methodNotFound', function () {
            respondError('This URL does not support that HTTP method', 405);
        });
    }

    private static function who(): string
    {
        $user = Flight::get('user');
        return $user === null ? 'user=guest' : "user=#{$user['id']} role={$user['role']}";
    }
}
