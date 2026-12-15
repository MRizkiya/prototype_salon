<?php
// POST: simpan (upsert) data satu hari. DELETE ?tgl=YYYY-MM-DD: hapus data satu hari.
declare(strict_types=1);
require __DIR__ . '/db.php';

const STATUS = ['Buka', 'Buka (Nihil Omzet)', 'Libur / Tutup'];
const KATEGORI_SETORAN = ['Setoran ke Owner (QRIS)', 'Setoran Tunai/Transfer ke Owner'];
const KATEGORI_OPEX = [
    'Gaji, Lembur & Kasbon Staf',
    'Belanja Bahan & Produk Salon',
    'Utilitas (Listrik, Air, Wifi, Gas)',
    'Servis Alat & Perlengkapan Salon',
    'Operasional Umum (Laundry, Parkir, Admin, Konsumsi)',
];

function valid_date($v): ?string
{
    if (!is_string($v)) return null;
    $d = DateTime::createFromFormat('!Y-m-d', $v);
    return ($d && $d->format('Y-m-d') === $v) ? $v : null;
}

function valid_int($v): ?int
{
    // Tolak desimal, teks, bool; terima integer atau string digit.
    if (is_int($v)) return $v >= 0 ? $v : null;
    if (is_string($v) && preg_match('/^\d{1,10}$/', $v)) return (int)$v <= 4294967295 ? (int)$v : null;
    return null;
}

function fail(string $msg): never
{
    json_out(['error' => $msg], 400);
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'DELETE') {
    $tgl = valid_date($_GET['tgl'] ?? null) ?? fail('Tanggal tidak valid');
    try {
        $st = db()->prepare('DELETE FROM harian WHERE tgl = ?');
        $st->execute([$tgl]);
    } catch (PDOException $e) {
        json_out(['error' => 'Gagal menghapus dari database'], 500);
    }
    if ($st->rowCount() === 0) json_out(['error' => 'Data tanggal ini tidak ditemukan'], 404);
    json_out(['ok' => true]);
}

if ($method !== 'POST') json_out(['error' => 'Metode tidak didukung'], 405);

$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) fail('Format data tidak valid');

$tgl = valid_date($in['tgl'] ?? null) ?? fail('Tanggal tidak valid');
$status = $in['status'] ?? null;
if (!in_array($status, STATUS, true)) fail('Status tidak valid');
$omzet = valid_int($in['omzet'] ?? null) ?? fail('Omzet harus bilangan bulat 0 atau lebih');
$saldo = null;
if (isset($in['saldo']) && $in['saldo'] !== '') {
    $saldo = valid_int($in['saldo']) ?? fail('Saldo laci harus bilangan bulat 0 atau lebih');
}
$off = $in['kapster_off'] ?? '';
if (!is_string($off) || mb_strlen($off) > 255) fail('Data karyawan off tidak valid');
$off = trim($off);
$items = $in['pengeluaran'] ?? [];
if (!is_array($items)) fail('Daftar pengeluaran tidak valid');

$rows = [];
if ($status === 'Libur / Tutup') {
    if ($omzet !== 0 || count($items) > 0) fail('Hari libur tidak boleh punya omzet atau pengeluaran');
    $rows[] = ['LIBUR', 'Libur / Nihil', 'Non-Transaksi', 0, 0];
} else {
    if ($omzet > 0) $rows[] = ['pend.', 'Pendapatan Layanan Salon', 'Pendapatan Kotor (Omzet)', $omzet, 0];
}

$opex = $qris = $tf = 0;
$ketParts = [];
foreach ($items as $i => $it) {
    $n = $i + 1;
    if (!is_array($it)) fail("Pengeluaran baris $n tidak valid");
    $ket = is_string($it['keterangan'] ?? null) ? trim($it['keterangan']) : '';
    if ($ket === '' || mb_strlen($ket) > 255) fail("Keterangan pengeluaran baris $n wajib diisi (maks 255 karakter)");
    $jml = valid_int($it['jumlah'] ?? null);
    if ($jml === null || $jml === 0) fail("Jumlah pengeluaran baris $n harus bilangan bulat lebih dari 0");
    $kat = $it['kategori'] ?? null;
    if (in_array($kat, KATEGORI_SETORAN, true)) {
        $kel = 'Penarikan Owner / Non-OPEX';
        if ($kat === 'Setoran ke Owner (QRIS)') $qris += $jml; else $tf += $jml;
    } elseif (in_array($kat, KATEGORI_OPEX, true)) {
        $kel = 'Biaya Operasional (OPEX)';
        $opex += $jml;
    } else {
        fail("Kategori pengeluaran baris $n tidak valid");
    }
    $rows[] = [$ket, $kat, $kel, 0, $jml];
    $ketParts[] = $ket . ' (' . number_format($jml, 0, '.', ',') . ')';
}
if (count($rows) === 0) $rows[] = ['NIHIL', 'Libur / Nihil', 'Non-Transaksi', 0, 0];

$pdo = db();
try {
    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM transaksi WHERE tgl = ?')->execute([$tgl]);
    $pdo->prepare(
        'INSERT INTO harian (tgl, status, omzet, opex, qris, tf, saldo, kapster_off, keterangan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), omzet = VALUES(omzet), opex = VALUES(opex),
           qris = VALUES(qris), tf = VALUES(tf), saldo = VALUES(saldo),
           kapster_off = VALUES(kapster_off), keterangan = VALUES(keterangan)'
    )->execute([$tgl, $status, $omzet, $opex, $qris, $tf, $saldo, $off, implode('; ', $ketParts)]);
    $ins = $pdo->prepare(
        'INSERT INTO transaksi (tgl, keterangan, kategori, kelompok, debit, kredit, saldo, kapster_off)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    foreach ($rows as $i => [$ket, $kat, $kel, $d, $k]) {
        $ins->execute([$tgl, $ket, $kat, $kel, $d, $k, $i === 0 ? $saldo : null, $i === 0 ? $off : '']);
    }
    $pdo->commit();
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_out(['error' => 'Gagal menyimpan ke database'], 500);
}
json_out(['ok' => true]);
