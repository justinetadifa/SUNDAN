<?php
declare(strict_types=1);
// Automated PHP tests for budget parity, validation, receipt sanitization, and stop correction.
// Leaves database completely unchanged by rolling back or cleaning up synthetic test records.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

date_default_timezone_set('Asia/Manila');
require __DIR__.'/../app/database.php';
require __DIR__.'/../app/validation.php';
require __DIR__.'/../app/budget.php';
require __DIR__.'/../app/trips.php';
require __DIR__.'/../app/evidence.php';

$passed = 0;
function assert_eq($actual, $expected, string $label): void
{
    global $passed;
    if ($actual !== $expected) {
        fwrite(STDERR, "FAIL  $label\n  expected: ".var_export($expected, true)."\n  actual:   ".var_export($actual, true)."\n");
        exit(1);
    }
    echo "PASS  $label\n";
    $passed++;
}

function assert_throws(callable $fn, string $label): void
{
    global $passed;
    try {
        $fn();
    } catch (InputError $e) {
        echo "PASS  $label (rejected: {$e->getMessage()})\n";
        $passed++;
        return;
    }
    fwrite(STDERR, "FAIL  $label (expected InputError)\n");
    exit(1);
}

// 1. Validation tests
assert_eq(pesos('5000'), '5000.00', 'pesos normalizes integer string');
assert_eq(pesos(' 120.5 '), '120.50', 'pesos trims and pads one decimal');
assert_eq(pesos('0.07'), '0.07', 'pesos keeps centavos exact');
assert_eq(pesos('000.00'), '0.00', 'pesos normalizes leading zeros');
assert_throws(fn() => pesos('-10'), 'pesos rejects negative amount');
assert_throws(fn() => pesos('12.345'), 'pesos rejects 3 decimal places');
assert_throws(fn() => pesos('10000000'), 'pesos rejects amount >= 10M');
assert_throws(fn() => pesos('abc'), 'pesos rejects non-numeric string');

// 2. Server-side budget parity tests
$room = ['id' => 1, 'amount_php' => '5000.00', 'basis' => 'shared', 'capacity' => 2, 'price_status' => 'reported', 'category' => 'stay', 'title' => 'Room'];
$lunch = ['id' => 2, 'amount_php' => '120.25', 'basis' => 'each', 'capacity' => 1, 'price_status' => 'reported', 'category' => 'food', 'title' => 'Lunch'];
$withheld = ['id' => 3, 'amount_php' => null, 'basis' => 'shared', 'capacity' => 2, 'price_status' => 'flagged', 'category' => 'stay', 'title' => 'Withheld'];

assert_eq(cost_for_stop($room, 2), 500000, 'PHP budget: 5000 shared room for 2');
assert_eq(summarize_stops([$room], 2)['perPerson'], 250000, 'PHP budget: 2500 per person for 2');
$three = summarize_stops([$room, $lunch], 3);
assert_eq($three['group'], 1036075, 'PHP budget: 3 guests in 2 rooms + lunch group total');
assert_eq($three['perPerson'], 345359, 'PHP budget: 3 guests per-person ceiling');
assert_eq(format_pesos($three['perPerson']), '₱3,453.59', 'PHP budget: peso formatting');

$bd = breakdown_by_category([$room, $lunch, $withheld], 3, [], ['3' => '6000']);
assert_eq(count($bd['categories']), 2, 'PHP breakdown groups into stay and food');
assert_eq(
    array_sum(array_column($bd['categories'], 'group')),
    $bd['summary']['group'],
    'PHP breakdown category groups sum exactly to overall group total'
);

