<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__.'/../app/database.php';
$db = connect_db();
cleanup_evidence();
echo "Expired demo receipts purged.\n";
