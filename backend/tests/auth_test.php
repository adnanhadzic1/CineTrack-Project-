<?php
/**
 * Milestone 4 check: registration, login, JWT, the authentication and role middleware, ownership rules,
 * the request/error logs and the JSON error handler. Plain PHP, no test framework.
 *
 * Needs the same setup as api_test.php (database, backend/config/config.php, composer install). Run from the project root:
 *     php backend/tests/auth_test.php
 *
 * It starts three temporary servers: the API (port 18001), a FAKE TMDB server (18099) and a second API with a
 * broken database password and no JWT secret (18002), to see how real server errors are answered.
 * Test accounts are created and deleted again. Exit code 0 = all checks passed, 1 = at least one failed.
 */
require_once __DIR__ . '/../config/Database.php';
require_once __DIR__ . '/../services/Jwt.php';
require_once __DIR__ . '/helpers.php';

$real = Config::get();
$writeConfig = function (array $settings): string {
    $file = tempnam(sys_get_temp_dir(), 'cinetrack_cfg');
    file_put_contents($file, '<?php return ' . var_export($settings, true) . ';');
    return $file;
};
$goodConfig = $writeConfig([
    'db'   => $real['db'],
    'app'  => ['allowed_origin' => 'http://localhost:8000', 'timezone' => 'UTC'],
    'jwt'  => ['secret' => TEST_JWT_SECRET, 'ttl_seconds' => 600],
    'tmdb' => ['api_read_token' => 'test-token', 'base_url' => 'http://127.0.0.1:18099', 'timeout_seconds' => 1],
]);
// Wrong database password and NO jwt part: used to cause a database error and an unhandled exception on purpose.
$brokenConfig = $writeConfig([
    'db'   => ['password' => 'definitely-wrong-password'] + $real['db'],
    'app'  => ['allowed_origin' => 'http://localhost:8000', 'timezone' => 'UTC'],
    'tmdb' => ['api_read_token' => 'test-token', 'base_url' => 'http://127.0.0.1:18099', 'timeout_seconds' => 1],
]);

$fakeLog = $apiLog = $brokenLog = '';
$fake = startServer('127.0.0.1:18099', __DIR__ . '/fake_tmdb.php', ['PHP_CLI_SERVER_WORKERS' => '2'], $fakeLog);
$api = startServer('127.0.0.1:18001', '-t ' . escapeshellarg(__DIR__ . '/../public'), ['CINETRACK_CONFIG_FILE' => $goodConfig], $apiLog);
$broken = startServer('127.0.0.1:18002', '-t ' . escapeshellarg(__DIR__ . '/../public'), ['CINETRACK_CONFIG_FILE' => $brokenConfig], $brokenLog);

$db = Database::connect();
$infoStart = logSize('info.log');
$errorStart = logSize('error.log');
$hashOf = fn (string $email) => $db->query('SELECT password_hash FROM users WHERE email = ' . $db->quote($email))->fetchColumn();
$token = fn (array $payload, string $secret = TEST_JWT_SECRET) => Jwt::encode($payload, $secret);
$bearer = fn (string $t) => ["Authorization: Bearer $t"];
$newTitleId = 0;

