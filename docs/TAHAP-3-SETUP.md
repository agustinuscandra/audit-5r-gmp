# Tahap 3 — Penilaian Kedua: Upgrade & Uji

Aplikasi web (Cloudflare) sudah otomatis terpasang dari GitHub. Yang perlu dikerjakan manual hanya backend Apps Script.

## A. Perbarui backend Apps Script (±5 menit)

1. Buka project **Audit 5R GMP Backend** di script.google.com.
2. **Code.gs** → hapus semua isinya → tempel isi `apps-script/Code.gs` → **Ctrl+S**.
3. **Laporan.gs** → hapus semua isinya → tempel isi `apps-script/Laporan.gs` → **Ctrl+S**.
4. **File baru**: klik **+** di samping *Files* → **Script** → beri nama `Penilaian` → tempel isi `apps-script/Penilaian.gs` → **Ctrl+S**.
5. `Standar.gs` dan `appsscript.json` **tidak berubah**.
6. (Disarankan) pilih fungsi **`setup`** → **Run**. Di log muncul `Selesai (Tahap 1–3).` Langkah ini menambah kolom baru di sheet Temuan; bila dilewati, kolom ditambahkan otomatis saat pertama dipakai.
7. **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. Alamat `/exec` tetap sama.

## B. Yang berubah di Sheet

Sheet **Temuan** dan **Temuan Uji** mendapat 7 kolom baru di ujung kanan (data lama tidak berubah):

| Kolom | Isi |
|---|---|
| Batas Waktu | Tanggal audit + 1 bulan (diisi juga untuk temuan lama) |
| Batas Perpanjangan | Batas waktu + 30 hari, bila diperpanjang |
| Tanggal Penilaian, Penilai, Catatan Penilaian | Dari penilaian terakhir |
| Foto Sesudah | Foto sesudah perbaikan yang pertama (di dalam sel) |
| File Foto Sesudah | Tersembunyi, untuk sistem |

Kolom **Status**: `Open` → `Done` / `Not Done` / `Diperpanjang`. Foto sesudah disimpan di folder Drive `Foto yyyy-MM` (tester: `Foto Uji Tester yyyy-MM`). Setiap penilaian tercatat di sheet **Log**.

## C. Aturan

- Semua auditor boleh menilai dan mengubah hasil; boleh dilakukan kapan saja.
- Perpanjangan 30 hari dipilih per temuan Not Done, **hanya 1 kali**. Penilaian setelah perpanjangan menjadi hasil akhir.
- Poin Akhir = 100 − (Not Done × 0,5), tampil setelah semua temuan dinilai. Temuan yang diperpanjang dihitung Not Done (Poin Akhir "sementara") sampai dinilai ulang.
- Predikat Poin Akhir turun 1 tingkat bila masih ada temuan Kritis yang belum Done.
- Tanpa sinyal: buka periodenya sekali saat ada internet (daftar & foto tersimpan di HP), setelah itu penilaian bisa dilakukan offline dan terupload otomatis.

## D. Daftar uji di HP

| # | Uji | Hasil yang diharapkan |
|---|---|---|
| 1 | Buka aplikasi (tutup & buka lagi bila tampilan lama) | Beranda: kartu **Penilaian kedua** |
| 2 | **Buka penilaian kedua** | Daftar periode area + bulan, dengan progres dan jumlah yang lewat batas |
| 3 | Buka satu periode | Poin Awal, Poin Akhir "—", daftar temuan dengan foto |
| 4 | Pilih temuan → **Done** → tambah foto sesudah → catatan → Simpan | Status Done; di sheet Temuan: Status, Tanggal Penilaian, Penilai, Foto Sesudah terisi |
| 5 | Temuan lain → **Not Done** → centang **Perpanjang 30 hari** → Simpan | Status Diperpanjang; kolom Batas Perpanjangan terisi |
| 6 | Mode pesawat → nilai satu temuan → Simpan | Tanda ⏳; setelah sinyal kembali, terupload sendiri |
| 7 | Nilai semua temuan | Poin Akhir tampil ("sementara" bila ada yang diperpanjang) |
| 8 | Buka temuan yang diperpanjang | Judul "Penilaian setelah perpanjangan", tidak ada pilihan perpanjang lagi; Done/Not Done → Poin Akhir final |
| 9 | Buat laporan periode itu | Ringkasan: Poin Akhir & Not Done per tingkat terisi; sheet Temuan: Foto Sesudah, Batas Perpanjangan, Status, Penilai, Catatan |
| 10 | Login tester → ulangi singkat | Memakai data uji, tidak mengubah data asli |
