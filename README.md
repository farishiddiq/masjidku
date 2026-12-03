# MasjidKu

Prototipe aplikasi pencatatan keuangan masjid, mobile-first. Semua data di sini adalah **data demo** yang disimpan di browser (localStorage); belum terhubung ke database.

Demo: https://farishiddiq.github.io/masjidku/

## Fitur (sesuai PRD)

Dashboard (periode + rentang kustom, grafik arus kas & kategori, pengingat) · catat pemasukan/pengeluaran/transfer ·
kas & rekening (tambah, saldo awal, arsip, rekonsiliasi + histori) · jenis dana terbatas + aturan · kategori ·
riwayat dengan filter lengkap, ekspor Excel/CSV, cetak · bukti nyata (foto dikompres, pratinjau, unduh) ·
koreksi & edit dengan audit trail · persetujuan dengan batas yang bisa diatur · laporan bulanan/tahunan/kategori/dana/kas
(Excel .xlsx, CSV, PDF) · halaman publik + QR · peran Bendahara vs Ketua DKM · mode gelap · cadangan data.

Belum (butuh backend): login/auth, Supabase + RLS, storage bukti privat, validasi server, rate limiting, backup otomatis.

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
