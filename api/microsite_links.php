<?php
// api/microsite_links.php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Admin-Password");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once __DIR__ . '/config.php';

define('ADMIN_PASSWORD', 'iyatawwa10');

try {
    $pdo = get_db_connection();
} catch (Exception $e) {
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    exit();
}

// --- Ensure table exists and is seeded ---
try {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS microsite_links (
            id INT AUTO_INCREMENT PRIMARY KEY,
            section VARCHAR(100) NOT NULL DEFAULT 'Umum',
            section_emoji VARCHAR(20) DEFAULT '📌',
            icon_emoji VARCHAR(20) DEFAULT '🔗',
            title VARCHAR(200) NOT NULL,
            description VARCHAR(500) DEFAULT '',
            url TEXT NOT NULL,
            sort_order INT DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // Seed default data only if table is empty
    $count = $pdo->query("SELECT COUNT(*) FROM microsite_links")->fetchColumn();
    if ($count == 0) {
        $seed = [
            // Section: Materi Pembelajaran
            ['📌 Materi Pembelajaran', '📌', '📖', 'Bahan Tayang', 'Materi pelatihan petugas SE2026', 'https://drive.google.com/drive/folders/1ok4nqFSHIuSts33LooUbogjy5SVtOH9G?usp=drive_link', 1],
            ['📌 Materi Pembelajaran', '📌', '📚', 'Buku Pedoman', 'Buku Pedoman Pelaksanaan SE2026', 'https://drive.google.com/drive/folders/1MifWV2tW0MKPe-05Lz3h1CLqxbgcJQ0U?usp=drive_link', 2],
            ['📌 Materi Pembelajaran', '📌', '📄', 'Instrumen', 'Instrumen SE2026: Kuesioner', 'https://drive.google.com/drive/folders/1_HbzTVrFoyEy0xAJITJy-oxD6xpaKvYu?usp=drive_link', 3],
            ['📌 Materi Pembelajaran', '📌', '🔄', 'Refreshing', 'Refreshing Materi SE2026 2.0', 'https://drive.google.com/file/d/1FrtjbKlI2yl8NZVrYpIYuLHjZ575vQrk/view?usp=drive_link', 4],
            ['📌 Materi Pembelajaran', '📌', '🗺️', 'PSLS - SE 2026', 'Fail Digital PSLS SE2026', 'https://license365bps-my.sharepoint.com/:b:/g/personal/arifmiftahudin_license365bps_onmicrosoft_com/IQDrgol3SRH0S4VNgOCl5HIvARNiDvM62YqgOn8ohb6lDq8?e=NzWN1P', 5],
            // Section: Form Kendala
            ['⛔️ Form Kendala', '⛔️', '⌕', 'Lapor Kendala Fasih', 'Laporan Kendala Fasih SE2026 - BPS Kabupaten Barru', 'http://s.bps.go.id/kendalaSE_Barru', 1],
            ['⛔️ Form Kendala', '⛔️', '🗺️', 'Lapor Kendala Peta', 'Laporan Kendala Peta e.g. Tambah Inset, Peta Rusak, Tambah Dokumen PSLS', 'http://s.bps.go.id/kendalaPetaSE_Barru', 2],
            // Section: Alat Bantu
            ['📱 Alat Bantu', '📱', '📱', 'Web KBLI 2025', 'Website Resmi KBLI 2025 © Badan Pusat Statistik', 'https://kbli.aseli2025.my.id', 1],
            ['📱 Alat Bantu', '📱', '🤖', 'AI KBLI 2025 - BPS Demak', 'Website AI KBLI 2025 © BPS Kabupaten Demak', 'https://demakai.bpsdemak.com', 2],
            // Section: Berkas dan Informasi
            ['📑 Berkas dan Informasi', '📑', '🎥', 'Briefing Petugas', 'Record Zoom Briefing Petugas, Minggu 31 Mei 2026', 'https://drive.google.com/drive/folders/1J_z41SmjYLDQtNmMMTuIABJ49TRMoDL9?usp=sharing', 1],
            ['📑 Berkas dan Informasi', '📑', '👥', 'Alokasi Petugas', 'Alokasi Petugas Pencacah dan Pemeriksa', 'http://s.bps.go.id/AlokasiSE_Barru', 2],
        ];

        $stmt = $pdo->prepare("
            INSERT INTO microsite_links (section, section_emoji, icon_emoji, title, description, url, sort_order)
            VALUES (:section, :section_emoji, :icon_emoji, :title, :description, :url, :sort_order)
        ");
        foreach ($seed as $row) {
            $stmt->execute([
                ':section'       => $row[0],
                ':section_emoji' => $row[1],
                ':icon_emoji'    => $row[2],
                ':title'         => $row[3],
                ':description'   => $row[4],
                ':url'           => $row[5],
                ':sort_order'    => $row[6],
            ]);
        }
    }
} catch (PDOException $e) {
    // Non-fatal: just skip seeding
}

// ── ROUTING ──

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    try {
        $stmt = $pdo->query("SELECT * FROM microsite_links ORDER BY section, sort_order ASC, id ASC");
        $links = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'links' => $links]);
    } catch (PDOException $e) {
        echo json_encode(['status' => 'error', 'message' => 'Gagal mengambil data: ' . $e->getMessage()]);
    }
    exit();
}

if ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input) $input = $_POST;

    $action   = $input['action']   ?? '';
    $password = $input['password'] ?? $_SERVER['HTTP_X_ADMIN_PASSWORD'] ?? '';

    if ($password !== ADMIN_PASSWORD) {
        http_response_code(403);
        echo json_encode(['status' => 'error', 'message' => 'Akses ditolak: Password admin tidak valid.']);
        exit();
    }

    // ADD
    if ($action === 'add') {
        $section        = trim($input['section']        ?? '');
        $section_emoji  = trim($input['section_emoji']  ?? '📌');
        $icon_emoji     = trim($input['icon_emoji']     ?? '🔗');
        $title          = trim($input['title']          ?? '');
        $description    = trim($input['description']    ?? '');
        $url            = trim($input['url']            ?? '');
        $sort_order     = (int)($input['sort_order']    ?? 0);

        if (empty($section) || empty($title) || empty($url)) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Section, Judul, dan URL wajib diisi.']);
            exit();
        }

        try {
            $stmt = $pdo->prepare("
                INSERT INTO microsite_links (section, section_emoji, icon_emoji, title, description, url, sort_order)
                VALUES (:section, :section_emoji, :icon_emoji, :title, :description, :url, :sort_order)
            ");
            $stmt->execute([
                ':section'       => $section,
                ':section_emoji' => $section_emoji,
                ':icon_emoji'    => $icon_emoji,
                ':title'         => $title,
                ':description'   => $description,
                ':url'           => $url,
                ':sort_order'    => $sort_order,
            ]);
            echo json_encode(['status' => 'success', 'message' => 'Link berhasil ditambahkan.', 'id' => $pdo->lastInsertId()]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => 'Gagal menambahkan: ' . $e->getMessage()]);
        }
        exit();
    }

    // EDIT
    if ($action === 'edit') {
        $id             = (int)($input['id']            ?? 0);
        $section        = trim($input['section']        ?? '');
        $section_emoji  = trim($input['section_emoji']  ?? '📌');
        $icon_emoji     = trim($input['icon_emoji']     ?? '🔗');
        $title          = trim($input['title']          ?? '');
        $description    = trim($input['description']    ?? '');
        $url            = trim($input['url']            ?? '');
        $sort_order     = (int)($input['sort_order']    ?? 0);

        if ($id <= 0 || empty($section) || empty($title) || empty($url)) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'ID, Section, Judul, dan URL wajib diisi.']);
            exit();
        }

        try {
            $stmt = $pdo->prepare("
                UPDATE microsite_links
                SET section = :section, section_emoji = :section_emoji, icon_emoji = :icon_emoji,
                    title = :title, description = :description, url = :url, sort_order = :sort_order
                WHERE id = :id
            ");
            $stmt->execute([
                ':section'       => $section,
                ':section_emoji' => $section_emoji,
                ':icon_emoji'    => $icon_emoji,
                ':title'         => $title,
                ':description'   => $description,
                ':url'           => $url,
                ':sort_order'    => $sort_order,
                ':id'            => $id,
            ]);
            echo json_encode(['status' => 'success', 'message' => 'Link berhasil diperbarui.']);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => 'Gagal memperbarui: ' . $e->getMessage()]);
        }
        exit();
    }

    // DELETE
    if ($action === 'delete') {
        $id = (int)($input['id'] ?? 0);
        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'ID tidak valid.']);
            exit();
        }
        try {
            $stmt = $pdo->prepare("DELETE FROM microsite_links WHERE id = :id");
            $stmt->execute([':id' => $id]);
            echo json_encode(['status' => 'success', 'message' => 'Link berhasil dihapus.']);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => 'Gagal menghapus: ' . $e->getMessage()]);
        }
        exit();
    }

    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Aksi tidak dikenal.']);
    exit();
}

http_response_code(405);
echo json_encode(['status' => 'error', 'message' => 'Metode request tidak didukung.']);