try {
    echo "Registration (POST /auth/register)\n";
    [$s, $j, $raw] = call('POST', '/auth/register', ['name' => 'Auth Tester', 'email' => 'Auth.Tester@Example.com', 'password' => 'Tester123', 'role' => 'admin']);
    $testerId = $j['data']['user']['id'] ?? 0;
    check('201 with a token and the new user', $s === 201 && $testerId > 0 && count(explode('.', $j['data']['token'] ?? '')) === 3);
    check('"role": "admin" in the request is ignored: a new account is always a normal user', ($j['data']['user']['role'] ?? '') === 'user');
    check('the password is stored as a bcrypt hash, never as plain text', password_verify('Tester123', (string) $hashOf('auth.tester@example.com')) && $hashOf('auth.tester@example.com') !== 'Tester123');
    check('the answer contains no password and no hash', !str_contains($raw, 'Tester123') && !str_contains($raw, '$2y$') && !str_contains($raw, 'password'));
    [$s] = call('POST', '/auth/register', ['name' => 'Again', 'email' => 'auth.tester@example.com', 'password' => 'Tester123']);
    check('the same e-mail twice: 409', $s === 409);
    [$s, $j] = call('POST', '/auth/register', ['name' => '', 'email' => 'nope', 'password' => 'short']);
    check('invalid name, e-mail and password: 400 listing each field', $s === 400 && count($j['errors']) === 3);
    [$s] = call('POST', '/auth/register', '{broken');
    check('broken JSON: 400', $s === 400);

    echo "\nLogin (POST /auth/login)\n";
    [$s, $j] = call('POST', '/auth/login', ['email' => 'AUTH.tester@example.com', 'password' => 'Tester123']);
    $userToken = $j['data']['token'] ?? '';
    check('correct e-mail (any letter case) and password: 200 with a token', $s === 200 && $userToken !== '' && $j['data']['expiresIn'] === 600);
    $parts = explode('.', $userToken);
    $payload = json_decode(base64_decode(strtr($parts[1] ?? '', '-_', '+/')), true);
    check('the token payload holds the user id, the role and an expiry time - and no password', ($payload['sub'] ?? 0) === $testerId && $payload['role'] === 'user' && $payload['exp'] > time() && !isset($payload['password']));
    [$s, $wrong] = call('POST', '/auth/login', ['email' => 'auth.tester@example.com', 'password' => 'Wrong1234']);
    check('wrong password: 401', $s === 401);
    [$s, $unknown] = call('POST', '/auth/login', ['email' => 'nobody@example.com', 'password' => 'Wrong1234']);
    check('unknown e-mail: 401 with the SAME message as a wrong password', $s === 401 && $unknown['message'] === $wrong['message']);
    [$s] = call('POST', '/auth/login', ['email' => 'sara.n@example.com', 'password' => DEMO_PASSWORD]);
    check('a deactivated account (sample user Sara): 403', $s === 403);
    [$s, $j] = call('POST', '/auth/login', ['email' => 'auth.tester@example.com']);
    check('missing password: 400', $s === 400 && isset($j['errors']['password']));

    echo "\nAuthentication middleware (JWT on protected routes)\n";
    [$s, $j] = call('GET', '/auth/me');
    check('no token: 401 JSON', $s === 401 && $j['success'] === false);
    [$s] = call('GET', '/auth/me', null, ['Authorization: Basic abc']);
    check('not a Bearer token: 401', $s === 401);
    [$s] = call('GET', '/auth/me', null, $bearer('not-a-jwt'));
    check('garbage token: 401', $s === 401);
    $forged = $parts[0] . '.' . rtrim(strtr(base64_encode(json_encode(['sub' => $testerId, 'role' => 'admin', 'exp' => time() + 600])), '+/', '-_'), '=') . '.' . $parts[2];
    [$s] = call('GET', '/users', null, $bearer($forged));
    check('a token whose payload was changed to "admin": 401 (signature no longer matches)', $s === 401);
    [$s] = call('GET', '/auth/me', null, $bearer($token(['sub' => $testerId, 'role' => 'user', 'exp' => time() + 600], 'some-other-secret-that-is-long-enough-123')));
    check('a token signed with another secret: 401', $s === 401);
    [$s, $j] = call('GET', '/auth/me', null, $bearer($token(['sub' => $testerId, 'role' => 'user', 'iat' => time() - 7200, 'exp' => time() - 3600])));
    check('an expired token: 401 "Token expired"', $s === 401 && str_contains($j['message'], 'expired'));
    [$s] = call('GET', '/auth/me', null, $bearer($token(['sub' => $testerId, 'role' => 'user'])));
    check('a token without an expiry time: 401', $s === 401);
    [$s] = call('GET', '/auth/me', null, $bearer($token(['sub' => 999999, 'role' => 'user', 'exp' => time() + 600])));
    check('a valid token of a user that does not exist (any more): 401', $s === 401);
    [$s, $j] = call('GET', '/auth/me', null, $bearer($userToken));
    check('a valid token: 200 and the right user', $s === 200 && $j['data']['id'] === $testerId && $j['data']['email'] === 'auth.tester@example.com');

    echo "\nThe own account (/auth/me)\n";
    [$s, $j] = call('PUT', '/auth/me', ['name' => 'Auth Tester 2', 'role' => 'admin', 'isActive' => false], $bearer($userToken));
    check('the name can be changed; role and isActive in the body are ignored', $s === 200 && $j['data']['name'] === 'Auth Tester 2' && $j['data']['role'] === 'user' && $j['data']['isActive'] === true);
    [$s, $j] = call('PUT', '/auth/me', ['newPassword' => 'Changed456'], $bearer($userToken));
    check('a new password without the current password: 400', $s === 400 && isset($j['errors']['currentPassword']));
    [$s] = call('PUT', '/auth/me', ['currentPassword' => 'Wrong1234', 'newPassword' => 'Changed456'], $bearer($userToken));
    check('a new password with a wrong current password: 400', $s === 400);
    [$s] = call('PUT', '/auth/me', ['currentPassword' => 'Tester123', 'newPassword' => 'Changed456'], $bearer($userToken));
    check('a new password with the correct current password: 200', $s === 200);
    check('afterwards the new password works and the old one does not', call('POST', '/auth/login', ['email' => 'auth.tester@example.com', 'password' => 'Changed456'])[0] === 200 && call('POST', '/auth/login', ['email' => 'auth.tester@example.com', 'password' => 'Tester123'])[0] === 401);

    echo "\nRole middleware: a normal user gets 403 on admin routes\n";
    $adminOnly = [
        ['GET', '/users'], ['GET', '/users/1'], ['POST', '/users'], ['PUT', '/users/1'], ['DELETE', '/users/1'],
        ['POST', '/titles'], ['PUT', '/titles/1'], ['DELETE', '/titles/1'], ['PUT', '/titles/1/genres'],
        ['POST', '/genres'], ['PUT', '/genres/1'], ['DELETE', '/genres/1'],
        ['POST', '/title-genres'], ['DELETE', '/title-genres/1/1'],
    ];
    $all403 = true;
    foreach ($adminOnly as [$method, $path]) {
        [$s] = call($method, $path, ['name' => 'x'], $bearer($userToken));
        if ($s !== 403) { $all403 = false; echo "        $method $path answered $s\n"; }
    }
    check('all ' . count($adminOnly) . ' admin-only routes answer 403 for a normal user', $all403);
    check('nothing was changed by those requests (genre 1 is still "Drama", user 1 still exists)', $db->query('SELECT name FROM genres WHERE id = 1')->fetchColumn() === 'Drama' && (int) $db->query('SELECT COUNT(*) FROM users WHERE id = 1')->fetchColumn() === 1);
    [$s] = call('POST', '/genres', ['name' => 'x']);
    check('the same admin route without any token: 401 (not 403)', $s === 401);

    echo "\nPublic and view-only data\n";
    check('GET /titles, /titles/1, /genres and /title-genres work without logging in', call('GET', '/titles')[0] === 200 && call('GET', '/titles/1')[0] === 200 && call('GET', '/genres')[0] === 200 && call('GET', '/title-genres')[0] === 200);
    [$s, $j] = call('GET', '/reviews?titleId=2', null, $bearer($userToken));
    check('a normal user may READ the reviews of other users', $s === 200 && count($j['data']) >= 1 && $j['data'][0]['userId'] !== $testerId);
    check('reviews, watchlists and the external API need a login (401 without a token)', call('GET', '/reviews')[0] === 401 && call('GET', '/watchlist-items')[0] === 401 && call('GET', '/external/titles/search?query=x')[0] === 401);

    echo "\nOwnership: a user only manages their OWN watchlist and reviews\n";
    [$s, $j] = call('POST', '/watchlist-items', ['titleId' => 5], $bearer($userToken));
    $myItem = $j['data']['id'] ?? 0;
    check('POST without userId: the item belongs to the logged-in user', $s === 201 && $j['data']['userId'] === $testerId);
    [$s] = call('POST', '/watchlist-items', ['userId' => 1, 'titleId' => 6], $bearer($userToken));
    check('POST for another user (userId 1): 403', $s === 403);
    [$s, $j] = call('GET', '/watchlist-items', null, $bearer($userToken));
    check('GET /watchlist-items lists only the own items', $s === 200 && count($j['data']) === 1 && $j['data'][0]['id'] === $myItem);
    [$s] = call('GET', '/watchlist-items?userId=1', null, $bearer($userToken));
    check('GET the watchlist of user 1: 403', $s === 403);
    [$s] = call('GET', '/watchlist-items/1', null, $bearer($userToken));
    check('GET one item of user 1: 403', $s === 403);
    [$s] = call('PUT', '/watchlist-items/1', ['status' => 'completed'], $bearer($userToken));
    check('PUT an item of user 1: 403, and it was not changed', $s === 403 && $db->query('SELECT status FROM watchlist_items WHERE id = 1')->fetchColumn() === 'watching');
    [$s] = call('DELETE', '/watchlist-items/1', null, $bearer($userToken));
    check('DELETE an item of user 1: 403, and it still exists', $s === 403 && (int) $db->query('SELECT COUNT(*) FROM watchlist_items WHERE id = 1')->fetchColumn() === 1);
    [$s, $j] = call('PUT', "/watchlist-items/$myItem", ['status' => 'watching', 'progressPct' => 30], $bearer($userToken));
    check('PUT the own item: 200', $s === 200 && $j['data']['progressPct'] === 30);

    [$s, $j] = call('POST', '/reviews', ['titleId' => 5, 'rating' => 4, 'body' => 'My own review.'], $bearer($userToken));
    $myReview = $j['data']['id'] ?? 0;
    check('POST a review without userId: it belongs to the logged-in user', $s === 201 && $j['data']['userId'] === $testerId);
    [$s] = call('POST', '/reviews', ['userId' => 3, 'titleId' => 6, 'rating' => 1, 'body' => 'Pretending to be Maya'], $bearer($userToken));
    check('POST a review in the name of user 3: 403', $s === 403);
    [$s] = call('PUT', '/reviews/4', ['rating' => 1], $bearer($userToken));
    check('PUT a review of another user: 403, and it was not changed', $s === 403 && (int) $db->query('SELECT rating FROM reviews WHERE id = 4')->fetchColumn() === 5);
    [$s] = call('DELETE', '/reviews/4', null, $bearer($userToken));
    check('DELETE a review of another user: 403', $s === 403);
    [$s] = call('PUT', "/reviews/$myReview", ['rating' => 2], $bearer($userToken));
    check('PUT the own review: 200', $s === 200);

    echo "\nAdmin: CRUD for all users' data, but cannot lock themselves out\n";
    $admin = loginForTests('alex.admin@example.com');
    $adminId = $admin['user']['id'];
    [$s, $j] = call('GET', "/watchlist-items?userId=$testerId");
    check('the admin may read another user\'s watchlist', $s === 200 && count($j['data']) === 1);
    [$s, $j] = call('POST', '/watchlist-items', ['userId' => $testerId, 'titleId' => 6]);
    check('the admin may add an item for another user', $s === 201 && $j['data']['userId'] === $testerId);
    [$s] = call('DELETE', "/reviews/$myReview");
    check('the admin may delete any review (moderation)', $s === 200);
    [$s] = call('DELETE', "/users/$adminId");
    check('the admin cannot delete their own account: 409', $s === 409);
    [$s] = call('PUT', "/users/$adminId", ['role' => 'user']);
    check('the admin cannot remove their own admin role: 409', $s === 409 && $db->query("SELECT role FROM users WHERE id = $adminId")->fetchColumn() === 'admin');
    [$s, $j] = call('POST', '/titles', ['mediaType' => 'movie', 'title' => 'Auth Test Title']);
    $newTitleId = $j['data']['id'] ?? 0;
    check('the admin may create a title', $s === 201);
    [$s] = call('PUT', "/users/$testerId", ['isActive' => false]);
    check('the admin deactivates the test user', $s === 200);
    logoutForTests();
    [$s] = call('GET', '/auth/me', null, $bearer($userToken));
    check('the deactivated user\'s token stops working at once: 401', $s === 401);
    loginForTests('alex.admin@example.com');
    call('PUT', "/users/$testerId", ['isActive' => true]);
    logoutForTests();

    echo "\nExternal API in the UI flow: import a TMDB title (FAKE TMDB server)\n";
    [$s, $j] = call('POST', '/external/titles/import', ['mediaType' => 'movie', 'tmdbId' => 9001], $bearer($userToken));
    $importedId = $j['data']['id'] ?? 0;
    check('a logged-in user imports a TMDB title: 201, with the data from TMDB', $s === 201 && $j['data']['title'] === 'Fake Test Movie' && $j['data']['tmdbId'] === 9001 && $j['data']['posterPath'] === '/fake.jpg');
    [$s, $j] = call('POST', '/external/titles/import', ['mediaType' => 'movie', 'tmdbId' => 9001], $bearer($userToken));
    check('importing the same title again: 200 and the same id (no duplicate)', $s === 200 && ($j['data']['id'] ?? 0) === $importedId);
    [$s] = call('POST', '/external/titles/import', ['mediaType' => 'movie', 'tmdbId' => 1], $bearer($userToken));
    check('a title TMDB does not know: 404', $s === 404);
    [$s] = call('POST', '/external/titles/import', ['mediaType' => 'book', 'tmdbId' => 'x'], $bearer($userToken));
    check('invalid import data: 400', $s === 400);
    [$s] = call('POST', '/external/titles/import', ['mediaType' => 'movie', 'tmdbId' => 9001]);
    check('import without a token: 401', $s === 401);
    [$s] = call('POST', '/watchlist-items', ['titleId' => $importedId], $bearer($userToken));
    check('the imported title can be put on the watchlist', $s === 201);
    [$s, $j] = call('GET', '/external/titles/search?query=boom', null, $bearer($userToken));
    check('TMDB fails (answers 500): the UI gets a 502 JSON error with a friendly message', $s === 502 && $j['success'] === false);

    echo "\nError-handling middleware (second API with a broken setup)\n";
    $brokenCall = function (string $method, string $path, array $headers = []) {
        $curl = curl_init('http://127.0.0.1:18002' . $path);
        curl_setopt_array($curl, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 15]);
        $raw = (string) curl_exec($curl);
        $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        curl_close($curl);
        return [$status, json_decode($raw, true), $raw];
    };
    $safe = fn (string $raw) => !preg_match('/SQLSTATE|Stack trace|#0 |\.php|\/home\/|\/var\/|password|SELECT /i', $raw);
    [$s, $j, $raw] = $brokenCall('GET', '/genres');
    check('a database error: 500 JSON with a generic message', $s === 500 && $j['success'] === false && $j['message'] === 'Something went wrong on the server.');
    check('... without SQL, stack trace, file path or credentials in the answer', $safe($raw));
    [$s, $j, $raw] = $brokenCall('GET', '/auth/me', ['Authorization: Bearer a.b.c']);
    check('an unhandled exception (no JWT secret configured): 500 JSON, nothing leaked', $s === 500 && $j['success'] === false && $safe($raw));
    [$s, $j] = call('GET', '/no/such/route');
    check('an unknown route: 404 JSON', $s === 404 && $j['success'] === false);
    [, , , $h] = call('OPTIONS', '/auth/me', null, ['Origin: http://localhost:8000']);
    check('CORS preflight allows the Authorization header', stripos($h, 'Access-Control-Allow-Headers: Content-Type, Authorization') !== false);
} finally {
    $db->exec("DELETE FROM users WHERE email = 'auth.tester@example.com'");
    $db->exec("DELETE FROM titles WHERE title = 'Auth Test Title' OR tmdb_id = 9001");
}

