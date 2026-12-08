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

// 2. The catalog is read-only for shoppers: only GET requests are served here.
//    (Creating, editing and deleting products belongs to m5_admin.)
if ($method !== 'GET') {
    send_error(404, 'NOT_FOUND');
}

// 3. Routing: choose the right function from the path.
if ($rest === '/products') {
    send_error(501, 'NOT_IMPLEMENTED', ['module' => 'm2_catalog']);   // TODO: step 3
} elseif (preg_match('#^/products/(\d+)$#', $rest, $matches)) {
    send_error(501, 'NOT_IMPLEMENTED', ['module' => 'm2_catalog']);   // TODO: step 4
} elseif ($rest === '/categories') {
    send_error(501, 'NOT_IMPLEMENTED', ['module' => 'm2_catalog']);   // TODO: step 2
} else {
    send_error(404, 'NOT_FOUND');
}