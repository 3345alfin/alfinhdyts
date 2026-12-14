# Life OS — dashboard pribadi

Dashboard kehidupan (keuangan, kebiasaan, proyek, tugas, tabungan, tagihan, media kampus)
yang membaca data langsung dari Notion **Life OS**. Website ini terkunci password:
tanpa login, hanya halaman masuk yang bisa dibuka.

Berjalan di Cloudflare Pages paket gratis. Tidak ada build command; output directory root (`.`).

## Cara kerja

- `_worker.js`: server Cloudflare. Memeriksa login, lalu membaca 9 database Notion
  lewat API resmi Notion dan mengirimnya ke halaman (`/api/data`, disimpan 60 detik).
- `index.html`, `style.css`, `draw.js`, `data.js`, `dash.js`, `d3.min.js`: tampilan dan perhitungan.
- Data keuangan tidak disimpan di repo ini. Semuanya dibaca dari Notion saat halaman dibuka.

## Pengaturan (sekali saja)

1. **Integrasi Notion**: buka https://www.notion.so/profile/integrations → *New integration*
   (Internal, hanya izin *Read content*). Salin *Internal Integration Secret*.
2. Di Notion, buka halaman **Life OS** → menu `•••` → *Connections* → tambahkan integrasi tadi
   (semua database di bawahnya ikut terbaca).
3. Di Cloudflare: **Workers & Pages → alfinhdyts → Settings → Variables and Secrets**,
   tambahkan untuk *Production*, keduanya bertipe **Secret**:
   - `SITE_PASSWORD`: password untuk masuk ke website
   - `NOTION_TOKEN`: secret integrasi Notion dari langkah 1
4. **Deployments → … → Retry deployment** supaya variabel baru terpakai.

Mengganti `SITE_PASSWORD` membuat semua sesi login lama otomatis keluar.

## Catatan keamanan

- Pakai password panjang yang tidak dipakai di tempat lain.
- Token Notion hanya ada di Cloudflare (Secret), tidak pernah dikirim ke browser.
- Jika variabel belum diatur, website menampilkan halaman "terkunci" (tidak membuka data).
