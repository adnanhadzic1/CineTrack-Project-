<?php
/**
 * Writes one line per event into backend/logs/info.log or backend/logs/error.log.
 *
 *   info.log   every request (written by middleware/RequestLogger.php), successful logins and registrations,
 *              and every call to the external API (TMDB)
 *   error.log  unhandled exceptions, database errors, failed logins, rejected requests (401 and 403)
 *              and failed calls to the external API
 *
 * Never pass passwords, tokens or API keys to these methods. The log files are git-ignored.
 * Example line:  [2026-12-20 20:41:03 +01:00] Login successful: demo.user@example.com (user #1, role user)
 */
class Logger
{
    private const LOG_DIR = __DIR__ . '/../logs';

    public static function info(string $message): void
    {
        self::write('info.log', $message);
    }

    public static function error(string $message): void
    {
        self::write('error.log', $message);
    }

    private static function write(string $file, string $message): void
    {
        // One event = one line, so a message with line breaks cannot fake extra log lines.
        $message = str_replace(["\r", "\n"], ' ', $message);
        $line = '[' . date('Y-m-d H:i:s P') . '] ' . $message . PHP_EOL;

        if (!is_dir(self::LOG_DIR)) {
            @mkdir(self::LOG_DIR, 0775, true);
        }
        if (@file_put_contents(self::LOG_DIR . '/' . $file, $line, FILE_APPEND | LOCK_EX) === false) {
            error_log("CineTrack could not write to logs/$file: $message");   // last resort: PHP's own log
        }
    }
}
