// Layar diambil dari web/mockup/index.html (390 × 844 px, skala 2×).
// tap = posisi tombol yang "ditekan" (koordinat layar HP, px CSS).
export type Langkah = {
  file: string;
  judul: string;
  ket: string;
  tap?: { x: number; y: number; w: number; h: number };
  gulir?: number; // tinggi gambar penuh (px CSS) bila layar digulir
};

export const LANGKAH: Langkah[] = [
  { file: "01-home", judul: "Buka aplikasi", ket: "Lihat poin tiap area bulan ini, lalu tekan + Mulai audit.", tap: { x: 195, y: 804, w: 366, h: 48 } },
  { file: "02-mulai", judul: "Pilih area", ket: "1 sesi = 1 area. PIC area ikut gemba walk.", tap: { x: 195, y: 271, w: 336, h: 48 } },
  { file: "03-sesi-kosong", judul: "Sesi berjalan", ket: "Setiap menemukan masalah, tekan + Temuan.", tap: { x: 195, y: 804, w: 366, h: 48 } },
  { file: "04-temuan", judul: "Isi temuan", ket: "Foto (tanggal & jam tercetak), scope, aspek 5R, uraian.", tap: { x: 195, y: 762, w: 336, h: 48 } },
  { file: "05-sesi-isi", judul: "Upload otomatis", ket: "Tanpa sinyal? Temuan aman di HP, terupload saat online.", tap: { x: 195, y: 534, w: 366, h: 48 } },
  { file: "06-ringkasan", judul: "Tutup sesi", ket: "Cek ringkasan kategori GMP dan aspek 5R.", tap: { x: 195, y: 717, w: 366, h: 48 } },
  { file: "07-laporan", judul: "Laporan bulanan", ket: "Unduh laporan Excel resmi untuk manajemen.", tap: { x: 195, y: 722, w: 366, h: 48 } },
  { file: "08-pk-periode", judul: "Penilaian kedua", ket: "±1 bulan kemudian, buka temuan yang belum dinilai.", tap: { x: 195, y: 449, w: 336, h: 77 } },
  { file: "09-pk-nilai", judul: "Done / Not Done", ket: "Tambah foto sesudah perbaikan. Poin Akhir pun keluar.", tap: { x: 195, y: 667, w: 336, h: 48 } },
  { file: "10-dashboard", judul: "Dashboard", ket: "Peringkat dan tren 6 bulan semua area.", gulir: 2251 },
];

export const WARNA = {
  navy: "#0f3d5e",
  navy2: "#1d5b86",
  bg: "#f2f5f8",
  aksen: "#f2a600",
};

export const FPS = 30;
export const TRANSISI = 12;

// Detik mulai tiap kalimat di public/audio/vo.mp3 (hasil deteksi jeda):
// pembuka, langkah 1–10, penutup. Adegan berganti 0,4 detik sebelum kalimatnya.
export const VO_MULAI = [0, 5.94, 11.62, 16.52, 20.19, 25.2, 29.89, 34.12, 37.43, 41.97, 46.01, 50.49];
export const VO_SELESAI = 57.39;
export const TOTAL = Math.round((VO_SELESAI + 1.6) * FPS);

const mulaiAdegan = VO_MULAI.map((d, i) => (i === 0 ? 0 : Math.round((d - 0.4) * FPS)));
// Durasi tiap Sequence (sudah termasuk tumpang-tindih transisi).
export const DURASI_ADEGAN = mulaiAdegan.map((m, i) =>
  i < mulaiAdegan.length - 1 ? mulaiAdegan[i + 1] - m + TRANSISI : TOTAL - m,
);
