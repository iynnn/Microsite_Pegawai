<?php
// api/export_csv.php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once __DIR__ . '/config.php';

try {
    $pdo = get_db_connection();
    
    $type = isset($_GET['type']) ? $_GET['type'] : 'complete';
    
    // Set response headers for CSV download
    $filename = "data_monitoring_" . $type . "_" . date("Ymd_His") . ".csv";
    header("Content-Type: text/csv; charset=utf-8");
    header("Content-Disposition: attachment; filename=\"$filename\"");
    header("Pragma: no-cache");
    header("Expires: 0");
    
    // Output UTF-8 BOM to ensure Excel opens it correctly with UTF-8
    echo "\xEF\xBB\xBF";
    
    // Open standard output stream
    $output = fopen("php://output", "w");
    
    if ($type === 'petugas') {
        // Headers for Petugas CSV
        $headers = [
            'Username Petugas',
            'Nama Lengkap',
            'Nama PML / Pengawas',
            'Role',
            'Total Target Dinamis',
            'Total Target Statis',
            'Persentase Dinamis (%)',
            'Persentase Statis (%)',
            'OPEN',
            'DRAFT',
            'SUBMITTED BY Pencacah',
            'SUBMITTED RESPONDENT',
            'APPROVED BY Pengawas',
            'REJECTED BY Pengawas',
            'REJECTED BY Admin Kabupaten',
            'REVOKED BY Pengawas',
            'Terakhir Diperbarui'
        ];
        
        // Write headers using semicolon as delimiter
        fputcsv($output, $headers, ';');
        
        // Fetch and write Petugas data with static targets joined
        $query = "
            SELECT 
                p.*,
                COALESCE(ps.total_static, 0) as total_static
            FROM petugas p
            LEFT JOIN petugas_static_targets ps ON LOWER(TRIM(p.username)) = LOWER(TRIM(ps.username))
            ORDER BY p.username ASC
        ";
        
        $stmt = $pdo->query($query);
        while ($row = $stmt->fetch()) {
            $total_dinamis = (int)$row['total'];
            $total_statis = (int)$row['total_static'];
            $open = (int)$row['open_count'];
            $draft = (int)$row['draft_count'];
            
            $progress = $total_dinamis - $open - $draft;
            $pct_dinamis = $total_dinamis > 0 ? max(0, min(100, ($progress / $total_dinamis) * 100)) : 0;
            $pct_statis = $total_statis > 0 ? max(0, min(100, ($progress / $total_statis) * 100)) : 0;

            fputcsv($output, [
                $row['username'],
                $row['real_name'],
                $row['pml_name'],
                $row['role'],
                $total_dinamis,
                $total_statis,
                number_format($pct_dinamis, 2, ',', '') . '%',
                number_format($pct_statis, 2, ',', '') . '%',
                $open,
                $draft,
                (int)$row['submitted_by_pencacah'],
                (int)$row['submitted_respondent'],
                (int)$row['approved_by_pengawas'],
                (int)$row['rejected_by_pengawas'],
                (int)$row['rejected_by_admin_kabupaten'],
                (int)$row['revoked_by_pengawas'],
                $row['last_updated']
            ], ';');
        }
    } elseif ($type === 'pml') {
        // Headers for PML CSV
        $headers = [
            'Nama PML / Pengawas',
            'Jumlah PPL Under PML',
            'Total Target Dinamis',
            'Total Target Statis',
            'Persentase Dinamis (%)',
            'Persentase Statis (%)',
            'OPEN',
            'DRAFT',
            'SUBMITTED BY Pencacah',
            'SUBMITTED RESPONDENT',
            'APPROVED BY Pengawas',
            'REJECTED BY Pengawas',
            'REJECTED BY Admin Kabupaten',
            'REVOKED BY Pengawas'
        ];
        
        fputcsv($output, $headers, ';');
        
        $query = "
            SELECT 
                p.pml_name,
                COUNT(p.username) as ppl_count,
                SUM(p.total) as total_dinamis,
                SUM(COALESCE(ps.total_static, 0)) as total_statis,
                SUM(p.open_count) as open_sum,
                SUM(p.draft_count) as draft_sum,
                SUM(p.submitted_by_pencacah) as submitted_pencacah_sum,
                SUM(p.submitted_respondent) as submitted_respondent_sum,
                SUM(p.approved_by_pengawas) as approved_sum,
                SUM(p.rejected_by_pengawas) as rejected_pml_sum,
                SUM(p.rejected_by_admin_kabupaten) as rejected_admin_sum,
                SUM(p.revoked_by_pengawas) as revoked_sum
            FROM petugas p
            LEFT JOIN petugas_static_targets ps ON LOWER(TRIM(p.username)) = LOWER(TRIM(ps.username))
            WHERE p.pml_name IS NOT NULL AND TRIM(p.pml_name) != '' AND LOWER(TRIM(p.pml_name)) != 'tanpa pml'
            GROUP BY p.pml_name
            ORDER BY p.pml_name ASC
        ";
        
        $stmt = $pdo->query($query);
        while ($row = $stmt->fetch()) {
            $total_dinamis = (int)$row['total_dinamis'];
            $total_statis = (int)$row['total_statis'];
            $approved = (int)$row['approved_sum'];
            $rejected = (int)$row['rejected_pml_sum'] + (int)$row['rejected_admin_sum'];
            
            $progress = $approved + $rejected;
            $pct_dinamis = $total_dinamis > 0 ? max(0, min(100, ($progress / $total_dinamis) * 100)) : 0;
            $pct_statis = $total_statis > 0 ? max(0, min(100, ($progress / $total_statis) * 100)) : 0;

            fputcsv($output, [
                $row['pml_name'],
                (int)$row['ppl_count'],
                $total_dinamis,
                $total_statis,
                number_format($pct_dinamis, 2, ',', '') . '%',
                number_format($pct_statis, 2, ',', '') . '%',
                (int)$row['open_sum'],
                (int)$row['draft_sum'],
                (int)$row['submitted_pencacah_sum'],
                (int)$row['submitted_respondent_sum'],
                $approved,
                (int)$row['rejected_pml_sum'],
                (int)$row['rejected_admin_sum'],
                (int)$row['revoked_sum']
            ], ';');
        }
    } else {
        // Headers for joined SLS + Petugas data (complete)
        $headers = [
            'Kode SLS (16 Digit)',
            'Nama SLS',
            'Nama Desa',
            'Nama Kecamatan',
            'Nama Kabupaten',
            'Username Petugas',
            'Nama Lengkap Petugas',
            'Nama PML / Pengawas',
            'Role',
            'Total Target SLS Dinamis',
            'Total Target SLS Statis',
            'Persentase Dinamis (%)',
            'Persentase Statis (%)',
            'OPEN',
            'DRAFT',
            'SUBMITTED BY Pencacah',
            'SUBMITTED RESPONDENT',
            'APPROVED BY Pengawas',
            'REJECTED BY Pengawas',
            'REJECTED BY Admin Kabupaten',
            'REVOKED BY Pengawas',
            'Terakhir Diperbarui'
        ];
        
        // Write headers using semicolon as delimiter
        fputcsv($output, $headers, ';');
        
        // Query to join sls, petugas and SLS static targets
        $query = "
            SELECT 
                s.region_code,
                s.nmsls,
                s.nmdesa,
                s.nmkec,
                s.nmkab,
                s.username AS sls_username,
                p.real_name,
                p.pml_name,
                s.role AS sls_role,
                s.total_region,
                COALESCE(ss.total_region_static, 0) as total_region_static,
                s.open_count,
                s.draft_count,
                s.submitted_by_pencacah,
                s.submitted_respondent,
                s.approved_by_pengawas,
                s.rejected_by_pengawas,
                s.rejected_by_admin_kabupaten,
                s.revoked_by_pengawas,
                s.last_updated
            FROM sls s
            LEFT JOIN petugas p ON s.username = p.username
            LEFT JOIN sls_static_targets ss ON TRIM(s.region_code) = TRIM(ss.region_code)
            ORDER BY s.region_code ASC
        ";
        
        $stmt = $pdo->query($query);
        while ($row = $stmt->fetch()) {
            $total_dinamis = (int)$row['total_region'];
            $total_statis = (int)$row['total_region_static'];
            $open = (int)$row['open_count'];
            $draft = (int)$row['draft_count'];
            
            $progress = $total_dinamis - $open - $draft;
            $pct_dinamis = $total_dinamis > 0 ? max(0, min(100, ($progress / $total_dinamis) * 100)) : 0;
            $pct_statis = $total_statis > 0 ? max(0, min(100, ($progress / $total_statis) * 100)) : 0;

            fputcsv($output, [
                // Prepend a single quote to prevent scientific notation in Excel
                "'" . $row['region_code'],
                $row['nmsls'],
                $row['nmdesa'],
                $row['nmkec'],
                $row['nmkab'],
                $row['sls_username'],
                $row['real_name'] ? $row['real_name'] : '',
                $row['pml_name'] ? $row['pml_name'] : '',
                $row['sls_role'],
                $total_dinamis,
                $total_statis,
                number_format($pct_dinamis, 2, ',', '') . '%',
                number_format($pct_statis, 2, ',', '') . '%',
                $open,
                $draft,
                (int)$row['submitted_by_pencacah'],
                (int)$row['submitted_respondent'],
                (int)$row['approved_by_pengawas'],
                (int)$row['rejected_by_pengawas'],
                (int)$row['rejected_by_admin_kabupaten'],
                (int)$row['revoked_by_pengawas'],
                $row['last_updated']
            ], ';');
        }
    }
    
    fclose($output);
    exit(0);
    
} catch (Exception $e) {
    http_response_code(500);
    echo "Error: " . $e->getMessage();
}
