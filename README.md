# digital-eskul-prototype
prototype aplikasi digital eskull tugas akhir mahasiswa 

# Digital Eskul — Prototipe Interaktif (GitHub Pages)

Prototipe statis berbasis **HTML, CSS, dan JavaScript murni** dari sistem **Ekosistem Digital Ekstrakurikuler (Studi Kasus: MAN Kapuas)**. Dirancang ringan tanpa PHP, tanpa MySQL/database lokal, dengan **login 1-klik sesuai role** dan data dummy langsung di dalam kode (`assets/js/data.js`).

## Identitas Pengembang

- **Nama:** M. RIDWAN HASANI
- **NIM:** 2210010069

---

## Fitur Prototipe

- **Login 1-Klik Sesuai Role** (tanpa password) + pemindah role cepat di bilah atas:
  1. **Admin Operator:** Kelola data pengguna, tahun ajaran, unit ekskul, monitoring pendaftaran & absensi, konfigurasi bobot SPK SAW, evaluasi kinerja ekskul, log AI OCR, audit aktivitas, dan 10 laporan terpadu siap cetak A4.
  2. **Kepala Sekolah (`admin_monitoring`):** Executive Summary dengan KPI cards, 3 grafik analitik (`Chart.js`), highlight prestasi terbaru, monitoring absensi & evaluasi kinerja (read-only), serta akses 10 laporan cetak.
  3. **Pembina Ekstrakurikuler:** Pengaturan unit ekskul, terima/tolak pendaftar masuk, manajemen anggota, kelola sesi pertemuan & presensi manual, validasi E-Portofolio pasca-OCR, dan hitung peringkat siswa terbaik dengan metode **SPK SAW**.
  4. **Siswa:** Kuesioner & perhitungan rekomendasi ekskul (**SPK SAW**), pendaftaran ekskul, presensi mandiri **Geofencing GPS** (simulasi jarak dalam/luar radius 50 meter + form izin/sakit), serta unggah sertifikat **E-Portofolio** dengan simulasi pengecekan nama **AI OCR Anti-Manipulasi**.
- **Persistensi Lokal:** Perubahan selama mencoba prototipe disimpan otomatis di `localStorage` browser dan dapat di-reset kapan saja melalui tombol **Reset Dummy**.

---

## Cara Publish ke GitHub Pages

1. Buat repository baru di GitHub (misal `digital-eskul-prototype`).
2. Push isi folder `digital-eskul-prototype` ini ke branch `main` (bisa melalui GitHub Desktop).
3. Buka tab **Settings** → **Pages** pada repository GitHub Anda.
4. Pada bagian **Build and deployment**, pilih Source **Deploy from a branch**, lalu pilih branch **`main`** dan folder **`/ (root)`**, kemudian klik **Save**.
5. Tunggu 1–2 menit, tautan demo live Anda akan aktif di `https://<username>.github.io/<nama-repo>/`.

