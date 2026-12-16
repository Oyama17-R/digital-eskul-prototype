/**
 * Penyimpanan data dummy berbasis kode (tanpa database lokal / MySQL).
 * State disimpan di localStorage agar perubahan selama simulasi tetap tersimpan
 * dan dapat di-reset kapan saja ke kondisi awal.
 */
(function (global) {
    const STORAGE_KEY = 'digital_eskul_prototype_v1';

    const DEFAULT_STATE = {
        currentUser: null,
        author: {
            name: 'M. RIDWAN HASANI',
            nim: '2210010069',
            institution: 'Studi Kasus: MAN Kapuas'
        },
        demoAccounts: [
            {
                id: 1,
                name: 'Admin Operator',
                username: 'admin',
                role: 'admin_operator',
                roleLabel: 'Admin Operator',
                nip: '198801012015031001',
                nis: null,
                kelas: null,
                email: 'admin@eskul-demo.sch.id',
                ekskul_id: null,
                badgeColor: '#00875A',
                badgeBg: 'rgba(0, 135, 90, 0.12)',
                desc: 'Kelola master data, kriteria SPK, evaluasi ekskul & pusat laporan'
            },
            {
                id: 2,
                name: 'Dr. H. Ahmad Syafi\'i, M.Pd.',
                username: 'kepsek',
                role: 'admin_monitoring',
                roleLabel: 'Kepala Sekolah',
                nip: '197205141999031002',
                nis: null,
                kelas: null,
                email: 'kepsek@eskul-demo.sch.id',
                ekskul_id: null,
                badgeColor: '#005F73',
                badgeBg: 'rgba(0, 95, 115, 0.12)',
                desc: 'Executive Summary KPI, grafik analitik, audit log & laporan PDF'
            },
            {
                id: 3,
                name: 'Budi Santoso, S.Pd.',
                username: 'pembina',
                role: 'pembina',
                roleLabel: 'Pembina Ekskul',
                nip: '199103122019031004',
                nis: null,
                kelas: null,
                email: 'pembina@eskul-demo.sch.id',
                ekskul_id: 1,
                badgeColor: '#b45309',
                badgeBg: 'rgba(245, 158, 11, 0.15)',
                desc: 'Kelola anggota Pramuka, sesi absensi, validasi OCR & SPK siswa'
            },
            {
                id: 4,
                name: 'Ahmad Fauzan',
                username: 'siswa',
                role: 'siswa',
                roleLabel: 'Siswa',
                nip: null,
                nis: '221001',
                kelas: 'XI IPA 1',
                email: 'ahmad.fauzan@eskul-demo.sch.id',
                ekskul_id: null,
                badgeColor: '#6d28d9',
                badgeBg: 'rgba(139, 92, 246, 0.14)',
                desc: 'Rekomendasi SPK AI, daftar ekskul, absen GPS & E-Portofolio OCR'
            }
        ],
        tahunAjarans: [
            { id: 1, nama: '2025/2026', semester: 'Genap', is_active: true },
            { id: 2, nama: '2025/2026', semester: 'Ganjil', is_active: false },
            { id: 3, nama: '2024/2025', semester: 'Genap', is_active: false }
        ],
        users: [
            { id: 1, name: 'Admin Operator', username: 'admin', role: 'admin_operator', nip: '198801012015031001', nis: '', kelas: '', email: 'admin@eskul-demo.sch.id' },
            { id: 2, name: 'Dr. H. Ahmad Syafi\'i, M.Pd.', username: 'kepsek', role: 'admin_monitoring', nip: '197205141999031002', nis: '', kelas: '', email: 'kepsek@eskul-demo.sch.id' },
            { id: 3, name: 'Budi Santoso, S.Pd.', username: 'pembina_pramuka', role: 'pembina', nip: '199103122019031004', nis: '', kelas: '', email: 'pembina.pramuka@eskul-demo.sch.id' },
            { id: 5, name: 'Siti Aminah, S.Pd.', username: 'pembina_kir', role: 'pembina', nip: '199308212020122003', nis: '', kelas: '', email: 'pembina.kir@eskul-demo.sch.id' },
            { id: 6, name: 'Rizky Pratama, S.Or.', username: 'pembina_futsal', role: 'pembina', nip: '199406102021021001', nis: '', kelas: '', email: 'pembina.futsal@eskul-demo.sch.id' },
            { id: 4, name: 'Ahmad Fauzan', username: 'ahmad_fauzan', role: 'siswa', nip: '', nis: '221001', kelas: 'XI IPA 1', email: 'ahmad.fauzan@eskul-demo.sch.id' },
            { id: 7, name: 'Nadia Putri Rahma', username: 'nadia_putri', role: 'siswa', nip: '', nis: '221002', kelas: 'XI IPA 2', email: 'nadia.putri@eskul-demo.sch.id' },
            { id: 8, name: 'Muhammad Rizqi', username: 'm_rizqi', role: 'siswa', nip: '', nis: '221003', kelas: 'X IPS 1', email: 'm.rizqi@eskul-demo.sch.id' },
            { id: 9, name: 'Aulia Azzahra', username: 'aulia_azzahra', role: 'siswa', nip: '', nis: '221004', kelas: 'XI IPS 1', email: 'aulia@eskul-demo.sch.id' },
            { id: 10, name: 'Dimas Saputra', username: 'dimas_saputra', role: 'siswa', nip: '', nis: '221005', kelas: 'X IPA 3', email: 'dimas@eskul-demo.sch.id' }
        ],
        ekskuls: [
            {
                id: 1,
                nama: 'Pramuka (Praja Muda Karana)',
                kategori: 'Keterampilan & Kepemimpinan',
                pembina_id: 3,
                pembina_nama: 'Budi Santoso, S.Pd.',
                jadwal_rutin: 'Jumat, 15:00 - 17:00',
                kuota: 60,
                biaya: 0,
                alokasi_waktu: 120,
                syarat_spk: 0.45,
                deskripsi: 'Ekskul wajib untuk melatih kemandirian, kedisiplinan, dan jiwa kepemimpinan.',
                pertanyaan_form: ['Apa motivasi Anda mengikuti Pramuka?', 'Apakah memiliki pengalaman kepramukaan sebelumnya?']
            },
            {
                id: 2,
                nama: 'KIR (Karya Ilmiah Remaja)',
                kategori: 'Akademik & Sains',
                pembina_id: 5,
                pembina_nama: 'Siti Aminah, S.Pd.',
                jadwal_rutin: 'Rabu, 15:00 - 17:00',
                kuota: 35,
                biaya: 10000,
                alokasi_waktu: 120,
                syarat_spk: 0.55,
                deskripsi: 'Mendalami eksperimen sains, penelitian, dan penulisan karya ilmiah remaja.',
                pertanyaan_form: ['Bidang riset apa yang Anda minati?', 'Apakah bersedia mengikuti pembinaan lomba LKIR?']
            },
            {
                id: 3,
                nama: 'Futsal / Sepak Bola',
                kategori: 'Olahraga',
                pembina_id: 6,
                pembina_nama: 'Rizky Pratama, S.Or.',
                jadwal_rutin: 'Selasa & Jumat, 15:30 - 17:30',
                kuota: 40,
                biaya: 15000,
                alokasi_waktu: 120,
                syarat_spk: 0.40,
                deskripsi: 'Melatih fisik, teknik bermain bola, strategi pertandingan, dan kerja sama tim.',
                pertanyaan_form: ['Posisi bermain yang dikuasai?', 'Apakah memiliki riwayat cedera fisik?']
            },
            {
                id: 4,
                nama: 'PMR (Palang Merah Remaja)',
                kategori: 'Keterampilan & Sosial',
                pembina_id: 3,
                pembina_nama: 'Budi Santoso, S.Pd.',
                jadwal_rutin: 'Rabu, 15:00 - 16:30',
                kuota: 40,
                biaya: 5000,
                alokasi_waktu: 90,
                syarat_spk: 0.40,
                deskripsi: 'Belajar pertolongan pertama, kesehatan remaja, dan kesiapsiagaan bencana.',
                pertanyaan_form: ['Apakah bersedia bertugas sebagai tim P3K upacara?']
            },
            {
                id: 5,
                nama: 'Paskibra',
                kategori: 'Kedisiplinan',
                pembina_id: 3,
                pembina_nama: 'Budi Santoso, S.Pd.',
                jadwal_rutin: 'Senin & Kamis, 15:30 - 17:30',
                kuota: 45,
                biaya: 5000,
                alokasi_waktu: 120,
                syarat_spk: 0.50,
                deskripsi: 'Melatih kedisiplinan baris-berbaris serta persiapan pengibaran bendera pusaka.',
                pertanyaan_form: ['Tinggi badan saat ini (cm)?', 'Apakah siap mengikuti latihan fisik rutin?']
            },
            {
                id: 6,
                nama: 'Rohis / Kerohanian',
                kategori: 'Keagamaan',
                pembina_id: 5,
                pembina_nama: 'Siti Aminah, S.Pd.',
                jadwal_rutin: 'Jumat, 11:30 - 13:30',
                kuota: 50,
                biaya: 0,
                alokasi_waktu: 120,
                syarat_spk: 0.30,
                deskripsi: 'Kegiatan keagamaan, kajian islami, dan pengelolaan hari besar keagamaan.',
                pertanyaan_form: ['Divisi yang diminati (Tilawah / Hadrah / Dakwah)?']
            }
        ],
        pendaftarans: [
            { id: 1, siswa_id: 4, ekskul_id: 1, status: 'Diterima', status_keanggotaan: 'Aktif', tanggal: '2026-01-12', jawaban: 'Ingin melatih jiwa kepemimpinan dan survival.' },
            { id: 2, siswa_id: 4, ekskul_id: 2, status: 'Pending', status_keanggotaan: 'Menunggu', tanggal: '2026-02-04', jawaban: 'Tertarik meneliti teknologi tepat guna.' },
            { id: 3, siswa_id: 7, ekskul_id: 1, status: 'Diterima', status_keanggotaan: 'Aktif', tanggal: '2026-01-12', jawaban: 'Aktif di Pramuka sejak SMP.' },
            { id: 4, siswa_id: 8, ekskul_id: 1, status: 'Diterima', status_keanggotaan: 'Aktif', tanggal: '2026-01-13', jawaban: 'Siap berkontribusi dalam perkemahan.' },
            { id: 5, siswa_id: 9, ekskul_id: 1, status: 'Pending', status_keanggotaan: 'Menunggu', tanggal: '2026-02-06', jawaban: 'Ingin menambah pengalaman organisasi.' },
            { id: 6, siswa_id: 10, ekskul_id: 3, status: 'Diterima', status_keanggotaan: 'Aktif', tanggal: '2026-01-15', jawaban: 'Posisi gelandang bertahan.' },
            { id: 7, siswa_id: 7, ekskul_id: 4, status: 'Diterima', status_keanggotaan: 'Aktif', tanggal: '2026-01-16', jawaban: 'Siap bertugas saat upacara.' }
        ],
        pertemuans: [
            { id: 1, ekskul_id: 1, judul: 'Latihan PBB & Tali Temali', tanggal: '2026-02-06', deskripsi: 'Praktik simpul dasar dan formasi barisan.', is_open: false },
            { id: 2, ekskul_id: 1, judul: 'Persiapan Kemah Bakti Semester Genap', tanggal: '2026-02-13', deskripsi: 'Pembagian regu dan pengecekan perlengkapan tenda.', is_open: true },
            { id: 3, ekskul_id: 2, judul: 'Workshop Penulisan Proposal LKIR', tanggal: '2026-02-11', deskripsi: 'Penyusunan rumusan masalah dan tinjauan pustaka.', is_open: false },
            { id: 4, ekskul_id: 3, judul: 'Latihan Fisik & Passing Segitiga', tanggal: '2026-02-13', deskripsi: 'Pemanasan dan simulasi pertandingan 5v5.', is_open: false }
        ],
        absensis: [
            { id: 1, pertemuan_id: 1, siswa_id: 4, status: 'Hadir', jarak_meter: 18, bukti_file: null, keterangan: 'Absen mandiri GPS' },
            { id: 2, pertemuan_id: 1, siswa_id: 7, status: 'Hadir', jarak_meter: 22, bukti_file: null, keterangan: 'Absen mandiri GPS' },
            { id: 3, pertemuan_id: 1, siswa_id: 8, status: 'Izin', jarak_meter: null, bukti_file: 'surat_izin_rizqi.jpg', keterangan: 'Mengikuti lomba olimpiade kabupaten' },
            { id: 4, pertemuan_id: 2, siswa_id: 7, status: 'Hadir', jarak_meter: 15, bukti_file: null, keterangan: 'Absen mandiri GPS' },
            { id: 5, pertemuan_id: 3, siswa_id: 7, status: 'Hadir', jarak_meter: 12, bukti_file: null, keterangan: 'Dicatat Pembina' },
            { id: 6, pertemuan_id: 4, siswa_id: 10, status: 'Sakit', jarak_meter: null, bukti_file: 'surat_dokter_dimas.jpg', keterangan: 'Demam, lampirkan surat dokter' }
        ],
        sertifikats: [
            {
                id: 1,
                siswa_id: 4,
                ekskul_id: 1,
                jenis_dokumen: 'Piagam',
                nama_kegiatan: 'Jambore Daerah Kalimantan Tengah 2025',
                tingkat: 'Provinsi',
                peringkat: 'Juara 1',
                penyelenggara: 'Kwartir Daerah Kalteng',
                tanggal_pelaksanaan: '2025-11-18',
                status_ai: 'Lolos',
                pesan_ai: 'Nama "Ahmad Fauzan" terdeteksi valid pada teks piagam OCR.',
                status_pembina: 'Valid',
                catatan_pembina: 'Dokumen asli dan sesuai data Kwarda.',
                divalidasi_oleh: 'Budi Santoso, S.Pd.'
            },
            {
                id: 2,
                siswa_id: 4,
                ekskul_id: 1,
                jenis_dokumen: 'Sertifikat',
                nama_kegiatan: 'Pelatihan Kepemimpinan Penggalang & Penegak',
                tingkat: 'Kabupaten',
                peringkat: 'Peserta Terbaik',
                penyelenggara: 'Kwarcab Kapuas',
                tanggal_pelaksanaan: '2026-01-24',
                status_ai: 'Lolos',
                pesan_ai: 'Nama "Ahmad Fauzan" terdeteksi otomatis via OCR.',
                status_pembina: 'Menunggu',
                catatan_pembina: '',
                divalidasi_oleh: null
            },
            {
                id: 3,
                siswa_id: 7,
                ekskul_id: 1,
                jenis_dokumen: 'Piagam',
                nama_kegiatan: 'Lomba Pionering Tingkat Kabupaten',
                tingkat: 'Kabupaten',
                peringkat: 'Juara 2',
                penyelenggara: 'Disdikpora Kapuas',
                tanggal_pelaksanaan: '2025-10-12',
                status_ai: 'Lolos',
                pesan_ai: 'Nama "Nadia Putri Rahma" terverifikasi.',
                status_pembina: 'Valid',
                catatan_pembina: 'Terverifikasi oleh Pembina.',
                divalidasi_oleh: 'Budi Santoso, S.Pd.'
            },
            {
                id: 4,
                siswa_id: 8,
                ekskul_id: 1,
                jenis_dokumen: 'Piagam',
                nama_kegiatan: 'Lomba Yel-Yel Pramuka Penegak',
                tingkat: 'Kecamatan',
                peringkat: 'Juara 1',
                penyelenggara: 'Kwarran Selat',
                tanggal_pelaksanaan: '2026-01-30',
                status_ai: 'Lolos',
                pesan_ai: 'Nama "Muhammad Rizqi" ditemukan di sertifikat.',
                status_pembina: 'Menunggu',
                catatan_pembina: '',
                divalidasi_oleh: null
            }
        ],
        spkCriterias: [
            { kode: 'C1', nama: 'Kesesuaian Minat', tipe: 'Benefit', bobot: 0.40 },
            { kode: 'C2', nama: 'Kemampuan Awal', tipe: 'Benefit', bobot: 0.10 },
            { kode: 'C3', nama: 'Biaya', tipe: 'Cost', bobot: 0.25 },
            { kode: 'C4', nama: 'Alokasi Waktu', tipe: 'Cost', bobot: 0.25 }
        ],
        spkSiswaCriterias: [
            { kode: 'C1', nama: 'Kehadiran (Absensi)', sifat: 'Benefit', bobot: 0.25 },
            { kode: 'C2', nama: 'Poin Sertifikat / E-Portofolio', sifat: 'Benefit', bobot: 0.25 },
            { kode: 'C3', nama: 'Keaktifan Organisasi', sifat: 'Benefit', bobot: 0.25 },
            { kode: 'C4', nama: 'Sikap dan Perilaku', sifat: 'Benefit', bobot: 0.25 }
        ],
        spkSiswaScores: [
            { siswa_id: 4, ekskul_id: 1, c3_keaktifan: 92, c4_sikap: 95 },
            { siswa_id: 7, ekskul_id: 1, c3_keaktifan: 88, c4_sikap: 90 },
            { siswa_id: 8, ekskul_id: 1, c3_keaktifan: 82, c4_sikap: 86 }
        ],
        spkEvaluasiCriterias: [
            { kode: 'C1', nama: 'Persentase Kehadiran Anggota', sifat: 'Benefit', bobot: 20 },
            { kode: 'C2', nama: 'Jumlah Prestasi Terverifikasi', sifat: 'Benefit', bobot: 25 },
            { kode: 'C3', nama: 'Persentase Pelaksanaan Kegiatan', sifat: 'Benefit', bobot: 20 },
            { kode: 'C4', nama: 'Persentase Anggota Aktif', sifat: 'Benefit', bobot: 20 },
            { kode: 'C5', nama: 'Tingkat Partisipasi Lomba', sifat: 'Benefit', bobot: 15 }
        ],
        spkEvaluasiScores: [
            { ekskul_id: 1, c1: 92, c2: 88, c3: 95, c4: 90, c5: 85 },
            { ekskul_id: 2, c1: 86, c2: 90, c3: 85, c4: 84, c5: 92 },
            { ekskul_id: 3, c1: 84, c2: 78, c3: 88, c4: 92, c5: 80 },
            { ekskul_id: 4, c1: 88, c2: 75, c3: 82, c4: 86, c5: 76 },
            { ekskul_id: 5, c1: 90, c2: 84, c3: 90, c4: 88, c5: 88 },
            { ekskul_id: 6, c1: 85, c2: 72, c3: 86, c4: 82, c5: 70 }
        ],
        activityLogs: [
            { id: 1, user_name: 'admin', role: 'admin_operator', action: 'update', description: 'Memperbarui bobot kriteria SPK Rekomendasi Siswa.', created_at: '10 menit lalu' },
            { id: 2, user_name: 'pembina', role: 'pembina', action: 'create', description: 'Membuka sesi absensi mandiri Pramuka (Pertemuan #2).', created_at: '35 menit lalu' },
            { id: 3, user_name: 'Ahmad Fauzan', role: 'siswa', action: 'create', description: 'Mengunggah sertifikat Pelatihan Kepemimpinan untuk screening OCR.', created_at: '1 jam lalu' },
            { id: 4, user_name: 'Dimas Saputra', role: 'siswa', action: 'OCR Ditolak', description: 'Peringatan Anti-Manipulasi: Nama "Dimas Saputra" tidak ditemukan pada gambar sertifikat (terbaca: "Budi Hartono").', created_at: '2 jam lalu' },
            { id: 5, user_name: 'kepsek', role: 'admin_monitoring', action: 'login', description: 'Kepala Sekolah mengakses Executive Summary Dashboard.', created_at: '3 jam lalu' }
        ],
        lastSpkRecommendation: null
    };

    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return clone(DEFAULT_STATE);
            const parsed = JSON.parse(raw);
            return Object.assign(clone(DEFAULT_STATE), parsed);
        } catch (e) {
            return clone(DEFAULT_STATE);
        }
    }

    function saveState(state) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            console.warn('Gagal menyimpan state ke localStorage:', e);
        }
    }

    function resetState() {
        const fresh = clone(DEFAULT_STATE);
        saveState(fresh);
        return fresh;
    }

    global.EskulStore = {
        loadState,
        saveState,
        resetState,
        DEFAULT_STATE
    };
})(window);

