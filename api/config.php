<?php
// api/config.php
date_default_timezone_set('Asia/Makassar');

// --- DATABASE CONFIGURATION ---
// Sesuaikan kredensial di bawah ini apabila dideploy ke server produksi (misal: cPanel/Hosting)
define('DB_HOST', 'localhost');
define('DB_PORT', '3306');
define('DB_USER', 'root');
define('DB_PASS', 'root'); // Masukkan password database Anda
define('DB_NAME', 'microsite_pegawai');

// define('DB_USER', 'barrustat7300_dbuser');
// define('DB_PASS', 'cotoMakassar90');
// define('DB_NAME', 'barrustat7300_microsite_pegawai');

/**
 * Mendapatkan koneksi PDO ke database MySQL dengan sistem auto-fallback kredensial
 */
function get_db_connection() {
    $configs = [
        // Kredensial Produksi Kustom Utama
        ['host' => DB_HOST, 'port' => DB_PORT, 'user' => DB_USER, 'pass' => DB_PASS],
        // Fallback default MAMP (port 8889, root/root)
        ['host' => '127.0.0.1', 'port' => '8889', 'user' => 'root', 'pass' => 'root'],
        ['host' => 'localhost', 'port' => '8889', 'user' => 'root', 'pass' => 'root'],
        // Fallback default XAMPP / Standar (port 3306, root/no password)
        ['host' => '127.0.0.1', 'port' => '3306', 'user' => 'root', 'pass' => ''],
        ['host' => 'localhost', 'port' => '3306', 'user' => 'root', 'pass' => ''],
        // Fallback standar dengan password (port 3306, root/root)
        ['host' => '127.0.0.1', 'port' => '3306', 'user' => 'root', 'pass' => 'root'],
        ['host' => 'localhost', 'port' => '3306', 'user' => 'root', 'pass' => 'root']
    ];

    $pdo = null;
    $error = "";

    // 1. Coba koneksi ke MySQL server (tanpa memilih database dulu)
    foreach ($configs as $config) {
        try {
            $dsn = "mysql:host={$config['host']};port={$config['port']};charset=utf8mb4";
            $pdo = new PDO($dsn, $config['user'], $config['pass'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_TIMEOUT => 2
            ]);
            break; // Berhasil terhubung
        } catch (PDOException $e) {
            $error = $e->getMessage();
        }
    }

    if (!$pdo) {
        throw new Exception("Gagal menghubungkan ke database MySQL. Error terakhir: " . $error);
    }

    // 2. Buat database jika belum ada
    $db_name = DB_NAME;
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `$db_name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE `$db_name`");

    // 3. Buat tabel-tabel jika belum ada
    create_tables_if_not_exist($pdo);

    return $pdo;
}

/**
 * Membuat tabel petugas, sls, dan metadata jika belum ada
 */
function create_tables_if_not_exist($pdo) {
    // Tabel Metadata Upload
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS upload_metadata (
            meta_key VARCHAR(50) PRIMARY KEY,
            meta_value VARCHAR(255) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    // Tabel Petugas
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS petugas (
            username VARCHAR(150) PRIMARY KEY,
            role VARCHAR(50) DEFAULT 'Pencacah',
            total INT DEFAULT 0,
            open_count INT DEFAULT 0,
            draft_count INT DEFAULT 0,
            submitted_by_pencacah INT DEFAULT 0,
            submitted_respondent INT DEFAULT 0,
            approved_by_pengawas INT DEFAULT 0,
            rejected_by_pengawas INT DEFAULT 0,
            rejected_by_admin_kabupaten INT DEFAULT 0,
            revoked_by_pengawas INT DEFAULT 0,
            real_name VARCHAR(150) DEFAULT '',
            pml_name VARCHAR(150) DEFAULT '',
            last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    // Cek apakah tabel sls memiliki kolom 'id' (jika sudah ada tapi tidak punya 'id', hapus dulu)
    $has_id = false;
    try {
        $pdo->query("SELECT id FROM sls LIMIT 1");
        $has_id = true;
    } catch (PDOException $e) {
        // Kolom 'id' tidak ada
    }

    if (!$has_id) {
        $pdo->exec("DROP TABLE IF EXISTS sls");
    }

    // Tabel SLS (menggunakan id auto_increment sebagai PRIMARY KEY karena region_code bisa duplikat untuk petugas yang berbeda)
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS sls (
            id INT AUTO_INCREMENT PRIMARY KEY,
            region_code VARCHAR(50) NOT NULL,
            username VARCHAR(150) DEFAULT '',
            role VARCHAR(50) DEFAULT 'Pencacah',
            total_region INT DEFAULT 0,
            open_count INT DEFAULT 0,
            draft_count INT DEFAULT 0,
            submitted_by_pencacah INT DEFAULT 0,
            submitted_respondent INT DEFAULT 0,
            approved_by_pengawas INT DEFAULT 0,
            rejected_by_pengawas INT DEFAULT 0,
            rejected_by_admin_kabupaten INT DEFAULT 0,
            revoked_by_pengawas INT DEFAULT 0,
            nmsls VARCHAR(150) DEFAULT '',
            nmdesa VARCHAR(150) DEFAULT '',
            nmkec VARCHAR(150) DEFAULT '',
            nmkab VARCHAR(150) DEFAULT '',
            last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    // Tabel Manajerial Categories
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS manajerial_categories (
            id VARCHAR(50) PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            icon VARCHAR(100) DEFAULT 'fa-solid fa-link',
            color VARCHAR(50) DEFAULT 'var(--orange-primary)',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    // Tabel Manajerial Links
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS manajerial_links (
            id INT AUTO_INCREMENT PRIMARY KEY,
            category VARCHAR(50) NOT NULL,
            title VARCHAR(255) NOT NULL,
            description TEXT,
            url TEXT NOT NULL,
            tags VARCHAR(255) DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    // Tabel Target Statis Petugas (PPL)
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS petugas_static_targets (
            username VARCHAR(150) PRIMARY KEY,
            total_static INT DEFAULT 0
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    // Tabel Target Statis SLS
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS sls_static_targets (
            region_code VARCHAR(50) PRIMARY KEY,
            total_region_static INT DEFAULT 0
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");


    // Seeding awal data kategori manajerial jika kosong
    seed_categories_if_empty($pdo);

    // Seeding awal data link manajerial jika kosong
    seed_links_if_empty($pdo);
}

/**
 * Seeding awal data kategori manajerial jika kosong
 */
function seed_categories_if_empty($pdo) {
    $count = $pdo->query("SELECT COUNT(*) FROM manajerial_categories")->fetchColumn();
    if ($count > 0) {
        return; // Sudah ada data, lewati
    }

    $default_categories = [
        ['id' => 'pedoman', 'name' => 'Buku Pedoman & Teknis', 'icon' => 'fa-solid fa-book-open', 'color' => 'var(--orange-primary)'],
        ['id' => 'aplikasi', 'name' => 'Aplikasi & Portal', 'icon' => 'fa-solid fa-laptop-code', 'color' => '#2563eb'],
        ['id' => 'template', 'name' => 'Template & Administrasi', 'icon' => 'fa-solid fa-file-invoice', 'color' => '#16a34a'],
        ['id' => 'kontak', 'name' => 'Kontak & Grup Koordinasi', 'icon' => 'fa-solid fa-circle-nodes', 'color' => '#d97706']
    ];

    $stmt = $pdo->prepare("
        INSERT INTO manajerial_categories (id, name, icon, color)
        VALUES (:id, :name, :icon, :color)
    ");

    foreach ($default_categories as $cat) {
        $stmt->execute([
            ':id' => $cat['id'],
            ':name' => $cat['name'],
            ':icon' => $cat['icon'],
            ':color' => $cat['color']
        ]);
    }
}


/**
 * Seeding awal data link manajerial jika kosong
 */
function seed_links_if_empty($pdo) {
    $count = $pdo->query("SELECT COUNT(*) FROM manajerial_links")->fetchColumn();
    if ($count > 0) {
        return; // Sudah ada data, lewati seeding
    }

    $default_links = [
        [
            'category' => 'pedoman',
            'title' => 'Buku Pedoman Petugas Pencacah (PPL)',
            'description' => 'Panduan teknis bagi petugas pencacah di lapangan untuk pengisian kuesioner dan tata cara wawancara SE 2026.',
            'url' => 'https://barrukab.bps.go.id/pedoman-ppl-se2026',
            'tags' => 'Pedoman,PPL,Teknis'
        ],
        [
            'category' => 'pedoman',
            'title' => 'Buku Pedoman Pengawas Lapangan (PML)',
            'description' => 'Panduan pengawasan, pemeriksaan dokumen, dan tata cara monitoring progres petugas pencacah bagi PML.',
            'url' => 'https://barrukab.bps.go.id/pedoman-pml-se2026',
            'tags' => 'Pedoman,PML,Supervisi'
        ],
        [
            'category' => 'pedoman',
            'title' => 'Buku Klasifikasi Baku Lapangan Usaha Indonesia (KBLI 2025/2026)',
            'description' => 'Rujukan resmi pengkodean lapangan usaha ekonomi masyarakat untuk klasifikasi sektor industri.',
            'url' => 'https://kbli.bps.go.id',
            'tags' => 'KBLI,Rujukan,Sektor Usaha'
        ],
        [
            'category' => 'pedoman',
            'title' => 'Kuesioner C.SE2026.P (Contoh Formulir)',
            'description' => 'File contoh formulir kuesioner Sensus Ekonomi 2026 dalam format PDF untuk latihan pengisian.',
            'url' => 'https://barrukab.bps.go.id/kuesioner-se2026-sample',
            'tags' => 'Formulir,PDF,Latihan'
        ],
        [
            'category' => 'aplikasi',
            'title' => 'Web Monitoring Mitra BPS Barru',
            'description' => 'Portal pemantauan alokasi beban kerja petugas dan evaluasi capaian harian SLS.',
            'url' => 'https://mitra.bps.go.id/monitoring-barru',
            'tags' => 'Web,Monitoring,Mitra'
        ],
        [
            'category' => 'aplikasi',
            'title' => 'Portal Entry Data Sensus Ekonomi (SE2026)',
            'description' => 'Halaman resmi pengentrian data dokumen hasil pencacahan SLS ke database server pusat.',
            'url' => 'https://se2026.bps.go.id/entry',
            'tags' => 'Entry,Database,Input'
        ],
        [
            'category' => 'aplikasi',
            'title' => 'Web GIS Wilkerstat (Peta SLS)',
            'description' => 'Aplikasi peta digital muatan SLS/RT untuk navigasi peta batas wilayah tugas PPL.',
            'url' => 'https://wilkerstat.bps.go.id/map',
            'tags' => 'GIS,Peta,Batas SLS'
        ],
        [
            'category' => 'template',
            'title' => 'Formulir Laporan Mingguan PML',
            'description' => 'Template laporan berkala pengawas untuk diserahkan ke penanggung jawab kabupaten.',
            'url' => 'https://barrukab.bps.go.id/templates/laporan-mingguan-pml.xlsx',
            'tags' => 'Laporan,Excel,PML'
        ],
        [
            'category' => 'template',
            'title' => 'Template Surat Perintah Kerja (SPK) Mitra',
            'description' => 'Format dokumen kontrak kerja sama resmi untuk pengisian administrasi kontrak mitra sensus.',
            'url' => 'https://barrukab.bps.go.id/templates/spk-mitra-se2026.docx',
            'tags' => 'SPK,Kontrak,Mitra'
        ],
        [
            'category' => 'template',
            'title' => 'Form Rekapitulasi Hasil SLS (SE2026-Rekap)',
            'description' => 'Lembar kerja rekapitulasi data SLS untuk mempermudah PML mencocokkan dokumen.',
            'url' => 'https://barrukab.bps.go.id/templates/rekap-sls.xlsx',
            'tags' => 'Rekap,Excel,SLS'
        ],
        [
            'category' => 'template',
            'title' => 'Surat Pernyataan Selesai Pencacahan Lapangan',
            'description' => 'Template surat pernyataan resmi penyerahan hasil kerja pencacahan lapangan oleh petugas.',
            'url' => 'https://barrukab.bps.go.id/templates/surat-pernyataan-selesai.docx',
            'tags' => 'Surat Pernyataan,Selesai,Administrasi'
        ],
        [
            'category' => 'kontak',
            'title' => 'Hotline WhatsApp BPS Kabupaten Barru',
            'description' => 'Saluran komunikasi respons cepat BPS Barru untuk menanyakan kendala lapangan.',
            'url' => 'https://wa.me/6281234567890',
            'tags' => 'Hotline,WhatsApp,BPS Barru'
        ],
        [
            'category' => 'kontak',
            'title' => 'Grup Koordinasi Utama PPL & PML Barru',
            'description' => 'Tautan undangan grup WhatsApp koordinasi teknis pencacahan dan pengawasan lapangan.',
            'url' => 'https://chat.whatsapp.com/invite/exampleSE2026Barru',
            'tags' => 'WhatsApp Group,Koordinasi,PPL-PML'
        ],
        [
            'category' => 'kontak',
            'title' => 'Layanan Pengaduan IT & Aplikasi SE2026',
            'description' => 'Formulir pelaporan jika terjadi kendala sistem pada website entry atau web monitoring.',
            'url' => 'https://barrukab.bps.go.id/layanan-pengaduan-it',
            'tags' => 'Support,Tiket,IT Helpdesk'
        ]
    ];

    $stmt = $pdo->prepare("
        INSERT INTO manajerial_links (category, title, description, url, tags)
        VALUES (:category, :title, :description, :url, :tags)
    ");

    foreach ($default_links as $link) {
        $stmt->execute([
            ':category' => $link['category'],
            ':title' => $link['title'],
            ':description' => $link['description'],
            ':url' => $link['url'],
            ':tags' => $link['tags']
        ]);
    }
}


/**
 * Seeding awal database dari file JSON yang ada jika database dalam kondisi kosong
 */
function seed_db_if_empty($pdo) {
    // Cek apakah tabel petugas sudah berisi data
    $count = $pdo->query("SELECT COUNT(*) FROM petugas")->fetchColumn();
    if ($count > 0) {
        return; // Sudah ada data, lewati seeding
    }

    $json_dir = __DIR__ . '/../data/json/';
    if (!is_dir($json_dir)) {
        return;
    }

    // Cari file JSON backup yang paling baru (diawali angka timestamp, abaikan alokasi_petugas.json)
    $petugas_files = glob($json_dir . '[0-9]*_petugas.json');
    $sls_files = glob($json_dir . '[0-9]*_sls.json');

    if (empty($petugas_files) || empty($sls_files)) {
        return; // Tidak ada file JSON backup
    }

    // Urutkan menurun agar yang terbaru di index pertama
    rsort($petugas_files);
    rsort($sls_files);

    $latest_petugas_file = $petugas_files[0];
    $latest_sls_file = $sls_files[0];

    // Mulai transaction untuk keamanan seeding
    $pdo->beginTransaction();

    try {
        // Seeding petugas
        $petugas_data = json_decode(file_get_contents($latest_petugas_file), true);
        if ($petugas_data) {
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

            foreach ($petugas_data as $p) {
                $stmt->execute([
                    ':username' => $p['username'] ?? '',
                    ':role' => $p['role'] ?? 'Pencacah',
                    ':total' => (int)($p['total'] ?? 0),
                    ':open_count' => (int)($p['OPEN'] ?? 0),
                    ':draft_count' => (int)($p['DRAFT'] ?? 0),
                    ':submitted_by_pencacah' => (int)($p['SUBMITTED BY Pencacah'] ?? 0),
                    ':submitted_respondent' => (int)($p['SUBMITTED RESPONDENT'] ?? 0),
                    ':approved_by_pengawas' => (int)($p['APPROVED BY Pengawas'] ?? 0),
                    ':rejected_by_pengawas' => (int)($p['REJECTED BY Pengawas'] ?? 0),
                    ':rejected_by_admin_kabupaten' => (int)($p['REJECTED BY Admin Kabupaten'] ?? 0),
                    ':revoked_by_pengawas' => (int)($p['REVOKED BY Pengawas'] ?? 0),
                    ':real_name' => $p['real_name'] ?? '',
                    ':pml_name' => $p['pml_name'] ?? ''
                ]);
            }
        }

        // Seeding SLS
        $sls_data = json_decode(file_get_contents($latest_sls_file), true);
        if ($sls_data) {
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

            foreach ($sls_data as $s) {
                $stmt->execute([
                    ':region_code' => $s['regionCode'] ?? '',
                    ':username' => $s['username'] ?? '',
                    ':role' => $s['role'] ?? 'Pencacah',
                    ':total_region' => (int)($s['totalRegion'] ?? 0),
                    ':open_count' => (int)($s['OPEN'] ?? 0),
                    ':draft_count' => (int)($s['DRAFT'] ?? 0),
                    ':submitted_by_pencacah' => (int)($s['SUBMITTED BY Pencacah'] ?? 0),
                    ':submitted_respondent' => (int)($s['SUBMITTED RESPONDENT'] ?? 0),
                    ':approved_by_pengawas' => (int)($s['APPROVED BY Pengawas'] ?? 0),
                    ':rejected_by_pengawas' => (int)($s['REJECTED BY Pengawas'] ?? 0),
                    ':rejected_by_admin_kabupaten' => (int)($s['REJECTED BY Admin Kabupaten'] ?? 0),
                    ':revoked_by_pengawas' => (int)($s['REVOKED BY Pengawas'] ?? 0),
                    ':nmsls' => $s['nmsls'] ?? '',
                    ':nmdesa' => $s['nmdesa'] ?? '',
                    ':nmkec' => $s['nmkec'] ?? '',
                    ':nmkab' => $s['nmkab'] ?? ''
                ]);
            }
        }

        // Tentukan timestamp awal berdasarkan penamaan file JSON (contoh: 20260621_21.05_petugas.json)
        $filename = basename($latest_petugas_file);
        $formatted_ts = date("d F Y, H:i:s");
        if (preg_match('/^(\d{4})(\d{2})(\d{2})_(\d{2})\.(\d{2})/', $filename, $matches)) {
            $year = $matches[1];
            $month = (int)$matches[2];
            $day = (int)$matches[3];
            $hour = $matches[4];
            $minute = $matches[5];
            $months_id = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
            $formatted_ts = "$day " . $months_id[$month - 1] . " $year, $hour:$minute:00";
        }

        $stmt_meta = $pdo->prepare("
            INSERT INTO upload_metadata (meta_key, meta_value) 
            VALUES ('last_upload_petugas', :ts), ('last_upload_sls', :ts)
            ON DUPLICATE KEY UPDATE meta_value = :ts
        ");
        $stmt_meta->execute([':ts' => $formatted_ts]);

        $pdo->commit();
    } catch (Exception $e) {
        $pdo->rollBack();
        // Skip seeding error agar koneksi tetap bisa berlanjut, tapi data akan kosong
    }
}
