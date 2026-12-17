<?php
declare(strict_types=1);
// Diagnostic only. This checks an imported installation without writing any data.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__.'/../app/database.php';

function verify(bool $ok, string $message): void
{
    if (!$ok) throw new RuntimeException($message);
    echo "PASS  ", $message, PHP_EOL;
}

try {
    verify(version_compare(PHP_VERSION, '8.0', '>='), 'PHP '.PHP_VERSION.' (8.0+ compatible, 8.1+ recommended)');
    verify(extension_loaded('pdo_mysql') && extension_loaded('mysqlnd'), 'PHP has pdo_mysql and mysqlnd');
    verify(extension_loaded('session'), 'PHP sessions enabled');
    $save = session_save_path();
    if ($save !== '') {
        $dir = explode(';', $save);
        verify(is_dir(end($dir)) && is_writable(end($dir)), 'Session directory exists and is writable by CLI PHP');
    }
    $db = connect_db();
    echo 'Database server ', $db->getAttribute(PDO::ATTR_SERVER_VERSION), PHP_EOL;
    foreach (['users','places','trips','stops','plans','bookmarks','evidence','reviews','stop_revisions','schema_migrations'] as $table) {
        $db->query("SELECT 1 FROM $table LIMIT 1");
    }
    verify(true, 'All ten tables are readable');
    $applied = $db->query('SELECT version FROM schema_migrations ORDER BY version')->fetchAll(PDO::FETCH_COLUMN);
    $expected = array_map(fn($f) => basename($f, '.sql'), glob(__DIR__.'/../database/migrations/*.sql') ?: []);
    sort($expected, SORT_STRING);
    verify(!array_diff($expected, $applied), 'All '.count($expected).' SQL migrations are applied');
    $count = fn(string $sql): int => (int)$db->query($sql)->fetchColumn();
    verify($count("SELECT COUNT(*) FROM trips WHERE is_demo=1") === 5, 'Five example trips');
    verify($count("SELECT COUNT(*) FROM places") >= 15, 'At least 15 pilot pins');
    verify($count("SELECT COUNT(*) FROM trips t LEFT JOIN stops s ON t.id=s.trip_id WHERE s.id IS NULL") === 0, 'Every trip has stops');
    verify($count("SELECT COUNT(*) FROM stops s LEFT JOIN evidence e ON e.stop_id=s.id
        WHERE (s.price_status='pending') <> (e.stop_id IS NOT NULL)") === 0, 'Review queue is consistent');
    $assets = __DIR__.'/../public/assets/';
    foreach (['images/sky.jpg','images/tide.jpg','images/dusk.jpg','images/surf.jpg','images/amber.jpg',
              'images/characters.png','images/avatar-tino.webp','images/avatar-maya.webp',
              'vendor/maplibre-gl.css','vendor/maplibre-gl.js','vendor/inter.woff2','vendor/dm-sans.woff2',
              'map-engine/map-data.js','map-engine/city-buildings.js','map-engine/landmarks.js',
              'map-engine/sanjuan-landmarks.js','map-engine/living-city.js'] as $file) {
        if (!is_readable($assets.$file)) throw new RuntimeException('Missing '.$file);
    }
    verify(true,'Images, 3D coastal map engine, landmarks and font are present');
    $geo = json_decode(file_get_contents($assets.'map/urbiztondo.geojson'), true, 512, JSON_THROW_ON_ERROR);
    $buildings = array_filter($geo['features'], fn($f)=>$f['properties']['kind']==='building');
    verify(count($buildings)>0, count($buildings).' building outlines');
    echo "SUNDAN is ready for a browser test.", PHP_EOL;
} catch (Throwable $e) {
    fwrite(STDERR, "CHECK  ".$e->getMessage().PHP_EOL);
    exit(1);
}
