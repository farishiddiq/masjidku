# MasjidKu

Prototipe aplikasi pencatatan keuangan masjid, mobile-first. Semua data di sini adalah **data demo** yang disimpan di browser (localStorage); belum terhubung ke database.

Demo: https://farishiddiq.github.io/masjidku/

## Fitur (sesuai PRD)

Dashboard (periode + rentang kustom, grafik arus kas & kategori, pengingat) · catat pemasukan/pengeluaran/transfer ·
kas & rekening (tambah, saldo awal, arsip, rekonsiliasi + histori) · jenis dana terbatas + aturan · kategori ·
riwayat dengan filter lengkap, ekspor Excel/CSV, cetak · bukti nyata (foto dikompres, pratinjau, unduh) ·
koreksi & edit dengan audit trail · persetujuan dengan batas yang bisa diatur · laporan bulanan/tahunan/kategori/dana/kas
(Excel .xlsx, CSV, PDF) · halaman publik + QR · mode gelap · cadangan data.

Ditambahkan kemudian (semua masih di sisi klien, siap dipindah ke backend):

- **Login & sesi**: masuk dengan email + kata sandi (tersamar SHA-256 di localStorage, hanya gerbang prototipe), keluar, ganti kata sandi.
- **Banyak masjid**: tiap masjid punya data terpisah penuh; ganti dan tambah masjid dari menu Lainnya.
- **Pengurus**: Ketua menambah pengurus, mengubah peran (Bendahara / Ketua DKM / Pengurus-baca saja), menonaktifkan, dan mengatur ulang kata sandi; semua tercatat di audit trail.
- **Profil masjid**: nama, alamat, telepon, logo, pemeriksa; dipakai di kop laporan, halaman publik, QR, dan kolom tanda tangan.
- **Anggaran**: batas per kategori pengeluaran (bulanan/tahunan), pemantauan pemakaian, peringatan di Beranda dan saat mencatat.
- **Impor Excel/CSV**: pencocokan kolom otomatis, pratinjau, deteksi baris bermasalah dan duplikat, templat unduhan.
- **Laporan khusus**: Ramadan, Zakat, dan Wakaf berdasarkan jenis dana, dengan pemeriksaan aturan pemakaian dan ekspor.

Akun demo (kata sandi `demo1234`): `ahmad@masjid.demo` (Bendahara), `mahmud@masjid.demo` (Ketua DKM), `yusuf@masjid.demo` (Pengurus).

Belum (butuh backend): autentikasi sungguhan, Supabase + RLS, storage bukti privat, validasi server, rate limiting, backup otomatis.
Karena itu login di prototipe ini bukan keamanan: siapa pun yang memegang perangkat dapat membaca localStorage.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
```

## Menerbitkan ke GitHub Pages

Situs diekspor statis dan dipublikasikan dari branch `gh-pages`.

```bash
npm run build:pages   # hasil di folder out/, basePath /masjidku
```

Lalu isi `out/` dipush ke branch `gh-pages`.

## Catatan teknis

- Next.js (App Router), Tailwind v4, shadcn/ui (Base UI).
- Tanggal "hari ini" pada data demo dikunci ke 30 Nov 2026 agar angka konsisten.
- Detail transaksi memakai `/transaksi/detail?id=…` karena ID dibuat saat berjalan dan situs bersifat statis.