echo "\nLogs (backend/logs/info.log and error.log)\n";
usleep(300000);   // give the servers a moment to finish writing
$info = logSince('info.log', $infoStart);
$errors = logSince('error.log', $errorStart);
check('info.log: request lines have time, method, route, status, user and role', (bool) preg_match('/^\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d [+-]\d\d:\d\d\] GET \/auth\/me 200 user=#\d+ auth\.tester@example\.com role=user \d+ms$/m', $info));
check('info.log: requests without a login are logged as guest', str_contains($info, 'GET /watchlist-items 401 user=guest role=none'));
check('info.log: 403 and 500 answers are logged as requests too', str_contains($info, 'POST /genres 403 user=#') && str_contains($info, 'GET /genres 500 user=guest'));
check('info.log: successful registration', str_contains($info, 'Registration successful: auth.tester@example.com'));
check('info.log: successful login', str_contains($info, 'Login successful: auth.tester@example.com'));
check('info.log: external API calls', str_contains($info, 'External API call: TMDB GET /movie/9001 -> HTTP 200'));
check('error.log: failed logins (wrong password, unknown e-mail, deactivated)', str_contains($errors, 'Failed login for auth.tester@example.com: wrong password') && str_contains($errors, 'Failed login for nobody@example.com: unknown e-mail') && str_contains($errors, 'Failed login for sara.n@example.com: the account is deactivated'));
check('error.log: rejected 401 requests', str_contains($errors, 'Rejected request (401): GET /auth/me - Token expired'));
check('error.log: rejected 403 requests', str_contains($errors, 'Rejected request (403): POST /genres - Only admin accounts may do this'));
check('error.log: database errors', str_contains($errors, 'Database error: the connection failed'));
check('error.log: unhandled exceptions', str_contains($errors, 'Unhandled exception: GET /auth/me - RuntimeException'));
check('error.log: external API failures', str_contains($errors, 'External API failure: TMDB GET /search/multi - HTTP 500'));
check('no password or token was written to any log', !str_contains($info . $errors, 'Tester123') && !str_contains($info . $errors, 'Changed456') && !str_contains($info . $errors, $userToken) && !str_contains($info . $errors, 'test-token'));
check('the log files are ignored by Git', trim((string) shell_exec('git -C ' . escapeshellarg(__DIR__ . '/../..') . ' check-ignore backend/logs/info.log backend/logs/error.log')) === "backend/logs/info.log\nbackend/logs/error.log");

proc_terminate($api);
proc_terminate($fake);
proc_terminate($broken);
foreach ([$goodConfig, $brokenConfig, $fakeLog, $apiLog, $brokenLog] as $file) { @unlink($file); }

echo "\n$passed passed, $failed failed\n";
exit($failed === 0 ? 0 : 1);
