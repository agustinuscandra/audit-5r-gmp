# Video alur kerja (Remotion)

Video 9:16 (1080 × 1920, ±49 detik) berisi alur kerja aplikasi Audit 5R & GMP di HP.
Hasil render: `docs/Alur_Kerja_Audit_5R_GMP.mp4`.

- Layar diambil dari `web/mockup/index.html` (ukuran HP 390 × 844) dan disimpan di `public/screens/`.
- Teks tiap langkah dan posisi tombol yang "ditekan" ada di `src/data.ts`.

```bash
npm i
npx remotion studio          # pratinjau
npx remotion render AlurKerja out/Alur_Kerja_Audit_5R_GMP.mp4
```
