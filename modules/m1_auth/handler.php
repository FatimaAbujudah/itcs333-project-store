<?php
declare(strict_types=1);

/**
 * ITCS333 Project starter — m1_auth handler (module under construction).
 * Implement the endpoints in contracts/ for your module.
 * The routing context is in $GLOBALS['__route'] ('area', 'rest', 'uri').
 * Use db() from src/db.php and the helpers in src/http.php.
 */

$rest = trim((string)($GLOBALS['__route']['rest'] ?? ''), '/');


function auth_session(): void {
    if(session_status() !== PHP_SESSION_ACTIVE){
        session_start();
    }
}

if(!function_exists('current_user')){
    function current_user(): ?array{
        auth_session();
        if(empty($_SESSION['user_id'])){
            return null;
        }
        $st = db()->prepare('SELECT id, username, is_admin FROM users WHERE id = ?');
        $st->execute([$_SESSION['user_id']]);
        $u = $st->fetch();
        if(!$u){
            return null;
        }
        return ['id' => (int)$u['id'],
                'username' => $u['username'],
                'is_admin' => (int)$u['is_admin']];
    }
}

if($rest === 'register'){
    if($_SERVER['REQUEST_METHOD']== 'POST'){

        $in = json_body();
        $username = isset($in['username']) && is_string($in['username']) ? trim($in['username']) :'';
        $password = isset($in['password']) && is_string($in['password']) ? $in['password'] : '';
        $isAdmin = !empty($in['is_admin']) ? 1 : 0;

        $fields = [];
        if($username === ''){
            $fields['username'] = 'required';
        }
        if($password === ''){
            $fields['password'] = 'required';
        }
        if($fields){
            send_error(422, 'VALIDATION', ['fields' => $fields]);
        }

        $pdo = db();
        $st = $pdo->prepare('SELECT id FROM users WHERE username = ?');
        $st->execute([$username]);
        if($st->fetch()){
            send_error(409, 'USERNAME_TAKEN');
        }

        try{
            $id = db_insert_and_get_id($pdo, 'users',[
                'username' => $username,
                'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                'is_admin' => $isAdmin,
            ]);
        }catch(PDOException $e){
            send_error(409, 'USERNAME_TAKEN');
        }

        send_json(201, ['id' => $id,'username' => $username,'is_admin' => $isAdmin]);

    }else{
        send_error(405, 'METHOD_NOT_ALLOWED');
    }
}


if($rest === 'login'){
    if($_SERVER['REQUEST_METHOD']== 'POST'){
      
        $in = json_body();
        $username = isset($in['username']) && is_string($in['username']) ? trim($in['username']) :'';
        $password = isset($in['password']) && is_string($in['password']) ? $in['password'] : '';

        $st = db()->prepare('SELECT id, username, password_hash, is_admin FROM users WHERE username = ?');
        $st->execute([$username]);
        $u = $st->fetch();

        if(!$u || !password_verify($password, (string)$u['password_hash'])){
            send_error(401, 'INVALID_CREDENTIALS');
        }

        auth_session();
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$u['id'];
        $_SESSION['username'] = $u['username'];

        send_json(200,[
            'id' => (int)$u['id'],
            'username' => $u['username'],
            'is_admin' => (int)$u['is_admin'],
            'token' => session_id(),
        ]);
    }else{
        send_error(405, 'METHOD_NOT_ALLOWED');
    }

}

if($rest === 'logout'){
    if($_SERVER['REQUEST_METHOD']== 'POST'){

        auth_session();
        $_SESSION = [];
        session_destroy();
        send_json(200, ['ok' => true]);
    }else{
        send_error(405, 'METHOD_NOT_ALLOWED');
    }

}

if($rest === 'me'){
    if($_SERVER['REQUEST_METHOD']== 'GET'){
        $u = current_user();
        if(!$u){
            send_error(401, 'AUTH_REQUIRED');
        }
        send_json(200, $u);
    }else{
        send_error(405, 'METHOD_NOT_ALLOWED');
    }
}

send_error(404, 'NOT_FOUND', ['module' => 'm1_auth', 'rest' => $rest]);
