# Tugas Week 15 — Pengujian Menyeluruh, Monitoring Performa, dan Refactoring Aplikasi
**Project:** Azkara Kitchen (`PAW-Project-AzkaraKitchen`)

---

## 1. Identitas Project dan Deskripsi Aplikasi
* **Nama:** Aditiya Bayu Satria
* **NIM:** 20240140282
* **Kelas:** D (Pengerjaan & Pengumpulan Individu)
* **Nama Aplikasi:** Azkara Kitchen
* **Deskripsi Singkat:** Aplikasi web manajemen katalog menu UMKM Azkara Kitchen yang dilengkapi asisten pelanggan berbasis Google Gemini AI dan bot Telegram admin untuk notifikasi serta pemantauan katalog.
* **Fungsi Utama & Teknologi:** Menggunakan **Node.js, Express, EJS, PostgreSQL (`pg`), `@google/genai`, dan Telegram Bot API** untuk melayani katalog menu publik, operasi CRUD REST API (`/api/produk`), chatbot AI (`/api/chat`), serta pemantauan performa (`/health`, `/ready`, `/api/metrics`).
* **Tautan Repository:** https://github.com/AditiyaBayuSatria-282/PAW-Project-AzkaraKitchen

---

## 2. Hasil Review Kode Bersama Asisten
Review kode dilakukan terhadap struktur folder (`controllers/`, `services/`, `middlewares/`, `routes/`, `utils/`) dan alur request aplikasi dengan temuan berikut:
1. **Query Database Berulang pada Layanan AI (`services/gemini.service.js`):** Fungsi `buildMenuContext()` selalu melakukan query `SELECT` penuh ke PostgreSQL setiap kali pelanggan mengirim pesan chat, sehingga berpotensi membebani database saat trafik meningkat.
2. **Duplikasi Fungsi Formatting (`services/gemini.service.js` & `services/telegram.service.js`):** Fungsi `formatRupiah()` ditulis ulang secara identik di dua file service berbeda, menyulitkan pemeliharaan jika format mata uang diubah.
3. **Keterbatasan Observability & Dokumentasi:** Belum terdapat `X-Request-Id` untuk pelacakan log terstruktur, belum ada dokumentasi JSDoc pada fungsi utama, serta belum tersedia `README.md` sebagai panduan instalasi developer lain.

---

## 3. Minimal Dua Sesi Refactoring

### Refactoring Pertama: In-Memory TTL Cache pada `buildMenuContext()` (`services/gemini.service.js`)
* **Alasan:** Mengurangi beban query berulang ke PostgreSQL ketika beberapa permintaan chat AI masuk dalam rentang waktu berdekatan tanpa mengubah isi maupun akurasi jawaban AI.
* **Sebelum Perbaikan:**
  ```javascript
  const buildMenuContext = async () => {
      const products = await productModel.getAllProducts();
      if (!products.length) return '(Belum ada menu yang terdaftar.)';
      return products
          .map((p) => `- ${p.nama} | kategori: ${p.kategori} | harga: ${formatRupiah(p.harga)}`)
          .join('\n');
  };
  ```
* **Sesudah Perbaikan:**
  ```javascript
  let menuCache = { text: null, expiresAt: 0 };

  const buildMenuContext = async () => {
      const now = Date.now();
      if (process.env.NODE_ENV !== 'test' && menuCache.text && now < menuCache.expiresAt) {
          return menuCache.text;
      }
      const products = await productModel.getAllProducts();
      const formatted = !products.length
          ? '(Belum ada menu yang terdaftar.)'
          : products
                .map((p) => `- ${p.nama} | kategori: ${p.kategori} | harga: ${formatRupiah(p.harga)}`)
                .join('\n');
      menuCache = { text: formatted, expiresAt: now + 30000 };
      return formatted;
  };
  ```
* **Hasil Perubahan:** Query database untuk konteks AI kini hanya dieksekusi maksimal 1 kali setiap 30 detik.

