# Video alur kerja (Remotion)

Video 9:16 (1080 × 1920, ±59 detik) berisi alur kerja aplikasi Audit 5R & GMP di HP, dengan narasi ElevenLabs dan musik latar.
Hasil render: `docs/Alur_Kerja_Audit_5R_GMP.mp4`.

- Layar diambil dari `web/mockup/index.html` (ukuran HP 390 × 844) dan disimpan di `public/screens/`.
- Teks tiap langkah dan posisi tombol yang "ditekan" ada di `src/data.ts`.

```bash
npm i
npx remotion studio          # pratinjau
npx remotion render AlurKerja out/Alur_Kerja_Audit_5R_GMP.mp4
```

## Suara

- `public/audio/vo.mp3`: narasi ElevenLabs (naskah: `docs/Naskah_VO_ElevenLabs.md`).
  Durasi tiap adegan mengikuti detik mulai kalimat di `VO_MULAI` (`src/data.ts`).
  Bila narasi diganti, perbarui `VO_MULAI` dan `VO_SELESAI`.
- `public/audio/musik.wav`: musik latar instrumental buatan sendiri (bebas royalti),
  dibuat dengan `python3 tools/musik.py`. Boleh diganti file musik lain dengan nama yang sama.
