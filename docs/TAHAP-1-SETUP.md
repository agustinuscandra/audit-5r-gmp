# Tahap 1 — Upgrade & Uji

Upgrade dari Tahap 0. Aplikasi web (Cloudflare) sudah otomatis terpasang dari GitHub; yang perlu dikerjakan manual hanya backend Apps Script.

## A. Perbarui backend Apps Script (±10 menit)

1. Buka project **Audit 5R GMP Backend** di script.google.com.
2. **Code.gs** → hapus semua isinya → tempel isi `apps-script/Code.gs` (tombol *Copy raw file* di GitHub) → **Ctrl+S**.
3. **File baru**: klik **+** di samping *Files* → **Script** → beri nama `Standar` → hapus isinya → tempel isi `apps-script/Standar.gs` → **Ctrl+S**.
4. `appsscript.json` **tidak berubah**.
5. Pilih fungsi **`setup`** → **Run**. Di log muncul `Selesai (Tahap 1).`
6. **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. Alamat `/exec` tetap sama.

Yang dilakukan `setup` saat upgrade:

| Sheet | Hasil |
|---|---|
| `Temuan`, `Temuan Uji`, `Scope` (Tahap 0) | Diganti nama menjadi `… Tahap0`. **Tidak dihapus**; boleh Anda hapus manual setelah yakin. |
| `Sesi`, `Temuan` | Baru. Temuan punya kolom Foto 1–4 (foto di dalam sel). |
| `Standar` | Baru, berisi 35 scope dari `Standard_5R_dan_GMP.xlsx`. |
| `Log` | Baru, mencatat edit/hapus temuan dan perubahan data oleh Ketua. |
| `Sesi Uji`, `Temuan Uji` (tab oranye) | Baru, untuk tester. |
| `Area Uji`, `Standar Uji`, `Auditor Uji` (tab oranye) | Baru, untuk Menu Ketua versi uji. Area & Standar disalin dari data asli saat dibuat. |
| `Auditor`, `Area` | Tetap, isinya tidak diubah. |

## B. Isi data master dari aplikasi

Login sebagai Ketua → **Menu Ketua**:
- **Area & PIC**: tambah area pabrik dan PIC-nya; nonaktifkan `Contoh: Gudang Bahan Baku`.
- **Auditor**: tambah Gmail auditor. Ingat juga menambahkannya di Google Auth Platform → **Audience → Test users**.
- **Standar 35 scope**: cek; bisa diubah kriteria, kategori standar, dan aktif/nonaktif.

## C. Daftar uji di HP

| # | Uji | Hasil yang diharapkan |
|---|---|---|
| 1 | Buka aplikasi, login | Beranda: poin area bulan ini, Menu Ketua |
| 2 | **+ Mulai audit** → pilih area | PIC tampil; masuk halaman sesi |
| 3 | **+ Temuan** | Kamera langsung terbuka |
| 4 | Tambah foto ke-2, pilih scope (coba cari "B3"), ubah kategori, pilih aspek 5R, simpan | Temuan muncul dengan ⏳ lalu ✓; baris baru di sheet **Temuan** dengan 2 foto di sel |
| 5 | Mode pesawat → buat 1 temuan | Tersimpan, status "menunggu upload · tidak ada sinyal" |
| 6 | Matikan mode pesawat | Upload otomatis, berubah ✓ |
| 7 | Edit temuan (hapus 1 foto, ubah uraian) | Sheet ikut berubah, foto lama masuk Trash Drive, tercatat di **Log** |
| 8 | Hapus temuan | Baris hilang dari sheet, tercatat di **Log** |
| 9 | Tutup aplikasi di tengah sesi, buka lagi | Langsung kembali ke sesi yang berjalan |
| 10 | **Tutup sesi** | Ringkasan per kategori GMP & aspek 5R, poin area; sesi pindah ke *Riwayat sesi di HP ini* |
| 11 | Centang **Upload hanya saat Wi-Fi**, pakai data seluler | Status "menunggu Wi-Fi"; terkirim saat tersambung Wi-Fi (atau tekan *Upload sekarang*) |
| 12 | Login sebagai tester | Data masuk ke **Sesi Uji / Temuan Uji** |

## D. Tester: Menu Ketua versi uji

Tester masuk **hanya dengan nama + kode tester** (tanpa Gmail) dan mendapat Menu Ketua yang sama dengan Ketua, tetapi:

- Semua perubahan Auditor / Area & PIC / Standar masuk ke sheet **Auditor Uji, Area Uji, Standar Uji** (tab oranye). Data asli tidak berubah.
- Audit oleh tester memakai Area Uji & Standar Uji, jadi hasil perubahan langsung bisa dicoba. Temuannya ke **Sesi Uji / Temuan Uji**.
- Menambah auditor di Auditor Uji **tidak memberi hak login** apa pun.
- **Menyamakan data uji dengan data asli** (mis. setelah Ketua menambah area sungguhan): hapus sheet **Area Uji** dan/atau **Standar Uji**; saat tester login berikutnya, sheet itu dibuat ulang dari data asli terbaru.

## Catatan

- **Login Google berlaku ±1 jam.** Aplikasi mencoba memperpanjang otomatis; bila gagal, muncul "login ulang untuk upload". Data tetap aman di HP selama login ulang.
- Data yang belum terupload ikut tersimpan walau aplikasi ditutup atau HP dimatikan. **Jangan hapus data situs/cache Chrome** sebelum semuanya ✓.
- Riwayat sesi selesai disimpan di HP selama 30 hari.
