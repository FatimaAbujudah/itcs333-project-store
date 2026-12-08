<?php
declare(strict_types=1);

/**
 * m2_catalog — Catalog module (Campus Marketplace)
 *
 * Read-only JSON API for products and categories.
 * Contract: contracts/catalog.md
 *
 *   GET /api/catalog/products              list products (optional ?category_id=N and ?q=text)
 *   GET /api/catalog/products/{id}         one product, or 404 { "error": "NOT_FOUND" }
 *   GET /api/catalog/categories            list categories
 *
 * public/api.php has already loaded src/db.php and src/http.php,
 * so db(), http_method(), send_json() and send_error() are ready to use.
 */

// 1. Read the routing info that public/api.php prepared for us.
//    For /api/catalog/products/3 the value of $rest is "/products/3".
$rest   = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$pdo    = db();

/**
 * Return one product in the exact shape the contract requires:
 * { "id": int, "category_id": int, "name": string, "price": number, "stock": int }
 * The cart and orders modules read these fields, so the types must be correct.
 */
function catalog_format_product(array $row): array
{
    return [
        'id'          => (int) $row['id'],
        'category_id' => (int) $row['category_id'],
        'name'        => (string) $row['name'],
        'price'       => (float) $row['price'],
        'stock'       => (int) $row['stock'],
    ];
}

/** GET /products — all products, with optional filter by category and search by name. */
function catalog_list_products(PDO $pdo): void
{
    $sql    = 'SELECT id, category_id, name, price, stock FROM products WHERE 1 = 1';
    $params = [];

    // Optional filter: ?category_id=2
    if (isset($_GET['category_id']) && is_numeric($_GET['category_id'])) {
        $sql .= ' AND category_id = ?';
        $params[] = (int) $_GET['category_id'];
    }

    // Optional search: ?q=note  ->  name contains "note" (any letter case)
    $q = trim((string) ($_GET['q'] ?? ''));
    if ($q !== '') {
        $sql .= ' AND LOWER(name) LIKE LOWER(?)';
        $params[] = '%' . $q . '%';
    }

    $sql .= ' ORDER BY id';

    // Prepared statement: user input is sent as data, never as SQL code.
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $products = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $products[] = catalog_format_product($row);
    }

    send_json(200, ['data' => $products]);
}

/** GET /products/{id} — one product, or 404 if it does not exist. */
function catalog_get_product(PDO $pdo, int $id): void
{
    $stmt = $pdo->prepare('SELECT id, category_id, name, price, stock FROM products WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);   // one row only, so no loop

    if (!$row) {
        send_error(404, 'NOT_FOUND');
    }

    // The contract returns the product object directly (not inside "data").
    send_json(200, catalog_format_product($row));
}

/** GET /categories — all categories. */
function catalog_list_categories(PDO $pdo): void
{
    $stmt = $pdo->prepare('SELECT id, name FROM categories ORDER BY id');
    $stmt->execute();

    $categories = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $categories[] = [
            'id'   => (int) $row['id'],
            'name' => (string) $row['name'],
        ];
    }

    send_json(200, ['data' => $categories]);
}

// 2. The catalog is read-only for shoppers: only GET requests are served here.
//    (Creating, editing and deleting products belongs to m5_admin.)
if ($method !== 'GET') {
    send_error(404, 'NOT_FOUND');
}

// 3. Routing: choose the right function from the path.
if ($rest === '/products') {
    catalog_list_products($pdo);
} elseif (preg_match('#^/products/(\d+)$#', $rest, $matches)) {
    catalog_get_product($pdo, (int) $matches[1]);
} elseif ($rest === '/categories') {
    catalog_list_categories($pdo);
} else {
    send_error(404, 'NOT_FOUND');
}