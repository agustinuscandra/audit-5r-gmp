# Reset data (khusus Ketua): Pasang & Uji

## A. Perbarui backend Apps Script (±3 menit)

1. **Code.gs** → hapus semua isinya → tempel isi `apps-script/Code.gs` → **Ctrl+S**.
2. **File baru**: **+** → **Script** → nama `Reset` → tempel isi `apps-script/Reset.gs` → **Ctrl+S**.
3. Bila Tahap 4 belum dipasang, tambahkan juga `Dashboard.gs` (lihat TAHAP-4-SETUP.md).
4. Pastikan ada tepat 6 file `.gs`: Code, Standar, Laporan, Penilaian, Dashboard, Reset (tidak ada yang dobel).
5. **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**.

## B. Cara kerja

Menu **Ketua → Reset data** hanya muncul untuk akun berperan **Ketua** yang login dengan Google (tidak untuk auditor biasa maupun tester). Server juga menolak permintaan dari selain Ketua. Butuh internet. Setiap reset tercatat di sheet **Log**.

**Reset data uji** (konfirmasi: ketik `RESET UJI`)
- Sheet Sesi Uji dan Temuan Uji dikosongkan.
- Folder Drive `Foto Uji Tester yyyy-MM` dan `Laporan Uji` dibuang ke Sampah (bisa dipulihkan 30 hari).
- Pilihan (dicentang otomatis): Area Uji, Standar Uji dan nama site uji disamakan dengan data asli.
- Data asli tidak tersentuh.

**Reset sebelum dipakai sungguhan** (konfirmasi: ketik `RESET DATA ASLI`)
1. Seluruh Google Sheet disalin ke folder Drive **Cadangan** ("… – sebelum reset [tanggal jam]").
2. Folder `Foto yyyy-MM` dan `Laporan` dipindah ke **Cadangan/Arsip [tanggal jam]**. Tidak dihapus.
3. Sheet Sesi dan Temuan dikosongkan.
- Tetap disimpan: Auditor, Area & PIC, Standar, nama pabrik/site (Pengaturan), Log.

**Efek di HP:** saat dibuka berikutnya dengan internet, HP yang masih menyimpan data dari sebelum reset (auditor untuk reset asli, tester untuk reset uji) membuang riwayat lama dan data yang belum terupload, lalu menampilkan pemberitahuan. Server juga menolak kiriman data lama itu, jadi data yang sudah direset tidak muncul lagi.

Sebelum reset data asli, minta semua auditor membuka aplikasi dengan internet sampai tidak ada data yang menunggu upload.

## C. Daftar uji

| # | Uji | Hasil yang diharapkan |
|---|---|---|
| 1 | Login Ketua → Beranda | Menu Ketua: ada **Reset data** |
| 2 | Login tester / auditor biasa | Tidak ada **Reset data** |
| 3 | Buka **Reset data** | Jumlah sesi, temuan, foto, laporan untuk data uji dan data asli |
| 4 | Reset data uji → ketik kata yang salah | Tombol tetap tidak bisa ditekan |
| 5 | Ketik `RESET UJI` → Hapus data uji | Sheet … Uji kosong; folder foto & laporan uji di Sampah Drive; Log tercatat |
| 6 | Login tester di HP yang punya data uji lama | Pemberitahuan "Ketua sudah melakukan reset data"; riwayat lama hilang |
| 7 | (Saat siap dipakai sungguhan) Reset data asli → `RESET DATA ASLI` | Sheet Sesi & Temuan kosong; ada folder Cadangan berisi salinan Sheet dan Arsip foto/laporan |
| 8 | Buat audit baru setelah reset | Tersimpan normal; dashboard dan laporan hanya berisi data baru |
