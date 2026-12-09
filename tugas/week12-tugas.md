# Tugas Week 12 — Implementasi dan Pengujian Keamanan Aplikasi
**Project:** Azkara Kitchen (`PAW-Project-AzkaraKitchen`)

---

## 1. Validasi Input Server-Side
![alt text](13adee10-3d9a-4b00-8e89-4a9c232037e4.jpg)

* **Payload / Skenario:** Menginput angka raksasa (`999999999999`) pada field harga serta mengirim request langsung ke `POST /api/produk` dengan field kosong (`nama: ""`) dan tipe data tidak valid (`harga: "abc"`) melewati atribut `required` dan `type="number"` HTML.
* **Hasil Pengamatan:** Backend menolak seluruh request tidak valid dengan status HTTP `400 Bad Request` dan pesan kesalahan spesifik (`harga melebihi batas maksimal (Rp 100.000.000)` / `nama dan kategori wajib diisi`), sehingga data tidak tersimpan ke PostgreSQL.
* **Status:** **AMAN**
* **Alasan:** Fungsi `validateProduct` pada `controllers/apiController.js` memvalidasi tipe data string, keberadaan nilai, panjang karakter, serta rentang angka minimum dan maksimum di sisi server.

---

## 2. Sanitasi Input (Input Sanitization)
![alt text](388e2d90-2dfb-4373-aa96-3d64b0c0a8f9.jpg)
![alt text](53c521ed-dd42-40f9-9746-ca4556eab80a.jpg)

* **Payload / Skenario:** Mengirim teks dengan spasi berlebih di awal/akhir dan tag HTML pada form menu: `"   <b>Rizki Ramadan</b>   "`.
* **Hasil Pengamatan:** Setelah disimpan dan ditampilkan kembali di katalog, spasi di awal dan akhir hilang serta tag `<b>` dibersihkan sehingga tersimpan sebagai teks bersih `Rizki Ramadan`.
* **Status:** **AMAN**
* **Alasan:** Fungsi `sanitizeText` di `apiController.js` menjalankan `.trim()` untuk menghapus spasi berlebih dan `.replace(/<[^>]*>/g, '')` untuk menghapus markup HTML sebelum data masuk ke database (serta `validateChatInput.js` melakukan `.trim()` pada input chatbot).

---

## 3. HTML Escaping (`<%= %>` vs `<%- %>`)
![alt text](9443a0e8-4fe5-4913-868e-fa663d21ec12.jpg)
![alt text](953f3781-70ee-4b2f-a8ff-a1e16f495d8d.jpg)

* **Payload / Skenario:** Menguji payload `<b>apa gitu</b>` dan `<img src=x onerror=alert(1)>` pada template EJS dengan membandingkan output `<%= input %>` (auto-escape) dan `<%- input %>` (raw HTML).
* **Hasil Pengamatan:** Pada `<%= input %>`, tag `<b>` dan `<img>` dikonversi menjadi HTML entities sehingga tampil sebagai teks biasa tanpa dieksekusi. Sebaliknya, pada `<%- input %>`, browser memproses tag `<b>` menjadi teks tebal dan mengeksekusi event handler `onerror=alert(1)`.
* **Status:** **AMAN** (Aplikasi utama `views/index.ejs` hanya menggunakan `<%= %>` untuk menampilkan data).
* **Alasan:** Tag `<%= %>` pada EJS secara default melakukan HTML entity encoding (`&lt;`, `&gt;`), mencegah browser menafsirkan input pengguna sebagai elemen DOM atau JavaScript.

---

## 4. SQL Injection
![alt text](3d0ad75f-9eee-4c6c-965f-d36db2da8114.jpg)

* **Payload / Skenario:** Memasukkan payload `' OR '1'='1` ke kolom pencarian menu (`GET /?search=%27+OR+%271%27%3D%271`).
* **Hasil Pengamatan:** Sistem tidak mengembalikan seluruh isi tabel `products`, melainkan menampilkan pesan *"Belum ada menu tersedia"* karena tidak ada menu yang mengandung teks literal `' OR '1'='1`.
* **Status:** **AMAN**
* **Alasan:** Seluruh query pada `models/productModel.js` (`searchProducts`, `getProductById`, `createProduct`, `updateProduct`, `deleteProduct`) menggunakan *parameterized query* PostgreSQL (`$1`, `$2`, dst.), sehingga input pengguna diperlakukan murni sebagai nilai parameter, bukan bagian dari sintaks perintah SQL.

---

## 5. Cross-Site Scripting (XSS)
![alt text](f87d6a51-b9ce-48ec-a4bd-b3e3c114843e.jpg)

* **Payload / Skenario:** Mengirim payload `<script>alert('XSS dari ' + document.cookie)</script>` ke kolom **Tanya Asisten** (Chatbot AI).
* **Hasil Pengamatan:** Payload ditampilkan sebagai teks biasa di dalam bubble chat pengguna maupun balasan AI tanpa memunculkan pop-up `alert` atau mengeksekusi JavaScript.
* **Status:** **AMAN**
* **Alasan:** Manipulasi DOM pada `views/index.ejs` menggunakan properti `div.textContent = text` (bukan `innerHTML`), dilengkapi filtering prompt/output pada backend (`validateChatInput.js` & `gemini.service.js`), serta header keamanan `Content-Security-Policy` (CSP), `X-Content-Type-Options: nosniff`, dan `X-Frame-Options: DENY` di `app.js`.