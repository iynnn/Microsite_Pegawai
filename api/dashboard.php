<?php
// api/dashboard.php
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
    
    // Pastikan seeding dijalankan jika db kosong
    seed_db_if_empty($pdo);

    // 1. Fetch data petugas
    $stmt_petugas = $pdo->query("SELECT * FROM petugas");
    $petugas = [];
    while ($row = $stmt_petugas->fetch()) {
        $petugas[] = [
            'username' => $row['username'],
            'role' => $row['role'],
            'total' => (int)$row['total'],
            'OPEN' => (int)$row['open_count'],
            'DRAFT' => (int)$row['draft_count'],
            'SUBMITTED BY Pencacah' => (int)$row['submitted_by_pencacah'],
            'SUBMITTED RESPONDENT' => (int)$row['submitted_respondent'],
            'APPROVED BY Pengawas' => (int)$row['approved_by_pengawas'],
            'REJECTED BY Pengawas' => (int)$row['rejected_by_pengawas'],
            'REJECTED BY Admin Kabupaten' => (int)$row['rejected_by_admin_kabupaten'],
            'REVOKED BY Pengawas' => (int)$row['revoked_by_pengawas'],
            'real_name' => $row['real_name'],
            'pml_name' => $row['pml_name']
        ];
    }

    // 2. Fetch data SLS
    $stmt_sls = $pdo->query("SELECT * FROM sls");
    $sls = [];
    while ($row = $stmt_sls->fetch()) {
        $sls[] = [
            'regionCode' => $row['region_code'],
            'username' => $row['username'],
            'role' => $row['role'],
            'totalRegion' => (int)$row['total_region'],
            'OPEN' => (int)$row['open_count'],
            'DRAFT' => (int)$row['draft_count'],
            'SUBMITTED BY Pencacah' => (int)$row['submitted_by_pencacah'],
            'SUBMITTED RESPONDENT' => (int)$row['submitted_respondent'],
            'APPROVED BY Pengawas' => (int)$row['approved_by_pengawas'],
            'REJECTED BY Pengawas' => (int)$row['rejected_by_pengawas'],
            'REJECTED BY Admin Kabupaten' => (int)$row['rejected_by_admin_kabupaten'],
            'REVOKED BY Pengawas' => (int)$row['revoked_by_pengawas'],
            'nmsls' => $row['nmsls'],
            'nmdesa' => $row['nmdesa'],
            'nmkec' => $row['nmkec'],
            'nmkab' => $row['nmkab']
        ];
    }

    // 3. Ambil data timestamp upload
    $ts_petugas = '';
    $ts_sls = '';
    $stmt_meta = $pdo->query("SELECT * FROM upload_metadata");
    while ($row = $stmt_meta->fetch()) {
        if ($row['meta_key'] === 'last_upload_petugas') {
            $ts_petugas = $row['meta_value'];
        } elseif ($row['meta_key'] === 'last_upload_sls') {
            $ts_sls = $row['meta_value'];
        }
    }

    // Susun string timestamp terpadu
    $timestamp = "Belum ada data";
    if ($ts_petugas && $ts_sls) {
        $timestamp = "Petugas: $ts_petugas | SLS: $ts_sls";
    } elseif ($ts_petugas) {
        $timestamp = "Petugas: $ts_petugas | SLS: Belum diunggah";
    } elseif ($ts_sls) {
        $timestamp = "Petugas: Belum diunggah | SLS: $ts_sls";
    }

    echo json_encode([
        'status' => 'success',
        'petugas' => $petugas,
        'sls' => $sls,
        'timestamp' => $timestamp
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage()
    ]);
}
