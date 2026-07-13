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
    $petugas_static_count = $pdo->query("SELECT COUNT(*) FROM petugas_static_targets")->fetchColumn();
    $sls_static_count = $pdo->query("SELECT COUNT(*) FROM sls_static_targets")->fetchColumn();

    // Ambil metadata upload timestamp
    $last_upload_petugas = null;
    $last_upload_sls = null;
    $last_upload_target_petugas_static = null;
    $last_upload_target_sls_static = null;
    $stmt_meta = $pdo->query("SELECT meta_key, meta_value FROM upload_metadata");
    while ($row = $stmt_meta->fetch()) {
        if ($row['meta_key'] === 'last_upload_petugas') {
            $last_upload_petugas = $row['meta_value'];
        } elseif ($row['meta_key'] === 'last_upload_sls') {
            $last_upload_sls = $row['meta_value'];
        } elseif ($row['meta_key'] === 'last_upload_target_petugas_static') {
            $last_upload_target_petugas_static = $row['meta_value'];
        } elseif ($row['meta_key'] === 'last_upload_target_sls_static') {
            $last_upload_target_sls_static = $row['meta_value'];
        }
    }
    
    echo json_encode([
        'status' => 'success',
        'connected' => true,
        'database' => DB_NAME,
        'petugas_count' => (int)$petugas_count,
        'sls_count' => (int)$sls_count,
        'petugas_static_count' => (int)$petugas_static_count,
        'sls_static_count' => (int)$sls_static_count,
        'last_upload_petugas' => $last_upload_petugas,
        'last_upload_sls' => $last_upload_sls,
        'last_upload_target_petugas_static' => $last_upload_target_petugas_static,
        'last_upload_target_sls_static' => $last_upload_target_sls_static
    ]);
} catch (Exception $e) {
    echo json_encode([
        'status' => 'error',
        'connected' => false,
        'message' => $e->getMessage()
    ]);
}
