<?php
require_once __DIR__ . '/ApiException.php';
require_once __DIR__ . '/Validator.php';
require_once __DIR__ . '/Jwt.php';
require_once __DIR__ . '/Logger.php';
require_once __DIR__ . '/UserService.php';
require_once __DIR__ . '/../dao/UserDao.php';
require_once __DIR__ . '/../config/Config.php';

/**
 * Registration, login and the logged-in user's own account (Milestone 4).
 *
 * Passwords: UserService hashes them with password_hash() (bcrypt); login checks them with password_verify().
 * Tokens:    after a correct login the user gets a JWT (see Jwt.php) that is valid for jwt.ttl_seconds.
 *            The browser sends it back in the header  Authorization: Bearer <token>.
 */
class AuthService
{
    private UserDao $users;
    private UserService $userService;

    public function __construct()
    {
        $this->users = new UserDao();
        $this->userService = new UserService();
    }

    /** Creates a normal account (role "user") and logs the new user in at once. */
    public function register(array $data): array
    {
        // Only these three fields are taken, so nobody can register as an admin by sending "role": "admin".
        $user = $this->userService->create([
            'name'     => $data['name'] ?? null,
            'email'    => $data['email'] ?? null,
            'password' => $data['password'] ?? null,
        ]);
        Logger::info("Registration successful: {$user['email']} (user #{$user['id']})");
        return $this->loginResult($user);
    }

    /** Checks e-mail and password. Returns ['token' => ..., 'expiresIn' => ..., 'user' => ...]. */
    public function login(array $data): array
    {
        $errors = [];
        $email = Validator::text($data, 'email', 3, 255, $errors);
        $password = $data['password'] ?? null;
        if (!is_string($password) || $password === '') {
            $errors['password'] = 'is required';
        }
        Validator::throwIfAny($errors);

        $email = strtolower($email);
        $row = $this->users->findByEmailWithPasswordHash($email);

        // The same message for "no such e-mail" and "wrong password", so nobody can find out which e-mails exist.
        if ($row === null || !password_verify($password, $row['password_hash'])) {
            Logger::error("Failed login for $email: " . ($row === null ? 'unknown e-mail' : 'wrong password'));
            throw ApiException::unauthorized('Wrong e-mail or password');
        }
        if (!(bool) $row['is_active']) {
            Logger::error("Failed login for $email: the account is deactivated");
            throw ApiException::forbidden('This account has been deactivated. Please contact an administrator.');
        }

        $user = $this->userService->getById((int) $row['id']);     // the version without the password hash
        Logger::info("Login successful: {$user['email']} (user #{$user['id']}, role {$user['role']})");
        return $this->loginResult($user);
    }

    /**
     * The logged-in user changes their own name, e-mail or password.
     * A new password needs the current password too, so a stolen open session cannot lock the owner out.
     */
    public function updateOwnAccount(int $userId, array $data): array
    {
        $changes = array_intersect_key($data, array_flip(['name', 'email']));   // never role or isActive
        if (array_key_exists('newPassword', $data)) {
            $row = $this->users->findByEmailWithPasswordHash($this->userService->getById($userId)['email']);
            $current = $data['currentPassword'] ?? null;
            if (!is_string($current) || !password_verify($current, $row['password_hash'])) {
                throw ApiException::validation(['currentPassword' => 'is not your current password']);
            }
            $changes['password'] = $data['newPassword'];
        }
        return $this->userService->update($userId, $changes);
    }

    private function loginResult(array $user): array
    {
        $settings = self::jwtSettings();
        $now = time();
        $token = Jwt::encode([
            'sub'  => $user['id'],      // "subject": the id of the user
            'role' => $user['role'],
            'iat'  => $now,             // "issued at"
            'exp'  => $now + $settings['ttl_seconds'],
        ], $settings['secret']);
        return ['token' => $token, 'expiresIn' => $settings['ttl_seconds'], 'user' => $user];
    }

    /** The jwt part of config.php. A missing or placeholder secret is a server setup error (500, logged). */
    public static function jwtSettings(): array
    {
        $jwt = Config::get()['jwt'] ?? [];
        $secret = (string) ($jwt['secret'] ?? '');
        if (strlen($secret) < 32 || str_starts_with($secret, 'CHANGE_ME')) {
            throw new RuntimeException('jwt.secret in backend/config/config.php is missing or too short (use at least 32 random characters).');
        }
        return ['secret' => $secret, 'ttl_seconds' => max(60, (int) ($jwt['ttl_seconds'] ?? 3600))];
    }
}
