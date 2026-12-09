# Naskah Voice-over ElevenLabs: Alur Kerja Audit 5R & GMP

Untuk video `docs/Alur_Kerja_Audit_5R_GMP.mp4` (±49 detik, 12 adegan).
Setiap adegan langkah berdurasi ±4 detik, jadi tiap kalimat dibuat ±10 kata (kecepatan bicara normal ±2,5 kata per detik).

## Pengaturan ElevenLabs yang disarankan

| Pengaturan | Nilai |
|---|---|
| Model | Eleven Multilingual v2 (mendukung bahasa Indonesia) |
| Suara | Suara pria/wanita yang tenang dan jelas, gaya "narasi" |
| Stability | 50% |
| Similarity | 75% |
| Style | 0–15% |
| Speed | 1,0 (naikkan ke 1,05 bila hasilnya lebih dari 49 detik) |

Ejaan sudah dibuat sesuai cara baca, supaya istilah tidak salah dilafalkan:
"5R" ditulis **lima er**, "GMP" ditulis **ji-em-pi**, "PIC" ditulis **pi-ai-si**, "Excel" ditulis **eksel**.

---

## A. Naskah per adegan (untuk disinkronkan dengan video)

| # | Mulai (detik) | Layar | Teks untuk ElevenLabs |
|---|---|---|---|
| 0 | 0,0 | Pembuka | Inilah alur kerja aplikasi Audit lima er dan ji-em-pi di HP. |
| 1 | 2,6 | Buka aplikasi | Buka aplikasi, cek poin tiap area, lalu tekan Mulai audit. |
| 2 | 6,7 | Pilih area | Pilih area yang diaudit. Pi-ai-si area ikut berkeliling. |
| 3 | 10,8 | Sesi berjalan | Setiap menemukan masalah, tekan tombol Temuan. |
| 4 | 14,9 | Isi temuan | Ambil foto, pilih scope dan aspek lima er, tulis uraiannya. |
| 5 | 19,0 | Upload otomatis | Tanpa sinyal pun aman, temuan terupload otomatis saat online. |
| 6 | 23,1 | Tutup sesi | Selesai berkeliling, cek ringkasan, lalu tutup sesi. |
| 7 | 27,2 | Laporan bulanan | Unduh laporan eksel bulanan untuk manajemen. |
| 8 | 31,3 | Penilaian kedua | Sebulan kemudian, buka penilaian kedua untuk cek perbaikan. |
| 9 | 35,4 | Done / Not Done | Nilai Done atau Not Done, dan Poin Akhir pun keluar. |
| 10 | 39,5 | Dashboard | Di dashboard, lihat peringkat dan tren enam bulan semua area. |
| 11 | 43,6 | Penutup | Audit, laporan, penilaian kedua, dashboard. Satu siklus, semua dari HP. |

Cara pakai: buat 12 klip terpisah (satu per baris), lalu taruh tiap klip di detik "Mulai" pada video.

---

## B. Naskah utuh (sekali generate, tinggal tempel)

Jeda `<break time="..."/>` sudah diatur supaya tiap kalimat jatuh kira-kira di adegannya.

```
Inilah alur kerja aplikasi Audit lima er dan ji-em-pi di HP. <break time="0.4s" />
Buka aplikasi, cek poin tiap area, lalu tekan Mulai audit. <break time="0.5s" />
Pilih area yang diaudit. Pi-ai-si area ikut berkeliling. <break time="0.6s" />
Setiap menemukan masalah, tekan tombol Temuan. <break time="0.8s" />
Ambil foto, pilih scope dan aspek lima er, tulis uraiannya. <break time="0.4s" />
Tanpa sinyal pun aman, temuan terupload otomatis saat online. <break time="0.4s" />
Selesai berkeliling, cek ringkasan, lalu tutup sesi. <break time="0.6s" />
Unduh laporan eksel bulanan untuk manajemen. <break time="0.9s" />
Sebulan kemudian, buka penilaian kedua untuk cek perbaikan. <break time="0.5s" />
Nilai Done atau Not Done, dan Poin Akhir pun keluar. <break time="0.5s" />
Di dashboard, lihat peringkat dan tren enam bulan semua area. <break time="0.6s" />
Audit, laporan, penilaian kedua, dashboard. <break time="0.3s" /> Satu siklus, semua dari HP.
```

Bila jedanya tidak pas setelah digabung dengan video, pakai cara A (klip per adegan). Cara itu paling presisi.
