# PulsaOnlineFE

Frontend (React + Vite) untuk aplikasi PPOB/pulsa **pulsa-online**. Aplikasi ini memuat daftar kategori produk, menampilkan daftar layanan dari backend, membuat pesanan, menampilkan QRIS untuk pembayaran, dan memantau status pesanan secara realtime.

> **Status proyek: portofolio / belajar, bukan aplikasi produksi.**
> Tidak ada test otomatis di repo ini, tidak ada pipeline deployment di dalam repo (build demo di-deploy manual di Vercel), dan tidak ada proses pembayaran live di dalam repo ini. Halaman pembayaran hanya menampilkan `payment_number` (payload QRIS) yang dikirim backend; proses pembayaran sesungguhnya terjadi di luar repo ini.

## Demo live

| Bagian | URL |
| --- | --- |
| Demo aplikasi | https://pulsa-online-fe.vercel.app/ |
| Backend yang dipakai build demo | https://pulsa-online.sapaai.prod.page (nilai `VITE_API_URL` saat build) |
| Payment simulator | https://payment-simulator-toko-buku-2-alm1.vercel.app/ |
| Halaman portofolio | https://badruti94.github.io/ |

Backend demo tidur saat tidak ada trafik (membalas `503` dari host-nya sampai dibuka di
browser), jadi percobaan pertama bisa gagal memuat daftar produk atau membuat order.


---

## 1. Ringkasan teknologi

Diambil dari `package.json` dan `index.html`:

| Komponen | Versi / keterangan |
| --- | --- |
| React & React DOM | `^19.2.8` |
| Vite | `^8.2.2` (`@vitejs/plugin-react` `^6.1.0`) |
| React Router | `react-router-dom` `^7.18.3` |
| HTTP client | `axios` `^1.20.0` |
| QR code | `qrcode.react` `^4.2.0` (dipakai komponen `QRCodeSVG`) |
| Realtime | `socket.io-client` `^4.8.3` |
| CSS | **Pico CSS v2 via CDN** (`https://cdn.jsdelivr.net/npm/@picocss/pico@2/css/pico.min.css`, dipanggil di `index.html`) + beberapa file CSS lokal |
| Linter | ESLint 10 (`eslint.config.js`), plugin `react-hooks` & `react-refresh` |
| Bahasa | JavaScript (JSX), tanpa TypeScript |

Tidak ada state management library, dan Pico CSS selalu diambil dari CDN (jadi butuh koneksi internet).

Versi yang dipakai saat verifikasi terakhir: Node.js `v22.22.3`, npm `10.9.8`, Vite `8.2.2`.

---

## 2. Halaman dan rute

Didefinisikan di `src/App.jsx`:

| Rute | Halaman | Akses |
| --- | --- | --- |
| `/` | `Home` — daftar kategori produk | publik (klik kategori tanpa token diarahkan ke `/login`) |
| `/login` | `Login` | publik |
| `/register` | `Register` | publik |
| `/register/verify` | `VerifyRegister` — verifikasi OTP pendaftaran | publik |
| `/forget-password` | `ForgetPassword` — minta OTP reset password | publik |
| `/reset-password` | `ResetPassword` — reset password pakai OTP | publik |
| `/products` | `ProductPage` — cek layanan & buat order | **butuh token** (`PrivateRoute`) |
| `/orders` | `OrderList` — riwayat pesanan + filter & paginasi | **butuh token** (`PrivateRoute`) |
| `/orders/:id` | `OrderDetail` — detail pesanan + QRIS | **butuh token** (`PrivateRoute`) |
| `/categories` | `AdminCategory` — CRUD kategori | **butuh token + `role === 'admin'`** (`AdminRoute`) |

Proteksi rute hanya berbasis nilai di `localStorage` (`PrivateRoute` memeriksa `token`, `AdminRoute` memeriksa `token` dan `role === 'admin'`); keduanya **bukan** pengamanan sesungguhnya — otorisasi tetap ditentukan backend.

---

## 3. Alur autentikasi

- `Login` menyimpan `token`, `refreshToken`, `role`, dan `userId` ke `localStorage`, lalu mengarahkan admin ke `/categories` dan user biasa ke `/`.
- `src/api/axios.js` memasang request interceptor yang menambahkan header `Authorization: Bearer <token>` bila token ada.
- Response interceptor: bila respons `401`, ia mencoba `POST auth/refresh` sekali dengan `refreshToken`. Kalau refresh gagal, `localStorage` dibersihkan dan browser diarahkan ke `/login`.
- `Logout` di `src/components/Layout.jsx` hanya menghapus `token`, `refreshToken`, dan `role` dari `localStorage` (kunci `userId` tidak ikut dihapus).

---

## 4. Endpoint backend yang dipanggil

Semua request memakai `baseURL` dari `src/api/axios.js` (lihat bagian 6).

