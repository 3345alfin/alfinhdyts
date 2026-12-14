# Life OS — asisten pribadi

Website pribadi terkunci password yang membaca dan menulis langsung ke Notion **Life OS**:
Beranda (briefing harian), Finansial (transaksi, pemasukan, pengeluaran, tabungan, langganan & tagihan,
anggaran, dompet), Pekerjaan (to-do, proyek, konten media, target), Catatan & Jurnal, dan Asisten
(pencatatan otomatis dari iPhone, Gmail, dan Claude Duet).

Berjalan di Cloudflare Pages paket gratis. Tidak ada build command; output directory root (`.`).
Bisa dipasang di iPhone: buka di Safari → Bagikan → **Tambah ke Layar Utama**.

## Isi folder

- `_worker.js`: server Cloudflare. Login, membaca 11 database Notion (`/api/data`, disimpan 60 detik),
  menulis ke Notion (`/api/<data>`), membaca teks notifikasi bank/e-wallet (`/api/parse`),
  dan menerima catatan otomatis dari Pintasan iPhone / Gmail (`/api/ingest`, pakai kunci otomatisasi).
- `index.html`, `style.css`, `app.js`, `pages.js`, `d3.min.js`: tampilan.
- `fitur.js`: Hari Ini (rencana, mode fokus, tutup hari), Kalender, Insight (prakiraan saldo, langganan terdeteksi, review mingguan), seret-lepas.
- `fitur2.js`: Tanya Asisten, Utang & Piutang (patungan, pengingat WhatsApp), Daftar tunggu belanja, Kekayaan (bersih, aset & emas, dana darurat, zakat), tugas berulang, catat sekali ketuk, Kerjakan berikutnya, audit langganan, ekspor & cadangan.
- `fitur3.js`: Google Calendar (acara di Kalender, Linimasa & blok waktu, Jadwal berikutnya), notifikasi (lonceng Pusat pengingat, halaman Pengaturan), jam pada tugas, input suara di pencarian.
- `sw.js`: service worker untuk menampilkan notifikasi push. Tidak menyimpan cache data.
- `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png`: ikon aplikasi untuk iPhone.

Data tidak disimpan di repo ini. Semuanya dibaca dari Notion saat halaman dibuka.

## Database tambahan (opsional)

Empat database baru ada di Life OS › Database: **Utang & Piutang**, **Daftar Tunggu Belanja**, **Aset**, dan **Riwayat Kekayaan**. Tugas punya kolom **Ulangi**, Langganan & Tagihan punya **Uji coba berakhir** dan **Pemakaian**. Bila halaman terkait menampilkan pesan "belum bisa dibaca", buka database itu di Notion → ••• → Koneksi → tambahkan koneksi integrasi situs ini. Bagian lain situs tetap berjalan walau database ini belum terhubung.

## Menu

Tujuh menu utama: Beranda, Agenda (Hari ini, Kalender, Mode fokus, Tutup hari), Finansial, Kekayaan,
Pekerjaan, Catatan & Jurnal, Asisten & Insight. Pengaturan, pencarian, pintasan, Notion, dan Keluar ada di
baris ikon bawah sidebar. Alamat lama (`#/kalender`, `#/tanya`, `#/insight/...`) otomatis dialihkan.

## Google Calendar & notifikasi

- Database **Sistem Life OS** (Life OS › Database) menyimpan perangkat penerima notifikasi, salinan agenda Google,
  status jembatan, dan kunci VAPID. Jangan diubah manual.
- **Jembatan Google**: satu Google Apps Script di akun Google sendiri (kode di **Pengaturan → Google Calendar**)
  berjalan tiap 10 menit. Ia mencatat email bank dari Gmail, mengirim acara Google Calendar (7 hari lalu s/d 60 hari ke depan)
  ke `/api/tick`, menyalin tugas/tagihan/utang/konten/proyek ke kalender Google bernama **Life OS**, dan (opsional) mengirim email pengingat.
