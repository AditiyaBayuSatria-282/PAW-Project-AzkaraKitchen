# Tugas Week 15 — Analisis Pengujian Menyeluruh, Kesiapan Deployment, dan Pengayaan Web3
**Project:** Azkara Kitchen (`PAW-Project-AzkaraKitchen`)

---

## 1. Identitas
* **Nama:** Aditiya Bayu Satria
* **NIM:** 20240140282
* **Tautan Repository:** https://github.com/AditiyaBayuSatria-282/PAW-Project-AzkaraKitchen
* **Tanggal Pengujian:** 30 Desember 2026

---

## 2. End-to-End Testing (`npm run test:e2e`)
Pengujian dijalankan terhadap proses server asli (`node app.js`) pada port terpisah melalui permintaan HTTP eksternal:
* `GET /` mengembalikan status `200 OK` beserta header pelacakan `X-Request-Id` (`58dd6fe3-cbe1-40a3-bfda-cbb63c2de563`).
* `GET /health` mengembalikan status `200 OK` (*liveness probe* aktif tanpa menyentuh database).
* `GET /ready` mengembalikan status `200 READY` setelah memverifikasi kesiapan database PostgreSQL dan konfigurasi `.env`.
* `POST /api/chat` dengan payload *prompt injection* ditolak dengan `400 Bad Request` sambil mempertahankan korelasi header `X-Request-Id` (`e2e-test-req-001`).
* `GET /api/metrics` mencatat `5` total request selama sesi E2E dengan `0` galat `5xx`.
* Sinyal `SIGTERM` memicu *graceful shutdown* yang menghentikan polling Telegram dan menutup server HTTP dengan bersih.

---

## 3. Uji Beban & Monitoring Performa (`npm run uji:beban` & `/api/metrics`)
Pengujian dilakukan dengan mengirim **100 request** secara konkuren (**10 request bersamaan**) ke `/health`, `/api/produk`, dan `/`:

| Metrik | Hasil Sisi Client | Hasil Sisi Server (`/api/metrics`) | Target / Keterangan |
| :--- | :--- | :--- | :--- |
| Total Request | 100 | 101 *(termasuk request `/api/metrics`)* | Terpenuhi 100% |
| Status Tidak Sesuai / 5xx | 0 | 0 (`2xx: 101`) | Target `0` error terpenuhi |
| Latency p50 | 9.27 ms | 5.23 ms | Median waktu respons sangat cepat |
| Latency p95 | 168.99 ms | 155.27 ms | Target `< 200 ms` terpenuhi |
| Latency p99 | 176.72 ms | 171.20 ms | Persentil ke-99 stabil |
| Latency Max | 185.42 ms | 172.05 ms | Lonjakan awal koneksi database |
| Throughput / Memori | 294.99 req/detik | RSS `80.31 MB` / Heap `14.42 MB` | Penggunaan memori ringan |

---

## 4. Analisis Log & Refactoring (`npm run analisis:log`)
* **Hasil Analisis Log (`logs/app.jsonl`):** Dari **108 entri log**, terdapat **107 status `200`**, **1 status `400`** (dari skenario uji *prompt injection*), dan **0 galat `5xx`**. Rute dengan rata-rata waktu proses tertinggi adalah `GET /` (`25.6 ms`, max `172.05 ms`) dan `GET /api/produk` (`20.93 ms`, max `166.13 ms`) karena melakukan pembacaan daftar produk dari PostgreSQL dan rendering template EJS.
* **Refactoring yang Dilakukan:**
  1. Menambahkan `middlewares/observability.js` untuk menyisipkan `X-Request-Id` dan menulis log JSON terstruktur ke `logs/app.jsonl`.
  2. Menambahkan *in-memory TTL cache* selama 30 detik pada `buildMenuContext()` di `services/gemini.service.js` untuk mengurangi query berulang ke PostgreSQL saat chat AI aktif digunakan.
* **Bukti Regression Test:** Seluruh **36/36 automated test** (`npm test`) lulus tanpa perubahan perilaku fitur.

---

## 5. Checklist Kesiapan Deployment (`npm run cek:deploy:lengkap`)
* `[OK]` **Dependensi & `package-lock.json`:** Tersedia untuk instalasi deterministik via `npm ci`.
* `[OK]` **Proteksi Secret (`.gitignore`):** File `.env` dan folder `logs/` dikecualikan dari repository.
* `[OK]` **Konfigurasi Environment:** Variabel `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, dan `TELEGRAM_CHAT_ID` terisi lengkap.
* `[OK]` **Graceful Shutdown:** Penanganan sinyal `SIGTERM` dan `SIGINT` aktif di `app.js`.
* `[OK]` **Dokumentasi Teknis:** `README.md` telah diperbarui mencakup panduan instalasi, monitoring, backup database (`pg_dump`), dan prosedur rollback.
* `[OK]` **Regression Test:** 36 unit & integration test lulus sepenuhnya.

---

## 6. Pengayaan Arsitektur Web3 (`npm run demo:web3`)

| Aspek | Arsitektur Client–Server (Azkara Kitchen) | Arsitektur DApp / Web3 |
| :--- | :--- | :--- |
| Eksekusi Logika | Dijalankan terpusat oleh server Node.js/Express | Dijalankan oleh *smart contract* pada jaringan terdesentralisasi |
| Penyimpanan Data | Database relasional terpusat (PostgreSQL) | Buku besar terdistribusi (*blockchain*) yang saling tertaut melalui hash |
| Perubahan Aturan | Dapat diperbarui langsung oleh pengelola server | Mengikuti aturan kode kontrak yang sudah dideploy (*immutable*) |

* **Hasil Simulasi Lokal:** Simulasi membuktikan bahwa keterkaitan blok melalui `previousHash` dan *Proof-of-Work* mendeteksi manipulasi data transaksi (`isChainValid()` berubah dari `true` menjadi `false`), sementara *smart contract* pesanan menegakkan alur status `dibuat -> dibayar -> dikirim -> selesai` dengan mekanisme `revert` (`REVERT: Transisi status tidak sah dari 'dibuat' ke 'dikirim'`) saat aturan dilanggar.