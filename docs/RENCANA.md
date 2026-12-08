# Rencana Aplikasi Audit 5R & GMP

## Kebutuhan yang disepakati

- **Penilaian**: 35 scope, tiap scope punya nilai tetap per kategori temuan (Minor / Major / Serius / Kritis).
- **Laporan**: 4 sheet (Ringkasan, Temuan, Prioritas, Rekap); foto disalin ke dalam sel.
- **Gemba walk**: hanya auditor yang memegang HP dan mengisi data; PIC ikut tanpa login.
- **Penilaian kedua**: auditor kembali, memotret ulang, menandai Done / Not Done; Not Done mendapat perpanjangan 30 hari otomatis.
- **Pengguna**: auditor (login Gmail, bisa lebih dari satu), Ketua Auditor (mengelola auditor & area), manajemen & PIC (melihat dashboard).
- **Sinyal**: aman; upload bisa langsung atau menunggu Wi-Fi.
- **Dashboard**: tren poin, perbandingan antar-area, daftar temuan Open/overdue dan Kritis/Serius.
- **AI (nanti)**: usulan scope/aspek/uraian. Foto belum boleh dikirim ke AI eksternal; cari opsi gratis dulu.

## Keputusan rancangan Tahap 1 (7 Des 2026)

- **Standar**: 35 scope dari `Standard_5R_dan_GMP.xlsx` (sheet Fasilitas 13, Sistem 19, SDM 3). Setiap scope punya kriteria dan **kategori standar** (5 Minor, 20 Major, 9 Serius, 1 Kritis). Sheet1 (daftar lama 39 baris) dan Sheet2 (data produksi) tidak dipakai.
- **Kategori**: terisi otomatis dari scope; auditor **boleh mengubah**, alasan **opsional**. Kategori standar tetap tercatat.
- **Klasifikasi**: setiap temuan punya **scope (→ kategori GMP)** dan **satu aspek 5R** (Ringkas, Rapi, Resik, Rawat, Rajin).
- **Poin**: per **area per bulan**. Poin Awal = 100 − (jumlah temuan × 0,5); Poin Akhir = 100 − (jumlah Not Done × 0,5). Kategori tidak membobot poin; dipakai untuk prioritas dan porsi.
- **Sesi audit**: 1 sesi = 1 area per kunjungan.
- **Foto**: boleh lebih dari satu per temuan (mockup: maksimal 4).
- **Edit/hapus**: auditor boleh mengedit dan menghapus temuan.
- **Laporan**: semua manajemen memakai Microsoft 365, jadi foto diletakkan **di dalam sel**.
- Mockup layar: `/mockup/` di alamat aplikasi.

## Teknologi

PWA (aplikasi web yang bisa dipasang di HP) di Cloudflare · Google Apps Script sebagai server · Google Sheet sebagai database & sumber laporan · Google Drive untuk foto (privat) · GitHub untuk kode.

## Tahapan

| Tahap | Isi |
|-------|-----|
| **0** | Uji teknis: login multi-auditor, foto privat → Sheet, foto tampil di Excel |
| 1 | Aplikasi audit lapangan lengkap (sesi audit, antrean upload, kelola auditor/area/scope) |
| 2 | Laporan resmi 4 sheet + unduh Excel |
| 3 | Penilaian kedua (Done / Not Done, perpanjangan 30 hari) |
| 4 | Dashboard manajemen & PIC |
| 5 | Usulan AI tanpa mengirim foto ke luar |
| 6 | AI eksternal (bila sudah disetujui) |

Setiap tahap baru dimulai setelah rancangannya dibahas dan disetujui.

## Keputusan Tahap 2 (laporan resmi)

- 1 laporan = 1 area per bulan (semua kunjungan bulan itu). Semua auditor boleh membuat dan mengunduh.
- Format mengikuti contoh `Laporan_Audit_5R_GMP_Gudang_2026-12-03.xlsx`; 6 sheet (Ringkasan Eksekutif, Temuan, Prioritas Perbaikan, Rekap & Penilaian, Standar 5R & GMP, Metode Penilaian). Sheet Daftar Pilihan tidak dipakai.
- Penyesuaian dari contoh: tabel per aspek 5R menggantikan "porsi GMP vs 5R" (setiap temuan punya keduanya); grafik "Temuan per kelompok scope" menggantikan "Temuan per area".
- Done/Not Done dan Poin Akhir: kolom ada tetapi kosong (diisi di Tahap 3). Rekomendasi Perbaikan: kolom kosong untuk diisi manual.
- Predikat: ≥95 Baik Sekali, ≥90 Baik, ≥85 Cukup, <85 Perlu Perbaikan; turun 1 tingkat bila ada temuan Kritis. Tampil di laporan dan di aplikasi.
- Sheet Temuan: hanya foto pertama (di dalam sel). Batas waktu = tanggal audit + 1 bulan. PIC = PIC area.
- Nama pabrik / site diatur Ketua di aplikasi. Salinan setiap laporan disimpan di folder Drive "Laporan".

## Keputusan Tahap 3 (penilaian kedua)

- Semua auditor boleh menilai Done / Not Done dan mengubah hasilnya (tercatat di Log); boleh kapan saja.
- Foto sesudah perbaikan opsional (maks. 4); catatan opsional.
- Perpanjangan 30 hari dipilih per temuan Not Done, hanya 1 kali; hasil penilaian setelah perpanjangan mengubah Poin Akhir dan menjadi hasil akhir.
- Poin Akhir tampil setelah semua temuan dinilai; temuan yang diperpanjang dihitung Not Done (sementara) sampai dinilai ulang.
- Hasil penilaian kedua masuk ke laporan bulan yang sama (bukan laporan terpisah).
- Penilaian bisa dilakukan tanpa sinyal setelah periodenya dibuka sekali saat online.

## Keputusan Tahap 4 (dashboard)

- Untuk sementara hanya auditor yang melihat dashboard, di dalam aplikasi.
- Isi: peringkat area per bulan (Poin Awal, Poin Akhir, predikat), tren poin, temuan per tingkat dan aspek 5R, scope paling sering, temuan Open / lewat batas / diperpanjang, % Done per area.
- Rentang: 6 bulan terakhir. Bisa diunduh sebagai rekap Excel (7 sheet), salinan di folder Drive "Laporan".
- Di laptop/PC dashboard tampil versi web (lebar) dengan 4 angka ringkas; di HP tampil versi HP.

## Keputusan reset data

- Hanya Ketua (login Google, bukan tester) yang bisa: reset data uji dan reset sebelum dipakai sungguhan.
- Reset data asli: seluruh Sheet dicadangkan dulu; foto dan laporan diarsipkan ke folder Cadangan (tidak dibuang); master (Auditor, Area, Standar, site) dan Log tetap.
- Konfirmasi dengan mengetik RESET UJI / RESET DATA ASLI. HP dengan data dari sebelum reset otomatis membuangnya.

## Keputusan cap waktu foto (GAP-01)

- Tanggal & jam pengambilan dicetak permanen di pojok kanan bawah setiap foto temuan dan foto sesudah perbaikan (ikut ke Drive, Sheet, laporan).
- Waktu diambil dari data foto (EXIF); bila tidak ada, dari tanggal file; selain itu saat foto ditambahkan.
- Foto yang tanggalnya bukan hari foto ditambahkan (mis. foto lama dari galeri) hanya diberi peringatan, tidak ditolak.
- Hanya aplikasi web yang berubah; backend Apps Script tidak perlu diperbarui. Foto lama tidak diberi cap.
