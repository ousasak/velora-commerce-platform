<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Validates that a URL uses HTTPS or is a safe relative asset path.
 */
class SafePublicMediaUrl implements ValidationRule
{
    public function __construct(private readonly bool $allowRelative = true) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value === null || $value === '') {
            return;
        }

        if (! is_string($value)) {
            $fail('The '.$attribute.' must be an HTTPS URL or a relative path.');

            return;
        }

        if ($this->allowRelative && self::isSafeRelativePath($value)) {
            return;
        }

        if (self::isSafeHttpsUrl($value)) {
            return;
        }

        $fail(
            $this->allowRelative
                ? 'The '.$attribute.' must be a valid HTTPS URL or an allowed relative path.'
                : 'The '.$attribute.' must be an HTTPS URL or a relative path.'
        );
    }

    public static function isSafeRelativePath(string $value): bool
    {
        return str_starts_with($value, '/')
            && ! str_starts_with($value, '//')
            && ! str_contains($value, '\\')
            && ! preg_match('/[\x00-\x20]/', $value);
    }

    public static function isSafeHttpsUrl(string $value): bool
    {
        if (filter_var($value, FILTER_VALIDATE_URL) === false) {
            return false;
        }

        $parts = parse_url($value);

        return is_array($parts)
            && strtolower($parts['scheme'] ?? '') === 'https'
            && ! isset($parts['user'])
            && ! isset($parts['pass']);
    }
}
