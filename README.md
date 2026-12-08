# Audit 5R & GMP

Aplikasi lapangan untuk audit 5R dan GMP: auditor memotret temuan di HP, memilih area, scope, aspek dan kategori, lalu data serta foto langsung masuk ke Google Sheet dan Google Drive. Ini menggantikan pengkategorian foto manual ke Excel.

**Status: Tahap 1 (aplikasi audit lapangan), Tahap 2 (laporan Excel), dan Tahap 3 (penilaian kedua) selesai dan lolos uji. Tahap 4 (dashboard) siap diuji.** Panduan: [docs/TAHAP-1-SETUP.md](docs/TAHAP-1-SETUP.md), [docs/TAHAP-2-SETUP.md](docs/TAHAP-2-SETUP.md), [docs/TAHAP-3-SETUP.md](docs/TAHAP-3-SETUP.md), [docs/TAHAP-4-SETUP.md](docs/TAHAP-4-SETUP.md), [docs/RESET-DATA.md](docs/RESET-DATA.md) (reset data, khusus Ketua). Rencana: [docs/RENCANA.md](docs/RENCANA.md).

## Isi repo

| Folder / file | Isi |
|---|---|
| `web/` | Aplikasi web (PWA) yang dibuka di HP; disajikan oleh Cloudflare |
| `web/config.js` | Client ID Google dan alamat backend; **diisi saat setup** |
| `apps-script/` | Kode server Google Apps Script (`Code.gs`, `Standar.gs` berisi 35 scope) |
| `docs/TAHAP-0-SETUP.md` | Setup awal Cloudflare, Google Cloud, Apps Script |
| `docs/TAHAP-1-SETUP.md` | Upgrade ke Tahap 1 dan daftar uji |
| `web/mockup/` | Mockup layar Tahap 1 (disetujui) |
| `wrangler.jsonc` | Konfigurasi deploy Cloudflare |

