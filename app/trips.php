<?php
declare(strict_types=1);

function load_state(?array $user): array
{
    $places = query_db("SELECT id,name,category,longitude,latitude,osm_ref FROM places ORDER BY name")->fetchAll();
    $trips = query_db("SELECT t.id,t.author_id,t.title,t.story,t.cover,t.started_on,t.travelers,t.is_demo,u.handle
        FROM trips t JOIN users u ON u.id=t.author_id ORDER BY t.is_demo DESC,
        CASE WHEN t.is_demo=1 THEN t.id END, t.id DESC")->fetchAll();

    $latestReviews = [];
    foreach (query_db("SELECT r.stop_id, r.outcome, r.note, r.reviewed_at
        FROM reviews r
        JOIN (SELECT stop_id, MAX(id) AS max_id FROM reviews GROUP BY stop_id) latest ON latest.max_id = r.id") as $rev) {
        $latestReviews[(int)$rev['stop_id']] = $rev;
    }

    $revCounts = [];
    foreach (query_db("SELECT stop_id, COUNT(*) AS cnt FROM stop_revisions GROUP BY stop_id") as $rc) {
        $revCounts[(int)$rc['stop_id']] = (int)$rc['cnt'];
    }

    $grouped = [];
    // A second submission does not make a disputed amount public again.
    $uid = (int)($user['id'] ?? 0);
    $reviewerId = ($user['role'] ?? '') === 'reviewer' ? $uid : 0;
    foreach(query_db("SELECT s.id,s.trip_id,s.place_id,s.position,s.day_no,s.title,s.note,
        CASE WHEN s.price_status='flagged' OR e.previous_status='flagged' THEN NULL
             ELSE s.amount_php END AS amount_php,
        CASE WHEN ? > 0 AND t.author_id = ? THEN s.amount_php
             ELSE NULL END AS author_amount,
        CASE WHEN ? > 0 AND t.author_id <> ? AND s.price_status='pending' THEN s.amount_php
             ELSE NULL END AS review_amount,
        CASE WHEN ? > 0 AND t.author_id <> ? AND s.price_status='pending' THEN e.submitter_note
             ELSE NULL END AS submitter_note,
        CASE WHEN ? > 0 AND t.author_id <> ? AND s.price_status='pending' THEN e.expires_at
             ELSE NULL END AS evidence_expires_at,
        s.basis,s.capacity,s.price_status
        FROM stops s JOIN trips t ON t.id=s.trip_id LEFT JOIN evidence e ON e.stop_id=s.id
        ORDER BY s.trip_id,s.position", [$uid,$uid,$reviewerId,$reviewerId,$reviewerId,$reviewerId,$reviewerId,$reviewerId]) as $row) {
        $sid = (int)$row['id'];
        $rev = $latestReviews[$sid] ?? null;
        $row['last_review_outcome'] = $rev ? $rev['outcome'] : null;
        $row['last_review_note'] = $rev ? $rev['note'] : null;
        $row['last_reviewed_at'] = $rev ? $rev['reviewed_at'] : null;
        $row['revision_count'] = $revCounts[$sid] ?? 0;
        $grouped[$row['trip_id']][] = $row;
    }
    foreach ($trips as &$trip) $trip['stops'] = $grouped[$trip['id']] ?? [];
    unset($trip);
    $bookmarks = $plans = [];
    if ($user) {
        $bookmarks = array_map('intval', query_db('SELECT trip_id FROM bookmarks WHERE user_id=?',[$user['id']])->fetchAll(PDO::FETCH_COLUMN));
        $plans = query_db("SELECT trip_id,starts_on,travelers,budget_php,excluded_ids,group_quotes
                          FROM plans WHERE user_id=? ORDER BY updated_at DESC",[$user['id']])->fetchAll();
        foreach ($plans as &$plan) {
            $decodedExcluded = json_decode((string)$plan['excluded_ids'], true);
            $decodedQuotes = json_decode((string)$plan['group_quotes'], true);
            $plan['excluded_ids'] = is_array($decodedExcluded) ? array_values(array_map('intval', $decodedExcluded)) : [];
            $plan['group_quotes'] = is_array($decodedQuotes) ? (object)$decodedQuotes : (object)[];
        }
        unset($plan);
    }
    return compact('user','places','trips','bookmarks','plans') + ['token'=>$_SESSION['csrf']];
}

function publish_trip(array $data, int $uid): int
{
    global $db;
    check(($data['declared'] ?? false) === true, 'Confirm the accuracy of your report.');
    $title = field($data,'title',72);
    $story = field($data,'story',700);
    $cover = field($data,'cover',12);
    check(in_array($cover,['sky','surf','amber','dusk','tide'],true), 'Choose a cover.');
    $date = day_value($data['started_on'] ?? null);
    $people = whole($data['travelers'] ?? null,1,20);
    $stops = $data['stops'] ?? [];
    check(is_array($stops) && count($stops)>=1 && count($stops)<=25,'Include 1 to 25 stops.');
    $validPlaces = array_map('intval', query_db('SELECT id FROM places')->fetchAll(PDO::FETCH_COLUMN));

    // Validate all stops and dates before opening a transaction so failed posts do not consume IDs.
    $preparedStops = [];
    $lastDay = 0;
    foreach (array_values($stops) as $i => $stop) {
        $label = 'Stop '.($i + 1);
        check(is_array($stop), "$label: Check the stop details.");
        $place = whole($stop['place_id'] ?? null);
        check(in_array($place, $validPlaces, true), "$label: Choose a place on the map.");
        $day = whole($stop['day_no'] ?? null, 1, 14);
        check($day >= $lastDay && $day <= $lastDay + 1,
            "$label: Start on day 1 and add stops in day order without skipping a day.");
        $lastDay = $day;
        $basis = $stop['basis'] ?? '';
        check(in_array($basis, ['each', 'shared'], true), "$label: Choose how the cost is split.");
        $cap = $basis === 'each' ? 1 : whole($stop['capacity'] ?? null, 2, 20);
        $preparedStops[] = [
            $place,
            $i + 1,
            $day,
            field($stop, 'title', 72),
            field($stop, 'note', 280, 0),
            pesos($stop['amount_php'] ?? null, $label),
            $basis,
            $cap,
        ];
    }

    $last = (new DateTimeImmutable($date))->modify('+'.($lastDay - 1).' days');
    check($last <= new DateTimeImmutable('today'), 'Only publish a trip that has ended.');

    $db->beginTransaction();
    query_db('INSERT INTO trips(author_id,title,story,cover,started_on,travelers,declared_at) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP())',
       [$uid,$title,$story,$cover,$date,$people]);
    $id = (int)$db->lastInsertId();
    foreach ($preparedStops as $row) {
        query_db('INSERT INTO stops(trip_id,place_id,position,day_no,title,note,amount_php,basis,capacity)
            VALUES(?,?,?,?,?,?,?,?,?)', array_merge([$id], $row));
    }
    $db->commit();
    return $id;
}

function correct_stop(array $data, int $uid): void
{
    global $db;
    $stopId = whole($data['stop_id'] ?? null);
    $amount = pesos($data['amount_php'] ?? null, 'Amount');
    $basis = $data['basis'] ?? '';
    check(in_array($basis, ['each', 'shared'], true), 'Choose how the cost is split.');
    $capacity = $basis === 'each' ? 1 : whole($data['capacity'] ?? null, 2, 20);
    $note = field($data, 'note', 280, 0);
    $reason = field($data, 'reason', 280, 0);

    $db->beginTransaction();
    $current = query_db(
        'SELECT s.id, s.amount_php, s.basis, s.capacity, s.note, s.price_status, t.author_id, t.is_demo, e.previous_status
         FROM stops s
         JOIN trips t ON t.id = s.trip_id
         LEFT JOIN evidence e ON e.stop_id = s.id
         WHERE s.id = ? FOR UPDATE',
        [$stopId]
    )->fetch();
    check($current && (int)$current['author_id'] === $uid && (int)$current['is_demo'] === 0,
        'Only the trip author can update this expense.', 403);

    $prevAmount = pesos($current['amount_php']);
    $termsChanged = $prevAmount !== $amount
        || $current['basis'] !== $basis
        || (int)$current['capacity'] !== $capacity;
    $noteChanged = (string)$current['note'] !== $note;
    check($termsChanged || $noteChanged, 'No changes to save.');

    $nextStatus = (string)$current['price_status'];
    if ($termsChanged) {
        if ($nextStatus === 'reviewed') {
            // Invalidate prior review badge when price or sharing basis changes; keep review history intact.
            $nextStatus = 'reported';
        } elseif ($nextStatus === 'pending') {
            $nextStatus = $current['previous_status'] === 'flagged' ? 'flagged' : 'reported';
            query_db('DELETE FROM evidence WHERE stop_id = ?', [$stopId]);
        }
    }

    query_db(
        'INSERT INTO stop_revisions
         (stop_id, editor_id, previous_amount_php, new_amount_php, previous_basis, new_basis,
          previous_capacity, new_capacity, previous_status, reason)
         VALUES (?,?,?,?,?,?,?,?,?,?)',
        [
            $stopId,
            $uid,
            $prevAmount,
            $amount,
            $current['basis'],
            $basis,
            (int)$current['capacity'],
            $capacity,
            $current['price_status'],
            $reason,
        ]
    );
    query_db(
        'UPDATE stops SET amount_php = ?, basis = ?, capacity = ?, note = ?, price_status = ? WHERE id = ?',
        [$amount, $basis, $capacity, $note, $nextStatus, $stopId]
    );
    $db->commit();
}

function save_plan(array $data, int $uid, int $trip): void
{
    $ids = array_map('intval', query_db('SELECT id FROM stops WHERE trip_id=?',[$trip])->fetchAll(PDO::FETCH_COLUMN));
    $skip = $data['excluded_ids'] ?? [];
    $quotes = $data['group_quotes'] ?? [];
    check(is_array($skip) && is_array($quotes),'Invalid plan.');
    $skip = array_unique(array_map(fn($v)=>whole($v),$skip));
    check(!array_diff($skip,$ids) && count($skip)<count($ids),'Include at least one valid stop.');
    $normalizedQuotes = [];
    foreach ($quotes as $key=>$v) {
        $stopId = whole($key);
        check(in_array($stopId,$ids,true),'Unknown stop.');
        $normalizedQuotes[(string)$stopId] = pesos($v, 'Private quote');
    }
    $date = empty($data['starts_on']) ? null : day_value($data['starts_on']);
    $params = [$date,whole($data['travelers'] ?? null,1,20),pesos($data['budget_php'] ?? null, 'Target budget'),
               json_encode(array_values($skip)),json_encode((object)$normalizedQuotes)];
    query_db("INSERT INTO plans (user_id,trip_id,starts_on,travelers,budget_php,excluded_ids,group_quotes)
              VALUES(?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE starts_on=?,travelers=?,budget_php=?,excluded_ids=?,group_quotes=?",
              array_merge([$uid,$trip],$params,$params));
}
