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
    if ($type !== 'petugas' && $type !== 'sls') {
        throw new Exception("Parameter 'type' tidak valid (harus 'petugas' atau 'sls').");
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

        while (($row = fgetcsv($handle, 0, ';')) !== false) {
            // Abaikan baris kosong
            if (count($row) < count($header)) continue;
            
            $username = trim($row[$col_map['username']]);
            if (empty($username)) continue;
            $username_lower = strtolower($username);
            if ($username_lower === 'nurulaziza512@gmail.com' || $username_lower === 'anggianggrenys@gmail.com') {
                continue;
            }
            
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
            if ($email_lower === 'hamdiacilo5@gmail.com') {
                $real_name = 'Amiruddin';
            } elseif ($email_lower === 'hajarekalestar96@gmail.com') {
                $real_name = 'Hajar Eka Lestari';
            } elseif ($email_lower === 'rahulramli399@gmail.com') {
                $real_name = 'Rahul';
            } elseif ($email_lower === 'fitrahsalsabilahafid@gmail.com') {
                $real_name = 'Fitra Salsabila';
            } elseif ($email_lower === 'sk.abd.rahman.haktab05@gmail.com') {
                $real_name = 'Sk.Abd.Rahman Haktab';
            } else {
                $real_name = isset($email_to_name[$email_lower]) ? $email_to_name[$email_lower] : '';
            }
            $pml_name = isset($email_to_pml[$email_lower]) ? $email_to_pml[$email_lower] : '';
            if (empty($pml_name) || $email_lower === 'fitrahsalsabilahafid@gmail.com' || $email_lower === 'sk.abd.rahman.haktab05@gmail.com') {
                if ($email_lower === 'fitrahsalsabilahafid@gmail.com') {
                    $pml_name = 'Fiqhi Nurul Hidayat';
                } elseif ($email_lower === 'sk.abd.rahman.haktab05@gmail.com') {
                    $pml_name = 'Verawaty Sudarmin';
                }
            }
            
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
            if ($username_lower === 'nurulaziza512@gmail.com' || $username_lower === 'anggianggrenys@gmail.com') {
                continue;
            }
            // Region 7310020006000400 hanya milik Sukmawati (salwaatala12@gmail.com)
            if ($region_code === '7310020006000400' && $username_lower !== 'salwaatala12@gmail.com') {
                continue;
            }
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
