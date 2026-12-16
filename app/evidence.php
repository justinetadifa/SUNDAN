<?php
declare(strict_types=1);

// Demo only. Test images stay in MySQL, never in the public directory.
function sanitize_receipt_image(string $tmpPath, int $imageType, string $fallbackMime): array
{
    if (function_exists('finfo_open')) {
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $detected = $finfo ? finfo_file($finfo, $tmpPath) : false;
        if ($finfo) {
            finfo_close($finfo);
        }
        $expected = $imageType === IMAGETYPE_PNG ? 'image/png' : 'image/jpeg';
        check($detected === $expected, 'File content does not match a valid JPEG or PNG image.');
    }

    // Re-encode with GD when available to strip EXIF/GPS metadata and trailing bytes.
    if (function_exists('imagecreatefromjpeg') && function_exists('imagecreatefrompng')) {
        $img = $imageType === IMAGETYPE_PNG ? @imagecreatefrompng($tmpPath) : @imagecreatefromjpeg($tmpPath);
        check($img !== false, 'Could not decode image. Use a standard JPEG or PNG.');
        ob_start();
        if ($imageType === IMAGETYPE_PNG) {
            imagealphablending($img, false);
            imagesavealpha($img, true);
            $ok = imagepng($img, null, 6);
            $mime = 'image/png';
        } else {
            $ok = imagejpeg($img, null, 88);
            $mime = 'image/jpeg';
        }
        $bytes = ob_get_clean();
        imagedestroy($img);
        check($ok && is_string($bytes) && strlen($bytes) > 0 && strlen($bytes) <= 1048576,
            'Processed image exceeds the 1 MB limit. Try a smaller test image.');
        return [$mime, $bytes];
    }

    $bytes = file_get_contents($tmpPath);
    check(is_string($bytes) && strlen($bytes) > 0 && strlen($bytes) <= 1048576, 'Pick a JPEG or PNG up to 1 MB.');
    return [$fallbackMime, $bytes];
}

function submit_proof(int $uid): void
{
    global $db;
    cleanup_evidence();
    $stop = whole($_POST['stop_id'] ?? null);
    $submitterNote = field($_POST, 'submitter_note', 280, 0);
    $f = $_FILES['receipt'] ?? null;
    check(is_array($f) && ($f['error']??1)===UPLOAD_ERR_OK && is_uploaded_file($f['tmp_name']) &&
           $f['size']>0 && $f['size']<=1048576, 'Pick a JPEG or PNG up to 1 MB.');
    $info = @getimagesize($f['tmp_name']);
    check($info && in_array($info[2],[IMAGETYPE_JPEG,IMAGETYPE_PNG],true) && $info[0]>0 && $info[1]>0 && $info[0]*$info[1]<=12000000,
          'Use a JPEG or PNG with at most 12 megapixels.');
    [$mime, $bytes] = sanitize_receipt_image($f['tmp_name'], (int)$info[2], (string)$info['mime']);
    $sha256 = hash('sha256', $bytes);
    $byteSize = strlen($bytes);

    $db->beginTransaction();
    $owner=query_db('SELECT t.author_id,t.is_demo,s.price_status FROM stops s JOIN trips t ON s.trip_id=t.id WHERE s.id=? FOR UPDATE',[$stop])->fetch();
    check($owner && (int)$owner['author_id']===$uid && (int)$owner['is_demo']===0 && in_array($owner['price_status'],['reported','flagged'],true),
          'This expense cannot receive a submission.',403);
    query_db('INSERT INTO evidence(stop_id,previous_status,submitter_note,mime,byte_size,sha256,content,expires_at)
              VALUES(?,?,?,?,?,?,?,UTC_TIMESTAMP()+INTERVAL 7 DAY)',
        [$stop,$owner['price_status'],$submitterNote,$mime,$byteSize,$sha256,$bytes]);
    query_db("UPDATE stops SET price_status='pending' WHERE id=?",[$stop]);
    $db->commit();
}

function protected_image(int $uid): void
{
    $id = whole($_GET['stop_id']??null);
    $file = query_db('SELECT e.mime,e.content FROM evidence e JOIN stops s ON s.id=e.stop_id
        JOIN trips t ON t.id=s.trip_id WHERE e.stop_id=? AND t.author_id<>? AND e.expires_at>UTC_TIMESTAMP()',[$id,$uid])->fetch();
    check((bool)$file,'Image unavailable.',404);
    header("Content-Security-Policy: default-src 'none'; sandbox");
    header('Content-Type: '.$file['mime']);
    echo $file['content'];
    exit;
}

function decide(array $data, int $uid): void
{
    global $db;
    $id = whole($data['stop_id']??null);
    $outcome = $data['outcome']??null;
    check(in_array($outcome,['reviewed','flagged'],true),'Pick a review outcome.');
    $note = field($data, 'note', 280, 0);
    if ($outcome === 'flagged') {
        check(preg_match_all('/./us', $note) >= 4, 'Add a short note (at least 4 characters) explaining why this price is flagged.');
    }
    $db->beginTransaction();
    $row = query_db("SELECT s.id,s.amount_php,s.basis,s.capacity FROM evidence e JOIN stops s ON e.stop_id=s.id JOIN trips t ON s.trip_id=t.id
        WHERE s.id=? AND t.author_id<>? AND e.expires_at>UTC_TIMESTAMP() AND s.price_status='pending' FOR UPDATE",[$id,$uid])->fetch();
    check((bool)$row,'No eligible review for this stop.',409);
    query_db('INSERT INTO reviews(stop_id,reviewer_id,outcome,note,reviewed_amount_php,reviewed_basis,reviewed_capacity) VALUES(?,?,?,?,?,?,?)',
        [$id,$uid,$outcome,$note,$row['amount_php'],$row['basis'],$row['capacity']]);
    query_db('UPDATE stops SET price_status=? WHERE id=?',[$outcome,$id]);
    query_db('DELETE FROM evidence WHERE stop_id=?',[$id]);
    $db->commit();
}
