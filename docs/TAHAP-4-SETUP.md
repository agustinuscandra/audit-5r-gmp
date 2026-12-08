# Tahap 4 — Dashboard: Upgrade & Uji

Aplikasi web (Cloudflare) sudah otomatis terpasang dari GitHub. Yang perlu dikerjakan manual hanya backend Apps Script.

## A. Perbarui backend Apps Script (±3 menit)

1. Buka project **Audit 5R GMP Backend** di script.google.com.
2. **Code.gs** → hapus semua isinya → tempel isi `apps-script/Code.gs` → **Ctrl+S**.
3. **File baru**: klik **+** di samping *Files* → **Script** → beri nama `Dashboard` → tempel isi `apps-script/Dashboard.gs` → **Ctrl+S**.
4. `Standar.gs`, `Laporan.gs`, `Penilaian.gs` dan `appsscript.json` **tidak berubah**. Pastikan sekarang ada tepat 5 file `.gs`: Code, Standar, Laporan, Penilaian, Dashboard (jangan ada yang dobel).
5. Tidak perlu menjalankan `setup` (tidak ada sheet atau kolom baru).
6. **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. Alamat `/exec` tetap sama.

## B. Isi dashboard

Periode: 6 bulan terakhir sampai bulan ini. Hanya untuk auditor (login seperti biasa). Data diambil langsung dari Sheet saat dibuka (butuh internet); tampilan terakhir disimpan di perangkat untuk dilihat saat tanpa sinyal.

1. **Peringkat area** per bulan: Poin Awal, Poin Akhir, predikat. Urut dari Poin Akhir bila sudah ada, selain itu Poin Awal. Area tanpa sesi audit di bulan itu: "belum diaudit".
2. **Tren poin 6 bulan** (Poin Awal / Poin Akhir / Tabel). Warna mengikuti urutan sheet Area (area ke-9 dst abu-abu).
3. **Temuan per tingkat** per bulan dan **aspek 5R** (total 6 bulan).
4. **Scope paling sering** jadi temuan (5 teratas di aplikasi, 10 teratas di Excel).
5. **Temuan belum selesai**: Open, lewat batas waktu, diperpanjang (semua bulan, termasuk yang lebih lama dari 6 bulan).
6. **Penyelesaian (% Done)**: hanya bulan yang penilaian keduanya sudah selesai.

Pilihan **Area** mengubah kartu 3–6; peringkat dan tren selalu semua area.

**Tampilan web**: bila aplikasi dibuka di laptop/PC (layar ≥ 1000 px), dashboard otomatis tampil lebar dengan 4 angka ringkas di atas. Halaman lain tetap tampilan HP.

**Unduh rekap 6 bulan (.xlsx)**: 7 sheet — Peringkat, Tren Poin (2 grafik), Temuan per Tingkat (grafik), Aspek 5R, Scope Teratas, Temuan Terbuka (termasuk daftar yang lewat batas), Penyelesaian. Salinan tersimpan di folder Drive **Laporan** (tester: **Laporan Uji**); membuat ulang rekap periode yang sama menimpa salinan lama.

## C. Daftar uji

| # | Uji | Hasil yang diharapkan |
|---|---|---|
| 1 | Buka aplikasi di HP (tutup & buka lagi bila tampilan lama) | Beranda: kartu **Dashboard** |
| 2 | **Buka dashboard** | 6 kartu terisi; bulan terpilih = bulan terakhir yang sudah diaudit sebagian besar area |
| 3 | Ganti bulan di Peringkat | Urutan dan poin sesuai laporan bulan itu |
| 4 | Tren → Poin Akhir → Tabel | Garis berganti; tabel menampilkan angka per bulan |
| 5 | Pilih satu area | Kartu 3–6 hanya untuk area itu |
| 6 | Bandingkan angka "lewat batas waktu" | Sama dengan jumlah di Penilaian kedua |
| 7 | **Unduh rekap 6 bulan** | File `Rekap_Audit_5R_GMP_…_sd_….xlsx` terunduh; salinan ada di folder Drive Laporan |
| 8 | Buka rekap di Excel | 7 sheet, grafik tren dan tingkat tampil |
| 9 | Buka aplikasi di laptop/PC, login, buka dashboard | Tampilan lebar: baris filter, 4 angka ringkas, kartu berdampingan |
| 10 | Login tester → buka dashboard | Memakai data uji (judul "data uji"), file berawalan `UJI_` |
