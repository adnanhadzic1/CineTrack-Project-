<?php
require_once __DIR__ . '/ApiException.php';

/**
 * A small JSON Web Token (JWT) helper, algorithm HS256.
 *
 * A token has three parts separated by dots:   header.payload.signature
 *   header    {"alg":"HS256","typ":"JWT"}
 *   payload   {"sub":1,"role":"user","iat":...,"exp":...}   (who the user is and when the token expires)
 *   signature HMAC-SHA256 of "header.payload" with the secret from config.php
 * Each part is JSON encoded with base64url (base64 without "=" and with - and _ instead of + and /).
 *
 * Anyone can READ a token, so it never contains a password or other secret data.
 * Nobody can CHANGE a token without the secret, because the signature would no longer match.
 */
class Jwt
{
    /** Creates a signed token that contains $payload. */
    public static function encode(array $payload, string $secret): string
    {
        $header = self::base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $body = self::base64UrlEncode(json_encode($payload));
        $signature = self::base64UrlEncode(hash_hmac('sha256', "$header.$body", $secret, true));
        return "$header.$body.$signature";
    }

    /**
     * Checks the signature and the expiry time and returns the payload.
     * Throws ApiException 401 when the token is broken, was changed or has expired.
     */
    public static function decode(string $token, string $secret): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new ApiException('Invalid token', 401);
        }
        [$header, $body, $signature] = $parts;

        $expected = self::base64UrlEncode(hash_hmac('sha256', "$header.$body", $secret, true));
        if (!hash_equals($expected, $signature)) {                 // hash_equals: safe comparison for secrets
            throw new ApiException('Invalid token', 401);
        }

        $headerData = json_decode(self::base64UrlDecode($header), true);
        $payload = json_decode(self::base64UrlDecode($body), true);
        if (!is_array($headerData) || ($headerData['alg'] ?? '') !== 'HS256' || !is_array($payload)) {
            throw new ApiException('Invalid token', 401);
        }
        if (!isset($payload['exp']) || !is_int($payload['exp']) || $payload['exp'] < time()) {
            throw new ApiException('Token expired, please log in again', 401);
        }
        return $payload;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        return (string) base64_decode(strtr($data, '-_', '+/'), true);
    }
}
