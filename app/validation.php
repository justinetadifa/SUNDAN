<?php
declare(strict_types=1);

class InputError extends RuntimeException {}

function check(bool $valid, string $message, int $status = 422): void
{
    if (!$valid) throw new InputError($message, $status);
}

function field(array $src, string $key, int $max, int $min = 1): string
{
    $value = $src[$key] ?? '';
    check(is_string($value), "Invalid field: $key.");
    $value = trim($value);
    $len = preg_match_all('/./us', $value);
    check($len !== false && $len >= $min && $len <= $max, "Please check {$key} ({$min}–{$max} characters).");
    return $value;
}

function whole($value, int $lo=1, int $hi=2147483647): int
{
    check((is_int($value) || is_string($value)) && filter_var($value, FILTER_VALIDATE_INT) !== false
        && (int)$value >= $lo && (int)$value <= $hi, "Enter a whole number between $lo and $hi.");
    return (int)$value;
}

function pesos($value, string $context = ''): string
{
    $prefix = $context !== '' ? "$context: " : '';
    check(!is_bool($value) && (is_int($value) || is_float($value) || is_string($value)),
        $prefix.'Use a valid peso amount with up to two decimals.');
    $raw = trim((string)$value);
    check(preg_match('/^\d{1,7}(?:\.(\d{1,2}))?$/D', $raw) === 1,
        $prefix.'Use a valid peso amount between 0 and 9,999,999.99 with up to two decimals.');
    $parts = explode('.', $raw, 2);
    $whole = ltrim($parts[0], '0');
    if ($whole === '') {
        $whole = '0';
    }
    $frac = isset($parts[1]) ? str_pad($parts[1], 2, '0') : '00';
    return "$whole.$frac";
}

function day_value($value): string
{
    check(is_string($value) && preg_match('/^20\d\d-\d\d-\d\d$/D', $value) === 1 &&
        checkdate((int)substr($value,5,2), (int)substr($value,8,2), (int)substr($value,0,4)), 'Choose a valid date.');
    return $value;
}

function existing_trip($value): int
{
    $id = whole($value);
    check((bool)query_db("SELECT id FROM trips WHERE id=?",[$id])->fetchColumn(), 'Trip unavailable.',404);
    return $id;
}
