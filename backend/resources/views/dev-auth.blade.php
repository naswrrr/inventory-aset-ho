<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Inventaris Aset HO - Dev Auth Testing</title>
    <style>
        :root {
            --primary: #1e3a8a;
            --primary-hover: #1e40af;
            --success: #059669;
            --danger: #dc2626;
            --warning: #d97706;
            --bg: #f8fafc;
            --card-bg: #ffffff;
            --text-main: #0f172a;
            --text-muted: #64748b;
            --border: #e2e8f0;
            --radius: 12px;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        }

        body {
            background-color: var(--bg);
            color: var(--text-main);
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }

        .container {
            width: 100%;
            max-width: 440px;
        }

        .brand-header {
            text-align: center;
            margin-bottom: 24px;
        }

        .brand-title {
            font-size: 20px;
            font-weight: 800;
            letter-spacing: 1px;
            color: var(--primary);
            text-transform: uppercase;
        }

        .brand-subtitle {
            font-size: 13px;
            color: var(--text-muted);
            margin-top: 4px;
        }

        .env-badge {
            display: inline-block;
            margin-top: 8px;
            padding: 2px 10px;
            background: #fef3c7;
            color: #92400e;
            font-size: 11px;
            font-weight: 700;
            border-radius: 999px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }

        .card {
            background: var(--card-bg);
            border: 1px solid var(--border);
            border-radius: var(--radius);
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
            padding: 28px 24px;
            transition: all 0.3s ease;
        }

        .card-header {
            margin-bottom: 20px;
        }

        .card-title {
            font-size: 18px;
            font-weight: 700;
            color: var(--text-main);
        }

        .card-desc {
            font-size: 13px;
            color: var(--text-muted);
            margin-top: 4px;
        }

        .form-group {
            margin-bottom: 16px;
        }

        label {
            display: block;
            font-size: 13px;
            font-weight: 600;
            margin-bottom: 6px;
            color: var(--text-main);
        }

        input {
            width: 100%;
            padding: 10px 14px;
            font-size: 14px;
            border: 1px solid var(--border);
            border-radius: 8px;
            outline: none;
            transition: border-color 0.2s;
            background: #fff;
        }

        input:focus {
            border-color: var(--primary);
            box-shadow: 0 0 0 3px rgba(30, 58, 138, 0.1);
        }

        .btn {
            width: 100%;
            padding: 11px 16px;
            background: var(--primary);
            color: #fff;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: background-color 0.2s, opacity 0.2s;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }

        .btn:hover {
            background: var(--primary-hover);
        }

        .btn:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }

        .btn-outline {
            background: transparent;
            border: 1px solid var(--border);
            color: var(--text-main);
            margin-top: 10px;
        }

        .btn-outline:hover {
            background: #f1f5f9;
        }

        .btn-danger {
            background: var(--danger);
        }

        .btn-danger:hover {
            background: #b91c1c;
        }

        .alert {
            padding: 12px 14px;
            border-radius: 8px;
            font-size: 13px;
            margin-bottom: 16px;
            display: none;
            line-height: 1.4;
        }

        .alert-error {
            background: #fef2f2;
            color: #991b1b;
            border: 1px solid #fecaca;
        }

        .alert-success {
            background: #ecfdf5;
            color: #065f46;
            border: 1px solid #a7f3d0;
        }

        .alert-info {
            background: #eff6ff;
            color: #1e40af;
            border: 1px solid #bfdbfe;
        }

        /* Profile details */
        .profile-list {
            margin: 16px 0;
            border-top: 1px solid var(--border);
            border-bottom: 1px solid var(--border);
            padding: 12px 0;
        }

        .profile-row {
            display: flex;
            justify-content: space-between;
            font-size: 13px;
            padding: 6px 0;
        }

        .profile-label {
            color: var(--text-muted);
        }

        .profile-val {
            font-weight: 600;
            color: var(--text-main);
            text-align: right;
        }

        .badge-active {
            color: var(--success);
            background: #d1fae5;
            padding: 2px 8px;
            border-radius: 4px;
            font-size: 12px;
        }

        .badge-inactive {
            color: var(--danger);
            background: #fee2e2;
            padding: 2px 8px;
            border-radius: 4px;
            font-size: 12px;
        }

        .security-note {
            font-size: 11px;
            color: var(--text-muted);
            text-align: center;
            margin-top: 16px;
            line-height: 1.4;
        }

        .hidden {
            display: none !important;
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Brand Header -->
        <div class="brand-header">
            <h1 class="brand-title">Inventaris Aset HO</h1>
            <p class="brand-subtitle">Pengujian Autentikasi Admin IT (Dev Mode)</p>
            <span class="env-badge">Local Environment Only</span>
        </div>

        <!-- Notification Message Box -->
        <div id="alertBox" class="alert"></div>

        <!-- Section 1: Form Login -->
        <div id="loginSection" class="card">
            <div class="card-header">
                <h2 class="card-title">Login Administrator IT</h2>
                <p class="card-desc">Gunakan kredensial Admin IT yang terdaftar di sistem.</p>
            </div>

            <form id="loginForm" onsubmit="handleLogin(event)">
                <div class="form-group">
                    <label for="emailInput">Alamat Email</label>
                    <input type="email" id="emailInput" placeholder="admin.it@gmail.com" required autocomplete="username">
                </div>

                <div class="form-group">
                    <label for="passwordInput">Password</label>
                    <input type="password" id="passwordInput" placeholder="••••••••" required autocomplete="current-password">
                </div>

                <button type="submit" id="loginBtn" class="btn">
                    <span>Masuk ke Sistem</span>
                </button>
            </form>

            <p class="security-note">
                Token disimpan di memori runtime JavaScript dan akan hilang saat halaman ditutup atau di-refresh.
            </p>
        </div>

        <!-- Section 2: Dashboard Panel Sesi Aktif -->
        <div id="dashboardSection" class="card hidden">
            <div class="card-header">
                <h2 class="card-title">Sesi Aktif Admin IT</h2>
                <p class="card-desc">Terautentikasi melalui Laravel Sanctum Bearer Token.</p>
            </div>

            <div class="profile-list">
                <div class="profile-row">
                    <span class="profile-label">ID User</span>
                    <span id="profId" class="profile-val">-</span>
                </div>
                <div class="profile-row">
                    <span class="profile-label">Nama Lengkap</span>
                    <span id="profName" class="profile-val">-</span>
                </div>
                <div class="profile-row">
                    <span class="profile-label">Email</span>
                    <span id="profEmail" class="profile-val">-</span>
                </div>
                <div class="profile-row">
                    <span class="profile-label">Status Akun</span>
                    <span id="profStatus" class="profile-val">-</span>
                </div>
                <div class="profile-row">
                    <span class="profile-label">Dibuat Pada</span>
                    <span id="profCreatedAt" class="profile-val">-</span>
                </div>
            </div>

            <button type="button" id="refreshBtn" onclick="fetchProfile()" class="btn btn-outline">
                <span>Perbarui Data Profil (GET /api/auth/me)</span>
            </button>

            <button type="button" id="logoutBtn" onclick="handleLogout()" class="btn btn-danger" style="margin-top: 12px;">
                <span>Logout (POST /api/auth/logout)</span>
            </button>

            <p class="security-note">
                Bearer Token tersimpan aman di variabel memori browser.
            </p>
        </div>
    </div>

    <script>
        // Token disimpan strictly dalam memori runtime JavaScript
        let inMemoryAuthToken = null;

        const alertBox = document.getElementById('alertBox');
        const loginSection = document.getElementById('loginSection');
        const dashboardSection = document.getElementById('dashboardSection');
        const loginBtn = document.getElementById('loginBtn');
        const logoutBtn = document.getElementById('logoutBtn');
        const refreshBtn = document.getElementById('refreshBtn');

        function showAlert(message, type = 'error') {
            alertBox.className = `alert alert-${type}`;
            alertBox.textContent = message;
            alertBox.style.display = 'block';
        }

        function hideAlert() {
            alertBox.style.display = 'none';
            alertBox.textContent = '';
        }

        // 1. Handler Login
        async function handleLogin(e) {
            e.preventDefault();
            hideAlert();

            const email = document.getElementById('emailInput').value.trim();
            const password = document.getElementById('passwordInput').value;

            if (!email || !password) {
                showAlert('Silakan masukkan email dan password.', 'error');
                return;
            }

            loginBtn.disabled = true;
            loginBtn.innerHTML = '<span>Memverifikasi...</span>';

            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ email, password })
                });

                const data = await response.json();

                if (response.ok && data.access_token) {
                    // Simpan token hanya di memori JS
                    inMemoryAuthToken = data.access_token;
                    
                    // Bersihkan form password
                    document.getElementById('passwordInput').value = '';
                    
                    showAlert('Login berhasil! Mengambil data profil...', 'success');
                    
                    // Ambil detail profil dan beralih ke panel dashboard
                    await fetchProfile();
                } else if (response.status === 401) {
                    showAlert(data.message || 'Email atau password salah.', 'error');
                } else if (response.status === 403) {
                    showAlert(data.message || 'Akun Anda berstatus nonaktif. Silakan hubungi Administrator.', 'error');
                } else if (response.status === 422) {
                    const firstError = data.errors ? Object.values(data.errors)[0][0] : data.message;
                    showAlert(firstError || 'Data input tidak valid.', 'error');
                } else if (response.status === 429) {
                    showAlert('Terlalu banyak percobaan login. Silakan tunggu 1 menit sebelum mencoba lagi.', 'error');
                } else {
                    showAlert(data.message || 'Terjadi kesalahan saat memproses login.', 'error');
                }
            } catch (err) {
                showAlert('Gagal terhubung ke server. Pastikan server lokal aktif (php artisan serve).', 'error');
            } finally {
                loginBtn.disabled = false;
                loginBtn.innerHTML = '<span>Masuk ke Sistem</span>';
            }
        }

        // 2. Handler Profil (GET /api/auth/me)
        async function fetchProfile() {
            if (!inMemoryAuthToken) {
                resetToLogin('Sesi autentikasi tidak ditemukan. Silakan login kembali.');
                return;
            }

            refreshBtn.disabled = true;
            refreshBtn.innerHTML = '<span>Memuat profil...</span>';

            try {
                const response = await fetch('/api/auth/me', {
                    method: 'GET',
                    headers: {
                        'Accept': 'application/json',
                        'Authorization': `Bearer ${inMemoryAuthToken}`
                    }
                });

                const data = await response.json();

                if (response.ok && data.user) {
                    const user = data.user;
                    document.getElementById('profId').textContent = `#${user.id}`;
                    document.getElementById('profName').textContent = user.name;
                    document.getElementById('profEmail').textContent = user.email;

                    const statusElem = document.getElementById('profStatus');
                    if (user.is_active) {
                        statusElem.innerHTML = '<span class="badge-active">Aktif</span>';
                    } else {
                        statusElem.innerHTML = '<span class="badge-inactive">Nonaktif</span>';
                    }

                    document.getElementById('profCreatedAt').textContent = user.created_at ? new Date(user.created_at).toLocaleString('id-ID') : '-';

                    // Tampilkan dashboard, sembunyikan form login
                    loginSection.classList.add('hidden');
                    dashboardSection.classList.remove('hidden');
                    showAlert(`Selamat datang, ${user.name}! Sesi Admin IT aktif.`, 'success');
                } else if (response.status === 401) {
                    resetToLogin('Sesi telah kedaluwarsa atau token tidak valid. Silakan login kembali.', 'error');
                } else {
                    resetToLogin(data.message || 'Gagal memuat profil dari server. Sesi lokal telah dibersihkan.', 'error');
                }
            } catch (err) {
                resetToLogin('Terjadi kesalahan koneksi saat memuat profil. Sesi lokal telah dibersihkan.', 'error');
            } finally {
                refreshBtn.disabled = false;
                refreshBtn.innerHTML = '<span>Perbarui Data Profil (GET /api/auth/me)</span>';
            }
        }

        // 3. Handler Logout (POST /api/auth/logout)
        async function handleLogout() {
            if (!inMemoryAuthToken) {
                resetToLogin('Anda sudah tidak dalam sesi aktif.');
                return;
            }

            logoutBtn.disabled = true;
            logoutBtn.innerHTML = '<span>Memproses logout...</span>';

            try {
                const response = await fetch('/api/auth/logout', {
                    method: 'POST',
                    headers: {
                        'Accept': 'application/json',
                        'Authorization': `Bearer ${inMemoryAuthToken}`
                    }
                });

                const data = await response.json();

                if (response.ok) {
                    resetToLogin(data.message || 'Logout berhasil. Token telah dihapus.', 'info');
                } else if (response.status === 401) {
                    resetToLogin('Sesi telah berakhir atau token sudah tidak valid. Sesi lokal telah dibersihkan.', 'info');
                } else {
                    resetToLogin(data.message || 'Logout gagal diproses oleh server. Sesi lokal telah dibersihkan.', 'error');
                }
            } catch (err) {
                resetToLogin('Koneksi terputus saat proses logout. Sesi lokal telah dibersihkan.', 'error');
            } finally {
                logoutBtn.disabled = false;
                logoutBtn.innerHTML = '<span>Logout (POST /api/auth/logout)</span>';
            }
        }

        // 4. Helper Reset ke Tampilan Login
        function resetToLogin(message = '', type = 'info') {
            inMemoryAuthToken = null;
            dashboardSection.classList.add('hidden');
            loginSection.classList.remove('hidden');
            if (message) {
                showAlert(message, type);
            } else {
                hideAlert();
            }
        }
    </script>
</body>
</html>
