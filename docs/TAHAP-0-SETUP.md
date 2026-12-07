# Tahap 0 — Panduan Setup & Uji

Tujuan Tahap 0 adalah membuktikan tiga hal sebelum membangun aplikasi lengkap:

1. **Multi-auditor**: lebih dari satu akun Gmail bisa login dan mengupload temuan.
2. **Foto privat → Sheet**: foto tersimpan di Google Drive (tidak dibagikan publik) dan salinannya masuk ke sel Google Sheet.
3. **Foto tampil di Excel**: laporan `.xlsx` yang diunduh menampilkan foto, baik **di dalam sel** maupun **melayang di atas sel**.

Urutan setup: A → B → C → D → E. Perkiraan waktu: 30–45 menit.

---

## A. Pasang aplikasi web di Cloudflare

1. Login ke dash.cloudflare.com → **Workers & Pages** → **Create** → **Import a repository**.
2. Hubungkan akun GitHub, pilih repo `audit-5r-gmp`.
3. Biarkan pengaturan bawaan (Cloudflare membaca `wrangler.jsonc`). Deploy command: `npx wrangler deploy`.
4. Setelah selesai, catat alamatnya, contoh: `https://audit-5r-gmp.<akun>.workers.dev`.

Setiap kali ada perubahan di GitHub (branch `main`), Cloudflare otomatis memasang versi baru.

## B. Buat Client ID untuk login Google

1. Buka console.cloud.google.com → buat project baru, misalnya **Audit 5R GMP**.
2. **APIs & Services → OAuth consent screen**: pilih *External*, isi nama aplikasi dan email Anda. Di bagian *Test users*, tambahkan semua Gmail auditor yang akan ikut uji.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized JavaScript origins: alamat Cloudflare dari langkah A (tanpa garis miring di akhir).
4. Salin **Client ID** (berakhiran `.apps.googleusercontent.com`).

## C. Pasang backend Apps Script

1. Buka script.google.com → **New project**, beri nama **Audit 5R GMP Backend**.
2. Hapus isi `Code.gs`, tempel isi file `apps-script/Code.gs` dari repo ini.
3. **Project Settings** (ikon roda gigi) → centang *Show "appsscript.json"* → buka file itu di editor, ganti isinya dengan `apps-script/appsscript.json`.
4. Pilih fungsi **`setup`** di toolbar → **Run** → izinkan akses (Drive, Sheets, koneksi luar).
   - Di *Execution log* akan muncul link **Database** (Google Sheet) dan **Folder** (Drive). Keduanya privat milik Anda.
5. **Project Settings → Script Properties → Add**: `CLIENT_ID` = Client ID dari langkah B.
6. **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Salin **Web app URL** (berakhiran `/exec`).

> "Anyone" hanya berarti alamatnya bisa dipanggil. Server tetap menolak siapa pun yang tidak login Google dan tidak terdaftar di sheet **Auditor**. Foto dan Sheet tetap privat di Drive Anda.

Kalau nanti `Code.gs` diubah: **Deploy → Manage deployments → Edit (pensil) → Version: New version → Deploy**. Alamat `/exec` tetap sama.

## D. Hubungkan aplikasi ke backend

Edit `web/config.js` di GitHub (ikon pensil), isi:

```js
GOOGLE_CLIENT_ID: '…apps.googleusercontent.com',
BACKEND_URL: 'https://script.google.com/macros/s/…/exec'
```

Commit. Cloudflare memasang ulang otomatis dalam 1–2 menit.

## E. Isi data master

Di Google Sheet **Audit 5R GMP - Database**:

- **Auditor**: satu baris per auditor: Email Gmail, Nama, Peran (`Ketua` / `Auditor`), Aktif (`Ya`).
- **Area**: ganti baris contoh dengan area pabrik.
- **Scope**: ganti 3 baris contoh dengan 35 scope standar. Aspek dipisah titik koma (`;`), lalu nilai Minor/Major/Serius/Kritis.

---

## F. (Opsional) Login tester tanpa Gmail

Untuk orang yang ingin mencoba aplikasi tanpa akun Gmail.

1. Apps Script → **Project Settings → Script Properties → Add script property**:
   `TESTER_CODE` = kode pilihan Anda, misalnya `UJI-5R-2026`.
2. Bagikan alamat aplikasi + kode itu ke tester. Di layar login mereka mengisi **Nama** dan **Kode tester**.

Aturan:
- Temuan tester masuk ke sheet **Temuan Uji** (tab oranye) dan subfolder **Foto Uji Tester YYYY-MM**, terpisah dari data audit asli. Kolom Auditor berisi `Tester: <nama>`.
- Laporan uji yang diunduh tester hanya berisi temuan tester.
- Sesi tester berlaku 12 jam.
- **Mematikan**: hapus `TESTER_CODE`. **Ganti kode**: ubah nilainya. Keduanya langsung membatalkan semua sesi tester yang sedang berjalan.
- Setelah 10 kali salah kode dalam 1 jam (dari perangkat mana pun), login tester dikunci 1 jam.

## Daftar uji di HP Android

| # | Uji | Hasil yang diharapkan |
|---|-----|-----------------------|
| 1 | Buka alamat Cloudflare di Chrome HP → menu ⋮ → *Add to Home screen* | Ikon Audit 5R muncul di layar HP |
| 2 | Login dengan Gmail Ketua | Nama tampil di atas; daftar Area & Scope sesuai Sheet |
| 3 | Login dengan Gmail yang **tidak** terdaftar | Ditolak dengan pesan "belum terdaftar" |
| 4 | Potret temuan, isi form, Upload | Muncul ID temuan; baris baru di sheet **Temuan** dengan foto di kolom Foto |
| 5 | Cek folder Drive | Foto ada di subfolder `Foto YYYY-MM`, status berbagi: hanya Anda |
| 6 | Ulangi dari HP auditor kedua (Gmail lain) | Baris baru dengan email auditor kedua |
| 7 | Tekan **Buat & unduh laporan uji** | File `.xlsx` terunduh |
| 8 | Buka file di **Excel** (laptop dan Excel Android) | Catat: sheet *Foto di Sel* tampil? sheet *Foto Melayang* tampil & rapi? |

Hasil uji no. 8 menentukan cara menaruh foto di laporan resmi (Tahap 2).

## Jika ada masalah

| Pesan | Penyebab umum |
|-------|---------------|
| `GOOGLE_CLIENT_ID belum diisi` | Langkah D belum dilakukan atau Cloudflare belum selesai deploy |
| Tombol Google tidak muncul / error *origin* | Alamat Cloudflare belum dimasukkan ke *Authorized JavaScript origins* (B.3) |
| `Token bukan untuk aplikasi ini` | `CLIENT_ID` di Script Properties beda dengan di `config.js` |
| `belum terdaftar sebagai auditor aktif` | Email belum ada di sheet Auditor, atau kolom Aktif bukan `Ya` |
| `Server belum disetup` | Fungsi `setup` belum dijalankan (C.4) |
| Akses diblokir saat login | Gmail auditor belum ditambahkan sebagai *Test user* (B.2) |