### Refactoring Kedua: Ekstraksi Utilitas `formatRupiah` ke `utils/formatter.js`
* **Alasan:** Menghilangkan duplikasi kode (*DRY — Don't Repeat Yourself*) antara `services/gemini.service.js` dan `services/telegram.service.js`.
* **Sebelum Perbaikan:** Kedua file mendefinisikan `const formatRupiah = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');` secara terpisah.
* **Sesudah Perbaikan:** Dipusatkan ke `utils/formatter.js` dengan dokumentasi JSDoc dan diimpor oleh kedua service melalui `const { formatRupiah } = require('../utils/formatter');`.
* **Hasil Perubahan:** Kode lebih modular, bebas duplikasi, dan mudah dipelihara dari satu lokasi.

---

## 4. Hasil Pengujian Ulang Setelah Refactoring
Setelah kedua sesi refactoring diterapkan, dilakukan pengujian ulang menyeluruh:
* **Automated Regression Test (`npm test`):** Seluruh **36/36 test** pada 6 file pengujian (unit & integration test untuk middleware, controller, service Gemini, dan endpoint `/api/produk`) lulus tanpa kegagalan (`Duration 1.98s`).
* **End-to-End Runner (`npm run test:e2e`):** Seluruh 6 skenario berjalan lancar tanpa error baru setelah refactoring.

---

## 5. Hasil End-to-End Testing (`npm run test:e2e` & Pengujian Alur Utama)
*(Catatan: Sesuai informasi dari asisten praktikum, pengumpulan tautan video E2E ditiadakan dan digantikan dengan dokumentasi hasil eksekusi pengujian End-to-End secara langsung).*

Pengujian dijalankan terhadap proses server asli (`node app.js`) dan antarmuka web (`http://localhost:5173`) dengan rincian hasil berikut:
* **Skenario Berhasil:**
  1. `GET /` merespons `200 OK`, memuat katalog menu dari PostgreSQL, serta menyisipkan header pelacakan `X-Request-Id`.
  2. `GET /health` (`200 OK`) dan `GET /ready` (`200 READY`) memverifikasi status proses server serta koneksi database PostgreSQL dan konfigurasi `.env`.
  3. `POST /api/chat` dengan pertanyaan valid pelanggan diproses oleh layanan Google Gemini AI dan mengembalikan jawaban sesuai data menu (`200 OK`).
  4. `GET /api/metrics` menampilkan ringkasan metrik performa server dengan `0` galat `5xx`.
* **Skenario Gagal / Validasi Ditolak:**
  * `POST /api/chat` dengan payload percobaan *prompt injection* ditolak oleh middleware validasi dengan status `400 Bad Request` sambil mempertahankan korelasi header `X-Request-Id`.
* **Graceful Shutdown:**
  * Pengiriman sinyal `SIGTERM` menghentikan polling Telegram dan menutup server HTTP dengan bersih.

---

## 6. Konfigurasi dan Hasil Load Testing
* **Konfigurasi Pengujian (`scripts/load-test.js`):**
  * **Target URL:** `http://localhost:5173` (diuji pada proses terisolasi port `5175`)
  * **Jumlah Request:** 200 request per endpoint (total 600 request)
  * **Concurrency:** 20 request konkuren
  * **Endpoint yang Diuji:** `/health`, `/`, dan `/api/produk`

| Endpoint | p50 | p95 | p99 | RPS | HTTP Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/health` | `12.67 ms` | `38.64 ms` | `48.35 ms` | `687.07 req/s` | `200: 200` |
| `/` | `65.14 ms` | `231.80 ms` | `287.92 ms` | `168.74 req/s` | `200: 200` |
| `/api/produk` | `15.25 ms` | `25.12 ms` | `64.49 ms` | `662.87 req/s` | `200: 200` |

* **Metrik Sisi Server (`/api/metrics`):** Total `601` request diproses dengan `0` galat `5xx`, latensi gabungan server `p50: 13.45 ms`, `p95: 77.05 ms`, dan penggunaan memori `RSS: 83.69 MB` (`Heap Used: 21.05 MB`).

---

## 7. Analisis Log, Error, dan Kendala
Pengujian berjalan stabil tanpa adanya galat server (`5xx`) maupun *timeout*. Berikut rekapitulasi dari `715` entri log terstruktur JSON (`logs/app.jsonl`):

| Status | Jumlah | Keterangan |
| :--- | :--- | :--- |
| `200 OK` | `710` | Request berhasil diproses seluruhnya tanpa error |
| `304 Not Modified` | `4` | Cache aset statis browser saat pengujian antarmuka web |
| `4xx` | `1` | Client error yang diharapkan pada skenario uji validasi/prompt injection (`400 Bad Request`) |
| `5xx` | `0` | Tidak ditemukan server error selama pengujian |
| `Timeout` | `0` | Seluruh request selesai di bawah batas waktu |

* **Analisis Rute & Kendala:**
  * Rute `POST /api/chat` memiliki rata-rata latensi tertinggi (`avg 3024.59 ms`) karena menunggu respons generasi teks dari API eksternal Google Gemini.
  * Pada rute `GET /` dengan konkurensi 20 request bersamaan, latensi `p95` tercatat `231.80 ms` (lebih tinggi dibanding `/api/produk` `25.12 ms` dan `/health` `38.64 ms`) karena server harus melakukan query database sekaligus merender template HTML EJS secara bersamaan.

---

## 8. Implementasi JSDoc
Dokumentasi JSDoc telah diterapkan pada fungsi-fungsi utama di `utils/formatter.js`, `services/gemini.service.js`, dan `services/telegram.service.js` untuk menjelaskan deskripsi fungsi, tipe parameter, dan nilai kembaliannya:

```javascript
/**
 * Memformat nominal angka menjadi format mata uang Rupiah (IDR).
 * @param {number|string} amount - Nominal harga yang akan diformat.
 * @returns {string} String harga dalam format Rupiah (contoh: "Rp 15.000").
 */
const formatRupiah = (amount) => {
    const numericValue = Number(amount) || 0;
    return 'Rp ' + numericValue.toLocaleString('id-ID');
};
```

---

## 9. Ringkasan Perubahan README.md dan Dokumentasi Aplikasi
File `README.md` telah dibuat dan diperbarui agar sesuai dengan kondisi terkini aplikasi **Azkara Kitchen**, mencakup:
* Identitas pengembang, deskripsi aplikasi, dan daftar fitur utama.
* Daftar teknologi dan dependency utama (`Express`, `EJS`, `PostgreSQL`, `@google/genai`, `Vitest`).
* Peta struktur folder project (`config/`, `controllers/`, `middlewares/`, `models/`, `routes/`, `scripts/`, `services/`, `utils/`, `views/`).
* Panduan instalasi lengkap (`npm ci`), impor skema `database.sql`, konfigurasi `.env` dari `.env.example`, perintah pengujian, dan tabel endpoint aktif.