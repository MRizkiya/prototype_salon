<?php
// GET: seluruh data harian & transaksi.
declare(strict_types=1);
require __DIR__ . '/db.php';

try {
    $pdo = db();
    json_out([
        'harian' => $pdo->query('SELECT * FROM harian ORDER BY tgl')->fetchAll(),
        'transaksi' => $pdo->query('SELECT * FROM transaksi ORDER BY tgl, id')->fetchAll(),
    ]);
} catch (PDOException $e) {
    json_out(['error' => 'Database tidak dapat diakses'], 500);
}
