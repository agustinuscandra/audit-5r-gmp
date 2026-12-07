# Audit 5R & GMP

Aplikasi lapangan untuk audit 5R dan GMP: auditor memotret temuan di HP, memilih area, scope, aspek dan kategori, lalu data serta foto langsung masuk ke Google Sheet dan Google Drive. Ini menggantikan pengkategorian foto manual ke Excel.

**Status: Tahap 0 (uji teknis) selesai.** Login multi-auditor, login tester tanpa Gmail, foto privat → Sheet, dan foto di Excel (di sel maupun melayang) sudah lolos uji di HP Android. Berikutnya: rancangan Tahap 1. Lihat [docs/RENCANA.md](docs/RENCANA.md) untuk rencana lengkap.

## Isi repo

| Folder / file | Isi |
|---|---|
| `web/` | Aplikasi web (PWA) yang dibuka di HP; disajikan oleh Cloudflare |
| `web/config.js` | Client ID Google dan alamat backend; **diisi saat setup** |
| `apps-script/` | Kode server untuk Google Apps Script |
| `docs/TAHAP-0-SETUP.md` | Langkah setup Cloudflare, Google Cloud, Apps Script, dan daftar uji |
| `wrangler.jsonc` | Konfigurasi deploy Cloudflare |

## Mode demo

Selama `BACKEND_URL` di `web/config.js` masih kosong, aplikasi berjalan dalam mode demo: tampilan, kamera, kompres foto, dan form bisa dicoba, tetapi upload hanya disimulasikan.
