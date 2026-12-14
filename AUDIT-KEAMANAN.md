# Audit keamanan Life OS

Tanggal: 15 Desember 2026
Metode: [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill), diterapkan langsung oleh satu peninjau
(kode kecil: satu `_worker.js` dan lima file tampilan). Yang dipakai: metode berburu (HUNTING), kelas serangan
Web/Auth, Client-side, Cloud & deployment, Resource exhaustion, dan aturan bukti (VALIDATION-AND-REPORTING).
Pipeline multi-agen dan skrip `.cjs` skill tidak dijalankan. Tidak ada uji ke situs live: semua uji memakai server lokal dan Notion tiruan.

## Batas kepercayaan

| Pihak | Bisa apa |
|---|---|
| Siapa saja di internet | Halaman login, ikon, `sw.js`, `/api/ingest` dan `/api/tick` (keduanya butuh kunci) |
| Pemegang password (Anda) | Semua halaman dan API lewat cookie sesi bertanda tangan HMAC |
| Pemegang kunci otomatisasi (Apps Script, Pintasan iPhone) | Mencatat transaksi, mengirim agenda Google, memicu pengingat |
| Data dari Notion & Google Calendar | Teks bebas yang ditampilkan di halaman |

## Temuan dan perbaikan

| # | Temuan | Tingkat | Status |
|---|---|---|---|
| 1 | Password situs lemah dan pernah tertulis di chat. Ditambah tidak ada batas percobaan login: penebak hanya diperlambat 1,2 detik per percobaan dan bisa mencoba paralel. | Tinggi | Sebagian. Kode: 5 salah per IP → tahan 15 menit, isi form dibatasi 4 KB. **Pemilik: ganti `SITE_PASSWORD`.** |
| 2 | Formulir tanpa `data-form` (jurnal, bayar tagihan, patungan, cicilan, pengaturan notifikasi) bisa terkirim secara bawaan browser saat menekan Enter. Isinya lalu masuk ke alamat URL (riwayat browser). | Sedang | Diperbaiki: semua submit di aplikasi dicegah, lalu diproses lewat JavaScript. |
| 3 | Tidak ada Content-Security-Policy. Bila suatu saat ada teks Notion/Google yang lolos tanpa escape, skrip asing bisa berjalan dengan sesi Anda. | Pengerasan | Diperbaiki: CSP hanya mengizinkan skrip dari situs ini + hash skrip tema. Handler `onsubmit` inline dihapus. |
| 4 | `GET /logout` bisa dipicu dari situs lain (logout CSRF). Dampak kecil: hanya membuat Anda keluar. | Rendah | Diperbaiki: permintaan lintas situs (`Sec-Fetch-Site: cross-site`) diarahkan ke beranda tanpa logout. |
| 5 | `/api/ingest` menerima kunci otomatisasi lewat `?key=` di URL. Kunci di URL bisa tercatat di log dan riwayat. | Rendah | Diperbaiki: kunci hanya lewat header `Authorization` / `X-LifeOS-Key` atau isi JSON. Panduan Pintasan & Apps Script sudah memakai header. |
| 6 | API baca (`/api/data`, `/api/delta`, `/api/kunci`) tidak memeriksa header `X-LifeOS`, berbeda dari API tulis. Tidak bisa dibaca lintas situs (cookie SameSite=Lax, tanpa CORS), jadi bukan celah aktif. | Pengerasan | Diperbaiki: disamakan dengan API tulis. |
| 7 | Service worker menerima alamat klik notifikasi berawalan `/\` (dibaca browser sebagai `//`, situs lain). Alamat itu hanya dibuat server, jadi tidak bisa disalahgunakan tanpa kunci VAPID. | Pengerasan | Diperbaiki: hanya jalur lokal `/...` tanpa `\` atau spasi. |
| 8 | Header tambahan: `Permissions-Policy` (kamera, lokasi, pembayaran dimatikan; mikrofon hanya situs ini), `Cross-Origin-Opener-Policy`, dan `Access-Control-Allow-Origin: *` bawaan Pages dihapus. | Pengerasan | Diperbaiki. |

## Yang diperiksa dan aman

- **Sesi**: cookie `HttpOnly; Secure; SameSite=Lax`, berisi waktu kedaluwarsa + HMAC-SHA256 dari kunci yang diturunkan dari kedua secret. Perbandingan memakai waktu-konstan. Mengganti password otomatis membatalkan semua sesi.
- **Rute tanpa login**: hanya `/login`, `/logout`, `/api/ingest`, `/api/tick`, dan daftar ikon tetap (pencocokan jalur persis, bukan awalan). Semua rute lain lewat pemeriksaan sesi. Tanpa `SITE_PASSWORD` situs terkunci.
- **CSRF pada API tulis dan notifikasi**: memeriksa `Origin` + header `X-LifeOS` (tidak bisa dikirim formulir lintas situs tanpa izin CORS).
- **Kunci otomatisasi**: 192 bit dari HMAC, dibandingkan waktu-konstan; kunci salah ditunda 0,8 detik.
- **SSRF pada push**: alamat langganan hanya `https`, tanpa port/kredensial, dan hanya ke host layanan push resmi; kunci p256dh/auth dicek panjangnya. Diuji: domain asing, `http`, port lain, host mirip, IP metadata → ditolak.
- **XSS**: judul acara Google, nama tugas, catatan Notion di-escape saat ditampilkan. Diuji dengan judul `<b>XSS</b>` di kalender, linimasa, lembar detail, dan lonceng: tampil sebagai teks. Email pengingat dikirim sebagai teks biasa.
- **Token Notion** tidak pernah dikirim ke browser. Data tidak disimpan di repo.
- **Beban CPU**: pemangkasan agenda linear (1.400 acara ≈ 3 ms), pengiriman push maksimal 5 per perangkat per panggilan.

## Sisa risiko (butuh tindakan pemilik)

1. **Ganti `SITE_PASSWORD`** dengan password panjang dan unik (≥ 16 karakter). Sesudahnya salin ulang kunci otomatisasi ke Apps Script dan Pintasan iPhone.
2. Batas login berlaku per server Cloudflare (bukan global). Untuk perlindungan penuh, pasang domain sendiri lalu aktifkan aturan Rate Limiting Cloudflare (gratis 1 aturan) untuk `/login`.
3. Sesi berlaku hingga kedaluwarsa walau sudah logout di perangkat lain. Bila HP hilang, ganti `SITE_PASSWORD` untuk mengeluarkan semua perangkat.
