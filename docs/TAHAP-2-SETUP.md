# Tahap 2 — Laporan Excel: Upgrade & Uji

Aplikasi web (Cloudflare) sudah otomatis terpasang dari GitHub. Yang perlu dikerjakan manual hanya backend Apps Script.

## A. Perbarui backend Apps Script (±5 menit)

1. Buka project **Audit 5R GMP Backend** di script.google.com.
2. **Code.gs** → hapus semua isinya → tempel isi `apps-script/Code.gs` (tombol *Copy raw file* di GitHub) → **Ctrl+S**.
3. **File baru**: klik **+** di samping *Files* → **Script** → beri nama `Laporan` → hapus isinya → tempel isi `apps-script/Laporan.gs` → **Ctrl+S**.
4. `Standar.gs` dan `appsscript.json` **tidak berubah**. `setup` tidak perlu dijalankan ulang.
5. **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. Alamat `/exec` tetap sama.

Bila Google meminta izin ulang saat pertama membuat laporan, setujui dengan akun pemilik backend (izin yang dipakai sama seperti Tahap 1: Sheets, Drive, akses URL eksternal).

## B. Yang baru

| Bagian | Isi |
|---|---|
| Beranda | Predikat di samping poin tiap area; kartu **Laporan bulanan → Buat laporan** (semua auditor). |
| Layar Laporan | Pilih Area + Bulan (12 bulan terakhir) → pratinjau poin, predikat, jumlah per tingkat → **Unduh laporan (.xlsx)**. Butuh internet. |
| Menu Ketua | **Nama pabrik / site**: tampil di judul setiap laporan. |
| Sheet `Pengaturan` | Dibuat otomatis saat nama site pertama kali disimpan. Tester memakai `Pengaturan Uji`. |
| Folder Drive `Laporan` | Di dalam folder *Audit 5R GMP - Data (privat)*. Salinan setiap laporan; membuat ulang laporan area + bulan yang sama memindahkan salinan lama ke sampah. Tester: folder `Laporan Uji`, nama file berawalan `UJI_`. |
| Sheet `Log` | Mencatat setiap pembuatan laporan. |

Predikat: Poin ≥ 95 **Baik Sekali**, ≥ 90 **Baik**, ≥ 85 **Cukup**, < 85 **Perlu Perbaikan**; turun 1 tingkat bila ada temuan Kritis.

Isi file `.xlsx`: Ringkasan Eksekutif (dengan 2 grafik dan kesimpulan otomatis), Temuan (foto pertama di dalam sel; Rekomendasi kosong; Status bisa dipilih Open/Done/Not Done), Prioritas Perbaikan, Rekap & Penilaian, Standar 5R & GMP, Metode Penilaian. Batas waktu = tanggal audit + 1 bulan.

## C. Daftar uji di HP

| # | Uji | Hasil yang diharapkan |
|---|---|---|
| 1 | Buka aplikasi (tutup & buka lagi bila tampilan lama) | Beranda: predikat di samping poin; kartu **Laporan bulanan** |
| 2 | Menu Ketua → **Nama pabrik / site** → isi → Simpan | Kembali ke beranda; sheet `Pengaturan` berisi nama tersebut |
| 3 | **Buat laporan** → pilih area yang punya temuan bulan ini | Pratinjau: jumlah temuan, kunjungan, Poin Awal, predikat, rincian per tingkat, nama site & PIC |
| 4 | **Unduh laporan (.xlsx)** | ±10–60 detik, lalu file `Laporan_Audit_5R_GMP_<Area>_<yyyy-MM>.xlsx` terunduh; pesan ✓ |
| 5 | Buka file di Excel | 6 sheet; foto pertama tampil di kolom Foto; 2 grafik di Ringkasan; tanggal & batas waktu benar |
| 6 | Cek Drive → *Audit 5R GMP - Data (privat)* → **Laporan** | Ada salinan file yang sama |
| 7 | Unduh lagi laporan yang sama | Tetap 1 file di folder Laporan (yang lama masuk sampah) |
| 8 | Pilih area/bulan tanpa temuan → Unduh | Laporan tetap jadi: 0 temuan, Poin 100, Baik Sekali |
| 9 | Mode pesawat → Unduh | Pesan "Tidak ada koneksi…", aplikasi tidak macet |
| 10 | Login tester → Buat laporan | Memakai data uji; file `UJI_…` di folder **Laporan Uji** |

Bila ada yang tidak sesuai (misalnya foto tidak muncul di Excel atau grafik kosong), kirim screenshot atau file `.xlsx`-nya.
