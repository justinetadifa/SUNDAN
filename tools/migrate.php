<?php
declare(strict_types=1);
// CLI migration runner. Applies pending SQL migrations in database/migrations/ in order.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__.'/../app/database.php';

function split_sql_statements(string $sql): array
{
    $lines = preg_split('/\R/', $sql) ?: [];
    $clean = [];
    foreach ($lines as $line) {
        if (preg_match('/^\s*--/', $line) === 1) {
            continue;
        }
        $clean[] = $line;
    }
    $body = implode("\n", $clean);
    $parts = preg_split('/;\s*(?:\R|$)/', $body) ?: [];
    $statements = [];
    foreach ($parts as $part) {
        $stmt = trim($part);
        if ($stmt !== '') {
            $statements[] = $stmt;
        }
    }
    return $statements;
}

try {
    $db = connect_db();
    $db->exec(
        'CREATE TABLE IF NOT EXISTS schema_migrations (
            version VARCHAR(64) PRIMARY KEY,
            applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB'
    );

    $applied = array_flip(
        $db->query('SELECT version FROM schema_migrations')->fetchAll(PDO::FETCH_COLUMN)
    );

    $files = glob(__DIR__.'/../database/migrations/*.sql') ?: [];
    sort($files, SORT_STRING);

    if (!$files) {
        echo "No migration files found.\n";
        exit(0);
    }

    $ran = 0;
    foreach ($files as $file) {
        $version = basename($file, '.sql');
        if (isset($applied[$version])) {
            echo "SKIP  $version (already applied)\n";
            continue;
        }
        $sql = file_get_contents($file);
        if ($sql === false) {
            throw new RuntimeException("Could not read $file");
        }
        foreach (split_sql_statements($sql) as $stmt) {
            $db->exec($stmt);
        }
        query_db('INSERT IGNORE INTO schema_migrations (version) VALUES (?)', [$version]);
        echo "APPLY $version\n";
        $ran++;
    }

    echo $ran === 0 ? "Database schema is up to date.\n" : "Applied $ran migration(s).\n";
} catch (Throwable $e) {
    fwrite(STDERR, "MIGRATE ERROR: ".$e->getMessage().PHP_EOL);
    exit(1);
}
