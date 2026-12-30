# Azkara Kitchen — Sistem Katalog Menu, Asisten AI & Bot Admin Telegram

Aplikasi web manajemen katalog menu UMKM **Azkara Kitchen** berbasis **Node.js, Express, EJS, dan PostgreSQL**, terintegrasi dengan **Google Gemini AI** (`@google/genai`) untuk asisten pelanggan serta **Telegram Bot API** untuk notifikasi otomatis dan perintah administratif.

## Identitas Pengembang
* **Nama:** Aditiya Bayu Satria
* **NIM:** 20240140282 (Kelas D)

## Fitur Utama
* **Katalog & Manajemen Menu:** Tampilan publik berbasis EJS dan REST API CRUD (`/api/produk`) untuk menambah, melihat, mengubah, dan menghapus menu.
* **Asisten Pelanggan AI (`POST /api/chat`):** Chatbot berbasis Google Gemini yang menjawab pertanyaan menu/harga menggunakan konteks database (dengan *TTL cache* 30 detik) dan proteksi *prompt injection*.
* **Integrasi Telegram Bot:** Notifikasi otomatis ke admin saat terjadi perubahan data menu dan perintah interaktif (`/start`, `/menu`, `/cari`, `/ringkasan`) via Long Polling.
* **Monitoring & Request Logging:** Penyisipan `X-Request-Id`, logging JSON terstruktur (`logs/app.jsonl`), endpoint `/health`, `/ready`, `/api/metrics`, serta *graceful shutdown*.

## Teknologi & Dependency
* **Runtime & Framework:** Node.js, Express (`express`), EJS (`ejs`)
* **Database:** PostgreSQL (`pg`)
* **Integrasi Eksternal:** Google GenAI SDK (`@google/genai`), Telegram Bot API (`fetch` Long Polling)
* **Konfigurasi & Testing:** `dotenv`, `vitest`, `supertest`

## Struktur Folder Project
```text
PAW-Project-AzkaraKitchen/
├── config/             # Konfigurasi database PostgreSQL, Gemini AI, dan Telegram
├── controllers/        # Logika handler HTTP (webController, apiController, chat.controller)
├── middlewares/        # Observability (X-Request-Id, JSON log, metrics) & validasi input
├── models/             # Query database PostgreSQL (productModel.js)
├── public/             # Aset statis (CSS, gambar, script frontend)
├── routes/             # Definisi routing web, API produk, chat AI, dan ops (/health, /ready, /api/metrics)
├── scripts/            # Script E2E runner, load testing, analisis log, dan check deploy
├── services/           # Layanan integrasi eksternal (gemini.service.js, telegram.service.js)
├── tests/              # Automated unit & integration test (Vitest + Supertest)
├── tugas/              # Dokumentasi laporan praktikum mingguan
├── utils/              # Fungsi utilitas bersama (formatter.js, sanitizer)
├── views/              # Template tampilan EJS
├── app.js              # Entry point server Express & graceful shutdown
├── database.sql        # Skema tabel database PostgreSQL
└── package.json        # Daftar dependency & script npm
```

## Instalasi & Konfigurasi Environment
1. Pastikan **Node.js (v18+)** dan **PostgreSQL** sudah terpasang.
2. Install seluruh dependency:
   ```bash
   npm ci
   ```
3. Buat database `azkara_kitchen` di PostgreSQL lalu impor skema tabel dari `database.sql`:
   ```bash
   psql -U postgres -d azkara_kitchen -f database.sql
   ```
4. Salin `.env.example` menjadi `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
5. Isi variabel berikut pada file `.env`:
   * `PORT`: Port server aplikasi (default `5173`)
   * `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: Kredensial koneksi PostgreSQL
   * `GEMINI_API_KEY` & `GEMINI_MODEL`: API key Google AI Studio dan model (`gemini-3.5-flash-lite`)
   * `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`: Token bot dari `@BotFather` dan Chat ID admin dari `@userinfobot`

## Menjalankan Aplikasi & Pengujian
* **Menjalankan server:** `npm start` (akses di `http://localhost:5173`)
* **Unit & Integration Test:** `npm test` (36 test Vitest)
* **End-to-End Test:** `npm run test:e2e`
* **Uji Beban (Load Testing):** `npm run uji:beban`
* **Analisis Log JSON:** `npm run analisis:log`
* **Cek Kesiapan Deployment:** `npm run cek:deploy:lengkap`

## Daftar Endpoint Utama
| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/` | Halaman utama katalog menu & antarmuka chat AI |
| `GET` | `/health` | *Liveness check* status proses server |
| `GET` | `/ready` | *Readiness check* kesiapan konfigurasi `.env` & database PostgreSQL |
| `GET` | `/api/metrics` | Ringkasan metrik performa (`p50`, `p95`, `p99`, galat `5xx`, memori) |
| `GET / POST / PUT / DELETE` | `/api/produk` | Operasi CRUD katalog menu |
| `POST` | `/api/chat` | Endpoint asisten chatbot AI Azkara Kitchen |