// 3. Receipt image sanitizer test (GD re-encode strips trailing metadata)
if (function_exists('imagecreatetruecolor')) {
    $tmp = tempnam(sys_get_temp_dir(), 'sundan_img_');
    $im = imagecreatetruecolor(24, 24);
    $c = imagecolorallocate($im, 0, 109, 104);
    imagefilledrectangle($im, 0, 0, 23, 23, $c);
    imagepng($im, $tmp);
    imagedestroy($im);
    file_put_contents($tmp, 'TRAILING_METADATA_MARKER', FILE_APPEND);
    [$mime, $clean] = sanitize_receipt_image($tmp, IMAGETYPE_PNG, 'image/png');
    @unlink($tmp);
    assert_eq($mime, 'image/png', 'sanitize_receipt_image preserves PNG MIME');
    assert_eq(str_contains($clean, 'TRAILING_METADATA_MARKER'), false, 'sanitize_receipt_image strips trailing payload/metadata');
}

// 4. Transactional DB integration tests (create isolated test users/trip, assert workflow, delete cleanly)
$db = connect_db();
$suffix = bin2hex(random_bytes(4));
$authorHandle = 'tst_a_' . $suffix;
$reviewerHandle = 'tst_r_' . $suffix;
$authorId = 0;
$reviewerId = 0;
$tripId = 0;