| Method | Endpoint | Dipakai di |
| --- | --- | --- |
| GET | `categories` | `Home`, `OrderList`, `AdminCategory` |
| POST | `categories` | `AdminCategory` |
| PUT | `categories/:id` | `AdminCategory` |
| DELETE | `categories/:id` | `AdminCategory` |
| GET | `products?phone_number=...&type=...` | `ProductPage` |
| POST | `orders` | `ProductPage` (mengembalikan `data.data.orderId`) |
| GET | `orders?page&limit&category_name&delivered_status` | `OrderList` |
| GET | `orders/:id` | `OrderDetail` |
| GET | `orders/:id/status` | `OrderDetail` |
| POST | `auth/login`, `auth/register`, `auth/register/verify`, `auth/forget-password`, `auth/reset-password`, `auth/refresh` | halaman auth dan interceptor |

Respons diasumsikan berbentuk `{ data: ... }`. Endpoint ini milik backend `pulsa-online` (NestJS) yang berada di repo terpisah dan harus dijalankan sendiri oleh pengembang.

---

## 5. QRIS dan update status realtime di `OrderDetail`

- QR **ditampilkan sebagai SVG** (`QRCodeSVG` dari `qrcode.react`) dengan nilai `order.payment_number`, `size={200}`, dan `marginSize={4}` (quiet zone 4 modul sesuai standar QR supaya bisa dibaca pemindai).
- Tombol **`Unduh QR (PNG)`** mengubah SVG yang sedang tampil menjadi PNG 400 × 400 px (SVG dikloning → dijadikan gambar → digambar ke `<canvas>` → `canvas.toBlob('image/png')`), lalu mengunduhnya dengan nama berkas **`order-<id>.png`** (`id` = id pesanan). Tombol ini hanya muncul ketika QR memang ditampilkan.
- Status pesanan diperbarui lewat **Socket.io**: klien terhubung ke `baseURL` membawa `extraHeaders.user_id` dari `localStorage`, lalu mendengarkan event **`order.detail`** dan memanggil ulang `GET orders/:id/status` setiap event diterima.
- Tampilan berubah mengikuti status: `deliveredStatus === 'failed'` → pesan gagal kirim, `'success'` → pesan berhasil dikirim, `paymentStatus === 'completed'` → pesan pembayaran berhasil, selain itu QR ditampilkan.

---

## 6. Konfigurasi base URL backend (`VITE_API_URL`)

Base URL tidak lagi di-hardcode. Di `src/api/axios.js`:

```js
const FALLBACK_BASE_URL = 'http://localhost:3000';

export const baseURL = import.meta.env.VITE_API_URL || FALLBACK_BASE_URL;
```

Cara mengubahnya:

1. Salin berkas contoh: `cp .env.example .env`
2. Ubah nilainya, misalnya: `VITE_API_URL=https://api.contoh-saya.dev`
3. **Restart** `npm run dev` — Vite membaca berkas `.env` saat server dimulai.
4. Untuk build produksi, nilai tersebut **disematkan saat `npm run build`**, jadi build ulang setelah mengubahnya.

Catatan:

- Variabel **harus** diawali `VITE_`, kalau tidak akan diabaikan Vite.
- Kalau `VITE_API_URL` kosong/tidak ada, otomatis memakai `http://localhost:3000`.
- `.env` sudah masuk `.gitignore`; yang ikut ter-commit hanya `.env.example`.
- Karena frontend dan backend berjalan di origin berbeda, CORS backend harus mengizinkan origin frontend. Di repo ini tidak ada konfigurasi proxy Vite.

---

## 7. Menjalankan

Prasyarat: Node.js 20+ dan backend `pulsa-online` yang sudah jalan (default `http://localhost:3000`).

```bash
npm install           # pasang dependensi
cp .env.example .env  # opsional, sesuaikan VITE_API_URL
npm run dev           # server pengembangan, default http://localhost:5173
npm run build         # build produksi ke folder dist/
npm run preview       # pratinjau hasil build
npm run lint          # ESLint
```

Tidak ada script `test` di `package.json` dan tidak ada berkas test di repo ini.

---

## 8. Struktur berkas

```
.
├── .env.example              # contoh konfigurasi VITE_API_URL
├── index.html                # entry HTML + <link> Pico CSS dari CDN
├── eslint.config.js
├── vite.config.js            # konfigurasi Vite (plugin React saja)
└── src
    ├── main.jsx              # bootstrap React (StrictMode)
    ├── App.jsx               # definisi rute + PrivateRoute/AdminRoute
    ├── api/axios.js          # instance axios, baseURL, interceptor token & refresh
    ├── assets/               # svg/png bawaan template
    ├── components
    │   ├── Layout.jsx        # navigasi, tombol logout, wrapper konten
    │   └── nav.css
    └── pages
        ├── Home.jsx / Home.css
        ├── Login.jsx
        ├── Register.jsx
        ├── VerifyRegister.jsx
        ├── ForgetPassword.jsx
        ├── ResetPassword.jsx
        ├── ProductPage.jsx / ProductPage.css
        ├── OrderList.jsx
        ├── OrderDetail.jsx
        └── AdminCategory.jsx
```