<?php
declare(strict_types=1);

ini_set('display_errors', '0');
date_default_timezone_set('Asia/Manila');
require __DIR__.'/../app/database.php';
require __DIR__.'/../app/validation.php';
require __DIR__.'/../app/budget.php';
require __DIR__.'/../app/trips.php';
require __DIR__.'/../app/evidence.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');

function respond(array $body, int $code=200): void
{
    http_response_code($code);
    echo json_encode($body,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    session_name('sundan_session');
    $started = session_start(['use_strict_mode'=>1,'cookie_httponly'=>1,'cookie_samesite'=>'Lax',
       'cookie_secure'=>!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off',
       'cookie_path'=>rtrim(str_replace('\\','/',dirname($_SERVER['SCRIPT_NAME'])),'/').'/']);
    check($started, 'PHP cannot start a session. Check session.save_path and its folder permissions.', 500);
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
    $db = connect_db();
    $uid = $_SESSION['uid'] ?? 0;
    $user = $uid ? query_db('SELECT id,handle,role FROM users WHERE id=?',[$uid])->fetch() : null;
    if (!$user) { $uid=0; $user=null; }
    $action = $_GET['action'] ?? 'state';
    if ($action==='state') {
        cleanup_evidence();
        respond(load_state($user));
    }
    if ($action==='image') {
        check(($user['role']??'')==='reviewer','Reviewer account required.',403);
        protected_image($uid);
    }
    check($_SERVER['REQUEST_METHOD']==='POST','Use POST.',405);
    check(hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''),'Refresh to continue. Your session expired.',403);
    if ($action==='proof') {
        check($uid>0,'Sign in to attach a receipt.',401);
        submit_proof($uid);
        respond(['ok'=>true]);
    }
    check((int)($_SERVER['CONTENT_LENGTH']??0) < 80000, 'Request too large.',413);
    $data = json_decode(file_get_contents('php://input'),true);
    check(is_array($data),'Expected a JSON object.',400);

    if (in_array($action,['signup','login'],true)) {
        $handle = field($data,'handle',24,3);
        $pw = $data['password'] ?? null;
        check(is_string($pw) && strlen($pw)>=8 && strlen($pw)<=72 && !str_contains($pw,"\0"), 'Use a password of 8–72 bytes.');
        check(preg_match('/^[a-z0-9_]+$/iD',$handle)===1, 'Use letters, numbers and underscores for your handle.');
        if ($action==='signup') {
            try {
                query_db('INSERT INTO users(handle,password_hash) VALUES(?,?)',[$handle,password_hash($pw,PASSWORD_DEFAULT)]);
            } catch (PDOException $error) {
                if (($error->errorInfo[1]??0)===1062) throw new InputError('That handle is taken.',409);
                throw $error;
            }
            $uid=(int)$db->lastInsertId();
        } else {
            $u=query_db("SELECT id,password_hash FROM users WHERE handle=? AND role<>'sample'",[$handle])->fetch();
            check($u && password_verify($pw,$u['password_hash']), 'Incorrect handle or password.',401);
            $uid=$u['id'];
        }
        session_regenerate_id(true);
        $_SESSION=['uid'=>$uid,'csrf'=>bin2hex(random_bytes(32))];
        respond(['ok'=>true]);
    }
    check($uid>0,'Please sign in again.',401);
    switch ($action) {
        case 'logout':
            $_SESSION=[];
            session_destroy();
            break;
        case 'bookmark':
            $id=existing_trip($data['trip_id']??null);
            if (($data['saved']??false)===true) {
                query_db('INSERT INTO bookmarks(user_id,trip_id) VALUES(?,?) ON DUPLICATE KEY UPDATE trip_id=?',[$uid,$id,$id]);
            } else {
                query_db('DELETE FROM bookmarks WHERE user_id=? AND trip_id=?',[$uid,$id]);
            }
            break;
        case 'publish':
            respond(['id'=>publish_trip($data,$uid)],201);
            break;
        case 'correctStop':
            correct_stop($data,$uid);
            break;
        case 'plan':
            save_plan($data,$uid,existing_trip($data['trip_id']??null));
            break;
        case 'removePlan':
            query_db('DELETE FROM plans WHERE user_id=? AND trip_id=?',[$uid,whole($data['trip_id']??null)]);
            break;
        case 'review':
            check($user['role']==='reviewer','Reviewer account required.',403);
            decide($data,$uid);
            break;
        default:
            throw new InputError('Unknown action.',404);
    }
    respond(['ok'=>true]);
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    if ($e instanceof InputError) respond(['error'=>$e->getMessage()],$e->getCode());
    error_log('SUNDAN API: '.$e->getMessage());
    respond(['error'=>'Check MySQL, import database/sundan.sql and verify app/config.local.php. See the PHP log for details.'],500);
}