- `/api/tick` tidak butuh login, tetapi butuh kunci otomatisasi (sama dengan `/api/ingest`). Setiap panggilan
  memeriksa pengingat jatuh tempo lalu mengirim push (Web Push + VAPID, terenkripsi aes128gcm) ke perangkat terdaftar.
  Alamat push hanya boleh ke layanan push resmi (Google, Mozilla, Apple, Microsoft).
- Notifikasi diaktifkan per perangkat di **Pengaturan → Notifikasi**. iPhone: tambahkan ke Layar Utama dulu, lalu buka dari ikon.

## Sinkron dua arah

- Website → Notion: setiap simpan, centang, seret, atau hapus langsung ditulis ke Notion.
- Notion → website: selama halaman terbuka, tiap ±20 detik website meminta baris yang berubah (`/api/delta`)
  dan menyorotnya. Tiap 4 menit dimuat penuh agar data yang dihapus di Notion juga hilang.
- Hapus bisa diurungkan (`/api/<data>/<id>/pulihkan`). Menit fokus disimpan di kolom Tugas › “Fokus (menit)”.

## Pengaturan (sekali saja)

1. **Koneksi Notion** (Notion → Pengaturan → Koneksi → Life OS Dashboard): izin *Baca konten*,
   *Memperbarui konten*, dan *Sisipkan konten*. Koneksi hanya diberi akses ke halaman **Life OS**.
2. Cloudflare: **Workers & Pages → alfinhdyts → Settings → Variables and Secrets** (Production, tipe **Secret**):
   - `SITE_PASSWORD`: password masuk website
   - `NOTION_TOKEN`: secret koneksi Notion
3. **Deployments → … → Retry deployment** supaya variabel baru terpakai.

Mengganti `SITE_PASSWORD` atau `NOTION_TOKEN` membuat semua sesi login keluar **dan mengganti kunci
otomatisasi**. Setelah itu salin kunci baru dari menu Asisten ke Pintasan iPhone & skrip Gmail.

## Otomatisasi

Panduan lengkap ada di menu **Asisten → Otomatisasi** di website:

- **iPhone · Pintasan “Catat”**: Siri / Tombol Tindakan, ketik atau ucapkan “bakso 25rb gopay”.
- **iPhone · “Catat dari layar”**: Ketuk Belakang → jepret layar → Ekstrak Teks (di HP) → kirim.
  iOS tidak mengizinkan aplikasi membaca notifikasi aplikasi lain, jadi ini cara paling dekat.
- **Gmail**: Google Apps Script tiap 10 menit membaca email notifikasi BCA/BRI/BSI/e-wallet.
- **Claude Duet**: rutinitas briefing pagi, pemeriksa keuangan malam, review mingguan
  (lewat konektor Gmail, Calendar, dan Notion di akun Claude).

Setiap transaksi otomatis diberi `Ref` sehingga tidak tercatat dua kali. Yang ragu (kategori/dompet)
diberi centang **Perlu cek** dan muncul di **Asisten → Perlu dicek**.

## Catatan keamanan

- Pakai password panjang yang tidak dipakai di tempat lain.
- Token Notion hanya ada di Cloudflare (Secret), tidak pernah dikirim ke browser.
- Penulisan data hanya bisa dari halaman website ini sendiri (cek asal permintaan + header khusus).
- Jika variabel belum diatur, website menampilkan halaman "terkunci" (tidak membuka data).
- Login: 5 kali salah dari satu IP → IP itu ditahan 15 menit. Logout dari situs lain ditolak.
- Content-Security-Policy hanya mengizinkan skrip milik situs ini. Skrip tema kecil di `index.html` diizinkan lewat
  hash SHA-256 di `_worker.js` (konstanta `CSP`): **bila skrip itu diubah, hash-nya wajib diperbarui**.
- Kunci otomatisasi hanya diterima lewat header `Authorization` atau isi JSON, tidak lewat alamat URL.
- Hasil audit keamanan: `AUDIT-KEAMANAN.md`.
