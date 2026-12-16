<?php
declare(strict_types=1);

function connect_db(): PDO
{
    $cfg = [
        'host' => getenv('SUNDAN_DB_HOST') ?: '127.0.0.1',
        'port' => getenv('SUNDAN_DB_PORT') ?: 3306,
        'database' => getenv('SUNDAN_DB_NAME') ?: 'sundan',
        'user' => getenv('SUNDAN_DB_USER') ?: 'root',
        'password' => getenv('SUNDAN_DB_PASSWORD') !== false ? getenv('SUNDAN_DB_PASSWORD') : '',
    ];
    if (is_file(__DIR__.'/config.local.php')) {
        $cfg = array_replace($cfg, require __DIR__.'/config.local.php');
    }
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['host'], $cfg['port'], $cfg['database']);
    $pdo = new PDO($dsn, $cfg['user'], $cfg['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}

function query_db(string $sql, array $args = []): PDOStatement
{
    global $db;
    $st = $db->prepare($sql);
    $st->execute($args);
    return $st;
}

function cleanup_evidence(): void
{
    global $db;
    // Fast indexed read avoids opening a write transaction on every normal state load.
    $expired = query_db("SELECT 1 FROM evidence WHERE expires_at <= UTC_TIMESTAMP() LIMIT 1")->fetchColumn();
    if (!$expired) {
        return;
    }
    // Use one cutoff so an expiring submission cannot skip the status reset.
    $cutoff = query_db("SELECT UTC_TIMESTAMP()")->fetchColumn();
    $db->beginTransaction();
    query_db("UPDATE stops s JOIN evidence e ON e.stop_id=s.id
              SET s.price_status=e.previous_status WHERE e.expires_at<=? AND s.price_status='pending'", [$cutoff]);
    query_db("DELETE FROM evidence WHERE expires_at<=?", [$cutoff]);
    $db->commit();
}
