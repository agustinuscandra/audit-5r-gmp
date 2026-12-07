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
