<?php
declare(strict_types=1);

$rest = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$pdo = db();

function m5_require_admin(PDO $pdo): int
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        @session_start();
    }

    if (empty($_SESSION['user_id'])) {
        send_error(401, 'AUTH_REQUIRED');
    }

    $uid = (int) $_SESSION['user_id'];
    $stmt = $pdo->prepare('SELECT is_admin FROM users WHERE id = ?');
    $stmt->execute([$uid]);
    $row = $stmt->fetch();

    if (!$row || (int) $row['is_admin'] !== 1) {
        send_error(403, 'FORBIDDEN');
    }

    return $uid;
}

function m5_product_row(array $r): array
{
    return [
        'id' => (int) $r['id'],
        'category_id' => (int) $r['category_id'],
        'name' => (string) $r['name'],
        'price' => (float) $r['price'],
        'stock' => (int) $r['stock'],
    ];
}

function m5_validate_product(PDO $pdo, array $b): array
{
    $fields = [];

    if (trim((string) ($b['name'] ?? '')) === '') {
        $fields['name'] = 'required';
    }

    if (!isset($b['price']) || !is_numeric($b['price']) || (float) $b['price'] < 0) {
        $fields['price'] = 'must be >= 0';
    }

    if (isset($b['stock']) && $b['stock'] !== '' && (!is_numeric($b['stock']) || (int) $b['stock'] < 0)) {
        $fields['stock'] = 'must be >= 0';
    }

    if (!isset($b['category_id']) || $b['category_id'] === '' || !is_numeric($b['category_id']) || (int) $b['category_id'] <= 0) {
        $fields['category_id'] = 'required';
    } else {
        $stmt = $pdo->prepare('SELECT id FROM categories WHERE id = ?');
        $stmt->execute([(int) $b['category_id']]);
        if (!$stmt->fetch()) {
            $fields['category_id'] = 'not found';
        }
    }

    return $fields;
}

function m5_log(PDO $pdo, int $adminId, string $action, int $productId): void
{
    db_insert_and_get_id($pdo, 'admin_log', [
        'admin_id' => $adminId,
        'action' => $action . ':' . $productId,
        'created_at' => date('Y-m-d H:i:s'),
    ]);
}

function m5_find_product(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare('SELECT id, category_id, name, price, stock FROM products WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    return $row ?: null;
}

switch (true) {
    case $method === 'POST' && $rest === '/products': {
        $adminId = m5_require_admin($pdo);
        $b = json_body();
        if (!is_array($b)) {
            $b = [];
        }

        $fields = m5_validate_product($pdo, $b);
        if ($fields) {
            send_error(422, 'VALIDATION', ['fields' => $fields]);
        }

        $id = (int) db_insert_and_get_id($pdo, 'products', [
            'category_id' => (int) $b['category_id'],
            'name' => trim((string) $b['name']),
            'price' => (float) $b['price'],
            'stock' => (isset($b['stock']) && $b['stock'] !== '') ? (int) $b['stock'] : 0,
        ]);

        m5_log($pdo, $adminId, 'create_product', $id);
        $created = m5_find_product($pdo, $id);
        if (!$created) {
            send_error(500, 'CREATE_FAILED');
        }

        send_json(201, m5_product_row($created));
    }

    case $method === 'PUT' && preg_match('#^/products/(\d+)$#', $rest, $mm): {
        $adminId = m5_require_admin($pdo);
        $id = (int) $mm[1];

        if (!m5_find_product($pdo, $id)) {
            send_error(404, 'NOT_FOUND');
        }

        $b = json_body();
        if (!is_array($b)) {
            $b = [];
        }

        $fields = m5_validate_product($pdo, $b);
        if ($fields) {
            send_error(422, 'VALIDATION', ['fields' => $fields]);
        }

        $stmt = $pdo->prepare('UPDATE products SET category_id = ?, name = ?, price = ?, stock = ? WHERE id = ?');
        $stmt->execute([
            (int) $b['category_id'],
            trim((string) $b['name']),
            (float) $b['price'],
            (isset($b['stock']) && $b['stock'] !== '') ? (int) $b['stock'] : 0,
            $id,
        ]);

        m5_log($pdo, $adminId, 'update_product', $id);
        $updated = m5_find_product($pdo, $id);
        if (!$updated) {
            send_error(404, 'NOT_FOUND');
        }

        send_json(200, m5_product_row($updated));
    }

    case $method === 'DELETE' && preg_match('#^/products/(\d+)$#', $rest, $mm): {
        $adminId = m5_require_admin($pdo);
        $id = (int) $mm[1];

        if (!m5_find_product($pdo, $id)) {
            send_error(404, 'NOT_FOUND');
        }

        try {
            $stmt = $pdo->prepare('DELETE FROM products WHERE id = ?');
            $stmt->execute([$id]);
        } catch (PDOException $e) {
            send_error(409, 'IN_USE');
        }

        m5_log($pdo, $adminId, 'delete_product', $id);
        send_json(200, ['deleted' => true]);
    }

    case $method === 'GET' && $rest === '/reports/sales': {
        m5_require_admin($pdo);
        $rows = $pdo->query('SELECT order_id, user_id, total, created_at FROM v_sales ORDER BY order_id')->fetchAll();
        $data = array_map(fn($r) => [
            'order_id' => (int) $r['order_id'],
            'user_id' => (int) $r['user_id'],
            'total' => (float) $r['total'],
            'created_at' => (string) $r['created_at'],
        ], $rows);

        $revenue = round(array_sum(array_column($data, 'total')), 2);
        send_json(200, ['data' => $data, 'revenue' => $revenue]);
    }

    default:
        send_error(404, 'NOT_FOUND');
}
