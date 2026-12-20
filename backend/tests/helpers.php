<?php
/**
 * Shared helpers for api_test.php and auth_test.php (plain PHP, no test framework).
 *   check()          prints "ok" or "FAIL" and counts the result
 *   call()           sends one HTTP request to the test API (with the test login token, if there is one)
 *   startServer()    starts a temporary "php -S" server
 *   loginForTests()  logs in with a sample account and remembers the token for call()
 *   logSize(), logSince()  read only the NEW lines of backend/logs/*.log written during the test
 */
const TEST_JWT_SECRET = 'test-only-secret-for-automatic-tests-0123456789';
const DEMO_PASSWORD = 'CineTrack-demo-1';     // the password of the fictional sample users (database/cinetrack.sql)

const API = 'http://127.0.0.1:18001';
$passed = 0;
$failed = 0;

function check(string $name, bool $condition): void
{
    global $passed, $failed;
    if ($condition) { $passed++; echo "  ok    $name\n"; } else { $failed++; echo "  FAIL  $name\n"; }
}

$testToken = null;   // set by loginForTests(); null = requests are sent without a token

/**
 * Sends one request to the API. Returns [status code, decoded JSON body, raw body, response headers].
 * The test token is added unless $headers already contain an Authorization header (or $useToken is false).
 */
function call(string $method, string $path, mixed $body = null, array $headers = [], bool $useToken = true): array
{
    global $testToken;
    $curl = curl_init(API . $path);
    $headers[] = 'Accept: application/json';
    $hasAuthorization = (bool) preg_grep('/^Authorization:/i', $headers);
    if ($useToken && $testToken !== null && !$hasAuthorization) { $headers[] = "Authorization: Bearer $testToken"; }
    if ($body !== null) { $headers[] = 'Content-Type: application/json'; }
    curl_setopt_array($curl, [
        CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true,
        CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 15,
        CURLOPT_POSTFIELDS => $body === null ? null : (is_string($body) ? $body : json_encode($body)),
    ]);
    $response = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $headerSize = curl_getinfo($curl, CURLINFO_HEADER_SIZE);
    curl_close($curl);
    $raw = substr((string) $response, $headerSize);
    return [$status, json_decode($raw, true), $raw, substr((string) $response, 0, $headerSize)];
}

function startServer(string $address, string $arguments, array $env, string &$log)
{
    $log = tempnam(sys_get_temp_dir(), 'cinetrack_srv');
    $process = proc_open("exec php -S $address $arguments", [0 => ['pipe', 'r'], 1 => ['file', $log, 'a'], 2 => ['file', $log, 'a']], $pipes, null, $env + getenv());
    for ($i = 0; $i < 50; $i++) {
        $socket = @fsockopen(...explode(':', $address, 2));
        if ($socket) { fclose($socket); return $process; }
        usleep(100000);
    }
    throw new RuntimeException("Could not start the test server on $address");
}

/** Logs in with one of the sample accounts; call() then sends this user's token. Returns the login data. */
function loginForTests(string $email, string $password = DEMO_PASSWORD): array
{
    global $testToken;
    [$status, $json] = call('POST', '/auth/login', ['email' => $email, 'password' => $password], [], false);
    if ($status !== 200) {
        throw new RuntimeException("Test login as $email failed with HTTP $status. Is the sample data imported?");
    }
    $testToken = $json['data']['token'];
    return $json['data'];
}

function logoutForTests(): void
{
    global $testToken;
    $testToken = null;
}

function logSize(string $file): int
{
    $path = __DIR__ . '/../logs/' . $file;
    clearstatcache();
    return is_file($path) ? filesize($path) : 0;
}

/** The text that was added to backend/logs/$file after it had $offset bytes. */
function logSince(string $file, int $offset): string
{
    $path = __DIR__ . '/../logs/' . $file;
    clearstatcache();
    return is_file($path) ? (string) file_get_contents($path, false, null, $offset) : '';
}
