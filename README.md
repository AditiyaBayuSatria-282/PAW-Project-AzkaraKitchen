# Azkara Kitchen — Sistem Katalog, Asisten AI & Bot Admin Telegram

Aplikasi web manajemen katalog menu UMKM **Azkara Kitchen** berbasis **Node.js, Express, EJS, dan PostgreSQL**, terintegrasi dengan **Google Gemini AI** (`@google/genai`) untuk asisten pelanggan serta **Telegram Bot API** (Long Polling) untuk notifikasi otomatis dan perintah administratif.

## Arsitektur & Fitur Utama
* **Katalog & Manajemen Menu:** Tampilan publik berbasis EJS (`views/`) dan REST API CRUD (`/api/produk`) dengan validasi serta sanitasi input.
* **Asisten Pelanggan AI (`POST /api/chat`):** Mengambil konteks menu langsung dari PostgreSQL dengan *in-memory TTL cache* 30 detik, proteksi *prompt injection*, serta *auto-retry*.
* **Integrasi Telegram Bot:** Mengirimkan notifikasi otomatis ke admin saat ada penambahan, perubahan, atau penghapusan menu, serta melayani perintah `/start`, `/menu`, `/cari`, dan `/ringkasan` melalui Long Polling.
* **Observability & Kesiapan Produksi:** Dilengkapi header pelacakan `X-Request-Id`, logging terstruktur JSON (`logs/app.jsonl`), endpoint `/health`, `/ready`, `/api/metrics`, dan *graceful shutdown* (`SIGTERM`/`SIGINT`).

## Instalasi & Menjalankan Aplikasi
1. Install seluruh dependensi secara deterministik:
   ```bash
   npm ci
   ```
2. Salin template `.env.example` menjadi `.env`:
   * **Windows (PowerShell):**
     ```powershell
     Copy-Item .env.example .env
     ```
   * **Linux / macOS / Git Bash:**
     ```bash
     cp .env.example .env
     ```
3. Isi variabel berikut di dalam file `.env` sesuai konfigurasi lokal Anda:
   * `PORT`: Port server lokal (default `5173`).
   * `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: Kredensial database PostgreSQL.
   * `GEMINI_API_KEY` & `GEMINI_MODEL`: API key dan model Google Gemini (`gemini-3.5-flash-lite`).
   * `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`: Token bot dari `@BotFather` dan Chat ID admin dari `@userinfobot`.
4. Jalankan server aplikasi:
   ```bash
   npm start
   ```
   Aplikasi berjalan pada `http://localhost:5173`.

## Daftar Endpoint Utama
| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/` | Halaman utama katalog menu & antarmuka chat AI |
| `GET` | `/health` | *Liveness probe* (memastikan proses server aktif tanpa menyentuh database) |
| `GET` | `/ready` | *Readiness probe* (memvalidasi konfigurasi `.env` dan koneksi PostgreSQL) |
| `GET` | `/api/metrics` | Metrik performa server (`p50`, `p95`, `p99`, galat `5xx`, memori, statistik per rute) |
| `GET` | `/api/produk` | Mengambil seluruh daftar menu dari database |
| `POST` | `/api/produk` | Menambah menu baru & mengirim notifikasi otomatis ke Telegram admin |
| `PUT` | `/api/produk/:id` | Memperbarui data menu & mengirim notifikasi ke Telegram admin |
| `DELETE` | `/api/produk/:id` | Menghapus menu & mengirim notifikasi ke Telegram admin |
| `POST` | `/api/chat` | Mengirim pertanyaan ke asisten AI Azkara Kitchen |

## Pengujian, Monitoring & Pemeriksaan Deployment
* `npm test` — Menjalankan 36 unit & integration test menggunakan Vitest.
* `npm run test:e2e` — Menjalankan pengujian *end-to-end* terhadap proses server asli dan verifikasi *graceful shutdown*.
* `npm run uji:beban` — Mengirim 100 request konkuren dan mengevaluasi target latensi `p95 < 200 ms`.
* `npm run analisis:log` — Menganalisis distribusi status HTTP, galat `5xx`, dan rute terlambat dari `logs/app.jsonl`.
* `npm run cek:deploy:lengkap` — Memeriksa kelengkapan dependensi, keamanan `.gitignore`, konfigurasi `.env`, dokumentasi, dan regression test sebelum deployment.
* `npm run demo:web3` — Simulasi lokal perbandingan arsitektur Client–Server dengan Blockchain & Smart Contract (`revert`).

## Prosedur Operasional Deployment (Backup, Monitoring & Rollback)
* **Backup Database:** Lakukan pencadangan database PostgreSQL sebelum deployment atau perubahan skema menggunakan perintah:
  ```bash
  pg_dump -U postgres -d azkara_kitchen -F c -f backup_azkara.dump
  ```
* **Monitoring Produksi:** Pantau `/health` dan `/ready` secara berkala serta periksa `/api/metrics` untuk memastikan jumlah `errors5xx` tetap `0` dan latensi `p95` berada di bawah batas toleransi.
* **Rollback:** Apabila rilis terbaru menimbulkan gangguan di produksi, kembalikan kode ke versi stabil sebelumnya dengan `git revert HEAD` (atau `git checkout <commit_stabil>`), jalankan `npm ci`, dan restart layanan server.