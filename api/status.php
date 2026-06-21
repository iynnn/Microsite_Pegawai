<?php
// api/status.php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once __DIR__ . '/config.php';

try {
    $pdo = get_db_connection();
    seed_db_if_empty($pdo);
    
    // Cek isi tabel
    $petugas_count = $pdo->query("SELECT COUNT(*) FROM petugas")->fetchColumn();
    $sls_count = $pdo->query("SELECT COUNT(*) FROM sls")->fetchColumn();
    
    echo json_encode([
        'status' => 'success',
        'connected' => true,
        'database' => DB_NAME,
        'petugas_count' => (int)$petugas_count,
        'sls_count' => (int)$sls_count
    ]);
} catch (Exception $e) {
    echo json_encode([
        'status' => 'error',
        'connected' => false,
        'message' => $e->getMessage()
    ]);
}
