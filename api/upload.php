<?php
// api/upload.php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once __DIR__ . '/config.php';

try {
    $pdo = get_db_connection();

    $type = isset($_GET['type']) ? $_GET['type'] : '';
    $valid_types = ['petugas', 'sls', 'alokasi', 'target_petugas_static', 'target_sls_static'];
    if (!in_array($type, $valid_types)) {
        throw new Exception("Parameter 'type' tidak valid (harus 'petugas', 'sls', 'alokasi', 'target_petugas_static', atau 'target_sls_static').");
    }

    if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        $errorCode = isset($_FILES['file']['error']) ? $_FILES['file']['error'] : 'NO_FILE';
        throw new Exception("File tidak berhasil diunggah. Error code: " . $errorCode);
    }

    // Validasi tipe file / extension
    $fileName = $_FILES['file']['name'];
    $fileExt = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));
    if ($fileExt !== 'csv') {
        throw new Exception("Format file harus berupa CSV (.csv), format yang diunggah: ." . $fileExt);
    }

    // Load data pemetaan alokasi_petugas dari JSON
    $alokasi_path = __DIR__ . '/alokasi_petugas.json';
    if (!file_exists($alokasi_path)) {
        // Fallback ke folder data/json/ jika lokal/MAMP
        $alokasi_path = __DIR__ . '/../data/json/alokasi_petugas.json';
    }
    $email_to_name = [];
    $email_to_pml = [];
    $sls_to_info = [];

    if (file_exists($alokasi_path)) {
        $json_content = file_get_contents($alokasi_path);
        $alokasi_data = json_decode($json_content, true) ?: [];
        foreach ($alokasi_data as $item) {
            $pencacah = isset($item['PENCACAH']) ? trim($item['PENCACAH']) : '';
            $ppl = isset($item['PPL']) ? trim($item['PPL']) : '';
            $pml = isset($item['PML']) ? trim($item['PML']) : '';
            $id_subsls = isset($item['id_subsls']) ? trim($item['id_subsls']) : '';

            if (!empty($pencacah)) {
                $email_lower = strtolower($pencacah);
                if (!empty($ppl)) {
                    $email_to_name[$email_lower] = $ppl;
                }
                if (!empty($pml)) {
                    $email_to_pml[$email_lower] = $pml;
                }
            }

            if (!empty($id_subsls)) {
                $sls_to_info[$id_subsls] = [
                    'nmsls' => isset($item['nmsls']) ? trim($item['nmsls']) : '',
                    'nmdesa' => isset($item['nmdesa']) ? trim($item['nmdesa']) : '',
                    'nmkec' => isset($item['nmkec']) ? trim($item['nmkec']) : '',
                    'nmkab' => isset($item['nmkab']) ? trim($item['nmkab']) : ''
                ];
            }
        }
    }


    $tmp_name = $_FILES['file']['tmp_name'];
    $handle = fopen($tmp_name, 'r');
    if ($handle === false) {
        throw new Exception("Gagal membuka file CSV.");
    }

    // Baca header baris pertama
    $header = fgetcsv($handle, 0, ';');
    if ($header === false) {
        fclose($handle);
        throw new Exception("File CSV kosong.");
    }

    // Bersihkan header (termasuk membersihkan karakter UTF-8 BOM jika ada)
    $header[0] = preg_replace('/^[\x{FEFF}\x{EF}\x{BB}\x{BF}]+/u', '', $header[0]);
    $header = array_map('trim', $header);
    $col_map = array_flip($header);

    // Format Tanggal Indonesia (contoh: 21 Juni 2026, 21:05:00)
    $formatted_ts = date("d F Y, H:i:s");
    $months_en = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    $months_id = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    $formatted_ts = str_replace($months_en, $months_id, $formatted_ts);

    // Mulai Database Transaction
    $pdo->beginTransaction();
    $rows_count = 0;

    if ($type === 'petugas') {
        // Validasi kolom wajib untuk petugas
        $required = ['username', 'role', 'total', 'OPEN', 'DRAFT'];
        foreach ($required as $req) {
            if (!isset($col_map[$req])) {
                fclose($handle);
                throw new Exception("Kolom wajib tidak ditemukan di CSV Petugas: $req");
            }
        }

        // Hapus data petugas lama
        $pdo->exec("DELETE FROM petugas");

        $stmt = $pdo->prepare("
            INSERT INTO petugas (
                username, role, total, open_count, draft_count, 
                submitted_by_pencacah, submitted_respondent, 
                approved_by_pengawas, rejected_by_pengawas, 
                rejected_by_admin_kabupaten, revoked_by_pengawas,
                real_name, pml_name
            ) VALUES (
                :username, :role, :total, :open_count, :draft_count,
                :submitted_by_pencacah, :submitted_respondent,
                :approved_by_pengawas, :rejected_by_pengawas,
                :rejected_by_admin_kabupaten, :revoked_by_pengawas,
                :real_name, :pml_name
            )
        ");

        $processed_usernames = [];
        while (($row = fgetcsv($handle, 0, ';')) !== false) {
            // Abaikan baris kosong
            if (count($row) < count($header)) continue;
            
            $username = trim($row[$col_map['username']]);
            if (empty($username)) continue;
            $username_lower = strtolower($username);
            
            // Hindari duplikat insert jika kedua email ada di CSV
            if (in_array($username_lower, $processed_usernames)) {
                continue;
            }
            $processed_usernames[] = $username_lower;
            
            $role = trim($row[$col_map['role']]);
            $total = (int)$row[$col_map['total']];
            $open_count = (int)$row[$col_map['OPEN']];
            $draft_count = (int)$row[$col_map['DRAFT']];
            
            $submitted_by_pencacah = isset($col_map['SUBMITTED BY Pencacah']) ? (int)$row[$col_map['SUBMITTED BY Pencacah']] : 0;
            $submitted_respondent = isset($col_map['SUBMITTED RESPONDENT']) ? (int)$row[$col_map['SUBMITTED RESPONDENT']] : 0;
            $approved_by_pengawas = isset($col_map['APPROVED BY Pengawas']) ? (int)$row[$col_map['APPROVED BY Pengawas']] : 0;
            $rejected_by_pengawas = isset($col_map['REJECTED BY Pengawas']) ? (int)$row[$col_map['REJECTED BY Pengawas']] : 0;
            $rejected_by_admin_kabupaten = isset($col_map['REJECTED BY Admin Kabupaten']) ? (int)$row[$col_map['REJECTED BY Admin Kabupaten']] : 0;
            $revoked_by_pengawas = isset($col_map['REVOKED BY Pengawas']) ? (int)$row[$col_map['REVOKED BY Pengawas']] : 0;
            
            // Lakukan lookup nama asli & PML
            $email_lower = strtolower($username);
            $real_name = isset($email_to_name[$email_lower]) ? $email_to_name[$email_lower] : '';
            $pml_name = isset($email_to_pml[$email_lower]) ? $email_to_pml[$email_lower] : '';

            
            $stmt->execute([
                ':username' => $username,
                ':role' => $role,
                ':total' => $total,
                ':open_count' => $open_count,
                ':draft_count' => $draft_count,
                ':submitted_by_pencacah' => $submitted_by_pencacah,
                ':submitted_respondent' => $submitted_respondent,
                ':approved_by_pengawas' => $approved_by_pengawas,
                ':rejected_by_pengawas' => $rejected_by_pengawas,
                ':rejected_by_admin_kabupaten' => $rejected_by_admin_kabupaten,
                ':revoked_by_pengawas' => $revoked_by_pengawas,
                ':real_name' => $real_name,
                ':pml_name' => $pml_name
            ]);
            $rows_count++;
        }

        // Simpan metadata upload
        $stmt_meta = $pdo->prepare("
            INSERT INTO upload_metadata (meta_key, meta_value) 
            VALUES ('last_upload_petugas', :ts) 
            ON DUPLICATE KEY UPDATE meta_value = :ts
        ");
        $stmt_meta->execute([':ts' => $formatted_ts]);

    } elseif ($type === 'sls') {
        // Validasi kolom wajib untuk SLS
        $required = ['regionCode', 'totalRegion', 'username', 'OPEN', 'DRAFT'];
        foreach ($required as $req) {
            if (!isset($col_map[$req])) {
                fclose($handle);
                throw new Exception("Kolom wajib tidak ditemukan di CSV SLS: $req");
            }
        }

        // Hapus data SLS lama
        $pdo->exec("DELETE FROM sls");

        $stmt = $pdo->prepare("
            INSERT INTO sls (
                region_code, username, role, total_region, open_count, draft_count, 
                submitted_by_pencacah, submitted_respondent, 
                approved_by_pengawas, rejected_by_pengawas, 
                rejected_by_admin_kabupaten, revoked_by_pengawas,
                nmsls, nmdesa, nmkec, nmkab
            ) VALUES (
                :region_code, :username, :role, :total_region, :open_count, :draft_count,
                :submitted_by_pencacah, :submitted_respondent,
                :approved_by_pengawas, :rejected_by_pengawas,
                :rejected_by_admin_kabupaten, :revoked_by_pengawas,
                :nmsls, :nmdesa, :nmkec, :nmkab
            )
        ");

        while (($row = fgetcsv($handle, 0, ';')) !== false) {
            if (count($row) < count($header)) continue;
            
            $region_code = trim($row[$col_map['regionCode']]);
            if (empty($region_code)) continue;
            
            $username = trim($row[$col_map['username']]);
            $username_lower = strtolower($username);
            
            $role = isset($col_map['role']) ? trim($row[$col_map['role']]) : 'Pencacah';
            $total_region = (int)$row[$col_map['totalRegion']];

            $open_count = (int)$row[$col_map['OPEN']];
            $draft_count = (int)$row[$col_map['DRAFT']];
            
            $submitted_by_pencacah = isset($col_map['SUBMITTED BY Pencacah']) ? (int)$row[$col_map['SUBMITTED BY Pencacah']] : 0;
            $submitted_respondent = isset($col_map['SUBMITTED RESPONDENT']) ? (int)$row[$col_map['SUBMITTED RESPONDENT']] : 0;
            $approved_by_pengawas = isset($col_map['APPROVED BY Pengawas']) ? (int)$row[$col_map['APPROVED BY Pengawas']] : 0;
            $rejected_by_pengawas = isset($col_map['REJECTED BY Pengawas']) ? (int)$row[$col_map['REJECTED BY Pengawas']] : 0;
            $rejected_by_admin_kabupaten = isset($col_map['REJECTED BY Admin Kabupaten']) ? (int)$row[$col_map['REJECTED BY Admin Kabupaten']] : 0;
            $revoked_by_pengawas = isset($col_map['REVOKED BY Pengawas']) ? (int)$row[$col_map['REVOKED BY Pengawas']] : 0;
            
            // Lakukan lookup info wilayah SLS
            $nmsls = '';
            $nmdesa = '';
            $nmkec = '';
            $nmkab = '';
            
            if (isset($sls_to_info[$region_code])) {
                $info = $sls_to_info[$region_code];
                $nmsls = $info['nmsls'];
                $nmdesa = $info['nmdesa'];
                $nmkec = $info['nmkec'];
                $nmkab = $info['nmkab'];
            }
            
            $stmt->execute([
                ':region_code' => $region_code,
                ':username' => $username,
                ':role' => $role,
                ':total_region' => $total_region,
                ':open_count' => $open_count,
                ':draft_count' => $draft_count,
                ':submitted_by_pencacah' => $submitted_by_pencacah,
                ':submitted_respondent' => $submitted_respondent,
                ':approved_by_pengawas' => $approved_by_pengawas,
                ':rejected_by_pengawas' => $rejected_by_pengawas,
                ':rejected_by_admin_kabupaten' => $rejected_by_admin_kabupaten,
                ':revoked_by_pengawas' => $revoked_by_pengawas,
                ':nmsls' => $nmsls,
                ':nmdesa' => $nmdesa,
                ':nmkec' => $nmkec,
                ':nmkab' => $nmkab
            ]);
            $rows_count++;
        }

        // Simpan metadata upload
        $stmt_meta = $pdo->prepare("
            INSERT INTO upload_metadata (meta_key, meta_value) 
            VALUES ('last_upload_sls', :ts) 
            ON DUPLICATE KEY UPDATE meta_value = :ts
        ");
        $stmt_meta->execute([':ts' => $formatted_ts]);
    } elseif ($type === 'alokasi') {
        // Read header & map columns
        $col_map = array_flip($header);
        
        // Validasi kolom wajib untuk Alokasi
        $required = ['id_subsls', 'PENCACAH', 'PENGAWAS', 'PML (ID Sobat)', 'PPL (ID Sobat)', 'No HP PML', 'No HP PPL'];
        foreach ($required as $req) {
            if (!isset($col_map[$req])) {
                fclose($handle);
                throw new Exception("Kolom wajib tidak ditemukan di CSV Alokasi: $req");
            }
        }
        
        $records = [];
        $email_to_names = [];
        $sls_to_info = [];
        
        // Helper function for parsing Sobat ID
        $parse_sobat = function($val) {
            $val = trim($val);
            if (empty($val)) {
                return ['', null];
            }
            if (preg_match('/^(.*?)\s*\((\d+)\)\s*$/', $val, $matches)) {
                return [trim($matches[1]), (int)$matches[2]];
            }
            return [$val, null];
        };
        
        $cast_int = function($v) {
            $v = trim($v);
            return is_numeric($v) ? (int)$v : 0;
        };
        
        while (($row = fgetcsv($handle, 0, ';')) !== false) {
            if (count($row) < count($header)) continue;
            
            $id_subsls = trim($row[$col_map['id_subsls']]);
            if (empty($id_subsls)) continue;
            
            $pencacah = trim($row[$col_map['PENCACAH']]);
            $pengawas = trim($row[$col_map['PENGAWAS']]);
            $pml_sobat = trim($row[$col_map['PML (ID Sobat)']]);
            $ppl_sobat = trim($row[$col_map['PPL (ID Sobat)']]);
            $no_hp_pml = trim($row[$col_map['No HP PML']]);
            $no_hp_ppl = trim($row[$col_map['No HP PPL']]);
            
            list($pml_name, $pml_id) = $parse_sobat($pml_sobat);
            list($ppl_name, $ppl_id) = $parse_sobat($ppl_sobat);
            
            $record = [
                'kdprov' => isset($col_map['kdprov']) ? $cast_int($row[$col_map['kdprov']]) : 0,
                'kdkab' => isset($col_map['kdkab']) ? $cast_int($row[$col_map['kdkab']]) : 0,
                'kdkec' => isset($col_map['kdkec']) ? $cast_int($row[$col_map['kdkec']]) : 0,
                'kddesa' => isset($col_map['kddesa']) ? $cast_int($row[$col_map['kddesa']]) : 0,
                'kdsls' => isset($col_map['kdsls']) ? $cast_int($row[$col_map['kdsls']]) : 0,
                'kdsubsls' => isset($col_map['kdsubsls']) ? $cast_int($row[$col_map['kdsubsls']]) : 0,
                'id_subsls' => (float)$id_subsls,
                'nmprov' => isset($col_map['nmprov']) ? trim($row[$col_map['nmprov']]) : '',
                'nmkab' => isset($col_map['nmkab']) ? trim($row[$col_map['nmkab']]) : '',
                'nmkec' => isset($col_map['nmkec']) ? trim($row[$col_map['nmkec']]) : '',
                'nmdesa' => isset($col_map['nmdesa']) ? trim($row[$col_map['nmdesa']]) : '',
                'nmsls' => isset($col_map['nmsls']) ? trim($row[$col_map['nmsls']]) : '',
                'nmsubsls' => isset($col_map['nmsubsls']) ? trim($row[$col_map['nmsubsls']]) : '',
                'PENGAWAS' => $pengawas,
                'PENCACAH' => $pencacah,
                'PML' => $pml_name,
                'PPL' => $ppl_name,
                'ID PML' => $pml_id,
                'ID PPL' => $ppl_id,
                'PML (ID Sobat)' => $pml_sobat,
                'PPL (ID Sobat)' => $ppl_sobat,
                'No HP PML' => $no_hp_pml,
                'No HP PPL' => $no_hp_ppl
            ];
            
            $records[] = $record;
            
            if (!empty($pencacah)) {
                $email_lower = strtolower($pencacah);
                $email_to_names[$email_lower] = [
                    'real_name' => $ppl_name,
                    'pml_name' => $pml_name
                ];
            }
            
            $sls_to_info[$id_subsls] = [
                'nmsls' => $record['nmsls'],
                'nmdesa' => $record['nmdesa'],
                'nmkec' => $record['nmkec'],
                'nmkab' => $record['nmkab']
            ];
            
            $rows_count++;
        }
        
        // 1. Tulis ke file alokasi_petugas.json
        $api_json_path = __DIR__ . '/alokasi_petugas.json';
        $data_json_path = __DIR__ . '/../data/json/alokasi_petugas.json';
        
        $json_str = json_encode($records, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        file_put_contents($api_json_path, $json_str);
        if (is_dir(dirname($data_json_path))) {
            file_put_contents($data_json_path, $json_str);
        }
        
        // 2. Sinkronisasikan database: Petugas
        $stmt_petugas = $pdo->prepare("
            UPDATE petugas 
            SET real_name = :real_name, pml_name = :pml_name 
            WHERE LOWER(TRIM(username)) = :username
        ");
        
        $updated_petugas = 0;
        foreach ($email_to_names as $email => $names) {
            $real_name = $names['real_name'];
            $pml_name = $names['pml_name'];
            
            $stmt_petugas->execute([
                ':real_name' => $real_name,
                ':pml_name' => $pml_name,
                ':username' => $email
            ]);
            $updated_petugas += $stmt_petugas->rowCount();
        }
        
        // 3. Sinkronisasikan database: SLS
        $stmt_sls = $pdo->prepare("
            UPDATE sls 
            SET nmsls = :nmsls, nmdesa = :nmdesa, nmkec = :nmkec, nmkab = :nmkab 
            WHERE region_code = :region_code
        ");
        
        $updated_sls = 0;
        foreach ($sls_to_info as $region_code => $info) {
            $stmt_sls->execute([
                ':nmsls' => $info['nmsls'],
                ':nmdesa' => $info['nmdesa'],
                ':nmkec' => $info['nmkec'],
                ':nmkab' => $info['nmkab'],
                ':region_code' => $region_code
            ]);
            $updated_sls += $stmt_sls->rowCount();
        }
        
        // Simpan metadata upload
        $stmt_meta = $pdo->prepare("
            INSERT INTO upload_metadata (meta_key, meta_value) 
            VALUES ('last_upload_alokasi', :ts) 
            ON DUPLICATE KEY UPDATE meta_value = :ts
        ");
        $stmt_meta->execute([':ts' => $formatted_ts]);
        
        fclose($handle);
        $pdo->commit();
        
        echo json_encode([
            'status' => 'success',
            'message' => "Berhasil memperbarui alokasi petugas. " . number_format($rows_count) . " wilayah dipetakan. Update DB: " . $updated_petugas . " petugas, " . $updated_sls . " SLS.",
            'timestamp' => $formatted_ts
        ]);
        exit(0);
    } elseif ($type === 'target_petugas_static') {
        // Validasi kolom wajib untuk petugas
        $required = ['username', 'total'];
        foreach ($required as $req) {
            if (!isset($col_map[$req])) {
                fclose($handle);
                throw new Exception("Kolom wajib tidak ditemukan di CSV Target Statis Petugas: $req");
            }
        }

        // Hapus data lama
        $pdo->exec("DELETE FROM petugas_static_targets");

        $stmt = $pdo->prepare("
            INSERT INTO petugas_static_targets (username, total_static) 
            VALUES (:username, :total_static)
        ");

        $rows_count = 0;
        while (($row = fgetcsv($handle, 0, ';')) !== false) {
            if (count($row) < count($header)) continue;
            
            $username = trim($row[$col_map['username']]);
            if (empty($username)) continue;
            
            $total_static = (int)$row[$col_map['total']];
            
            $stmt->execute([
                ':username' => $username,
                ':total_static' => $total_static
            ]);
            $rows_count++;
        }
        
        // Simpan metadata
        $stmt_meta = $pdo->prepare("
            INSERT INTO upload_metadata (meta_key, meta_value) 
            VALUES ('last_upload_target_petugas_static', :ts) 
            ON DUPLICATE KEY UPDATE meta_value = :ts
        ");
        $stmt_meta->execute([':ts' => $formatted_ts]);

        fclose($handle);
        $pdo->commit();

        echo json_encode([
            'status' => 'success',
            'message' => "Berhasil mengunggah target statis untuk " . number_format($rows_count) . " petugas.",
            'timestamp' => $formatted_ts
        ]);
        exit(0);

    } elseif ($type === 'target_sls_static') {
        // Validasi kolom wajib untuk SLS
        $region_key = isset($col_map['regionCode']) ? 'regionCode' : (isset($col_map['id_subsls']) ? 'id_subsls' : '');
        $target_key = isset($col_map['totalRegion']) ? 'totalRegion' : (isset($col_map['total']) ? 'total' : '');

        if (empty($region_key) || empty($target_key)) {
            fclose($handle);
            throw new Exception("Kolom wajib (regionCode/id_subsls dan totalRegion/total) tidak ditemukan di CSV Target Statis SLS.");
        }

        // Hapus data lama
        $pdo->exec("DELETE FROM sls_static_targets");

        $stmt = $pdo->prepare("
            INSERT INTO sls_static_targets (region_code, total_region_static) 
            VALUES (:region_code, :total_region_static)
        ");

        $rows_count = 0;
        while (($row = fgetcsv($handle, 0, ';')) !== false) {
            if (count($row) < count($header)) continue;
            
            $region_code = trim($row[$col_map[$region_key]]);
            if (empty($region_code)) continue;
            
            $total_region_static = (int)$row[$col_map[$target_key]];
            
            $stmt->execute([
                ':region_code' => $region_code,
                ':total_region_static' => $total_region_static
            ]);
            $rows_count++;
        }
        
        // Simpan metadata
        $stmt_meta = $pdo->prepare("
            INSERT INTO upload_metadata (meta_key, meta_value) 
            VALUES ('last_upload_target_sls_static', :ts) 
            ON DUPLICATE KEY UPDATE meta_value = :ts
        ");
        $stmt_meta->execute([':ts' => $formatted_ts]);

        fclose($handle);
        $pdo->commit();

        echo json_encode([
            'status' => 'success',
            'message' => "Berhasil mengunggah target statis untuk " . number_format($rows_count) . " wilayah SLS.",
            'timestamp' => $formatted_ts
        ]);
        exit(0);
    }

    fclose($handle);
    $pdo->commit();

    echo json_encode([
        'status' => 'success',
        'message' => "Berhasil memproses dan mengunggah data " . number_format($rows_count) . " baris.",
        'timestamp' => $formatted_ts
    ]);

} catch (Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage()
    ]);
}
