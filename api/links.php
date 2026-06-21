<?php
// api/links.php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Admin-Password");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once __DIR__ . '/config.php';

try {
    $pdo = get_db_connection();
} catch (Exception $e) {
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage()
    ]);
    exit();
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    try {
        $stmt_links = $pdo->query("SELECT * FROM manajerial_links ORDER BY created_at DESC");
        $links = $stmt_links->fetchAll();
        
        $stmt_cats = $pdo->query("SELECT * FROM manajerial_categories ORDER BY created_at ASC");
        $categories = $stmt_cats->fetchAll();
        
        echo json_encode([
            'status' => 'success',
            'links' => $links,
            'categories' => $categories
        ]);
    } catch (PDOException $e) {
        echo json_encode([
            'status' => 'error',
            'message' => 'Gagal mengambil data tautan: ' . $e->getMessage()
        ]);
    }
    exit();
}

if ($method === 'POST') {
    // Read JSON input or POST body
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input) {
        $input = $_POST;
    }

    $action = $input['action'] ?? '';
    $password = $input['password'] ?? $_SERVER['HTTP_X_ADMIN_PASSWORD'] ?? '';

    // Verify password
    if ($password !== 'iyatawwa10') {
        http_response_code(403);
        echo json_encode([
            'status' => 'error',
            'message' => 'Akses ditolak: Password admin tidak valid.'
        ]);
        exit();
    }

    // --- LINK CRUD ACTIONS ---

    if ($action === 'add') {
        $category = trim($input['category'] ?? '');
        $title = trim($input['title'] ?? '');
        $description = trim($input['description'] ?? '');
        $url = trim($input['url'] ?? '');
        $tags = trim($input['tags'] ?? '');

        if (empty($category) || empty($title) || empty($url)) {
            http_response_code(400);
            echo json_encode([
                'status' => 'error',
                'message' => 'Kategori, Judul, dan URL wajib diisi.'
            ]);
            exit();
        }

        try {
            $stmt = $pdo->prepare("
                INSERT INTO manajerial_links (category, title, description, url, tags)
                VALUES (:category, :title, :description, :url, :tags)
            ");
            $stmt->execute([
                ':category' => $category,
                ':title' => $title,
                ':description' => $description,
                ':url' => $url,
                ':tags' => $tags
            ]);

            echo json_encode([
                'status' => 'success',
                'message' => 'Tautan baru berhasil ditambahkan.',
                'id' => $pdo->lastInsertId()
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                'status' => 'error',
                'message' => 'Gagal menambahkan tautan: ' . $e->getMessage()
            ]);
        }
        exit();
    }

    if ($action === 'edit') {
        $id = (int)($input['id'] ?? 0);
        $category = trim($input['category'] ?? '');
        $title = trim($input['title'] ?? '');
        $description = trim($input['description'] ?? '');
        $url = trim($input['url'] ?? '');
        $tags = trim($input['tags'] ?? '');

        if ($id <= 0 || empty($category) || empty($title) || empty($url)) {
            http_response_code(400);
            echo json_encode([
                'status' => 'error',
                'message' => 'ID, Kategori, Judul, dan URL wajib diisi.'
            ]);
            exit();
        }

        try {
            $stmt = $pdo->prepare("
                UPDATE manajerial_links 
                SET category = :category, title = :title, description = :description, url = :url, tags = :tags
                WHERE id = :id
            ");
            $stmt->execute([
                ':category' => $category,
                ':title' => $title,
                ':description' => $description,
                ':url' => $url,
                ':tags' => $tags,
                ':id' => $id
            ]);

            echo json_encode([
                'status' => 'success',
                'message' => 'Tautan berhasil diperbarui.'
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                'status' => 'error',
                'message' => 'Gagal memperbarui tautan: ' . $e->getMessage()
            ]);
        }
        exit();
    }

    if ($action === 'delete') {
        $id = (int)($input['id'] ?? 0);

        if ($id <= 0) {
            http_response_code(400);
            echo json_encode([
                'status' => 'error',
                'message' => 'ID tidak valid untuk penghapusan.'
            ]);
            exit();
        }

        try {
            $stmt = $pdo->prepare("DELETE FROM manajerial_links WHERE id = :id");
            $stmt->execute([':id' => $id]);

            echo json_encode([
                'status' => 'success',
                'message' => 'Tautan berhasil dihapus.'
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                'status' => 'error',
                'message' => 'Gagal menghapus tautan: ' . $e->getMessage()
            ]);
        }
        exit();
    }

    // --- CATEGORY CRUD ACTIONS ---

    if ($action === 'add_category') {
        $id = trim($input['id'] ?? '');
        $name = trim($input['name'] ?? '');
        $icon = trim($input['icon'] ?? 'fa-solid fa-link');
        $color = trim($input['color'] ?? 'var(--orange-primary)');

        // Validate slug/ID
        $id = preg_replace('/[^a-z0-9\-]/', '', strtolower($id));

        if (empty($id) || empty($name)) {
            http_response_code(400);
            echo json_encode([
                'status' => 'error',
                'message' => 'ID Kategori (slug) dan Nama Kategori wajib diisi.'
            ]);
            exit();
        }

        try {
            $stmt = $pdo->prepare("
                INSERT INTO manajerial_categories (id, name, icon, color)
                VALUES (:id, :name, :icon, :color)
            ");
            $stmt->execute([
                ':id' => $id,
                ':name' => $name,
                ':icon' => $icon,
                ':color' => $color
            ]);

            echo json_encode([
                'status' => 'success',
                'message' => 'Kategori baru berhasil ditambahkan.'
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                'status' => 'error',
                'message' => 'Gagal menambahkan kategori: ' . $e->getMessage()
            ]);
        }
        exit();
    }

    if ($action === 'delete_category') {
        $id = trim($input['id'] ?? '');

        if (empty($id)) {
            http_response_code(400);
            echo json_encode([
                'status' => 'error',
                'message' => 'ID kategori tidak valid.'
            ]);
            exit();
        }

        try {
            $pdo->beginTransaction();

            // Delete links in this category first
            $stmt_links = $pdo->prepare("DELETE FROM manajerial_links WHERE category = :category");
            $stmt_links->execute([':category' => $id]);

            // Delete category itself
            $stmt_cat = $pdo->prepare("DELETE FROM manajerial_categories WHERE id = :id");
            $stmt_cat->execute([':id' => $id]);

            $pdo->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Kategori dan seluruh tautan di dalamnya berhasil dihapus.'
            ]);
        } catch (PDOException $e) {
            $pdo->rollBack();
            http_response_code(500);
            echo json_encode([
                'status' => 'error',
                'message' => 'Gagal menghapus kategori: ' . $e->getMessage()
            ]);
        }
        exit();
    }

    http_response_code(400);
    echo json_encode([
        'status' => 'error',
        'message' => 'Aksi POST tidak dikenal.'
    ]);
    exit();
}

http_response_code(405);
echo json_encode([
    'status' => 'error',
    'message' => 'Metode request tidak didukung.'
]);
