<?php
declare(strict_types=1);

/**
 * ITCS333 Project starter — m4_orders handler (module under construction).
 * Implement the endpoints in contracts/ for your module.
 * The routing context is in $GLOBALS['__route'] ('area', 'rest', 'uri').
 * Use db() from src/db.php and the helpers in src/http.php.
 */

$rest = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$path = trim($rest, '/');
$conn = db();

$user_id = $_SESSION['user_id'] ?? null;
if(!isset($user_id)){
    send_error(401,'AUTH_REQUIRED');
}

if ($method === 'POST' && $path === ''){
/** placing and order: first checks if the cart is empty or not then proccesses the order and fills order and order items tables in DB*/
$stmt = $conn->prepare("SELECT * FROM cart_items WHERE user_id = ?");
$stmt->execute([$user_id]);
$userCart = $stmt->fetchAll();

if (!$userCart){
    send_error(400, 'CART_EMPTY');
}

$stmt= $conn->prepare("SELECT cart_items.product_id, cart_items.qty, products.stock, products.price FROM cart_items, products WHERE cart_items.product_id = products.id AND cart_items.user_id = ? ");
$stmt->execute([$user_id]);
$total = 0;
$products = $stmt->fetchAll();
foreach($products as $product){
    if($product['stock'] < $product['qty']){
        send_error(409, 'INSUFFICIENT_STOCK', ['product_id' => $product['product_id']]);
    }
    $total += $product['qty'] * $product['price'];
}
$createdAt = date('Y-m-d H:i:s');
try{
$conn->beginTransaction();	

$order_id = db_insert_and_get_id($conn, 'orders', [ 'user_id' => $user_id ,  'total' => $total , 'created_at' => $createdAt ]);
$items = [];
foreach ($products as $product){
    $orderitems_id = db_insert_and_get_id($conn, 'order_items', [ 'order_id' => $order_id ,  'product_id' => $product['product_id'] , 'qty' => $product['qty'],'unit_price' => $product['price']  ]);
    $stmt= $conn->prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
    $stmt->execute([ $product['qty'], $product['product_id']]);
    $items[] =['product_id'=> (int) $product['product_id'], 'qty'=> (int) $product['qty'],'unit_price' => (float) $product['price']];
}
$stmt= $conn->prepare("DELETE FROM cart_items WHERE user_id = ?");
$stmt->execute([$user_id]);

$conn->commit();
}
catch (Throwable $e) {
    $conn->rollBack();
    throw $e;
}

send_json(201, [ 'id'=> $order_id,'user_id'=> (int) $user_id,'total'=> round($total, 2),'created_at' => $createdAt,'items' => $items,]);

}

if ($method === 'GET' && $path === ''){
    /** returns the order hirstory of that user id */
    $data = [];
    $stmt= $conn->prepare("SELECT * FROM orders WHERE user_id = ?");
    $stmt->execute([$user_id]);
    $orderHistory = $stmt->fetchAll();
    foreach($orderHistory as $history){
        $data[] = ['id'=> (int)$history['id'], 'total'=> (float)$history['total'], 'created_at'=> $history['created_at']];
    }

    send_json (200 , ['data'=>$data]);

}
if ($method === 'GET' && $path !== '') {
    /** return the order items of a given order id */
    $givenId = param_id($path);

     if ($givenId === null ){
          send_error(404, 'NOT_FOUND');
    }

    $stmt= $conn->prepare("SELECT * FROM orders WHERE id = ?");
    $stmt->execute([$givenId]);
    $order = $stmt->fetch();

    if(!$order){
        send_error(404, 'NOT_FOUND');
    }

    $stmt = $conn->prepare("SELECT is_admin FROM users WHERE id = ?");
    $stmt->execute([$user_id]);
    $is_admin = $stmt->fetch();
    if ( (int)$order['user_id'] !==  (int)$user_id && (!$is_admin||(int)$is_admin['is_admin'] !== 1)){
         send_error(403, 'FORBIDDEN');
    }


    $data = [];
    $stmt= $conn->prepare("SELECT * FROM order_items WHERE order_id = ?");
    $stmt->execute([$givenId]);
    $items = $stmt->fetchAll();
    foreach($items as $item){
        $data[] =['product_id'=> (int) $item['product_id'], 'qty'=> (int) $item['qty'],'unit_price' => (float) $item['unit_price']];
    }

    send_json(200,  ['id'=> $givenId,'user_id'=> (int) $order['user_id'] ,'total'=> (float)$order['total'],'created_at' => $order['created_at'],'items' => $data]);



}

send_error(404, 'NOT_FOUND');

