/**
 * Controller UI Prototipe Statis Digital Eskul (100% Client-Side / GitHub Pages Ready)
 */
(function () {
    let state = window.EskulStore.loadState();
    let activeCharts = [];
    let activePage = 'dashboard';
    let userTabFilter = 'all';
    let selectedPertemuanId = null;

    const appRoot = document.getElementById('app-root');

    function esc(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function persist() {
        window.EskulStore.saveState(state);
    }

    function addLog(action, description) {
        const user = state.currentUser;
        state.activityLogs.unshift({
            id: Date.now(),
            user_name: user ? user.name : 'Sistem',
            role: user ? user.role : 'system',
            action,
            description,
            created_at: 'Baru saja'
        });
        persist();
    }

    function toast(title, icon = 'success') {
        if (window.Swal) {
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon,
                title,
                showConfirmButton: false,
                timer: 2200,
                timerProgressBar: true
            });
        } else {
            alert(title);
        }
    }

    function destroyCharts() {
        activeCharts.forEach((c) => {
            try { c.destroy(); } catch (_) {}
        });
        activeCharts = [];
    }

    // ==================== HELPER KALKULASI DATA ====================
    function getUserById(id) {
        return state.users.find((u) => u.id === id) || { name: '-', nis: '-', kelas: '-', email: '-' };
    }

    function getEkskulById(id) {
        return state.ekskuls.find((e) => e.id === id) || { nama: '-', kategori: '-', pembina_nama: '-', jadwal_rutin: '-' };
    }

    function computeEvaluasiSaw() {
        const crits = state.spkEvaluasiCriterias;
        const totalWeight = crits.reduce((s, c) => s + Number(c.bobot), 0) || 100;
        const rows = state.ekskuls.map((e) => {
            const sc = state.spkEvaluasiScores.find((x) => x.ekskul_id === e.id) || { c1: 75, c2: 75, c3: 75, c4: 75, c5: 75 };
            return { ekskul: e, c1: sc.c1, c2: sc.c2, c3: sc.c3, c4: sc.c4, c5: sc.c5 };
        });
        const max = {
            c1: Math.max(...rows.map((r) => r.c1), 1),
            c2: Math.max(...rows.map((r) => r.c2), 1),
            c3: Math.max(...rows.map((r) => r.c3), 1),
            c4: Math.max(...rows.map((r) => r.c4), 1),
            c5: Math.max(...rows.map((r) => r.c5), 1)
        };
        return rows.map((r) => {
            const w = crits.map((c) => Number(c.bobot) / totalWeight);
            const v = (r.c1 / max.c1) * w[0] + (r.c2 / max.c2) * w[1] + (r.c3 / max.c3) * w[2] + (r.c4 / max.c4) * w[3] + (r.c5 / max.c5) * w[4];
            return Object.assign({}, r, { score: Number(v.toFixed(4)) });
        }).sort((a, b) => b.score - a.score);
    }

    function computePembinaSiswaSaw(ekskulId) {
        const anggota = state.pendaftarans.filter((p) => p.ekskul_id === ekskulId && p.status_keanggotaan === 'Aktif');
        const pertemuans = state.pertemuans.filter((pt) => pt.ekskul_id === ekskulId).map((pt) => pt.id);
        const rows = anggota.map((p) => {
            const siswa = getUserById(p.siswa_id);
            const hadirCount = state.absensis.filter((a) => pertemuans.includes(a.pertemuan_id) && a.siswa_id === siswa.id && a.status === 'Hadir').length;
            const c1 = pertemuans.length > 0 ? Math.round((hadirCount / pertemuans.length) * 100) : 80;
            const certValid = state.sertifikats.filter((s) => s.siswa_id === siswa.id && s.status_pembina === 'Valid').length;
            const c2 = Math.min(100, 60 + certValid * 20);
            const manual = state.spkSiswaScores.find((sc) => sc.siswa_id === siswa.id && sc.ekskul_id === ekskulId) || { c3_keaktifan: 80, c4_sikap: 85 };
            return { siswa, c1, c2, c3: manual.c3_keaktifan, c4: manual.c4_sikap };
        });
        if (!rows.length) return [];
        const max = {
            c1: Math.max(...rows.map((r) => r.c1), 1),
            c2: Math.max(...rows.map((r) => r.c2), 1),
            c3: Math.max(...rows.map((r) => r.c3), 1),
            c4: Math.max(...rows.map((r) => r.c4), 1)
        };
        const w = state.spkSiswaCriterias;
        const sumW = w.reduce((s, c) => s + Number(c.bobot), 0) || 1;
        return rows.map((r) => {
            const v =
                (r.c1 / max.c1) * (w[0].bobot / sumW) +
                (r.c2 / max.c2) * (w[1].bobot / sumW) +
                (r.c3 / max.c3) * (w[2].bobot / sumW) +
                (r.c4 / max.c4) * (w[3].bobot / sumW);
            return Object.assign({}, r, { score: Number(v.toFixed(4)) });
        }).sort((a, b) => b.score - a.score);
    }

    function haversineMeters(lat1, lon1, lat2, lon2) {
        const R = 6371000;
        const dLat = ((lat2 - lat1) * Math.PI) / 180;
        const dLon = ((lon2 - lon1) * Math.PI) / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
        return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }

    // ==================== AUTH & NAVIGASI ====================
    function loginAs(role) {
        const demo = state.demoAccounts.find((d) => d.role === role);
        if (!demo) return;
        state.currentUser = JSON.parse(JSON.stringify(demo));
        activePage = 'dashboard';
        addLog('login', `Login prototipe 1-klik sebagai ${demo.roleLabel} (${demo.name}).`);
        render();
        toast(`Masuk sebagai ${demo.roleLabel}`);
    }

    function logout() {
        state.currentUser = null;
        persist();
        render();
    }

    function goPage(page) {
        activePage = page;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ==================== RENDER HALAMAN LOGIN ====================
    function renderLogin() {
        destroyCharts();
        const roleCards = state.demoAccounts.map((acc) => `
            <button type="button" class="role-btn" data-login-role="${esc(acc.role)}">
                <span class="role-badge" style="background: ${acc.badgeBg}; color: ${acc.badgeColor};">
                    <i class="ph-fill ph-user-circle"></i> ${esc(acc.roleLabel)}
                </span>
                <strong>${esc(acc.name)}</strong>
                <small>${esc(acc.desc)}</small>
            </button>
        `).join('');

        appRoot.innerHTML = `
            <div class="auth-split-container">
                <div class="auth-hero" style="background-image: url('assets/img/login_hero_isometric.jpg');">
                    <div class="auth-hero-overlay">
                        <div class="hero-content">
                            <h2>Digital Eskul</h2>
                            <p>Sistem Informasi Ekstrakurikuler &amp; Prestasi — Prototipe Interaktif</p>
                            <span class="tagline">Tanpa Database Lokal • Login 1-Klik • Data Dummy JS</span>
                        </div>
                    </div>
                </div>
                <div class="auth-form-area" style="width: 520px; padding: 1.5rem; overflow-y: auto;">
                    <div class="auth-card" style="max-width: 460px; padding: 0 0.5rem;">
                        <div class="auth-header" style="margin-bottom: 1.25rem;">
                            <img src="assets/img/logo-digital-eskul-only.png" alt="Logo Digital Eskul" style="width: 64px; margin-bottom: 0.75rem;">
                            <h2>Mode Prototipe Demo</h2>
                            <p style="margin-bottom: 0.5rem;">Klik salah satu role di bawah ini untuk langsung masuk tanpa password</p>
                        </div>

                        <div class="role-grid">
                            ${roleCards}
                        </div>

                        <div style="margin-top: 1.25rem; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
                            <span style="font-size: 0.78rem; color: var(--text-muted);">
                                <i class="ph ph-database"></i> Data tersimpan di browser (localStorage)
                            </span>
                            <button type="button" id="btn-reset-demo-login" class="btn btn-outline btn-sm">
                                <i class="ph ph-arrow-counter-clockwise"></i> Reset Data Dummy
                            </button>
                        </div>

                        <div style="margin-top: 1.25rem; padding-top: 0.9rem; border-top: 1px solid var(--border); text-align: center; font-size: 0.78rem; color: var(--text-muted);">
                            Dikembangkan oleh <strong style="color: var(--text-main);">${esc(state.author.name)}</strong> (${esc(state.author.nim)})
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.querySelectorAll('[data-login-role]').forEach((btn) => {
            btn.addEventListener('click', () => loginAs(btn.getAttribute('data-login-role')));
        });
        document.getElementById('btn-reset-demo-login').addEventListener('click', () => {
            state = window.EskulStore.resetState();
            toast('Data dummy berhasil dikembalikan ke kondisi awal');
            render();
        });
    }

    // ==================== SHELL DASHBOARD & SIDEBAR ====================
    function getNavHtml(role) {
        const item = (page, icon, label, extra = '') =>
            `<a href="#${page}" class="nav-item ${activePage === page ? 'active' : ''}" data-nav="${page}"><i class="ph ${icon}"></i> ${label}${extra}</a>`;

        if (role === 'admin_operator') {
            return `
                ${item('dashboard', 'ph-squares-four', 'Dashboard')}
                <div class="nav-group-title">Manajemen Data</div>
                ${item('users', 'ph-users-three', 'Data Pengguna')}
                ${item('tahun-ajaran', 'ph-calendar', 'Tahun Ajaran')}
                ${item('ekskul', 'ph-basketball', 'Unit Ekskul')}
                <div class="nav-group-title">Monitoring</div>
                ${item('pendaftaran', 'ph-user-plus', 'Pendaftaran Masuk')}
                ${item('absensi', 'ph-clipboard-text', 'Absensi Siswa')}
                ${item('log-ai', 'ph-robot', 'Log Validasi AI')}
                ${item('activity-logs', 'ph-list-magnifying-glass', 'Log Aktivitas')}
                <div class="nav-group-title">Sistem Penilaian (SPK)</div>
                ${item('spk', 'ph-sliders', 'SPK Rekomendasi Siswa')}
                ${item('evaluasi', 'ph-trophy', 'Evaluasi Kinerja Ekskul')}
                <div class="nav-group-title">Laporan Terpadu</div>
                ${item('laporan', 'ph-printer', 'Pusat Laporan')}
            `;
        }
        if (role === 'admin_monitoring') {
            return `
                ${item('dashboard', 'ph-squares-four', 'Dashboard')}
                <div class="nav-group-title">Monitoring</div>
                ${item('absensi', 'ph-clipboard-text', 'Absensi Siswa')}
                ${item('activity-logs', 'ph-list-magnifying-glass', 'Log Aktivitas')}
                ${item('evaluasi', 'ph-trophy', 'Evaluasi Kinerja Ekskul')}
                <div class="nav-group-title">Laporan Terpadu</div>
                ${item('laporan', 'ph-printer', 'Pusat Laporan')}
            `;
        }
        if (role === 'pembina') {
            return `
                ${item('dashboard', 'ph-squares-four', 'Dashboard')}
                ${item('pengaturan-ekskul', 'ph-gear', 'Pengaturan Ekskul')}
                ${item('pendaftaran', 'ph-user-plus', 'Pendaftaran Masuk')}
                ${item('anggota', 'ph-users-three', 'Manajemen Anggota')}
                ${item('absensi', 'ph-clipboard-text', 'Daftar Hadir (Absensi)')}
                ${item('eportfolio', 'ph-folder-star', 'E-Portofolio Siswa')}
                ${item('spk-siswa', 'ph-ranking', 'Peringkat Anggota (SPK)')}
            `;
        }
        return `
            ${item('dashboard', 'ph-squares-four', 'Dashboard')}
            ${item('rekomendasi', 'ph-brain', 'Rekomendasi AI', '<span style="background: #a78bfa; color: #1e1b4b; padding: 2px 6px; border-radius: 8px; font-size: 0.7rem; font-weight: bold; margin-left: auto;">SAW</span>')}
            ${item('pendaftaran', 'ph-list-plus', 'Daftar Ekskul')}
            ${item('ekskul-saya', 'ph-calendar-check', 'Ekskul Saya')}
            ${item('ocr', 'ph-certificate', 'E-Portofolio &amp; OCR')}
        `;
    }

    function getPageTitle() {
        const titles = {
            dashboard: state.currentUser.role === 'admin_monitoring' ? 'Executive Summary' : 'Dashboard',
            users: 'Data Pengguna',
            'tahun-ajaran': 'Tahun Ajaran',
            ekskul: 'Unit Ekstrakurikuler',
            pendaftaran: 'Pendaftaran Ekstrakurikuler',
            absensi: 'Monitoring & Rekap Absensi',
            'log-ai': 'Log Validasi AI (OCR)',
            'activity-logs': 'Log Aktivitas Sistem',
            spk: 'Konfigurasi SPK SAW',
            evaluasi: 'Evaluasi Kinerja Ekskul',
            laporan: 'Pusat Laporan Terpadu',
            'pengaturan-ekskul': 'Pengaturan Ekskul',
            anggota: 'Manajemen Anggota Ekskul',
            eportfolio: 'Validasi E-Portofolio Siswa',
            'spk-siswa': 'Peringkat Anggota (SPK SAW)',
            rekomendasi: 'Rekomendasi Ekskul (SPK SAW)',
            'ekskul-saya': 'Ekskul Saya & Presensi GPS',
            ocr: 'E-Portofolio & Sertifikat (OCR)',
            profile: 'Profil Pengguna'
        };
        return titles[activePage] || 'Digital Eskul';
    }

    function renderAppShell(bodyHtml, afterRender) {
        const u = state.currentUser;
        const roleOptions = state.demoAccounts.map((a) =>
            `<option value="${esc(a.role)}" ${a.role === u.role ? 'selected' : ''}>${esc(a.roleLabel)}</option>`
        ).join('');

        appRoot.innerHTML = `
            <div class="app-container">
                <aside class="sidebar" id="proto-sidebar">
                    <div class="sidebar-brand">
                        <i class="ph-fill ph-student" style="color: var(--primary);"></i>
                        <span>Digital Eskul</span>
                    </div>
                    <nav class="sidebar-nav">
                        ${getNavHtml(u.role)}
                    </nav>
                    <div style="margin-top: auto; padding: 1rem 0.75rem 0; border-top: 1px solid var(--border); font-size: 0.75rem; color: var(--text-muted); line-height: 1.4;">
                        <div style="font-weight: 600; color: var(--text-main);">${esc(state.author.name)}</div>
                        <div>NIM. ${esc(state.author.nim)}</div>
                    </div>
                </aside>

                <main class="main-content">
                    <header class="topbar" style="margin-bottom: 1.5rem;">
                        <button id="mobile-menu-btn" class="mobile-menu-btn" aria-label="Menu">
                            <i class="ph ph-list"></i>
                        </button>
                        <div class="search-bar"><h2>${esc(getPageTitle())}</h2></div>
                        <div class="user-profile">
                            <div class="user-info" style="text-align: right;">
                                <div style="font-weight: 600;">${esc(u.name)}</div>
                                <div style="font-size: 0.8rem; color: var(--text-muted);">${esc(u.roleLabel)}</div>
                            </div>
                            <a href="#profile" id="btn-open-profile" class="avatar" style="text-decoration: none;" title="Profil Pengguna">
                                ${esc(u.name.charAt(0).toUpperCase())}
                            </a>
                            <button type="button" id="btn-logout" class="btn btn-outline btn-sm" title="Keluar ke Halaman Pilih Role">
                                <i class="ph ph-sign-out"></i>
                            </button>
                        </div>
                    </header>

                    <div class="demo-banner no-print">
                        <div>
                            <i class="ph-fill ph-sparkle" style="color: var(--primary);"></i>
                            <strong>Mode Prototipe Dummy</strong> — Ganti role cepat:
                            <select id="quick-role-switch" class="form-control" style="display: inline-block; width: auto; padding: 0.3rem 2rem 0.3rem 0.65rem; font-size: 0.82rem; margin-left: 0.35rem;">
                                ${roleOptions}
                            </select>
                        </div>
                        <button type="button" id="btn-reset-demo-app" class="btn btn-outline btn-sm">
                            <i class="ph ph-arrow-counter-clockwise"></i> Reset Dummy
                        </button>
                    </div>

                    <div id="page-body">${bodyHtml}</div>
                </main>
            </div>

            <div id="proto-modal" class="modal-backdrop">
                <div class="modal-box" id="proto-modal-body"></div>
            </div>
        `;

        // Sidebar & topbar listeners
        document.querySelectorAll('[data-nav]').forEach((el) => {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                goPage(el.getAttribute('data-nav'));
            });
        });
        document.getElementById('btn-open-profile').addEventListener('click', (e) => {
            e.preventDefault();
            goPage('profile');
        });
        document.getElementById('btn-logout').addEventListener('click', logout);
        document.getElementById('quick-role-switch').addEventListener('change', (e) => loginAs(e.target.value));
        document.getElementById('btn-reset-demo-app').addEventListener('click', () => {
            const currentRole = state.currentUser.role;
            state = window.EskulStore.resetState();
            loginAs(currentRole);
            toast('Semua data dummy telah di-reset');
        });

        const mobileBtn = document.getElementById('mobile-menu-btn');
        const sidebar = document.getElementById('proto-sidebar');
        if (mobileBtn && sidebar) {
            mobileBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                sidebar.classList.toggle('active');
            });
        }
        document.getElementById('proto-modal').addEventListener('click', (e) => {
            if (e.target.id === 'proto-modal') closeModal();
        });

        if (typeof afterRender === 'function') afterRender();
    }

    function openModal(html) {
        document.getElementById('proto-modal-body').innerHTML = html;
        document.getElementById('proto-modal').classList.add('open');
    }

    function closeModal() {
        document.getElementById('proto-modal').classList.remove('open');
    }

    // ==================== DASHBOARDS ====================
    function renderAdminDashboard() {
        const totalSiswa = state.users.filter((u) => u.role === 'siswa').length;
        const totalEkskul = state.ekskuls.length;
        const totalHadir = state.absensis.filter((a) => a.status === 'Hadir').length;
        const rataKehadiran = state.absensis.length ? Math.round((totalHadir / state.absensis.length) * 100) : 0;
        const sertifikatMenunggu = state.sertifikats.filter((s) => s.status_pembina === 'Menunggu').length;
        const pendaftaranPending = state.pendaftarans.filter((p) => p.status === 'Pending').length;

        const logsHtml = state.activityLogs.slice(0, 5).map((log) => {
            let dot = 'bg-primary';
            if (log.action === 'create') dot = 'bg-success';
            if (log.action === 'update') dot = 'bg-warning';
            if (log.action.includes('Tolak') || log.action === 'delete') dot = 'bg-danger';
            return `
                <div class="timeline-item">
                    <div class="timeline-dot ${dot}" style="${dot === 'bg-danger' ? 'background:#ef4444;' : ''}"></div>
                    <div class="timeline-content">
                        <p>${esc(log.description)}</p>
                        <span class="time">${esc(log.user_name)} • ${esc(log.created_at)}</span>
                    </div>
                </div>
            `;
        }).join('');

        renderAppShell(`
            <div class="card glass" style="margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; border-left: 4px solid var(--primary);">
                <div>
                    <h2 style="margin-bottom: 0.35rem;">Selamat Datang, ${esc(state.currentUser.name)}! 👋</h2>
                    <p style="color: var(--text-muted);">Ringkasan operasional ekstrakurikuler. Terdapat <strong>${sertifikatMenunggu} sertifikat</strong> menunggu validasi pembina.</p>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-goto="log-ai">
                    <i class="ph ph-check-circle"></i> Log Validasi AI
                </button>
            </div>

            <div class="kpi-grid">
                <div class="card glass kpi-card">
                    <div class="kpi-icon" style="background: rgba(99, 102, 241, 0.16); color: #6366f1;"><i class="ph-fill ph-users-three"></i></div>
                    <div class="kpi-info"><p class="kpi-title">Total Siswa</p><h3 class="kpi-value">${totalSiswa}</h3><p class="kpi-trend text-success">Terdaftar di sistem</p></div>
                </div>
                <div class="card glass kpi-card">
                    <div class="kpi-icon" style="background: rgba(236, 72, 153, 0.14); color: #db2777;"><i class="ph-fill ph-basketball"></i></div>
                    <div class="kpi-info"><p class="kpi-title">Unit Ekskul</p><h3 class="kpi-value">${totalEkskul}</h3><p class="kpi-trend text-neutral">Ekskul Aktif</p></div>
                </div>
                <div class="card glass kpi-card">
                    <div class="kpi-icon" style="background: rgba(34, 197, 94, 0.15); color: var(--primary);"><i class="ph-fill ph-check-square-offset"></i></div>
                    <div class="kpi-info"><p class="kpi-title">Rata-rata Kehadiran</p><h3 class="kpi-value">${rataKehadiran}%</h3><p class="kpi-trend text-success">Berdasarkan log absensi</p></div>
                </div>
                <div class="card glass kpi-card">
                    <div class="kpi-icon" style="background: rgba(245, 158, 11, 0.16); color: #d97706;"><i class="ph-fill ph-certificate"></i></div>
                    <div class="kpi-info"><p class="kpi-title">Sertifikat Menunggu</p><h3 class="kpi-value">${sertifikatMenunggu}</h3><p class="kpi-trend text-danger">Perlu tinjauan Pembina</p></div>
                </div>
            </div>

            <div class="dashboard-split" style="margin-top: 1.5rem;">
                <div class="card glass">
                    <h3 style="margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.5rem;"><i class="ph-fill ph-lightning"></i> Navigasi Cepat</h3>
                    <div class="quick-nav-list">
                        <a href="#pendaftaran" class="quick-nav-item" data-goto="pendaftaran">
                            <div class="icon-box"><i class="ph ph-user-plus"></i></div>
                            <div class="nav-text"><strong>Pendaftaran Siswa</strong><span>${pendaftaranPending} pendaftaran berstatus Pending</span></div>
                            <i class="ph ph-caret-right caret"></i>
                        </a>
                        <a href="#spk" class="quick-nav-item" data-goto="spk">
                            <div class="icon-box" style="color: #ec4899;"><i class="ph ph-chart-bar"></i></div>
                            <div class="nav-text"><strong>Kriteria &amp; Bobot SPK SAW</strong><span>Atur bobot rekomendasi siswa</span></div>
                            <i class="ph ph-caret-right caret"></i>
                        </a>
                        <a href="#laporan" class="quick-nav-item" data-goto="laporan">
                            <div class="icon-box"><i class="ph ph-printer"></i></div>
                            <div class="nav-text"><strong>Pusat Laporan Terpadu</strong><span>10 jenis laporan siap pratinjau &amp; cetak</span></div>
                            <i class="ph ph-caret-right caret"></i>
                        </a>
                    </div>
                </div>

                <div class="card glass">
                    <h3 style="margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.5rem;"><i class="ph-fill ph-clock-counter-clockwise"></i> Aktivitas Terbaru</h3>
                    <div class="activity-timeline">${logsHtml}</div>
                </div>
            </div>
        `, () => {
            document.querySelectorAll('[data-goto]').forEach((el) => {
                el.addEventListener('click', (e) => {
                    e.preventDefault();
                    goPage(el.getAttribute('data-goto'));
                });
            });
        });
    }

    function renderKepsekDashboard() {
        const totalSiswa = state.users.filter((u) => u.role === 'siswa').length;
        const totalEkskul = state.ekskuls.length;
        const sertifikatValid = state.sertifikats.filter((s) => s.status_pembina === 'Valid').length;
        const totalHadir = state.absensis.filter((a) => a.status === 'Hadir').length;
        const rataKehadiran = state.absensis.length ? Math.round((totalHadir / state.absensis.length) * 100) : 0;

        const prestasiRows = state.sertifikats.filter((s) => s.status_pembina === 'Valid').slice(0, 5).map((s) => {
            const siswa = getUserById(s.siswa_id);
            const ekskul = getEkskulById(s.ekskul_id);
            return `
                <tr>
                    <td><strong>${esc(siswa.name)}</strong><div style="font-size: 0.75rem; color: var(--text-muted);">NIS ${esc(siswa.nis)}</div></td>
                    <td><span class="badge-pill badge-blue">${esc(ekskul.nama)}</span></td>
                    <td>${esc(s.nama_kegiatan)}<div style="font-size: 0.75rem; color: #d97706;"><i class="ph-fill ph-medal"></i> ${esc(s.peringkat)} (${esc(s.tingkat)})</div></td>
                </tr>
            `;
        }).join('');

        renderAppShell(`
            <div class="card glass" style="margin-bottom: 1.5rem; border-left: 4px solid var(--primary);">
                <h2 style="margin-bottom: 0.35rem;">Selamat Datang, ${esc(state.currentUser.name)}! 👋</h2>
                <p style="color: var(--text-muted);">Ringkasan strategis dan evaluasi performa ekstrakurikuler (Executive Summary).</p>
            </div>

            <div class="kpi-grid">
                <div class="card glass kpi-card"><div class="kpi-icon" style="background: rgba(99,102,241,.16); color:#6366f1;"><i class="ph-fill ph-users-three"></i></div><div class="kpi-info"><p class="kpi-title">Total Siswa</p><h3 class="kpi-value">${totalSiswa}</h3><p class="kpi-trend text-success">Siswa di sistem</p></div></div>
                <div class="card glass kpi-card"><div class="kpi-icon" style="background: rgba(236,72,153,.14); color:#db2777;"><i class="ph-fill ph-basketball"></i></div><div class="kpi-info"><p class="kpi-title">Unit Ekskul</p><h3 class="kpi-value">${totalEkskul}</h3><p class="kpi-trend text-neutral">Ekskul Aktif</p></div></div>
                <div class="card glass kpi-card"><div class="kpi-icon" style="background: rgba(245,158,11,.16); color:#d97706;"><i class="ph-fill ph-trophy"></i></div><div class="kpi-info"><p class="kpi-title">Total Prestasi</p><h3 class="kpi-value">${sertifikatValid}</h3><p class="kpi-trend text-success">Sertifikat Tervalidasi</p></div></div>
                <div class="card glass kpi-card"><div class="kpi-icon" style="background: rgba(34,197,94,.16); color:var(--primary);"><i class="ph-fill ph-check-square-offset"></i></div><div class="kpi-info"><p class="kpi-title">Kehadiran Global</p><h3 class="kpi-value">${rataKehadiran}%</h3><p class="kpi-trend text-success">Partisipasi Anggota</p></div></div>
            </div>

            <div class="chart-grid-2">
                <div class="card glass">
                    <h3 style="margin-bottom: 1rem;"><i class="ph-fill ph-chart-bar"></i> Minat Siswa per Ekskul</h3>
                    <div style="height: 290px;"><canvas id="kepsekBarChart"></canvas></div>
                </div>
                <div class="card glass">
                    <h3 style="margin-bottom: 1rem;"><i class="ph-fill ph-chart-pie-slice"></i> Rasio Partisipasi Siswa</h3>
                    <div style="height: 290px;"><canvas id="kepsekPieChart"></canvas></div>
                </div>
            </div>

            <div class="chart-grid-2" style="grid-template-columns: 1fr 1.2fr;">
                <div class="card glass">
                    <h3 style="margin-bottom: 1rem;"><i class="ph-fill ph-chart-line-up"></i> Tren Kehadiran (6 Bulan)</h3>
                    <div style="height: 260px;"><canvas id="kepsekLineChart"></canvas></div>
                </div>
                <div class="card glass">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
                        <h3><i class="ph-fill ph-star"></i> Highlight Prestasi Terbaru</h3>
                        <button type="button" class="btn btn-outline btn-sm" id="btn-kepsek-laporan">Lihat Laporan <i class="ph ph-arrow-right"></i></button>
                    </div>
                    <div class="table-responsive">
                        <table class="table">
                            <thead><tr><th>Siswa</th><th>Ekskul</th><th>Prestasi</th></tr></thead>
                            <tbody>${prestasiRows}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `, () => {
            document.getElementById('btn-kepsek-laporan').addEventListener('click', () => goPage('laporan'));
            if (!window.Chart) return;
            const labels = state.ekskuls.map((e) => e.nama.split(' (')[0]);
            const counts = state.ekskuls.map((e) => state.pendaftarans.filter((p) => p.ekskul_id === e.id).length);
            activeCharts.push(new Chart(document.getElementById('kepsekBarChart'), {
                type: 'bar',
                data: { labels, datasets: [{ label: 'Jumlah Pendaftar', data: counts, backgroundColor: '#00875A', borderRadius: 6 }] },
                options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            }));
            const joinedIds = new Set(state.pendaftarans.filter((p) => p.status_keanggotaan === 'Aktif').map((p) => p.siswa_id));
            const totalS = state.users.filter((u) => u.role === 'siswa').length;
            activeCharts.push(new Chart(document.getElementById('kepsekPieChart'), {
                type: 'doughnut',
                data: {
                    labels: ['Aktif Ekskul', 'Belum Gabung'],
                    datasets: [{ data: [joinedIds.size, Math.max(0, totalS - joinedIds.size)], backgroundColor: ['#00875A', '#cbd5e1'] }]
                },
                options: { responsive: true, maintainAspectRatio: false }
            }));
            activeCharts.push(new Chart(document.getElementById('kepsekLineChart'), {
                type: 'line',
                data: {
                    labels: ['Sep', 'Okt', 'Nov', 'Des', 'Jan', 'Feb'],
                    datasets: [{ label: 'Kehadiran (%)', data: [84, 86, 89, 87, 91, rataKehadiran || 90], borderColor: '#005F73', backgroundColor: 'rgba(0,95,115,0.12)', fill: true, tension: 0.35 }]
                },
                options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 50, max: 100 } } }
            }));
        });
    }

    function renderPembinaDashboard() {
        const ekskulId = state.currentUser.ekskul_id || 1;
        const ekskul = getEkskulById(ekskulId);
        const anggotaAktif = state.pendaftarans.filter((p) => p.ekskul_id === ekskulId && p.status_keanggotaan === 'Aktif').length;
        const pendaftarBaru = state.pendaftarans.filter((p) => p.ekskul_id === ekskulId && p.status === 'Pending').length;
        const sertifikatMenunggu = state.sertifikats.filter((s) => s.ekskul_id === ekskulId && s.status_pembina === 'Menunggu').length;
        const sesiAktif = state.pertemuans.filter((pt) => pt.ekskul_id === ekskulId && pt.is_open).length;

        renderAppShell(`
            <div class="grid-cards">
                <div class="card glass"><h3 style="color:var(--primary); margin-bottom:0.5rem;"><i class="ph-fill ph-users"></i> Siswa Binaan</h3><p style="font-size:2.3rem; font-weight:700;">${anggotaAktif}</p><p style="color:var(--text-muted); font-size:0.85rem;">Anggota aktif ${esc(ekskul.nama)}</p></div>
                <div class="card glass"><h3 style="color:#d97706; margin-bottom:0.5rem;"><i class="ph-fill ph-user-plus"></i> Pendaftar Baru</h3><p style="font-size:2.3rem; font-weight:700;">${pendaftarBaru}</p><p style="color:var(--text-muted); font-size:0.85rem;">Menunggu persetujuan</p></div>
                <div class="card glass"><h3 style="color:var(--secondary); margin-bottom:0.5rem;"><i class="ph-fill ph-certificate"></i> Validasi Sertifikat</h3><p style="font-size:2.3rem; font-weight:700;">${sertifikatMenunggu}</p><p style="color:var(--text-muted); font-size:0.85rem;">Menunggu tinjauan Pembina</p></div>
                <div class="card glass"><h3 style="color:#10b981; margin-bottom:0.5rem;"><i class="ph-fill ph-calendar-check"></i> Sesi Absensi Aktif</h3><p style="font-size:2.3rem; font-weight:700;">${sesiAktif}</p><p style="color:var(--text-muted); font-size:0.85rem;">Sesi pertemuan terbuka</p></div>

                <div class="card glass" style="grid-column: 1 / -1;">
                    <h3 style="margin-bottom: 0.75rem;">Selamat Datang, ${esc(state.currentUser.name)}!</h3>
                    <p style="color: var(--text-muted); line-height: 1.6;">Anda membina unit <strong>${esc(ekskul.nama)}</strong> (${esc(ekskul.jadwal_rutin)}). Gunakan menu di samping untuk menyetujui pendaftar, membuka sesi absensi GPS, memvalidasi E-Portofolio hasil OCR, serta menghitung peringkat siswa terbaik dengan metode SPK SAW.</p>
                    <div style="margin-top: 1.25rem; display: flex; gap: 0.75rem; flex-wrap: wrap;">
                        <button type="button" class="btn btn-primary btn-sm" data-goto="eportfolio"><i class="ph ph-check-square"></i> Validasi Sertifikat</button>
                        <button type="button" class="btn btn-outline btn-sm" data-goto="absensi"><i class="ph ph-calendar-check"></i> Kelola Sesi Absensi</button>
                        <button type="button" class="btn btn-outline btn-sm" data-goto="spk-siswa"><i class="ph ph-ranking"></i> Peringkat SPK Siswa</button>
                    </div>
                </div>
            </div>
        `, () => {
            document.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => goPage(el.getAttribute('data-goto'))));
        });
    }

    function renderSiswaDashboard() {
        const uid = state.currentUser.id;
        const ekskulDiikuti = state.pendaftarans.filter((p) => p.siswa_id === uid && p.status_keanggotaan === 'Aktif').length;
        const lamaranPending = state.pendaftarans.filter((p) => p.siswa_id === uid && p.status === 'Pending').length;
        const prestasiValid = state.sertifikats.filter((s) => s.siswa_id === uid && s.status_pembina === 'Valid').length;
        const prestasiPending = state.sertifikats.filter((s) => s.siswa_id === uid && s.status_pembina === 'Menunggu').length;

        renderAppShell(`
            <div class="grid-cards">
                <div class="card glass"><h3 style="color:var(--primary); margin-bottom:0.5rem;"><i class="ph-fill ph-student"></i> Ekskul Diikuti</h3><p style="font-size:2.3rem; font-weight:700;">${ekskulDiikuti}</p><p style="color:var(--text-muted); font-size:0.85rem;">Ekskul aktif saat ini</p></div>
                <div class="card glass"><h3 style="color:#d97706; margin-bottom:0.5rem;"><i class="ph-fill ph-hourglass-high"></i> Menunggu Konfirmasi</h3><p style="font-size:2.3rem; font-weight:700;">${lamaranPending}</p><p style="color:var(--text-muted); font-size:0.85rem;">Pendaftaran diproses</p></div>
                <div class="card glass"><h3 style="color:var(--secondary); margin-bottom:0.5rem;"><i class="ph-fill ph-medal"></i> Prestasi Valid</h3><p style="font-size:2.3rem; font-weight:700;">${prestasiValid}</p><p style="color:var(--text-muted); font-size:0.85rem;">Sertifikat terverifikasi</p></div>
                <div class="card glass"><h3 style="color:#d97706; margin-bottom:0.5rem;"><i class="ph-fill ph-clock"></i> Prestasi Pending</h3><p style="font-size:2.3rem; font-weight:700;">${prestasiPending}</p><p style="color:var(--text-muted); font-size:0.85rem;">Menunggu validasi Pembina</p></div>
                <div class="card glass"><h3 style="color:#10b981; margin-bottom:0.5rem;"><i class="ph-fill ph-target"></i> SPK AI</h3><p style="font-size:1.35rem; font-weight:700; color:#10b981;">Siap Digunakan</p><p style="color:var(--text-muted); font-size:0.85rem;">Temukan ekskul terbaikmu</p></div>

                <div class="card glass" style="grid-column: 1 / -1;">
                    <h3 style="margin-bottom: 0.75rem;">Halo, ${esc(state.currentUser.name)} (${esc(state.currentUser.kelas || 'Siswa')})! 👋</h3>
                    <p style="color: var(--text-muted); line-height: 1.6;">Gunakan fitur <strong>Rekomendasi AI (SPK SAW)</strong> untuk menemukan ekstrakurikuler paling cocok, lakukan <strong>Absensi Mandiri GPS</strong> pada menu Ekskul Saya, dan bangun <strong>E-Portofolio</strong> melalui unggah sertifikat berbasis OCR.</p>
                    <div style="margin-top: 1.25rem; display: flex; gap: 0.75rem; flex-wrap: wrap;">
                        <button type="button" class="btn btn-primary btn-sm" data-goto="rekomendasi"><i class="ph ph-brain"></i> Hitung Rekomendasi SPK</button>
                        <button type="button" class="btn btn-outline btn-sm" data-goto="ekskul-saya"><i class="ph ph-map-pin"></i> Absensi Mandiri GPS</button>
                        <button type="button" class="btn btn-outline btn-sm" data-goto="ocr"><i class="ph ph-upload-simple"></i> Upload Sertifikat (OCR)</button>
                    </div>
                </div>
            </div>
        `, () => {
            document.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => goPage(el.getAttribute('data-goto'))));
        });
    }

    // ==================== ADMIN PAGES ====================
    function renderUsersPage() {
        const filtered = state.users.filter((u) => {
            if (userTabFilter === 'all') return true;
            if (userTabFilter === 'admin') return u.role.startsWith('admin');
            return u.role === userTabFilter;
        });
        const rows = filtered.map((u, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td><strong>${esc(u.name)}</strong><div style="font-size:0.78rem; color:var(--text-muted);">@${esc(u.username)}</div></td>
                <td><span class="badge-pill badge-blue">${esc(u.role)}</span></td>
                <td>${esc(u.nis || u.nip || '-')}</td>
                <td>${esc(u.kelas || '-')}</td>
                <td>${esc(u.email)}</td>
                <td>
                    ${u.id > 4 ? `<button type="button" class="btn btn-danger btn-sm" data-del-user="${u.id}"><i class="ph ph-trash"></i></button>` : '<span class="badge-pill badge-gray">Akun Inti</span>'}
                </td>
            </tr>
        `).join('');

        renderAppShell(`
            <div class="card glass">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.25rem;">
                    <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                        <button type="button" class="btn btn-sm ${userTabFilter === 'all' ? 'btn-primary' : 'btn-outline'}" data-utab="all">Semua</button>
                        <button type="button" class="btn btn-sm ${userTabFilter === 'admin' ? 'btn-primary' : 'btn-outline'}" data-utab="admin">Admin &amp; Kepsek</button>
                        <button type="button" class="btn btn-sm ${userTabFilter === 'pembina' ? 'btn-primary' : 'btn-outline'}" data-utab="pembina">Pembina</button>
                        <button type="button" class="btn btn-sm ${userTabFilter === 'siswa' ? 'btn-primary' : 'btn-outline'}" data-utab="siswa">Siswa</button>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-add-user"><i class="ph ph-plus"></i> Tambah Pengguna</button>
                </div>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Nama</th><th>Role</th><th>NIS / NIP</th><th>Kelas</th><th>Email</th><th>Aksi</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `, () => {
            document.querySelectorAll('[data-utab]').forEach((b) => b.addEventListener('click', () => {
                userTabFilter = b.getAttribute('data-utab');
                renderUsersPage();
            }));
            document.querySelectorAll('[data-del-user]').forEach((b) => b.addEventListener('click', () => {
                const id = Number(b.getAttribute('data-del-user'));
                state.users = state.users.filter((u) => u.id !== id);
                addLog('delete', `Menghapus pengguna dummy ID #${id}.`);
                renderUsersPage();
                toast('Pengguna dihapus');
            }));
            document.getElementById('btn-add-user').addEventListener('click', () => {
                openModal(`
                    <h3 style="margin-bottom:1rem;">Tambah Pengguna Baru (Dummy)</h3>
                    <form id="form-new-user">
                        <div class="form-group"><label class="form-label">Nama Lengkap</label><input required name="name" class="form-control" placeholder="Contoh: Rina Marlina"></div>
                        <div class="form-group"><label class="form-label">Username</label><input required name="username" class="form-control" placeholder="rina_marlina"></div>
                        <div class="form-group"><label class="form-label">Role</label>
                            <select name="role" class="form-control">
                                <option value="siswa">Siswa</option>
                                <option value="pembina">Pembina</option>
                                <option value="admin_operator">Admin Operator</option>
                                <option value="admin_monitoring">Kepala Sekolah (Monitoring)</option>
                            </select>
                        </div>
                        <div class="form-group"><label class="form-label">NIS / NIP</label><input name="nomor" class="form-control" placeholder="221099"></div>
                        <div class="form-group"><label class="form-label">Kelas (khusus Siswa)</label><input name="kelas" class="form-control" placeholder="X IPA 1"></div>
                        <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
                            <button type="button" class="btn btn-outline btn-sm" id="btn-cancel-modal">Batal</button>
                            <button type="submit" class="btn btn-primary btn-sm">Simpan</button>
                        </div>
                    </form>
                `);
                document.getElementById('btn-cancel-modal').addEventListener('click', closeModal);
                document.getElementById('form-new-user').addEventListener('submit', (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.target);
                    const role = fd.get('role');
                    state.users.push({
                        id: Date.now(),
                        name: fd.get('name'),
                        username: fd.get('username'),
                        role,
                        nis: role === 'siswa' ? fd.get('nomor') : '',
                        nip: role !== 'siswa' ? fd.get('nomor') : '',
                        kelas: role === 'siswa' ? fd.get('kelas') : '',
                        email: `${fd.get('username')}@eskul-demo.sch.id`
                    });
                    addLog('create', `Menambahkan pengguna ${fd.get('name')} (${role}).`);
                    closeModal();
                    renderUsersPage();
                    toast('Pengguna berhasil ditambahkan');
                });
            });
        });
    }

    function renderTahunAjaranPage() {
        const rows = state.tahunAjarans.map((t, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td><strong>${esc(t.nama)}</strong></td>
                <td>${esc(t.semester)}</td>
                <td>${t.is_active ? '<span class="badge-pill badge-green">Aktif</span>' : '<span class="badge-pill badge-gray">Nonaktif</span>'}</td>
                <td>
                    ${!t.is_active ? `<button type="button" class="btn btn-primary btn-sm" data-activate-ta="${t.id}">Jadikan Aktif</button>` : '<span style="color:var(--text-muted); font-size:0.82rem;">Periode Berjalan</span>'}
                </td>
            </tr>
        `).join('');

        renderAppShell(`
            <div class="card glass">
                <form id="form-add-ta" style="display:flex; gap:0.75rem; flex-wrap:wrap; margin-bottom:1.5rem;">
                    <input required name="nama" class="form-control" style="max-width:220px;" placeholder="Tahun (mis. 2026/2027)">
                    <select name="semester" class="form-control" style="max-width:160px;">
                        <option value="Ganjil">Ganjil</option>
                        <option value="Genap">Genap</option>
                    </select>
                    <button type="submit" class="btn btn-primary btn-sm"><i class="ph ph-plus"></i> Tambah Periode</button>
                </form>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Tahun Ajaran</th><th>Semester</th><th>Status</th><th>Aksi</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `, () => {
            document.querySelectorAll('[data-activate-ta]').forEach((b) => b.addEventListener('click', () => {
                const id = Number(b.getAttribute('data-activate-ta'));
                state.tahunAjarans.forEach((t) => { t.is_active = t.id === id; });
                addLog('update', `Mengaktifkan tahun ajaran ID #${id}.`);
                renderTahunAjaranPage();
                toast('Tahun ajaran aktif diperbarui');
            }));
            document.getElementById('form-add-ta').addEventListener('submit', (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                state.tahunAjarans.unshift({ id: Date.now(), nama: fd.get('nama'), semester: fd.get('semester'), is_active: false });
                addLog('create', `Menambahkan tahun ajaran ${fd.get('nama')} (${fd.get('semester')}).`);
                renderTahunAjaranPage();
                toast('Tahun ajaran ditambahkan');
            });
        });
    }

    function renderAdminEkskulPage() {
        const rows = state.ekskuls.map((e, idx) => {
            const jml = state.pendaftarans.filter((p) => p.ekskul_id === e.id && p.status_keanggotaan === 'Aktif').length;
            return `
                <tr>
                    <td>${idx + 1}</td>
                    <td><strong>${esc(e.nama)}</strong><div style="font-size:0.78rem; color:var(--text-muted);">${esc(e.kategori)}</div></td>
                    <td>${esc(e.pembina_nama)}</td>
                    <td>${esc(e.jadwal_rutin)}</td>
                    <td>${jml} / ${e.kuota}</td>
                    <td>Rp ${Number(e.biaya).toLocaleString('id-ID')}</td>
                    <td>${e.syarat_spk}</td>
                </tr>
            `;
        }).join('');

        renderAppShell(`
            <div class="card glass">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem; flex-wrap:wrap; gap:0.75rem;">
                    <h3>Daftar Unit Ekstrakurikuler</h3>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-add-ekskul"><i class="ph ph-plus"></i> Tambah Ekskul</button>
                </div>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Nama Ekskul</th><th>Pembina</th><th>Jadwal Rutin</th><th>Anggota/Kuota</th><th>Biaya/Bln</th><th>Syarat SPK</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `, () => {
            document.getElementById('btn-add-ekskul').addEventListener('click', () => {
                openModal(`
                    <h3 style="margin-bottom:1rem;">Tambah Unit Ekskul</h3>
                    <form id="form-new-ekskul">
                        <div class="form-group"><label class="form-label">Nama Ekskul</label><input required name="nama" class="form-control" placeholder="Contoh: Jurnalistik & Fotografi"></div>
                        <div class="form-group"><label class="form-label">Kategori</label><input required name="kategori" class="form-control" value="Keterampilan & IT"></div>
                        <div class="form-group"><label class="form-label">Jadwal Rutin</label><input required name="jadwal" class="form-control" value="Kamis, 15:00 - 16:30"></div>
                        <div class="form-group"><label class="form-label">Kuota</label><input required type="number" name="kuota" class="form-control" value="40"></div>
                        <div class="form-group"><label class="form-label">Biaya / Bulan (Rp)</label><input required type="number" name="biaya" class="form-control" value="5000"></div>
                        <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
                            <button type="button" class="btn btn-outline btn-sm" id="btn-cancel-ekskul">Batal</button>
                            <button type="submit" class="btn btn-primary btn-sm">Simpan</button>
                        </div>
                    </form>
                `);
                document.getElementById('btn-cancel-ekskul').addEventListener('click', closeModal);
                document.getElementById('form-new-ekskul').addEventListener('submit', (ev) => {
                    ev.preventDefault();
                    const fd = new FormData(ev.target);
                    state.ekskuls.push({
                        id: Date.now(),
                        nama: fd.get('nama'),
                        kategori: fd.get('kategori'),
                        pembina_id: 3,
                        pembina_nama: 'Budi Santoso, S.Pd.',
                        jadwal_rutin: fd.get('jadwal'),
                        kuota: Number(fd.get('kuota')),
                        biaya: Number(fd.get('biaya')),
                        alokasi_waktu: 90,
                        syarat_spk: 0.4,
                        deskripsi: 'Unit ekstrakurikuler tambahan (simulasi prototipe).',
                        pertanyaan_form: ['Apa motivasi Anda bergabung?']
                    });
                    addLog('create', `Menambahkan unit ekskul ${fd.get('nama')}.`);
                    closeModal();
                    renderAdminEkskulPage();
                    toast('Unit ekskul ditambahkan');
                });
            });
        });
    }

    function renderSpkConfigPage() {
        const total = state.spkCriterias.reduce((s, c) => s + Number(c.bobot), 0);
        const rows = state.spkCriterias.map((c, idx) => `
            <tr>
                <td><strong>${esc(c.kode)}</strong></td>
                <td>${esc(c.nama)}</td>
                <td><span class="badge-pill ${c.tipe === 'Benefit' ? 'badge-green' : 'badge-yellow'}">${esc(c.tipe)}</span></td>
                <td><input type="number" step="0.05" min="0" max="1" class="form-control spk-bobot-input" data-idx="${idx}" value="${c.bobot}" style="max-width:120px;"></td>
            </tr>
        `).join('');

        renderAppShell(`
            <div class="card glass">
                <h3 style="margin-bottom:0.5rem;">Kriteria &amp; Bobot SPK Rekomendasi Ekskul (SAW)</h3>
                <p style="color:var(--text-muted); margin-bottom:1.25rem;">Total bobot seluruh kriteria harus sama dengan <strong>1.00</strong> (100%). Saat ini: <strong id="spk-total-label">${total.toFixed(2)}</strong></p>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>Kode</th><th>Nama Kriteria</th><th>Sifat</th><th>Bobot (0 - 1)</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
                <button type="button" class="btn btn-primary btn-sm" id="btn-save-spk"><i class="ph ph-floppy-disk"></i> Simpan Bobot SPK</button>
            </div>
        `, () => {
            const inputs = document.querySelectorAll('.spk-bobot-input');
            inputs.forEach((inp) => inp.addEventListener('input', () => {
                let sum = 0;
                inputs.forEach((i) => { sum += Number(i.value || 0); });
                document.getElementById('spk-total-label').textContent = sum.toFixed(2);
            }));
            document.getElementById('btn-save-spk').addEventListener('click', () => {
                let sum = 0;
                inputs.forEach((i) => { sum += Number(i.value || 0); });
                if (Math.abs(sum - 1) > 0.01) {
                    toast('Total bobot harus 1.00!', 'error');
                    return;
                }
                inputs.forEach((i) => {
                    state.spkCriterias[Number(i.getAttribute('data-idx'))].bobot = Number(i.value);
                });
                addLog('update', 'Memperbarui bobot kriteria SPK Rekomendasi Siswa.');
                toast('Bobot SPK berhasil disimpan');
            });
        });
    }

    function renderEvaluasiEkskulPage() {
        const isOperator = state.currentUser.role === 'admin_operator';
        const ranked = computeEvaluasiSaw();
        const rows = ranked.map((r, idx) => `
            <tr>
                <td><span class="badge-pill ${idx === 0 ? 'badge-yellow' : 'badge-blue'}">#${idx + 1}</span></td>
                <td><strong>${esc(r.ekskul.nama)}</strong></td>
                <td>${isOperator ? `<input type="number" min="0" max="100" class="form-control eval-input" data-ekskul="${r.ekskul.id}" data-field="c1" value="${r.c1}" style="width:82px;">` : r.c1}</td>
                <td>${isOperator ? `<input type="number" min="0" max="100" class="form-control eval-input" data-ekskul="${r.ekskul.id}" data-field="c2" value="${r.c2}" style="width:82px;">` : r.c2}</td>
                <td>${isOperator ? `<input type="number" min="0" max="100" class="form-control eval-input" data-ekskul="${r.ekskul.id}" data-field="c3" value="${r.c3}" style="width:82px;">` : r.c3}</td>
                <td>${isOperator ? `<input type="number" min="0" max="100" class="form-control eval-input" data-ekskul="${r.ekskul.id}" data-field="c4" value="${r.c4}" style="width:82px;">` : r.c4}</td>
                <td>${isOperator ? `<input type="number" min="0" max="100" class="form-control eval-input" data-ekskul="${r.ekskul.id}" data-field="c5" value="${r.c5}" style="width:82px;">` : r.c5}</td>
                <td><strong style="color:var(--primary);">${r.score.toFixed(4)}</strong></td>
            </tr>
        `).join('');

        renderAppShell(`
            <div class="card glass" style="margin-bottom:1.5rem;">
                <h3 style="margin-bottom:1rem;"><i class="ph-fill ph-trophy"></i> Peringkat Evaluasi Kinerja Ekskul (Nilai Preferensi V)</h3>
                <div style="height:260px;"><canvas id="evalChart"></canvas></div>
            </div>
            <div class="card glass">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.75rem;">
                    <h3>Matriks Penilaian Kinerja Ekstrakurikuler (SAW)</h3>
                    ${isOperator ? '<button type="button" class="btn btn-primary btn-sm" id="btn-save-eval"><i class="ph ph-calculator"></i> Simpan &amp; Hitung Ulang</button>' : '<span class="badge-pill badge-gray">Mode Read-Only Kepala Sekolah</span>'}
                </div>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>Rank</th><th>Unit Ekskul</th><th>C1 (Hadir)</th><th>C2 (Prestasi)</th><th>C3 (Kegiatan)</th><th>C4 (Aktif)</th><th>C5 (Lomba)</th><th>Nilai V</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `, () => {
            if (window.Chart) {
                activeCharts.push(new Chart(document.getElementById('evalChart'), {
                    type: 'bar',
                    data: {
                        labels: ranked.map((r) => r.ekskul.nama.split(' (')[0]),
                        datasets: [{
                            label: 'Skor SAW (V)',
                            data: ranked.map((r) => r.score),
                            backgroundColor: ranked.map((_, i) => i === 0 ? '#f59e0b' : i === 1 ? '#94a3b8' : i === 2 ? '#b45309' : '#00875A'),
                            borderRadius: 6
                        }]
                    },
                    options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 1 } } }
                }));
            }
            const btnSave = document.getElementById('btn-save-eval');
            if (btnSave) {
                btnSave.addEventListener('click', () => {
                    document.querySelectorAll('.eval-input').forEach((inp) => {
                        const eid = Number(inp.getAttribute('data-ekskul'));
                        const field = inp.getAttribute('data-field');
                        let row = state.spkEvaluasiScores.find((s) => s.ekskul_id === eid);
                        if (!row) {
                            row = { ekskul_id: eid, c1: 80, c2: 80, c3: 80, c4: 80, c5: 80 };
                            state.spkEvaluasiScores.push(row);
                        }
                        row[field] = Number(inp.value || 0);
                    });
                    addLog('update', 'Menghitung ulang SPK SAW Evaluasi Kinerja Ekskul.');
                    renderEvaluasiEkskulPage();
                    toast('Peringkat evaluasi ekskul diperbarui');
                });
            }
        });
    }

    function renderLogAiPage() {
        const rows = state.sertifikats.map((s) => {
            const siswa = getUserById(s.siswa_id);
            return `
                <tr>
                    <td><strong>${esc(siswa.name)}</strong></td>
                    <td>${esc(s.nama_kegiatan)}</td>
                    <td><span class="badge-pill ${s.status_ai === 'Lolos' ? 'badge-green' : 'badge-red'}">${esc(s.status_ai)}</span></td>
                    <td>${esc(s.pesan_ai)}</td>
                </tr>
            `;
        }).join('');
        const aiLogs = state.activityLogs.filter((l) => l.action === 'OCR Ditolak').map((l) => `
            <div class="alert" style="color:#b91c1c; margin-bottom:0.75rem;">
                <strong>${esc(l.user_name)}</strong> — ${esc(l.description)} <span style="opacity:0.75;">(${esc(l.created_at)})</span>
            </div>
        `).join('');

        renderAppShell(`
            <div class="card glass" style="margin-bottom:1.5rem;">
                <h3 style="margin-bottom:1rem;"><i class="ph-fill ph-warning-octagon" style="color:#ef4444;"></i> Deteksi Penolakan Anti-Manipulasi AI OCR</h3>
                ${aiLogs || '<p style="color:var(--text-muted);">Belum ada penolakan OCR.</p>'}
            </div>
            <div class="card glass">
                <h3 style="margin-bottom:1rem;">Riwayat Screening OCR Sertifikat</h3>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>Siswa</th><th>Kegiatan</th><th>Status AI</th><th>Hasil Ekstraksi / Pesan</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `);
    }

    function renderActivityLogsPage() {
        const rows = state.activityLogs.map((l, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td><strong>${esc(l.user_name)}</strong></td>
                <td><span class="badge-pill badge-gray">${esc(l.role)}</span></td>
                <td><span class="badge-pill ${l.action.includes('Tolak') || l.action === 'delete' ? 'badge-red' : 'badge-blue'}">${esc(l.action)}</span></td>
                <td>${esc(l.description)}</td>
                <td>${esc(l.created_at)}</td>
            </tr>
        `).join('');

        renderAppShell(`
            <div class="card glass">
                <h3 style="margin-bottom:1rem;">Audit Trail Aktivitas Sistem</h3>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Pengguna</th><th>Role</th><th>Aksi</th><th>Deskripsi</th><th>Waktu</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `);
    }

    function renderMonitoringPendaftaranPage() {
        const rows = state.pendaftarans.map((p, idx) => {
            const siswa = getUserById(p.siswa_id);
            const ekskul = getEkskulById(p.ekskul_id);
            return `
                <tr>
                    <td>${idx + 1}</td>
                    <td><strong>${esc(siswa.name)}</strong><div style="font-size:0.78rem; color:var(--text-muted);">${esc(siswa.kelas || '-')}</div></td>
                    <td>${esc(ekskul.nama)}</td>
                    <td>${esc(p.tanggal)}</td>
                    <td><span class="badge-pill ${p.status === 'Diterima' ? 'badge-green' : p.status === 'Pending' ? 'badge-yellow' : 'badge-red'}">${esc(p.status)}</span></td>
                    <td>${esc(p.jawaban)}</td>
                </tr>
            `;
        }).join('');

        renderAppShell(`
            <div class="card glass">
                <h3 style="margin-bottom:1rem;">Monitoring Pendaftaran Ekstrakurikuler</h3>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Siswa</th><th>Ekskul</th><th>Tanggal</th><th>Status</th><th>Jawaban Form</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `);
    }

    function renderMonitoringAbsensiPage() {
        const rows = state.absensis.map((a, idx) => {
            const pt = state.pertemuans.find((x) => x.id === a.pertemuan_id) || { judul: '-', tanggal: '-', ekskul_id: 1 };
            const ekskul = getEkskulById(pt.ekskul_id);
            const siswa = getUserById(a.siswa_id);
            const badge = a.status === 'Hadir' ? 'badge-green' : a.status === 'Izin' ? 'badge-blue' : a.status === 'Sakit' ? 'badge-yellow' : 'badge-red';
            return `
                <tr>
                    <td>${idx + 1}</td>
                    <td><strong>${esc(siswa.name)}</strong></td>
                    <td>${esc(ekskul.nama)}</td>
                    <td>${esc(pt.judul)}<div style="font-size:0.75rem; color:var(--text-muted);">${esc(pt.tanggal)}</div></td>
                    <td><span class="badge-pill ${badge}">${esc(a.status)}</span></td>
                    <td>${a.jarak_meter !== null ? `${a.jarak_meter} m` : '-'}</td>
                    <td>${esc(a.keterangan || '-')}</td>
                </tr>
            `;
        }).join('');

        renderAppShell(`
            <div class="card glass">
                <h3 style="margin-bottom:1rem;">Rekapitulasi Absensi Seluruh Ekskul</h3>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Siswa</th><th>Ekskul</th><th>Pertemuan</th><th>Status</th><th>Jarak GPS</th><th>Keterangan</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `);
    }

    // ==================== PUSAT LAPORAN TERPADU (10 LAPORAN + CETAK) ====================
    function buildReportData(key) {
        if (key === 'siswa') {
            return {
                title: 'LAPORAN DATA SISWA',
                headers: ['No', 'Nama Siswa', 'NIS', 'Kelas', 'Email'],
                rows: state.users.filter((u) => u.role === 'siswa').map((u, i) => [i + 1, u.name, u.nis || '-', u.kelas || '-', u.email])
            };
        }
        if (key === 'pembina') {
            return {
                title: 'LAPORAN DATA PEMBINA EKSTRAKURIKULER',
                headers: ['No', 'Nama Pembina', 'NIP', 'Email'],
                rows: state.users.filter((u) => u.role === 'pembina').map((u, i) => [i + 1, u.name, u.nip || '-', u.email])
            };
        }
        if (key === 'ekskul') {
            return {
                title: 'LAPORAN DATA UNIT EKSTRAKURIKULER',
                headers: ['No', 'Nama Ekskul', 'Kategori', 'Pembina', 'Jadwal Rutin', 'Kuota'],
                rows: state.ekskuls.map((e, i) => [i + 1, e.nama, e.kategori, e.pembina_nama, e.jadwal_rutin, e.kuota])
            };
        }
        if (key === 'pendaftaran') {
            return {
                title: 'LAPORAN PENDAFTARAN EKSTRAKURIKULER',
                headers: ['No', 'Siswa', 'Ekskul', 'Tanggal', 'Status', 'Keanggotaan'],
                rows: state.pendaftarans.map((p, i) => [i + 1, getUserById(p.siswa_id).name, getEkskulById(p.ekskul_id).nama, p.tanggal, p.status, p.status_keanggotaan])
            };
        }
        if (key === 'kegiatan') {
            return {
                title: 'LAPORAN AGENDA KEGIATAN EKSTRAKURIKULER',
                headers: ['No', 'Tanggal', 'Ekskul', 'Judul Pertemuan', 'Deskripsi'],
                rows: state.pertemuans.map((pt, i) => [i + 1, pt.tanggal, getEkskulById(pt.ekskul_id).nama, pt.judul, pt.deskripsi])
            };
        }
        if (key === 'absensi') {
            return {
                title: 'LAPORAN REKAPITULASI PRESENSI SISWA',
                headers: ['No', 'Siswa', 'Ekskul', 'Pertemuan', 'Status', 'Keterangan'],
                rows: state.absensis.map((a, i) => {
                    const pt = state.pertemuans.find((x) => x.id === a.pertemuan_id) || { judul: '-', ekskul_id: 1 };
                    return [i + 1, getUserById(a.siswa_id).name, getEkskulById(pt.ekskul_id).nama, pt.judul, a.status, a.keterangan || '-'];
                })
            };
        }
        if (key === 'prestasi') {
            return {
                title: 'LAPORAN PRESTASI & E-PORTOFOLIO SISWA',
                headers: ['No', 'Siswa', 'Jenis', 'Nama Kegiatan', 'Tingkat', 'Peringkat', 'Status Pembina'],
                rows: state.sertifikats.map((s, i) => [i + 1, getUserById(s.siswa_id).name, s.jenis_dokumen, s.nama_kegiatan, s.tingkat, s.peringkat || '-', s.status_pembina])
            };
        }
        if (key === 'spk') {
            const ranked = computePembinaSiswaSaw(1);
            return {
                title: 'LAPORAN PERINGKAT ANGGOTA TERBAIK (SPK SAW - PRAMUKA)',
                headers: ['Peringkat', 'Nama Siswa', 'C1 Hadir', 'C2 Sertifikat', 'C3 Keaktifan', 'C4 Sikap', 'Skor SAW (V)'],
                rows: ranked.map((r, i) => [`#${i + 1}`, r.siswa.name, r.c1, r.c2, r.c3, r.c4, r.score.toFixed(4)])
            };
        }
        if (key === 'evaluasi') {
            const ranked = computeEvaluasiSaw();
            return {
                title: 'LAPORAN EVALUASI KINERJA UNIT EKSTRAKURIKULER (SPK SAW)',
                headers: ['Peringkat', 'Unit Ekskul', 'C1', 'C2', 'C3', 'C4', 'C5', 'Skor V'],
                rows: ranked.map((r, i) => [`#${i + 1}`, r.ekskul.nama, r.c1, r.c2, r.c3, r.c4, r.c5, r.score.toFixed(4)])
            };
        }
        return {
            title: 'LAPORAN LOG VALIDASI AI (OCR ANTI-MANIPULASI)',
            headers: ['No', 'Siswa', 'Kegiatan', 'Status AI', 'Pesan Sistem'],
            rows: state.sertifikats.map((s, i) => [i + 1, getUserById(s.siswa_id).name, s.nama_kegiatan, s.status_ai, s.pesan_ai])
        };
    }

    function renderLaporanPage() {
        const items = [
            { key: 'siswa', icon: 'ph-users', name: 'Laporan Data Siswa', desc: 'Daftar siswa aktif beserta NIS dan kelas' },
            { key: 'pembina', icon: 'ph-chalkboard-teacher', name: 'Laporan Data Pembina', desc: 'Daftar pembina ekstrakurikuler beserta NIP' },
            { key: 'ekskul', icon: 'ph-basketball', name: 'Laporan Unit Ekskul', desc: 'Data ekskul, kategori, jadwal rutin & kuota' },
            { key: 'pendaftaran', icon: 'ph-user-plus', name: 'Laporan Pendaftaran', desc: 'Rekap pendaftaran dan status penerimaan' },
            { key: 'kegiatan', icon: 'ph-calendar', name: 'Laporan Agenda Kegiatan', desc: 'Jadwal pertemuan dan materi kegiatan' },
            { key: 'absensi', icon: 'ph-clipboard-text', name: 'Laporan Rekap Absensi', desc: 'Detail hadir, izin, sakit, alpa siswa' },
            { key: 'prestasi', icon: 'ph-medal', name: 'Laporan Prestasi (E-Portofolio)', desc: 'Daftar piagam/sertifikat dan status validasi' },
            { key: 'spk', icon: 'ph-ranking', name: 'Laporan Hasil SPK Siswa', desc: 'Pemeringkatan anggota terbaik metode SAW' },
            { key: 'evaluasi', icon: 'ph-trophy', name: 'Laporan Evaluasi Ekskul', desc: 'Hasil evaluasi kinerja seluruh unit ekskul' },
            { key: 'log-ai', icon: 'ph-robot', name: 'Laporan Log Validasi AI', desc: 'Audit hasil screening OCR sertifikat' }
        ];

        const cards = items.map((it) => `
            <div class="card glass" style="display:flex; flex-direction:column; justify-content:space-between; gap:1rem;">
                <div>
                    <div style="font-size:1.75rem; color:var(--primary); margin-bottom:0.5rem;"><i class="ph-fill ${it.icon}"></i></div>
                    <h3 style="margin-bottom:0.35rem; font-size:1.05rem;">${esc(it.name)}</h3>
                    <p style="font-size:0.85rem; color:var(--text-muted);">${esc(it.desc)}</p>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-report="${it.key}"><i class="ph ph-eye"></i> Pratinjau &amp; Cetak</button>
            </div>
        `).join('');

        renderAppShell(`<div class="grid-cards">${cards}</div>`, () => {
            document.querySelectorAll('[data-report]').forEach((b) => b.addEventListener('click', () => {
                const rep = buildReportData(b.getAttribute('data-report'));
                const th = rep.headers.map((h) => `<th>${esc(h)}</th>`).join('');
                const tr = rep.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
                openModal(`
                    <div class="no-print" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
                        <strong>Pratinjau Cetak A4</strong>
                        <div style="display:flex; gap:0.5rem;">
                            <button type="button" class="btn btn-outline btn-sm" id="btn-close-rep">Tutup</button>
                            <button type="button" class="btn btn-primary btn-sm" id="btn-print-rep"><i class="ph ph-printer"></i> Cetak / Simpan PDF</button>
                        </div>
                    </div>
                    <div class="print-paper">
                        <div class="kop-surat">
                            <img src="assets/img/logo-kemenag.png" alt="Logo Kemenag">
                            <div class="kop-surat-center">
                                <h1>KEMENTERIAN AGAMA REPUBLIK INDONESIA</h1>
                                <h2>MADRASAH ALIYAH NEGERI KAPUAS</h2>
                                <p>Sistem Informasi Ekstrakurikuler &amp; Prestasi Digital</p>
                            </div>
                            <img src="assets/img/logo-digital-eskul-only.png" alt="Logo Eskul">
                        </div>
                        <h3 style="text-align:center; margin-bottom:0.75rem;">${esc(rep.title)}</h3>
                        <table class="print-table">
                            <thead><tr>${th}</tr></thead>
                            <tbody>${tr}</tbody>
                        </table>
                        <div style="display:flex; justify-content:flex-end; margin-top:2rem;">
                            <div style="text-align:center; font-size:0.85rem;">
                                <p>Kuala Kapuas, ${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                                <p>Kepala Madrasah</p>
                                <div style="height:48px;"></div>
                                <p><strong>Dr. H. Ahmad Syafi'i, M.Pd.</strong></p>
                            </div>
                        </div>
                    </div>
                `);
                document.getElementById('btn-close-rep').addEventListener('click', closeModal);
                document.getElementById('btn-print-rep').addEventListener('click', () => window.print());
            }));
        });
    }

    // ==================== PEMBINA PAGES ====================
    function renderPembinaPengaturanPage() {
        const ekskulId = state.currentUser.ekskul_id || 1;
        const e = getEkskulById(ekskulId);
        renderAppShell(`
            <div class="card glass" style="max-width:720px;">
                <h3 style="margin-bottom:1rem;">Pengaturan Unit: ${esc(e.nama)}</h3>
                <form id="form-pembina-ekskul">
                    <div class="form-group"><label class="form-label">Jadwal Rutin</label><input required name="jadwal" class="form-control" value="${esc(e.jadwal_rutin)}"></div>
                    <div class="form-group"><label class="form-label">Kuota Anggota</label><input required type="number" name="kuota" class="form-control" value="${e.kuota}"></div>
                    <div class="form-group"><label class="form-label">Syarat Minimal Skor SPK (0 - 1)</label><input required type="number" step="0.05" min="0" max="1" name="syarat_spk" class="form-control" value="${e.syarat_spk}"></div>
                    <div class="form-group"><label class="form-label">Deskripsi</label><textarea name="deskripsi" rows="3" class="form-control">${esc(e.deskripsi)}</textarea></div>
                    <button type="submit" class="btn btn-primary btn-sm"><i class="ph ph-floppy-disk"></i> Simpan Perubahan</button>
                </form>
            </div>
        `, () => {
            document.getElementById('form-pembina-ekskul').addEventListener('submit', (ev) => {
                ev.preventDefault();
                const fd = new FormData(ev.target);
                e.jadwal_rutin = fd.get('jadwal');
                e.kuota = Number(fd.get('kuota'));
                e.syarat_spk = Number(fd.get('syarat_spk'));
                e.deskripsi = fd.get('deskripsi');
                addLog('update', `Pembina memperbarui pengaturan ekskul ${e.nama}.`);
                toast('Pengaturan ekskul disimpan');
            });
        });
    }

    function renderPembinaPendaftaranPage() {
        const ekskulId = state.currentUser.ekskul_id || 1;
        const list = state.pendaftarans.filter((p) => p.ekskul_id === ekskulId);
        const rows = list.map((p, i) => {
            const s = getUserById(p.siswa_id);
            return `
                <tr>
                    <td>${i + 1}</td>
                    <td><strong>${esc(s.name)}</strong><div style="font-size:0.78rem; color:var(--text-muted);">${esc(s.kelas || '-')}</div></td>
                    <td>${esc(p.tanggal)}</td>
                    <td>${esc(p.jawaban)}</td>
                    <td><span class="badge-pill ${p.status === 'Diterima' ? 'badge-green' : p.status === 'Pending' ? 'badge-yellow' : 'badge-red'}">${esc(p.status)}</span></td>
                    <td style="display:flex; gap:0.4rem;">
                        ${p.status === 'Pending' ? `
                            <button type="button" class="btn btn-success btn-sm" data-acc-p="${p.id}">Terima</button>
                            <button type="button" class="btn btn-danger btn-sm" data-rej-p="${p.id}">Tolak</button>
                        ` : '-'}
                    </td>
                </tr>
            `;
        }).join('');

        renderAppShell(`
            <div class="card glass">
                <h3 style="margin-bottom:1rem;">Pendaftaran Masuk (${esc(getEkskulById(ekskulId).nama)})</h3>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Siswa</th><th>Tanggal</th><th>Jawaban</th><th>Status</th><th>Aksi</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `, () => {
            document.querySelectorAll('[data-acc-p]').forEach((b) => b.addEventListener('click', () => {
                const p = state.pendaftarans.find((x) => x.id === Number(b.getAttribute('data-acc-p')));
                if (p) {
                    p.status = 'Diterima';
                    p.status_keanggotaan = 'Aktif';
                    addLog('update', `Menerima pendaftaran ${getUserById(p.siswa_id).name}.`);
                    renderPembinaPendaftaranPage();
                    toast('Pendaftar diterima menjadi anggota aktif');
                }
            }));
            document.querySelectorAll('[data-rej-p]').forEach((b) => b.addEventListener('click', () => {
                const p = state.pendaftarans.find((x) => x.id === Number(b.getAttribute('data-rej-p')));
                if (p) {
                    p.status = 'Ditolak';
                    p.status_keanggotaan = 'Ditolak';
                    addLog('update', `Menolak pendaftaran ${getUserById(p.siswa_id).name}.`);
                    renderPembinaPendaftaranPage();
                    toast('Pendaftar ditolak', 'info');
                }
            }));
        });
    }

    function renderPembinaAnggotaPage() {
        const ekskulId = state.currentUser.ekskul_id || 1;
        const list = state.pendaftarans.filter((p) => p.ekskul_id === ekskulId && p.status === 'Diterima');
        const rows = list.map((p, i) => {
            const s = getUserById(p.siswa_id);
            return `
                <tr>
                    <td>${i + 1}</td>
                    <td><strong>${esc(s.name)}</strong></td>
                    <td>${esc(s.nis || '-')}</td>
                    <td>${esc(s.kelas || '-')}</td>
                    <td><span class="badge-pill ${p.status_keanggotaan === 'Aktif' ? 'badge-green' : 'badge-gray'}">${esc(p.status_keanggotaan)}</span></td>
                    <td style="display:flex; gap:0.4rem;">
                        <button type="button" class="btn btn-outline btn-sm" data-toggle-ang="${p.id}">Ubah Status</button>
                        <button type="button" class="btn btn-danger btn-sm" data-kick-ang="${p.id}">Keluarkan</button>
                    </td>
                </tr>
            `;
        }).join('');

        renderAppShell(`
            <div class="card glass">
                <h3 style="margin-bottom:1rem;">Manajemen Anggota (${esc(getEkskulById(ekskulId).nama)})</h3>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Nama Siswa</th><th>NIS</th><th>Kelas</th><th>Keanggotaan</th><th>Aksi</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `, () => {
            document.querySelectorAll('[data-toggle-ang]').forEach((b) => b.addEventListener('click', () => {
                const p = state.pendaftarans.find((x) => x.id === Number(b.getAttribute('data-toggle-ang')));
                if (p) {
                    p.status_keanggotaan = p.status_keanggotaan === 'Aktif' ? 'Nonaktif' : 'Aktif';
                    addLog('update', `Mengubah status keanggotaan ${getUserById(p.siswa_id).name} menjadi ${p.status_keanggotaan}.`);
                    renderPembinaAnggotaPage();
                    toast('Status keanggotaan diperbarui');
                }
            }));
            document.querySelectorAll('[data-kick-ang]').forEach((b) => b.addEventListener('click', () => {
                const id = Number(b.getAttribute('data-kick-ang'));
                state.pendaftarans = state.pendaftarans.filter((x) => x.id !== id);
                addLog('delete', `Mengeluarkan anggota pendaftaran #${id}.`);
                renderPembinaAnggotaPage();
                toast('Anggota dikeluarkan', 'info');
            }));
        });
    }

    function renderPembinaAbsensiPage() {
        const ekskulId = state.currentUser.ekskul_id || 1;
        const pertemuans = state.pertemuans.filter((pt) => pt.ekskul_id === ekskulId);
        if (!selectedPertemuanId && pertemuans.length) selectedPertemuanId = pertemuans[0].id;
        const activePt = pertemuans.find((pt) => pt.id === selectedPertemuanId);

        const ptRows = pertemuans.map((pt, i) => `
            <tr>
                <td>${i + 1}</td>
                <td><strong>${esc(pt.judul)}</strong><div style="font-size:0.78rem; color:var(--text-muted);">${esc(pt.tanggal)} • ${esc(pt.deskripsi)}</div></td>
                <td><span class="badge-pill ${pt.is_open ? 'badge-green' : 'badge-gray'}">${pt.is_open ? 'Sesi Dibuka' : 'Ditutup'}</span></td>
                <td style="display:flex; gap:0.4rem; flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline btn-sm" data-toggle-pt="${pt.id}">${pt.is_open ? 'Tutup Sesi' : 'Buka Sesi GPS'}</button>
                    <button type="button" class="btn btn-primary btn-sm" data-view-pt="${pt.id}">Kelola Hadir</button>
                </td>
            </tr>
        `).join('');

        let detailHtml = '';
        if (activePt) {
            const anggota = state.pendaftarans.filter((p) => p.ekskul_id === ekskulId && p.status_keanggotaan === 'Aktif');
            const absRows = anggota.map((ag) => {
                const siswa = getUserById(ag.siswa_id);
                const rec = state.absensis.find((a) => a.pertemuan_id === activePt.id && a.siswa_id === siswa.id);
                const cur = rec ? rec.status : 'Belum';
                return `
                    <tr>
                        <td><strong>${esc(siswa.name)}</strong></td>
                        <td>${esc(siswa.kelas || '-')}</td>
                        <td><span class="badge-pill ${cur === 'Hadir' ? 'badge-green' : cur === 'Izin' ? 'badge-blue' : cur === 'Sakit' ? 'badge-yellow' : cur === 'Alpa' ? 'badge-red' : 'badge-gray'}">${esc(cur)}</span></td>
                        <td style="display:flex; gap:0.3rem; flex-wrap:wrap;">
                            ${['Hadir', 'Izin', 'Sakit', 'Alpa'].map((st) => `<button type="button" class="btn btn-outline btn-sm" data-mark-abs="${siswa.id}:${st}">${st}</button>`).join('')}
                        </td>
                    </tr>
                `;
            }).join('');

            detailHtml = `
                <div class="card glass" style="margin-top:1.5rem;">
                    <h3 style="margin-bottom:1rem;">Daftar Hadir: ${esc(activePt.judul)} (${esc(activePt.tanggal)})</h3>
                    <div class="table-responsive">
                        <table class="table">
                            <thead><tr><th>Siswa</th><th>Kelas</th><th>Status</th><th>Catat Manual</th></tr></thead>
                            <tbody>${absRows}</tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        renderAppShell(`
            <div class="card glass">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.75rem;">
                    <h3>Jadwal Pertemuan &amp; Sesi Absensi</h3>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-add-pt"><i class="ph ph-plus"></i> Buat Pertemuan</button>
                </div>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>No</th><th>Pertemuan</th><th>Status Sesi</th><th>Aksi</th></tr></thead>
                        <tbody>${ptRows}</tbody>
                    </table>
                </div>
            </div>
            ${detailHtml}
        `, () => {
            document.querySelectorAll('[data-toggle-pt]').forEach((b) => b.addEventListener('click', () => {
                const pt = state.pertemuans.find((x) => x.id === Number(b.getAttribute('data-toggle-pt')));
                if (pt) {
                    pt.is_open = !pt.is_open;
                    addLog('update', `${pt.is_open ? 'Membuka' : 'Menutup'} sesi absensi "${pt.judul}".`);
                    renderPembinaAbsensiPage();
                    toast(`Sesi absensi ${pt.is_open ? 'dibuka' : 'ditutup'}`);
                }
            }));
            document.querySelectorAll('[data-view-pt]').forEach((b) => b.addEventListener('click', () => {
                selectedPertemuanId = Number(b.getAttribute('data-view-pt'));
                renderPembinaAbsensiPage();
            }));
            document.querySelectorAll('[data-mark-abs]').forEach((b) => b.addEventListener('click', () => {
                const [sidStr, status] = b.getAttribute('data-mark-abs').split(':');
                const sid = Number(sidStr);
                let rec = state.absensis.find((a) => a.pertemuan_id === selectedPertemuanId && a.siswa_id === sid);
                if (rec) {
                    rec.status = status;
                    rec.keterangan = 'Diperbarui oleh Pembina';
                } else {
                    state.absensis.push({ id: Date.now(), pertemuan_id: selectedPertemuanId, siswa_id: sid, status, jarak_meter: null, bukti_file: null, keterangan: 'Dicatat Pembina' });
                }
                persist();
                renderPembinaAbsensiPage();
                toast(`Status ${getUserById(sid).name}: ${status}`);
            }));
            document.getElementById('btn-add-pt').addEventListener('click', () => {
                openModal(`
                    <h3 style="margin-bottom:1rem;">Buat Pertemuan Baru</h3>
                    <form id="form-new-pt">
                        <div class="form-group"><label class="form-label">Judul Pertemuan</label><input required name="judul" class="form-control" placeholder="Contoh: Latihan Persiapan Lomba"></div>
                        <div class="form-group"><label class="form-label">Tanggal</label><input required type="date" name="tanggal" class="form-control" value="2026-02-20"></div>
                        <div class="form-group"><label class="form-label">Deskripsi Kegiatan</label><textarea name="deskripsi" class="form-control" rows="2" placeholder="Materi atau agenda pertemuan"></textarea></div>
                        <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
                            <button type="button" class="btn btn-outline btn-sm" id="btn-cancel-pt">Batal</button>
                            <button type="submit" class="btn btn-primary btn-sm">Simpan</button>
                        </div>
                    </form>
                `);
                document.getElementById('btn-cancel-pt').addEventListener('click', closeModal);
                document.getElementById('form-new-pt').addEventListener('submit', (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.target);
                    const newId = Date.now();
                    state.pertemuans.push({ id: newId, ekskul_id: ekskulId, judul: fd.get('judul'), tanggal: fd.get('tanggal'), deskripsi: fd.get('deskripsi'), is_open: true });
                    selectedPertemuanId = newId;
                    addLog('create', `Membuat pertemuan baru "${fd.get('judul')}".`);
                    closeModal();
                    renderPembinaAbsensiPage();
                    toast('Pertemuan dibuat & sesi absensi dibuka');
                });
            });
        });
    }

    function renderPembinaEportfolioPage() {
        const ekskulId = state.currentUser.ekskul_id || 1;
        const list = state.sertifikats.filter((s) => s.ekskul_id === ekskulId || s.ekskul_id === null);
        const rows = list.map((s) => {
            const siswa = getUserById(s.siswa_id);
            const badge = s.status_pembina === 'Valid' ? 'badge-green' : s.status_pembina === 'Menunggu' ? 'badge-yellow' : 'badge-red';
            return `
                <tr>
                    <td><strong>${esc(siswa.name)}</strong></td>
                    <td><strong>${esc(s.nama_kegiatan)}</strong><div style="font-size:0.78rem; color:var(--text-muted);">${esc(s.jenis_dokumen)} • ${esc(s.tingkat)} • ${esc(s.peringkat || '-')}</div></td>
                    <td><span class="badge-pill badge-green">${esc(s.status_ai)}</span></td>
                    <td><span class="badge-pill ${badge}">${esc(s.status_pembina)}</span>${s.catatan_pembina ? `<div style="font-size:0.75rem; color:var(--text-muted);">${esc(s.catatan_pembina)}</div>` : ''}</td>
                    <td style="display:flex; gap:0.4rem;">
                        <button type="button" class="btn btn-success btn-sm" data-val-cert="${s.id}">Validasi</button>
                        <button type="button" class="btn btn-danger btn-sm" data-rej-cert="${s.id}">Tolak</button>
                    </td>
                </tr>
            `;
        }).join('');

        renderAppShell(`
            <div class="card glass">
                <h3 style="margin-bottom:1rem;">Validasi E-Portofolio Siswa (Pasca-Screening OCR)</h3>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>Siswa</th><th>Kegiatan &amp; Prestasi</th><th>Screening AI</th><th>Status Pembina</th><th>Aksi</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `, () => {
            document.querySelectorAll('[data-val-cert]').forEach((b) => b.addEventListener('click', () => {
                const s = state.sertifikats.find((x) => x.id === Number(b.getAttribute('data-val-cert')));
                if (s) {
                    s.status_pembina = 'Valid';
                    s.catatan_pembina = 'Dokumen diverifikasi Pembina.';
                    s.divalidasi_oleh = state.currentUser.name;
                    addLog('update', `Memvalidasi sertifikat "${s.nama_kegiatan}" milik ${getUserById(s.siswa_id).name}.`);
                    renderPembinaEportfolioPage();
                    toast('Sertifikat dinyatakan Valid');
                }
            }));
            document.querySelectorAll('[data-rej-cert]').forEach((b) => b.addEventListener('click', () => {
                const s = state.sertifikats.find((x) => x.id === Number(b.getAttribute('data-rej-cert')));
                if (!s) return;
                openModal(`
                    <h3 style="margin-bottom:0.75rem;">Tolak Sertifikat</h3>
                    <form id="form-rej-cert">
                        <div class="form-group"><label class="form-label">Alasan Penolakan (wajib diisi)</label><textarea required name="catatan" class="form-control" rows="3" placeholder="Contoh: Gambar sertifikat buram atau tahun tidak sesuai."></textarea></div>
                        <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
                            <button type="button" class="btn btn-outline btn-sm" id="btn-cancel-rej">Batal</button>
                            <button type="submit" class="btn btn-danger btn-sm">Tolak Sertifikat</button>
                        </div>
                    </form>
                `);
                document.getElementById('btn-cancel-rej').addEventListener('click', closeModal);
                document.getElementById('form-rej-cert').addEventListener('submit', (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.target);
                    s.status_pembina = 'Ditolak';
                    s.catatan_pembina = fd.get('catatan');
                    s.divalidasi_oleh = state.currentUser.name;
                    addLog('update', `Menolak sertifikat "${s.nama_kegiatan}": ${s.catatan_pembina}`);
                    closeModal();
                    renderPembinaEportfolioPage();
                    toast('Sertifikat ditolak', 'info');
                });
            }));
        });
    }

    function renderPembinaSpkSiswaPage() {
        const ekskulId = state.currentUser.ekskul_id || 1;
        const ranked = computePembinaSiswaSaw(ekskulId);
        const rows = ranked.map((r, i) => `
            <tr>
                <td><span class="badge-pill ${i === 0 ? 'badge-yellow' : 'badge-blue'}">#${i + 1}</span></td>
                <td><strong>${esc(r.siswa.name)}</strong></td>
                <td>${r.c1}</td>
                <td>${r.c2}</td>
                <td><input type="number" min="0" max="100" class="form-control spk-siswa-inp" data-sid="${r.siswa.id}" data-field="c3_keaktifan" value="${r.c3}" style="width:85px;"></td>
                <td><input type="number" min="0" max="100" class="form-control spk-siswa-inp" data-sid="${r.siswa.id}" data-field="c4_sikap" value="${r.c4}" style="width:85px;"></td>
                <td><strong style="color:var(--primary);">${r.score.toFixed(4)}</strong></td>
            </tr>
        `).join('');

        renderAppShell(`
            <div class="card glass">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.75rem;">
                    <div>
                        <h3>Peringkat Anggota Terbaik (SPK SAW)</h3>
                        <p style="font-size:0.85rem; color:var(--text-muted);">C1 (Kehadiran) &amp; C2 (Sertifikat Valid) dihitung otomatis; C3 (Keaktifan) &amp; C4 (Sikap) diisi Pembina.</p>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-save-spk-siswa"><i class="ph ph-calculator"></i> Simpan &amp; Hitung Ranking</button>
                </div>
                <div class="table-responsive">
                    <table class="table">
                        <thead><tr><th>Rank</th><th>Nama Siswa</th><th>C1 Hadir</th><th>C2 Sertifikat</th><th>C3 Keaktifan</th><th>C4 Sikap</th><th>Nilai SAW (V)</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `, () => {
            document.getElementById('btn-save-spk-siswa').addEventListener('click', () => {
                document.querySelectorAll('.spk-siswa-inp').forEach((inp) => {
                    const sid = Number(inp.getAttribute('data-sid'));
                    const field = inp.getAttribute('data-field');
                    let sc = state.spkSiswaScores.find((x) => x.siswa_id === sid && x.ekskul_id === ekskulId);
                    if (!sc) {
                        sc = { siswa_id: sid, ekskul_id: ekskulId, c3_keaktifan: 80, c4_sikap: 80 };
                        state.spkSiswaScores.push(sc);
                    }
                    sc[field] = Number(inp.value || 0);
                });
                addLog('update', 'Menghitung ulang ranking SPK SAW anggota ekskul.');
                renderPembinaSpkSiswaPage();
                toast('Peringkat SPK anggota berhasil diperbarui');
            });
        });
    }

    // ==================== SISWA PAGES ====================
    function renderSiswaRekomendasiPage() {
        let resultHtml = '';
        if (state.lastSpkRecommendation) {
            const rows = state.lastSpkRecommendation.map((r, idx) => `
                <tr>
                    <td><span class="badge-pill ${idx === 0 ? 'badge-yellow' : 'badge-blue'}">#${idx + 1}</span></td>
                    <td><strong>${esc(r.nama)}</strong><div style="font-size:0.78rem; color:var(--text-muted);">${esc(r.kategori)} • ${esc(r.jadwal_rutin)}</div></td>
                    <td>Rp ${Number(r.biaya).toLocaleString('id-ID')}</td>
                    <td>${r.alokasi_waktu} mnt</td>
                    <td><strong style="color:var(--primary);">${r.score.toFixed(4)}</strong></td>
                </tr>
            `).join('');
            resultHtml = `
                <div class="card glass" style="margin-top:1.5rem;">
                    <h3 style="margin-bottom:1rem;"><i class="ph-fill ph-medal" style="color:#f59e0b;"></i> Hasil Perankingan Rekomendasi Ekskul (Metode SAW)</h3>
                    <div class="table-responsive">
                        <table class="table">
                            <thead><tr><th>Rank</th><th>Ekstrakurikuler</th><th>Biaya</th><th>Durasi</th><th>Skor Preferensi (V)</th></tr></thead>
                            <tbody>${rows}</tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        renderAppShell(`
            <div class="card glass">
                <h3 style="margin-bottom:0.5rem;">Kuesioner Rekomendasi Ekskul (SPK Metode SAW)</h3>
                <p style="color:var(--text-muted); margin-bottom:1.25rem;">Isi preferensi Anda di bawah ini agar sistem menghitung kecocokan setiap unit ekstrakurikuler secara real-time.</p>
                <form id="form-spk-siswa" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:1rem;">
                    <div class="form-group" style="margin-bottom:0;"><label class="form-label">Minat Utama</label>
                        <select name="minat" class="form-control">
                            <option value="Keterampilan">Keterampilan &amp; Kepemimpinan</option>
                            <option value="Akademik">Akademik &amp; Sains</option>
                            <option value="Olahraga">Olahraga</option>
                            <option value="Keagamaan">Keagamaan</option>
                        </select>
                    </div>
                    <div class="form-group" style="margin-bottom:0;"><label class="form-label">Kemampuan Awal (1 - 5)</label>
                        <input type="number" name="kemampuan" min="1" max="5" value="4" class="form-control">
                    </div>
                    <div class="form-group" style="margin-bottom:0;"><label class="form-label">Batas Biaya / Bulan (Rp)</label>
                        <input type="number" name="max_biaya" value="10000" step="5000" class="form-control">
                    </div>
                    <div class="form-group" style="margin-bottom:0;"><label class="form-label">Preferensi Durasi (Menit)</label>
                        <input type="number" name="max_waktu" value="120" step="15" class="form-control">
                    </div>
                    <div style="grid-column: 1 / -1;">
                        <button type="submit" class="btn btn-primary btn-sm"><i class="ph ph-brain"></i> Hitung Rekomendasi SAW</button>
                    </div>
                </form>
            </div>
            ${resultHtml}
        `, () => {
            document.getElementById('form-spk-siswa').addEventListener('submit', (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                const minat = fd.get('minat');
                const kemampuan = Number(fd.get('kemampuan') || 3);
                const maxBiaya = Math.max(1000, Number(fd.get('max_biaya') || 10000));

                const rawRows = state.ekskuls.map((ex) => {
                    const c1 = ex.kategori.toLowerCase().includes(minat.toLowerCase()) ? 5 : 2.5;
                    const c2 = kemampuan;
                    const c3 = Math.max(1, ex.biaya + 1000); // Cost (+1000 agar tidak bagi 0)
                    const c4 = Math.max(30, ex.alokasi_waktu); // Cost
                    return { ex, c1, c2, c3, c4 };
                });

                const maxC1 = Math.max(...rawRows.map((r) => r.c1));
                const maxC2 = Math.max(...rawRows.map((r) => r.c2));
                const minC3 = Math.min(...rawRows.map((r) => r.c3));
                const minC4 = Math.min(...rawRows.map((r) => r.c4));
                const w = state.spkCriterias;
                const sumW = w.reduce((s, c) => s + Number(c.bobot), 0) || 1;

                state.lastSpkRecommendation = rawRows.map((r) => {
                    const biayaBonus = r.ex.biaya <= maxBiaya ? 1 : 0.75;
                    const v = (
                        (r.c1 / maxC1) * (w[0].bobot / sumW) +
                        (r.c2 / maxC2) * (w[1].bobot / sumW) +
                        (minC3 / r.c3) * (w[2].bobot / sumW) +
                        (minC4 / r.c4) * (w[3].bobot / sumW)
                    ) * biayaBonus;
                    return {
                        id: r.ex.id,
                        nama: r.ex.nama,
                        kategori: r.ex.kategori,
                        jadwal_rutin: r.ex.jadwal_rutin,
                        biaya: r.ex.biaya,
                        alokasi_waktu: r.ex.alokasi_waktu,
                        score: Number(v.toFixed(4))
                    };
                }).sort((a, b) => b.score - a.score);

                addLog('create', 'Siswa menjalankan perhitungan rekomendasi SPK SAW.');
                renderSiswaRekomendasiPage();
                toast('Rekomendasi SPK SAW berhasil dihitung');
            });
        });
    }

    function renderSiswaPendaftaranPage() {
        const uid = state.currentUser.id;
        const cards = state.ekskuls.map((ex) => {
            const reg = state.pendaftarans.find((p) => p.siswa_id === uid && p.ekskul_id === ex.id);
            const btn = reg
                ? `<span class="badge-pill ${reg.status === 'Diterima' ? 'badge-green' : reg.status === 'Pending' ? 'badge-yellow' : 'badge-red'}">${esc(reg.status)}</span>`
                : `<button type="button" class="btn btn-primary btn-sm" data-daftar-ekskul="${ex.id}"><i class="ph ph-paper-plane-tilt"></i> Daftar Ekskul</button>`;
            return `
                <div class="card glass" style="display:flex; flex-direction:column; justify-content:space-between; gap:1rem;">
                    <div>
                        <span class="badge-pill badge-blue" style="margin-bottom:0.5rem;">${esc(ex.kategori)}</span>
                        <h3 style="margin-bottom:0.35rem;">${esc(ex.nama)}</h3>
                        <p style="font-size:0.86rem; color:var(--text-muted); margin-bottom:0.75rem;">${esc(ex.deskripsi)}</p>
                        <div style="font-size:0.8rem; color:var(--text-muted);">
                            <div><i class="ph ph-clock"></i> ${esc(ex.jadwal_rutin)}</div>
                            <div><i class="ph ph-user"></i> ${esc(ex.pembina_nama)}</div>
                        </div>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-size:0.8rem; color:var(--text-muted);">Syarat SPK: ${ex.syarat_spk}</span>
                        ${btn}
                    </div>
                </div>
            `;
        }).join('');

        renderAppShell(`<div class="grid-cards">${cards}</div>`, () => {
            document.querySelectorAll('[data-daftar-ekskul]').forEach((b) => b.addEventListener('click', () => {
                const ex = getEkskulById(Number(b.getAttribute('data-daftar-ekskul')));
                openModal(`
                    <h3 style="margin-bottom:0.75rem;">Daftar ke ${esc(ex.nama)}</h3>
                    <form id="form-daftar-ex">
                        <div class="form-group"><label class="form-label">${esc((ex.pertanyaan_form && ex.pertanyaan_form[0]) || 'Motivasi bergabung')}</label><textarea required name="jawaban" class="form-control" rows="3" placeholder="Tuliskan jawaban Anda..."></textarea></div>
                        <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
                            <button type="button" class="btn btn-outline btn-sm" id="btn-cancel-daftar">Batal</button>
                            <button type="submit" class="btn btn-primary btn-sm">Kirim Pendaftaran</button>
                        </div>
                    </form>
                `);
                document.getElementById('btn-cancel-daftar').addEventListener('click', closeModal);
                document.getElementById('form-daftar-ex').addEventListener('submit', (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.target);
                    state.pendaftarans.push({
                        id: Date.now(),
                        siswa_id: uid,
                        ekskul_id: ex.id,
                        status: 'Pending',
                        status_keanggotaan: 'Menunggu',
                        tanggal: new Date().toISOString().slice(0, 10),
                        jawaban: fd.get('jawaban')
                    });
                    addLog('create', `Siswa mendaftar ke ${ex.nama}.`);
                    closeModal();
                    renderSiswaPendaftaranPage();
                    toast('Pendaftaran berhasil dikirim');
                });
            }));
        });
    }

    function renderSiswaEkskulSayaPage() {
        const uid = state.currentUser.id;
        const aktif = state.pendaftarans.filter((p) => p.siswa_id === uid && p.status_keanggotaan === 'Aktif');
        const cards = aktif.map((p) => {
            const ex = getEkskulById(p.ekskul_id);
            const pts = state.pertemuans.filter((pt) => pt.ekskul_id === ex.id);
            const ptIds = pts.map((pt) => pt.id);
            const hadir = state.absensis.filter((a) => ptIds.includes(a.pertemuan_id) && a.siswa_id === uid && a.status === 'Hadir').length;
            const pct = pts.length ? Math.round((hadir / pts.length) * 100) : 0;
            const openPt = pts.find((pt) => pt.is_open && !state.absensis.some((a) => a.pertemuan_id === pt.id && a.siswa_id === uid));

            const openBox = openPt ? `
                <div style="margin-top:1rem; padding:1rem; border-radius:10px; background:rgba(0,135,90,0.08); border:1px solid rgba(0,135,90,0.25);">
                    <strong style="color:var(--primary);"><i class="ph-fill ph-broadcast"></i> Sesi Absensi Terbuka: ${esc(openPt.judul)}</strong>
                    <p style="font-size:0.82rem; color:var(--text-muted); margin:0.35rem 0 0.75rem;">Validasi Geofencing GPS: Radius maksimal 50 meter dari MAN Kapuas.</p>
                    <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary btn-sm" data-absen-gps="${openPt.id}:in">Absen Hadir (Simulasi Dalam Radius ~18m)</button>
                        <button type="button" class="btn btn-danger btn-sm" data-absen-gps="${openPt.id}:out">Tes Di Luar Radius (~180m)</button>
                        <button type="button" class="btn btn-outline btn-sm" data-absen-izin="${openPt.id}">Izin / Sakit</button>
                    </div>
                </div>
            ` : `<p style="font-size:0.85rem; color:var(--text-muted); margin-top:0.75rem;">Tidak ada sesi absensi yang menunggu pengisian Anda.</p>`;

            return `
                <div class="card glass">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
                        <div>
                            <h3>${esc(ex.nama)}</h3>
                            <p style="font-size:0.84rem; color:var(--text-muted);">Pembina: ${esc(ex.pembina_nama)} • ${esc(ex.jadwal_rutin)}</p>
                        </div>
                        <span class="badge-pill badge-green">Kehadiran ${pct}% (${hadir}/${pts.length})</span>
                    </div>
                    ${openBox}
                </div>
            `;
        }).join('');

        renderAppShell(cards || '<div class="card glass">Anda belum bergabung di ekskul aktif mana pun.</div>', () => {
            document.querySelectorAll('[data-absen-gps]').forEach((b) => b.addEventListener('click', () => {
                const [ptIdStr, mode] = b.getAttribute('data-absen-gps').split(':');
                const ptId = Number(ptIdStr);
                const schoolLat = -3.0056;
                const schoolLon = 114.3876;
                const studentLat = mode === 'in' ? -3.00572 : -3.0072;
                const dist = haversineMeters(schoolLat, schoolLon, studentLat, schoolLon);
                if (dist > 50) {
                    toast(`Ditolak Geofencing! Jarak Anda ${dist}m (> 50m dari lokasi sekolah).`, 'error');
                    return;
                }
                state.absensis.push({ id: Date.now(), pertemuan_id: ptId, siswa_id: uid, status: 'Hadir', jarak_meter: dist, bukti_file: null, keterangan: 'Absen mandiri GPS' });
                addLog('create', `Siswa melakukan absen mandiri GPS (jarak ${dist}m).`);
                renderSiswaEkskulSayaPage();
                toast(`Absen Hadir tercatat (jarak ${dist}m)`);
            }));
            document.querySelectorAll('[data-absen-izin]').forEach((b) => b.addEventListener('click', () => {
                const ptId = Number(b.getAttribute('data-absen-izin'));
                openModal(`
                    <h3 style="margin-bottom:0.75rem;">Form Izin / Sakit</h3>
                    <form id="form-izin-sakit">
                        <div class="form-group"><label class="form-label">Status</label>
                            <select name="status" class="form-control"><option value="Izin">Izin</option><option value="Sakit">Sakit</option></select>
                        </div>
                        <div class="form-group"><label class="form-label">Keterangan</label><input required name="ket" class="form-control" placeholder="Alasan izin/sakit"></div>
                        <div class="form-group"><label class="form-label">Upload Surat Bukti (Simulasi)</label><input type="file" name="bukti" class="form-control" accept="image/*"></div>
                        <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
                            <button type="button" class="btn btn-outline btn-sm" id="btn-cancel-izin">Batal</button>
                            <button type="submit" class="btn btn-primary btn-sm">Kirim</button>
                        </div>
                    </form>
                `);
                document.getElementById('btn-cancel-izin').addEventListener('click', closeModal);
                document.getElementById('form-izin-sakit').addEventListener('submit', (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.target);
                    state.absensis.push({ id: Date.now(), pertemuan_id: ptId, siswa_id: uid, status: fd.get('status'), jarak_meter: null, bukti_file: 'bukti_lampiran.jpg', keterangan: fd.get('ket') });
                    addLog('create', `Siswa mengajukan ${fd.get('status')}: ${fd.get('ket')}`);
                    closeModal();
                    renderSiswaEkskulSayaPage();
                    toast(`${fd.get('status')} berhasil dikirim`);
                });
            }));
        });
    }

    function renderSiswaOcrPage() {
        const uid = state.currentUser.id;
        const myCerts = state.sertifikats.filter((s) => s.siswa_id === uid);
        const cards = myCerts.map((s) => `
            <div class="card glass">
                <div style="display:flex; justify-content:space-between; gap:0.5rem; margin-bottom:0.5rem;">
                    <span class="badge-pill badge-green">AI: ${esc(s.status_ai)}</span>
                    <span class="badge-pill ${s.status_pembina === 'Valid' ? 'badge-green' : s.status_pembina === 'Menunggu' ? 'badge-yellow' : 'badge-red'}">${esc(s.status_pembina)}</span>
                </div>
                <h3 style="font-size:1.05rem; margin-bottom:0.25rem;">${esc(s.nama_kegiatan)}</h3>
                <p style="font-size:0.84rem; color:var(--text-muted); margin-bottom:0.5rem;">${esc(s.jenis_dokumen)} • ${esc(s.tingkat)} • ${esc(s.peringkat || '-')}</p>
                <p style="font-size:0.8rem; color:var(--text-muted);"><i class="ph ph-robot"></i> ${esc(s.pesan_ai)}</p>
                ${s.divalidasi_oleh ? `<p style="font-size:0.78rem; color:var(--primary); margin-top:0.4rem;">Validator: ${esc(s.divalidasi_oleh)}</p>` : ''}
            </div>
        `).join('');

        renderAppShell(`
            <div class="card glass" style="margin-bottom:1.5rem;">
                <h3 style="margin-bottom:0.5rem;">Unggah Sertifikat / Piagam (Simulasi AI OCR Anti-Manipulasi)</h3>
                <p style="color:var(--text-muted); margin-bottom:1rem;">Pada prototipe ini, Anda bisa menyimulasikan teks sertifikat untuk menguji logika deteksi nama <strong>${esc(state.currentUser.name)}</strong>.</p>
                <form id="form-ocr-upload" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:1rem;">
                    <div class="form-group" style="margin-bottom:0;"><label class="form-label">Nama Kegiatan</label><input required name="nama_kegiatan" class="form-control" placeholder="Contoh: Lomba OSN Informatika"></div>
                    <div class="form-group" style="margin-bottom:0;"><label class="form-label">Jenis Dokumen</label><select name="jenis" class="form-control"><option value="Piagam">Piagam</option><option value="Sertifikat">Sertifikat</option></select></div>
                    <div class="form-group" style="margin-bottom:0;"><label class="form-label">Tingkat</label><select name="tingkat" class="form-control"><option value="Kabupaten">Kabupaten</option><option value="Provinsi">Provinsi</option><option value="Nasional">Nasional</option></select></div>
                    <div class="form-group" style="margin-bottom:0;"><label class="form-label">Peringkat</label><input name="peringkat" class="form-control" value="Juara 2"></div>
                    <div class="form-group" style="margin-bottom:0; grid-column: 1 / -1;">
                        <label class="form-label">Simulasi Teks Terbaca OCR dari Gambar</label>
                        <input required name="ocr_text" class="form-control" value="Diberikan kepada ${esc(state.currentUser.name)} sebagai Juara 2 Lomba OSN Informatika">
                        <small style="color:var(--text-muted);">Coba ubah nama di atas menjadi nama orang lain untuk menguji penolakan otomatis AI.</small>
                    </div>
                    <div style="grid-column: 1 / -1;">
                        <button type="submit" class="btn btn-primary btn-sm"><i class="ph ph-scan"></i> Pindai OCR &amp; Unggah</button>
                    </div>
                </form>
            </div>
            <div class="grid-cards">${cards}</div>
        `, () => {
            document.getElementById('form-ocr-upload').addEventListener('submit', (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                const ocrText = String(fd.get('ocr_text') || '').toLowerCase();
                const studentName = state.currentUser.name.toLowerCase();
                const parts = studentName.split(' ');
                const found = ocrText.includes(studentName) || (parts.length >= 2 && ocrText.includes(parts[0]) && ocrText.includes(parts[1]));

                if (!found) {
                    addLog('OCR Ditolak', `Peringatan Anti-Manipulasi: Nama "${state.currentUser.name}" tidak ditemukan pada teks OCR sertifikat.`);
                    toast('Ditolak AI OCR! Nama Anda tidak terdeteksi di sertifikat.', 'error');
                    return;
                }

                state.sertifikats.unshift({
                    id: Date.now(),
                    siswa_id: uid,
                    ekskul_id: 1,
                    jenis_dokumen: fd.get('jenis'),
                    nama_kegiatan: fd.get('nama_kegiatan'),
                    tingkat: fd.get('tingkat'),
                    peringkat: fd.get('peringkat'),
                    penyelenggara: 'Panitia Lomba',
                    tanggal_pelaksanaan: new Date().toISOString().slice(0, 10),
                    status_ai: 'Lolos',
                    pesan_ai: `Nama "${state.currentUser.name}" terdeteksi valid pada ekstraksi OCR.`,
                    status_pembina: 'Menunggu',
                    catatan_pembina: '',
                    divalidasi_oleh: null
                });
                addLog('create', `Mengunggah ${fd.get('jenis')} "${fd.get('nama_kegiatan')}" (Lolos OCR).`);
                renderSiswaOcrPage();
                toast('Lolos screening OCR! Menunggu validasi Pembina.');
            });
        });
    }

    function renderProfilePage() {
        const u = state.currentUser;
        renderAppShell(`
            <div class="card glass" style="max-width:620px;">
                <h3 style="margin-bottom:1rem;">Profil Akun Demo</h3>
                <form id="form-profile">
                    <div class="form-group"><label class="form-label">Nama Tampilan</label><input required name="name" class="form-control" value="${esc(u.name)}"></div>
                    <div class="form-group"><label class="form-label">Email</label><input required name="email" class="form-control" value="${esc(u.email)}"></div>
                    <div class="form-group"><label class="form-label">Role</label><input disabled class="form-control" value="${esc(u.roleLabel)}"></div>
                    <button type="submit" class="btn btn-primary btn-sm"><i class="ph ph-floppy-disk"></i> Perbarui Profil</button>
                </form>
            </div>
        `, () => {
            document.getElementById('form-profile').addEventListener('submit', (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                state.currentUser.name = fd.get('name');
                state.currentUser.email = fd.get('email');
                const usr = state.users.find((x) => x.id === state.currentUser.id);
                if (usr) {
                    usr.name = state.currentUser.name;
                    usr.email = state.currentUser.email;
                }
                persist();
                renderProfilePage();
                toast('Profil demo diperbarui');
            });
        });
    }

    // ==================== ROUTER HALAMAN ====================
    function render() {
        destroyCharts();
        if (!state.currentUser) {
            renderLogin();
            return;
        }

        const role = state.currentUser.role;
        if (activePage === 'profile') return renderProfilePage();

        if (role === 'admin_operator') {
            if (activePage === 'users') return renderUsersPage();
            if (activePage === 'tahun-ajaran') return renderTahunAjaranPage();
            if (activePage === 'ekskul') return renderAdminEkskulPage();
            if (activePage === 'pendaftaran') return renderMonitoringPendaftaranPage();
            if (activePage === 'absensi') return renderMonitoringAbsensiPage();
            if (activePage === 'log-ai') return renderLogAiPage();
            if (activePage === 'activity-logs') return renderActivityLogsPage();
            if (activePage === 'spk') return renderSpkConfigPage();
            if (activePage === 'evaluasi') return renderEvaluasiEkskulPage();
            if (activePage === 'laporan') return renderLaporanPage();
            return renderAdminDashboard();
        }

        if (role === 'admin_monitoring') {
            if (activePage === 'absensi') return renderMonitoringAbsensiPage();
            if (activePage === 'activity-logs') return renderActivityLogsPage();
            if (activePage === 'evaluasi') return renderEvaluasiEkskulPage();
            if (activePage === 'laporan') return renderLaporanPage();
            return renderKepsekDashboard();
        }

        if (role === 'pembina') {
            if (activePage === 'pengaturan-ekskul') return renderPembinaPengaturanPage();
            if (activePage === 'pendaftaran') return renderPembinaPendaftaranPage();
            if (activePage === 'anggota') return renderPembinaAnggotaPage();
            if (activePage === 'absensi') return renderPembinaAbsensiPage();
            if (activePage === 'eportfolio') return renderPembinaEportfolioPage();
            if (activePage === 'spk-siswa') return renderPembinaSpkSiswaPage();
            return renderPembinaDashboard();
        }

        if (activePage === 'rekomendasi') return renderSiswaRekomendasiPage();
        if (activePage === 'pendaftaran') return renderSiswaPendaftaranPage();
        if (activePage === 'ekskul-saya') return renderSiswaEkskulSayaPage();
        if (activePage === 'ocr') return renderSiswaOcrPage();
        return renderSiswaDashboard();
    }

    render();
})();

