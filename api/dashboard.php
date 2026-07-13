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

    // 1. Fetch static targets lookup
    $static_petugas = [];
    $stmt_s_pet = $pdo->query("SELECT * FROM petugas_static_targets");
    while ($row = $stmt_s_pet->fetch()) {
        $static_petugas[strtolower(trim($row['username']))] = (int)$row['total_static'];
    }

    $static_sls = [];
    $stmt_s_sls = $pdo->query("SELECT * FROM sls_static_targets");
    while ($row = $stmt_s_sls->fetch()) {
        $static_sls[trim($row['region_code'])] = (int)$row['total_region_static'];
    }

    // 2. Fetch data petugas
    $stmt_petugas = $pdo->query("SELECT * FROM petugas");
    $petugas = [];
    while ($row = $stmt_petugas->fetch()) {
        $email_lower = strtolower(trim($row['username']));
        $petugas[] = [
            'username' => $row['username'],
            'role' => $row['role'],
            'total' => (int)$row['total'],
            'total_static' => isset($static_petugas[$email_lower]) ? $static_petugas[$email_lower] : 0,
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

    // 3. Fetch data SLS
    $stmt_sls = $pdo->query("SELECT * FROM sls");
    $sls = [];
    while ($row = $stmt_sls->fetch()) {
        $r_code = trim($row['region_code']);
        $sls[] = [
            'regionCode' => $row['region_code'],
            'username' => $row['username'],
            'role' => $row['role'],
            'totalRegion' => (int)$row['total_region'],
            'totalRegion_static' => isset($static_sls[$r_code]) ? $static_sls[$r_code] : 0,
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

    // 4. Ambil data timestamp upload
    $ts_petugas = '';
    $ts_sls = '';
    $ts_static_petugas = '';
    $ts_static_sls = '';
    $stmt_meta = $pdo->query("SELECT * FROM upload_metadata");
    while ($row = $stmt_meta->fetch()) {
        if ($row['meta_key'] === 'last_upload_petugas') {
            $ts_petugas = $row['meta_value'];
        } elseif ($row['meta_key'] === 'last_upload_sls') {
            $ts_sls = $row['meta_value'];
        } elseif ($row['meta_key'] === 'last_upload_target_petugas_static') {
            $ts_static_petugas = $row['meta_value'];
        } elseif ($row['meta_key'] === 'last_upload_target_sls_static') {
            $ts_static_sls = $row['meta_value'];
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
        'timestamp' => $timestamp,
        'ts_static_petugas' => $ts_static_petugas,
        'ts_static_sls' => $ts_static_sls
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage()
    ]);
}