try {
    query_db('INSERT INTO users(handle, password_hash, role) VALUES (?, ?, ?)', [$authorHandle, password_hash('password123', PASSWORD_DEFAULT), 'traveler']);
    $authorId = (int)$db->lastInsertId();
    query_db('INSERT INTO users(handle, password_hash, role) VALUES (?, ?, ?)', [$reviewerHandle, password_hash('password123', PASSWORD_DEFAULT), 'reviewer']);
    $reviewerId = (int)$db->lastInsertId();

    // Shared capacity = 1 must be rejected on publish
    assert_throws(fn() => publish_trip([
        'declared' => true,
        'title' => 'Bad shared cap',
        'story' => 'Testing capacity check',
        'cover' => 'sky',
        'started_on' => '2026-01-10',
        'travelers' => 2,
        'stops' => [[
            'place_id' => 2, 'day_no' => 1, 'title' => 'Room', 'note' => '', 'amount_php' => '5000', 'basis' => 'shared', 'capacity' => 1,
        ]],
    ], $authorId), 'publish_trip rejects shared capacity < 2');

    // Valid publish
    $tripId = publish_trip([
        'declared' => true,
        'title' => 'Automated Check Trip',
        'story' => 'Verifying expense audit trail.',
        'cover' => 'surf',
        'started_on' => '2026-01-10',
        'travelers' => 2,
        'stops' => [[
            'place_id' => 2, 'day_no' => 1, 'title' => 'Surf resort room', 'note' => '1 night', 'amount_php' => '5000', 'basis' => 'shared', 'capacity' => 2,
        ]],
    ], $authorId);
    $stopId = (int)query_db('SELECT id FROM stops WHERE trip_id = ?', [$tripId])->fetchColumn();
    assert_eq($stopId > 0, true, 'publish_trip creates stop');

    // Simulate evidence + reviewer approval -> reviewed
    query_db(
        "INSERT INTO evidence(stop_id, previous_status, submitter_note, mime, byte_size, sha256, content, expires_at)
         VALUES (?, 'reported', 'Front desk receipt', 'image/png', 4, ?, 'TEST', UTC_TIMESTAMP() + INTERVAL 7 DAY)",
        [$stopId, hash('sha256', 'TEST')]
    );
    query_db("UPDATE stops SET price_status = 'pending' WHERE id = ?", [$stopId]);
    decide(['stop_id' => $stopId, 'outcome' => 'reviewed', 'note' => 'Matched bill'], $reviewerId);
    $afterReview = query_db('SELECT price_status FROM stops WHERE id = ?', [$stopId])->fetchColumn();
    assert_eq($afterReview, 'reviewed', 'decide marks stop reviewed and logs snapshot');
    $revRow = query_db('SELECT note, reviewed_amount_php, reviewed_basis, reviewed_capacity FROM reviews WHERE stop_id = ?', [$stopId])->fetch();
    assert_eq($revRow['note'], 'Matched bill', 'review note persisted');
    assert_eq($revRow['reviewed_amount_php'], '5000.00', 'review amount snapshot persisted');

    // Author corrects price -> invalidates reviewed back to reported, preserves review history, logs revision
    correct_stop([
        'stop_id' => $stopId,
        'amount_php' => '4800',
        'basis' => 'shared',
        'capacity' => 2,
        'note' => '1 night (corrected)',
        'reason' => 'Included early bird discount',
    ], $authorId);
    $afterCorrect = query_db('SELECT amount_php, price_status FROM stops WHERE id = ?', [$stopId])->fetch();
    assert_eq($afterCorrect['amount_php'], '4800.00', 'correct_stop updates amount');
    assert_eq($afterCorrect['price_status'], 'reported', 'correct_stop invalidates prior reviewed status');
    assert_eq((int)query_db('SELECT COUNT(*) FROM reviews WHERE stop_id = ?', [$stopId])->fetchColumn(), 1, 'prior review history preserved');
    assert_eq((int)query_db('SELECT COUNT(*) FROM stop_revisions WHERE stop_id = ?', [$stopId])->fetchColumn(), 1, 'stop_revisions logged');

    // Flagging without a reason note must be rejected
    query_db(
        "INSERT INTO evidence(stop_id, previous_status, submitter_note, mime, byte_size, sha256, content, expires_at)
         VALUES (?, 'reported', '', 'image/png', 4, ?, 'TEST', UTC_TIMESTAMP() + INTERVAL 7 DAY)",
        [$stopId, hash('sha256', 'TEST')]
    );
    query_db("UPDATE stops SET price_status = 'pending' WHERE id = ?", [$stopId]);
    assert_throws(fn() => decide(['stop_id' => $stopId, 'outcome' => 'flagged', 'note' => ''], $reviewerId), 'decide requires note when flagging');
    decide(['stop_id' => $stopId, 'outcome' => 'flagged', 'note' => 'Receipt showed 4200 instead of 4800'], $reviewerId);
    assert_eq(query_db('SELECT price_status FROM stops WHERE id = ?', [$stopId])->fetchColumn(), 'flagged', 'decide flags stop with reason');

    // Correcting a flagged stop keeps it flagged (cannot bypass flag by editing)
    correct_stop([
        'stop_id' => $stopId,
        'amount_php' => '4200',
        'basis' => 'shared',
        'capacity' => 2,
        'note' => 'Matched bill',
        'reason' => 'Fixed typo',
    ], $authorId);
    assert_eq(query_db('SELECT price_status FROM stops WHERE id = ?', [$stopId])->fetchColumn(), 'flagged', 'correct_stop keeps flagged stop withheld until re-reviewed');

    // Verify load_state hides flagged amount publicly but returns review metadata and osm_ref
    $_SESSION['csrf'] = 'test_token';
    $guestState = load_state(null);
    $foundTrip = null;
    foreach ($guestState['trips'] as $tr) {
        if ((int)$tr['id'] === $tripId) {
            $foundTrip = $tr;
            break;
        }
    }
    assert_eq($foundTrip !== null, true, 'load_state returns published trip');
    assert_eq($foundTrip['stops'][0]['amount_php'], null, 'load_state withholds flagged amount publicly');
    assert_eq($foundTrip['stops'][0]['last_review_note'], 'Receipt showed 4200 instead of 4800', 'load_state includes latest review note');
    assert_eq($foundTrip['stops'][0]['revision_count'], 2, 'load_state includes revision count');
    assert_eq(array_key_exists('osm_ref', $guestState['places'][0]), true, 'load_state includes place osm_ref');
} finally {
    if ($tripId > 0) {
        query_db('DELETE FROM trips WHERE id = ?', [$tripId]);
    }
    if ($authorId > 0) {
        query_db('DELETE FROM users WHERE id = ?', [$authorId]);
    }
    if ($reviewerId > 0) {
        query_db('DELETE FROM users WHERE id = ?', [$reviewerId]);
    }
}

echo "All $passed PHP backend tests passed.\n";
