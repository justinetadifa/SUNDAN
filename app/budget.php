<?php
declare(strict_types=1);

/**
 * Pure server-side integer-centavo budget calculations mirroring public/assets/js/budget.js.
 * Shared unit costs buy whole units (ceil(travelers / capacity)).
 * Private group quotes replace the entire group's total for that stop.
 */

const SUNDAN_CATEGORY_ORDER = ['stay', 'food', 'ride', 'surf', 'beach'];

function php_to_centavos($value): ?int
{
    if ($value === null || is_bool($value)) {
        return null;
    }
    $raw = trim((string)$value);
    if ($raw === '' || preg_match('/^\d{1,7}(?:\.(\d{1,2}))?$/D', $raw, $m) !== 1) {
        return null;
    }
    $parts = explode('.', $raw, 2);
    $whole = (int)$parts[0];
    $frac = isset($parts[1]) ? (int)str_pad($parts[1], 2, '0') : 0;
    return ($whole * 100) + $frac;
}

function cost_for_stop(array $stop, int $travelers, array $quotes = []): ?int
{
    $pax = max(1, $travelers);
    $id = (string)($stop['id'] ?? '');
    if ($id !== '' && array_key_exists($id, $quotes) && trim((string)$quotes[$id]) !== '') {
        return php_to_centavos($quotes[$id]);
    }
    if (($stop['price_status'] ?? '') === 'flagged' || !isset($stop['amount_php']) || $stop['amount_php'] === null) {
        return null;
    }
    $base = php_to_centavos($stop['amount_php']);
    if ($base === null) {
        return null;
    }
    $basis = $stop['basis'] ?? 'each';
    $capacity = max(1, (int)($stop['capacity'] ?? 1));
    $units = $basis === 'shared' ? (int)ceil($pax / $capacity) : $pax;
    return $base * $units;
}

function summarize_stops(array $stops, int $travelers, array $excluded = [], array $quotes = []): array
{
    $pax = max(1, $travelers);
    $skip = array_flip(array_map('intval', $excluded));
    $result = ['group' => 0, 'perPerson' => 0, 'missing' => 0, 'count' => 0, 'quoted' => 0];

    foreach ($stops as $stop) {
        $id = (int)($stop['id'] ?? 0);
        if (isset($skip[$id])) {
            continue;
        }
        $result['count']++;
        $quoteRaw = $quotes[(string)$id] ?? ($quotes[$id] ?? null);
        $hasQuote = $quoteRaw !== null && trim((string)$quoteRaw) !== '' && php_to_centavos($quoteRaw) !== null;
        $value = cost_for_stop($stop, $pax, $quotes);
        if ($value === null) {
            $result['missing']++;
        } else {
            $result['group'] += $value;
        }
        if ($hasQuote) {
            $result['quoted']++;
        }
    }

    $result['perPerson'] = (int)ceil($result['group'] / $pax);
    return $result;
}

function breakdown_by_category(array $stops, int $travelers, array $excluded = [], array $quotes = []): array
{
    $pax = max(1, $travelers);
    $skip = array_flip(array_map('intval', $excluded));
    $buckets = [];

    foreach ($stops as $stop) {
        $id = (int)($stop['id'] ?? 0);
        if (isset($skip[$id])) {
            continue;
        }
        $cat = (string)($stop['category'] ?? ($stop['place']['category'] ?? 'other'));
        if (!isset($buckets[$cat])) {
            $buckets[$cat] = ['key' => $cat, 'group' => 0, 'perPerson' => 0, 'count' => 0, 'quoted' => 0, 'missing' => 0, 'items' => []];
        }
        $quoteRaw = $quotes[(string)$id] ?? ($quotes[$id] ?? null);
        $hasQuote = $quoteRaw !== null && trim((string)$quoteRaw) !== '' && php_to_centavos($quoteRaw) !== null;
        $value = cost_for_stop($stop, $pax, $quotes);
        $capacity = max(1, (int)($stop['capacity'] ?? 1));
        $units = ($stop['basis'] ?? 'each') === 'shared' ? (int)ceil($pax / $capacity) : $pax;

        $buckets[$cat]['count']++;
        if ($value === null) {
            $buckets[$cat]['missing']++;
        } else {
            $buckets[$cat]['group'] += $value;
        }
        if ($hasQuote) {
            $buckets[$cat]['quoted']++;
        }
        $buckets[$cat]['items'][] = [
            'stop_id' => $id,
            'title' => (string)($stop['title'] ?? ''),
            'cost' => $value,
            'quoted' => $hasQuote,
            'missing' => $value === null,
            'units' => $units,
        ];
    }

    $ordered = [];
    foreach (SUNDAN_CATEGORY_ORDER as $key) {
        if (isset($buckets[$key])) {
            $buckets[$key]['perPerson'] = (int)ceil($buckets[$key]['group'] / $pax);
            $ordered[] = $buckets[$key];
            unset($buckets[$key]);
        }
    }
    foreach ($buckets as $bucket) {
        $bucket['perPerson'] = (int)ceil($bucket['group'] / $pax);
        $ordered[] = $bucket;
    }

    return [
        'summary' => summarize_stops($stops, $pax, $excluded, $quotes),
        'categories' => $ordered,
    ];
}

function format_pesos(?int $cents): string
{
    if ($cents === null) {
        return 'Price pending';
    }
    $decimals = ($cents % 100) !== 0 ? 2 : 0;
    return '₱'.number_format($cents / 100, $decimals, '.', ',');
}
