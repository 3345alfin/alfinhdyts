/*
 * Life OS: server Cloudflare Pages (mode _worker.js).
 *
 * Semua permintaan lewat sini. Tanpa sesi login yang sah, hanya halaman login
 * yang bisa dibuka. Data dibaca dan ditulis langsung ke Notion lewat token integrasi.
 *
 * Variabel di Cloudflare (Settings → Variables and Secrets), keduanya tipe Secret:
 *   SITE_PASSWORD  password untuk masuk ke website ini
 *   NOTION_TOKEN   token integrasi internal Notion (ntn_...)
 *
 * /api/ingest dan /api/tick tidak butuh login, tetapi butuh kunci otomatisasi. Kunci itu
 * diturunkan dari kedua secret di atas dan bisa disalin dari halaman Asisten.
 * /api/tick dipanggil Google Apps Script tiap 10 menit: menerima agenda Google Calendar,
 * mengirim notifikasi push (VAPID) dan mengembalikan email pengingat & item untuk kalender "Life OS".
 */

const NOTION_VERSION = '2025-09-03';
const COOKIE = 'lo_session';
const SESSION_DAYS = 30;
const CACHE_SECONDS = 60;
const CACHE_KEY = 'https://life-os.internal/data-v4';
const DEFAULT_TZ = '+07:00';

const SOURCES = {
  trx:      { ds: '436c7cef-c495-813f-9b2c-000be6e307b7', pages: 10, sorts: [{ property: 'Tanggal', direction: 'descending' }] },
  dompet:   { ds: '436c7cef-c495-8122-8ad2-000ba9b6154d' },
  kategori: { ds: '436c7cef-c495-818b-a687-000b5c83dadd' },
  pos:      { ds: '436c7cef-c495-81c0-ae62-000b5bea21ee' },
  tugas:    { ds: '436c7cef-c495-8165-854e-000b2c2e01c8', pages: 3 },
  proyek:   { ds: '436c7cef-c495-81f6-9103-000b5dda4511' },
  konten:   { ds: '436c7cef-c495-8162-a360-000b2557748e', pages: 2 },
  jurnal:   { ds: '436c7cef-c495-81ca-9eea-000bc6d3504e', pages: 1, size: 100, sorts: [{ property: 'Tanggal', direction: 'descending' }] },
  tagihan:  { ds: '436c7cef-c495-811a-bd51-000bcbd006f4' },
  target:   { ds: '436c7cef-c495-815e-b94e-000b3ecaedc3' },
  catatan:  { ds: '436c7cef-c495-8195-8918-000b729166d4', pages: 2 },
  // Database tambahan (opsional: bila koneksi Notion belum punya akses, halaman lain tetap jalan).
  utang:    { ds: '436c7cef-c495-81e8-8578-000b15c941ac', opt: true },
  wish:     { ds: '436c7cef-c495-8121-aa17-000bfc793a4b', opt: true },
  aset:     { ds: '436c7cef-c495-816e-a424-000b3f4624c1', opt: true },
  nw:       { ds: '436c7cef-c495-818d-9177-000b95944a8f', opt: true, sorts: [{ property: 'Tanggal', direction: 'ascending' }] },
};

/* ---------- Notion → baris ---------- */

function pv(p) {
  if (!p) return null;
  switch (p.type) {
    case 'title':
    case 'rich_text': return (p[p.type] || []).map((t) => t.plain_text || '').join('');
    case 'number': return p.number;
    case 'select': return p.select ? p.select.name : null;
    case 'status': return p.status ? p.status.name : null;
    case 'multi_select': return (p.multi_select || []).map((s) => s.name);
    case 'date': return p.date && p.date.start ? String(p.date.start) : null;
    case 'checkbox': return !!p.checkbox;
    case 'relation': return p.relation && p.relation[0] ? String(p.relation[0].id).replace(/-/g, '') : null;
    case 'created_time': return p.created_time || null;
    case 'formula': {
      const f = p.formula || {};
      if (f.type === 'date') return f.date && f.date.start ? String(f.date.start) : null;
      return f[f.type] == null ? null : f[f.type];
    }
    case 'rollup': {
      const r = p.rollup || {};
      if (r.type === 'number') return r.number;
      if (r.type === 'date') return r.date && r.date.start ? String(r.date.start) : null;
      if (r.type === 'array') return r.array && r.array.length ? pv(r.array[0]) : null;
      return null;
    }
    case 'url':
    case 'email':
    case 'phone_number': return p[p.type];
    default: return null;
  }
}

const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const day = (v) => (v ? String(v).slice(0, 10) : null);
const pid = (page) => String(page.id).replace(/-/g, '');
const base = (page) => ({ id: pid(page), dibuat: page.created_time || null, diubah: page.last_edited_time || null });

const MAP = {
  trx: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', jumlah: Number(pv(P['Jumlah'])) || 0, jenis: pv(P['Jenis']) || '',
    tanggal: day(pv(P['Tanggal'])), waktu: pv(P['Tanggal']), kategori: pv(P['Kategori']), dompet: pv(P['Dompet']),
    ke_dompet: pv(P['Ke dompet']), pos: pv(P['Pos tabungan']), proyek: pv(P['Proyek']),
    sumber: pv(P['Sumber']) || '', perlu_cek: pv(P['Perlu cek']) === true,
    teks: pv(P['Perlu cek']) === true ? String(pv(P['Teks asli']) || '').slice(0, 400) : '',
  }),
  dompet: (P, page) => ({ ...base(page), nama: pv(P['Nama']) || '', jenis_akun: pv(P['Jenis akun']) || '', saldo_awal: Number(pv(P['Saldo awal'])) || 0 }),
  kategori: (P, page) => ({ ...base(page), nama: pv(P['Nama']) || '', tipe: pv(P['Tipe']) || '', batas: num(pv(P['Batas bulanan'])) }),
  pos: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', target: num(pv(P['Target dana'])), tenggat: day(pv(P['Tenggat'])),
    status: pv(P['Status']) || '', prioritas: pv(P['Prioritas']) || '',
  }),
  tugas: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', status: pv(P['Status']) || '', tenggat: wib(pv(P['Tenggat'])).d, jam: wib(pv(P['Tenggat'])).jam,
    prioritas: pv(P['Prioritas']) || '', area: pv(P['Area']) || '', proyek: pv(P['Proyek']), fokus: num(pv(P['Fokus (menit)'])) || 0,
    ulangi: pv(P['Ulangi']) || '',
  }),
  proyek: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', area: pv(P['Area']) || '', status: pv(P['Status']) || '',
    tenggat: day(pv(P['Tenggat'])), mulai: day(pv(P['Mulai'])), prioritas: pv(P['Prioritas']) || '', pemohon: pv(P['Pemohon']) || '',
  }),
  konten: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', status: pv(P['Status']) || '', jenis: pv(P['Jenis konten']) || '',
    tayang: day(pv(P['Tanggal tayang'])), prioritas: pv(P['Prioritas']) || '', pemohon: pv(P['Pemohon']) || '',
    platform: pv(P['Platform']) || [], link: pv(P['Link hasil']) || '', proyek: pv(P['Proyek']),
  }),
  jurnal: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', tanggal: day(pv(P['Tanggal'])),
    sholat: pv(P['Sholat 5 waktu']) === true, dzikir: pv(P['Dzikir pagi petang']) === true, sedekah: pv(P['Sedekah']) === true,
    tilawah: num(pv(P['Tilawah (halaman)'])), olahraga: num(pv(P['Olahraga (menit)'])), tidur: num(pv(P['Tidur (jam)'])),
    energi: num(pv(P['Energi'])), suasana: pv(P['Suasana hati']) || '',
  }),
  tagihan: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', jumlah: num(pv(P['Jumlah'])), jatuh_tempo: day(pv(P['Jatuh tempo'])),
    siklus: pv(P['Siklus']) || '', aktif: pv(P['Aktif']) === true, autodebet: pv(P['Autodebet']) === true,
    trial: day(pv(P['Uji coba berakhir'])), pakai: pv(P['Pemakaian']) || '',
  }),
  target: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', area: pv(P['Area']) || '', status: pv(P['Status']) || '',
    progres: num(pv(P['Progres (%)'])), periode: pv(P['Periode']) || '', tenggat: day(pv(P['Tenggat'])),
  }),
  catatan: (P, page) => ({ ...base(page), nama: pv(P['Nama']) || '', area: pv(P['Area']) || '', diproses: pv(P['Diproses']) === true }),
  utang: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', arah: pv(P['Arah']) || 'Piutang', jumlah: Number(pv(P['Jumlah'])) || 0,
    terbayar: Number(pv(P['Terbayar'])) || 0, ket: pv(P['Keterangan']) || '', tanggal: day(pv(P['Tanggal'])),
    jatuh_tempo: day(pv(P['Jatuh tempo'])), lunas: pv(P['Lunas']) === true, wa: pv(P['WhatsApp']) || '',
  }),
  wish: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', harga: Number(pv(P['Harga'])) || 0, tunggu: num(pv(P['Tunggu (hari)'])) ?? 7,
    ditambahkan: day(pv(P['Ditambahkan'])) || day(page.created_time), status: pv(P['Status']) || 'Menunggu', link: pv(P['Link']) || '', alasan: pv(P['Alasan']) || '',
  }),
  aset: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', jenis: pv(P['Jenis']) || 'Lainnya', nilai: num(pv(P['Nilai'])), gram: num(pv(P['Gram'])),
    harga_gram: num(pv(P['Harga per gram'])), likuid: pv(P['Likuid']) === true, catatan: pv(P['Catatan']) || '',
  }),
  nw: (P, page) => ({
    ...base(page), nama: pv(P['Nama']) || '', tanggal: day(pv(P['Tanggal'])), aset: Number(pv(P['Aset'])) || 0,
    utang: Number(pv(P['Utang'])) || 0, bersih: Number(pv(P['Bersih'])) || 0,
  }),
};

/* ---------- Baris → Notion (untuk menulis) ---------- */

// field: [nama properti di Notion, tipe]
const WRITE = {
  trx: {
    nama: ['Nama', 'title'], jumlah: ['Jumlah', 'number'], jenis: ['Jenis', 'select'], tanggal: ['Tanggal', 'date'],
    kategori: ['Kategori', 'relation'], dompet: ['Dompet', 'relation'], ke_dompet: ['Ke dompet', 'relation'],
    pos: ['Pos tabungan', 'relation'], proyek: ['Proyek', 'relation'], sumber: ['Sumber', 'select'],
    ref: ['Ref', 'rich_text'], teks: ['Teks asli', 'rich_text'], perlu_cek: ['Perlu cek', 'checkbox'],
  },
  dompet: { nama: ['Nama', 'title'], jenis_akun: ['Jenis akun', 'select'], saldo_awal: ['Saldo awal', 'number'] },
  kategori: { nama: ['Nama', 'title'], tipe: ['Tipe', 'select'], batas: ['Batas bulanan', 'number'] },
  pos: { nama: ['Nama', 'title'], target: ['Target dana', 'number'], tenggat: ['Tenggat', 'date'], status: ['Status', 'select'], prioritas: ['Prioritas', 'select'] },
  tugas: {
    nama: ['Nama', 'title'], status: ['Status', 'status'], tenggat: ['Tenggat', 'date'], prioritas: ['Prioritas', 'select'],
    area: ['Area', 'select'], proyek: ['Proyek', 'relation'], fokus: ['Fokus (menit)', 'number'], ulangi: ['Ulangi', 'select'],
  },
  proyek: {
    nama: ['Nama', 'title'], status: ['Status', 'select'], area: ['Area', 'select'], prioritas: ['Prioritas', 'select'],
    tenggat: ['Tenggat', 'date'], mulai: ['Mulai', 'date'], pemohon: ['Pemohon', 'rich_text'],
  },
  konten: {
    nama: ['Nama', 'title'], status: ['Status', 'status'], jenis: ['Jenis konten', 'select'], tayang: ['Tanggal tayang', 'date'],
    prioritas: ['Prioritas', 'select'], pemohon: ['Pemohon', 'rich_text'], platform: ['Platform', 'multi_select'],
    link: ['Link hasil', 'url'], proyek: ['Proyek', 'relation'],
  },
  jurnal: {
    nama: ['Nama', 'title'], tanggal: ['Tanggal', 'date'], sholat: ['Sholat 5 waktu', 'checkbox'], dzikir: ['Dzikir pagi petang', 'checkbox'],
    sedekah: ['Sedekah', 'checkbox'], tilawah: ['Tilawah (halaman)', 'number'], olahraga: ['Olahraga (menit)', 'number'],
    tidur: ['Tidur (jam)', 'number'], energi: ['Energi', 'number'], suasana: ['Suasana hati', 'select'],
  },
  tagihan: {
    nama: ['Nama', 'title'], jumlah: ['Jumlah', 'number'], jatuh_tempo: ['Jatuh tempo', 'date'], siklus: ['Siklus', 'select'],
    aktif: ['Aktif', 'checkbox'], autodebet: ['Autodebet', 'checkbox'],
    trial: ['Uji coba berakhir', 'date'], pakai: ['Pemakaian', 'select'],
  },
  target: {
    nama: ['Nama', 'title'], area: ['Area', 'select'], status: ['Status', 'select'], progres: ['Progres (%)', 'number'],
    periode: ['Periode', 'select'], tenggat: ['Tenggat', 'date'],
  },
  catatan: { nama: ['Nama', 'title'], area: ['Area', 'select'], diproses: ['Diproses', 'checkbox'] },
  utang: {
    nama: ['Nama', 'title'], arah: ['Arah', 'select'], jumlah: ['Jumlah', 'number'], terbayar: ['Terbayar', 'number'], ket: ['Keterangan', 'rich_text'],
    tanggal: ['Tanggal', 'date'], jatuh_tempo: ['Jatuh tempo', 'date'], lunas: ['Lunas', 'checkbox'], wa: ['WhatsApp', 'phone_number'],
  },
  wish: {
    nama: ['Nama', 'title'], harga: ['Harga', 'number'], tunggu: ['Tunggu (hari)', 'number'], ditambahkan: ['Ditambahkan', 'date'],
    status: ['Status', 'select'], link: ['Link', 'url'], alasan: ['Alasan', 'rich_text'],
  },
  aset: {
    nama: ['Nama', 'title'], jenis: ['Jenis', 'select'], nilai: ['Nilai', 'number'], gram: ['Gram', 'number'],
    harga_gram: ['Harga per gram', 'number'], likuid: ['Likuid', 'checkbox'], catatan: ['Catatan', 'rich_text'],
  },
  nw: { nama: ['Nama', 'title'], tanggal: ['Tanggal', 'date'], aset: ['Aset', 'number'], utang: ['Utang', 'number'], bersih: ['Bersih', 'number'] },
};

const clip = (s, n) => String(s == null ? '' : s).slice(0, n);

function toProp(type, v) {
  const empty = v == null || v === '';
  switch (type) {
    case 'title': return { title: [{ type: 'text', text: { content: clip(v || 'Tanpa judul', 1900) } }] };
    case 'rich_text': return { rich_text: empty ? [] : [{ type: 'text', text: { content: clip(v, 1900) } }] };
    case 'number': return { number: empty ? null : Number(v) };
    case 'select': return { select: empty ? null : { name: clip(v, 90) } };
    case 'status': return { status: empty ? null : { name: clip(v, 90) } };
    case 'multi_select': return { multi_select: (Array.isArray(v) ? v : empty ? [] : String(v).split(',')).map((s) => ({ name: clip(String(s).trim(), 90) })).filter((o) => o.name) };
    case 'date': return { date: empty ? null : { start: String(v) } };
    case 'checkbox': return { checkbox: !!v };
    case 'relation': return { relation: empty ? [] : [{ id: String(v) }] };
    case 'url': return { url: empty ? null : clip(v, 1900) };
    case 'phone_number': return { phone_number: empty ? null : clip(v, 60) };
    default: throw new Error('tipe tidak dikenal');
  }
}

function buildProps(ds, fields) {
  const spec = WRITE[ds];
  const props = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if (!spec[k]) continue;
    if (spec[k][1] === 'number' && v != null && v !== '' && !Number.isFinite(Number(v))) throw new Error(`${k} harus angka`);
    props[spec[k][0]] = toProp(spec[k][1], v);
  }
  return props;
}

/* ---------- Notion API ---------- */

function notionToken(env) {
  return String(env.NOTION_TOKEN || '').trim().replace(/^["']+|["']+$/g, '').replace(/^Bearer\s+/i, '').trim();
}

// Describes the stored token's shape (never its value) so a wrong paste is easy to spot.
function tokenHint(env) {
  const raw = String(env.NOTION_TOKEN || '');
  const t = notionToken(env);
  const kind = t.startsWith('ntn_') ? 'diawali ntn_' : t.startsWith('secret_') ? 'diawali secret_' : 'TIDAK diawali ntn_ (kemungkinan yang tersalin bukan token)';
  return `[Token tersimpan ${kind}, ${t.length} karakter${raw !== t ? '; spasi/kutip di tepi sudah dibuang' : ''}.]`;
}

async function notion(env, method, path, body) {
  const api = env.NOTION_API_BASE || 'https://api.notion.com';
  const res = await fetch(`${api}/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${notionToken(env)}`, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    let msg = out.message || `Notion menjawab ${res.status}`;
    if (res.status === 401) msg += ' ' + tokenHint(env);
    if (res.status === 403 || /insufficient permissions|does not have (update|insert)/i.test(msg)) {
      msg = 'Koneksi Notion belum diberi izin menulis. Buka Notion → Koneksi developer → Life OS Dashboard → centang "Memperbarui konten" dan "Sisipkan konten". (' + msg + ')';
    }
    const e = new Error(msg); e.status = res.status; throw e;
  }
  return out;
}

// Setiap baris membawa waktu ubah terakhir (_e) agar browser tahu mana yang baru berubah.
function mapPage(id, page) { const r = MAP[id](page.properties || {}, page); r._e = page.last_edited_time || null; return r; }

async function queryNotion(env, id, extra) {
  const src = SOURCES[id];
  const rows = [];
  let cursor, truncated = false;
  const maxPages = (extra && extra.pages) || src.pages || 1;
  for (let i = 0; ; i++) {
    if (i >= maxPages) { truncated = true; break; }
    const body = { page_size: (extra && extra.size) || src.size || 100 };
    if (src.sorts) body.sorts = src.sorts;
    if (extra && extra.filter) body.filter = extra.filter;
    if (cursor) body.start_cursor = cursor;
    const json = await notion(env, 'POST', `data_sources/${src.ds}/query`, body);
    for (const page of json.results || []) {
      if (page.object === 'page' && !page.in_trash) rows.push(mapPage(id, page));
    }
    if (!json.has_more || !json.next_cursor) break;
    cursor = json.next_cursor;
  }
  return { rows, truncated };
}

async function loadAll(env) {
  const ids = Object.keys(SOURCES);
  const out = {};
  for (let i = 0; i < ids.length; i += 4) {
    await Promise.all(ids.slice(i, i + 4).map(async (id) => {
      try { out[id] = await queryNotion(env, id); }
      catch (e) { out[id] = { error: String((e && e.message) || e) }; }
    }));
  }
  return out;
}

async function apiData(request, env, ctx) {
  if (!env.NOTION_TOKEN) return json({ ok: false, error: 'NOTION_TOKEN belum diatur di Cloudflare (Settings → Variables and Secrets).' }, 500);
  const fresh = new URL(request.url).searchParams.has('fresh');
  const cache = caches.default;
  const key = new Request(CACHE_KEY);
  if (!fresh) {
    const hit = await cache.match(key);
    if (hit) return withSecurity(new Response(hit.body, hit));
  }
  const datasets = await loadAll(env);
  const body = JSON.stringify({ ok: true, fetchedAt: new Date().toISOString(), datasets });
  if (!Object.entries(datasets).some(([k, d]) => d.error && !SOURCES[k].opt)) {
    ctx.waitUntil(cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${CACHE_SECONDS}` } })));
  }
  return json(body, 200, true);
}

// Sinkron dua arah: hanya baris yang berubah sejak waktu tertentu (Notion membulatkan
// last_edited_time ke menit, jadi browser meminta sedikit mundur dan menggabungkan berdasarkan id).
async function apiDelta(request, env) {
  const since = new URL(request.url).searchParams.get('since');
  const t = Date.parse(since || '');
  if (!Number.isFinite(t)) return json({ ok: false, error: 'Parameter since salah.' }, 400);
  const iso = new Date(t).toISOString();
  const out = {};
  const ids = Object.keys(SOURCES);
  for (let i = 0; i < ids.length; i += 4) {
    await Promise.all(ids.slice(i, i + 4).map(async (id) => {
      try { out[id] = await queryNotion(env, id, { pages: 1, size: 100, filter: { timestamp: 'last_edited_time', last_edited_time: { on_or_after: iso } } }); }
      catch (e) { out[id] = { error: String((e && e.message) || e) }; }
    }));
  }
  return json({ ok: true, now: new Date().toISOString(), datasets: out });
}

const dropCache = () => caches.default.delete(new Request(CACHE_KEY)).catch(() => {});
const notionId = (s) => {
  const h = String(s || '').replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(h)) return null;
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

// Isi halaman (mis. teks review mingguan) ditulis sebagai paragraf/judul di badan halaman Notion.
function textBlocks(text) {
  return String(text).split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 90).map((l) => {
    const h = /^#{1,3}\s+/.exec(l); const content = l.replace(/^#{1,3}\s+|^[-•]\s+/, '').slice(0, 1900);
    const type = h ? 'heading_3' : /^[-•]\s+/.test(l) ? 'bulleted_list_item' : 'paragraph';
    return { object: 'block', type, [type]: { rich_text: [{ type: 'text', text: { content } }] } };
  });
}

async function createRow(env, ds, fields) {
  const req = { parent: { type: 'data_source_id', data_source_id: SOURCES[ds].ds }, properties: buildProps(ds, fields) };
  if (typeof fields.isi === 'string' && fields.isi.trim()) req.children = textBlocks(fields.isi);
  const page = await notion(env, 'POST', 'pages', req);
  return mapPage(ds, page);
}

async function updateRow(env, ds, id, fields) {
  const page = await notion(env, 'PATCH', `pages/${id}`, { properties: buildProps(ds, fields) });
  return mapPage(ds, page);
}

/* ---------- API tulis (butuh login) ---------- */

async function apiWrite(request, env, path) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return json({ ok: false, error: 'Asal permintaan ditolak.' }, 403);
  if (request.headers.get('X-LifeOS') !== '1') return json({ ok: false, error: 'Permintaan tidak dikenal.' }, 400);
  const body = request.method === 'DELETE' || /\/pulihkan$/.test(path) ? {} : await request.json().catch(() => null);
  if (body == null) return json({ ok: false, error: 'Isi permintaan harus JSON.' }, 400);

  const parts = path.replace(/^\/api\//, '').split('/');
  const ds = parts[0];
  try {
    if (ds === 'parse' && request.method === 'POST') {
      const ctx = await ingestContext(env);
      return json({ ok: true, hasil: parseTransaction(String(body.text || ''), ctx, { tz: body.tz }) });
    }
    if (ds === 'tagihan' && parts[2] === 'bayar' && request.method === 'POST') {
      const res = await payBill(env, notionId(parts[1]), body);
      await dropCache();
      return json({ ok: true, ...res });
    }
    if (!WRITE[ds]) return json({ ok: false, error: 'Data tidak dikenal.' }, 404);
    if (parts[2] === 'pulihkan' && request.method === 'POST') {
      const id = notionId(parts[1]); if (!id) return json({ ok: false, error: 'ID salah.' }, 400);
      const page = await notion(env, 'PATCH', `pages/${id}`, { in_trash: false });
      await dropCache();
      return json({ ok: true, row: mapPage(ds, page) });
    }
    if (ds === 'tugas' && 'jam' in body) {
      const jam = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.jam || '')) ? String(body.jam) : null;
      delete body.jam;
      if (body.tenggat) body.tenggat = jam ? `${String(body.tenggat).slice(0, 10)}T${jam}:00${DEFAULT_TZ}` : String(body.tenggat).slice(0, 10);
    }
    let row;
    if (request.method === 'POST' && parts.length === 1) {
      const fields = { ...body };
      if (ds === 'trx' && !fields.sumber) fields.sumber = 'Website';
      row = await createRow(env, ds, fields);
    } else if (request.method === 'PATCH' && parts.length === 2) {
      const id = notionId(parts[1]); if (!id) return json({ ok: false, error: 'ID salah.' }, 400);
      row = await updateRow(env, ds, id, body);
    } else if (request.method === 'DELETE' && parts.length === 2) {
      const id = notionId(parts[1]); if (!id) return json({ ok: false, error: 'ID salah.' }, 400);
      await notion(env, 'PATCH', `pages/${id}`, { in_trash: true });
      row = { id: parts[1], dihapus: true };
    } else {
      return json({ ok: false, error: 'Metode tidak didukung.' }, 405);
    }
    await dropCache();
    return json({ ok: true, row });
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) }, e && e.status === 403 ? 403 : 502);
  }
}

function addCycle(dateStr, siklus) {
  const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00Z`);
  const dd = d.getUTCDate();
  if (siklus === 'Mingguan') d.setUTCDate(dd + 7);
  else if (siklus === 'Tahunan') d.setUTCFullYear(d.getUTCFullYear() + 1);
  else {
    d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(dd, last));
  }
  return d.toISOString().slice(0, 10);
}

async function payBill(env, id, body) {
  if (!id) throw new Error('ID tagihan salah.');
  const page = await notion(env, 'GET', `pages/${id}`);
  const bill = MAP.tagihan(page.properties || {}, page);
  const jumlah = num(body.jumlah) || bill.jumlah;
  if (!jumlah) throw new Error('Isi dulu jumlah tagihan ini.');
  const ctx = await ingestContext(env);
  const kat = guessCategory(lower(bill.nama), 'Pengeluaran', ctx) || findCategory(ctx, 'Langganan Digital');
  const tanggal = body.tanggal || todayIn(DEFAULT_TZ);
  const trx = await createRow(env, 'trx', {
    nama: bill.nama, jumlah, jenis: 'Pengeluaran', tanggal, kategori: kat ? kat.id : null,
    dompet: body.dompet || null, sumber: 'Website', perlu_cek: !body.dompet,
  });
  let next = null;
  if (bill.siklus === 'Sekali') await updateRow(env, 'tagihan', id, { aktif: false });
  else if (bill.jatuh_tempo) { next = addCycle(bill.jatuh_tempo, bill.siklus); await updateRow(env, 'tagihan', id, { jatuh_tempo: next }); }
  return { trx, jatuh_tempo_baru: next };
}

/* ---------- Pencatat otomatis ---------- */

async function ingestKey(env) { return (await sign(env, 'ingest:v1')).slice(0, 32); }

async function ingestContext(env) {
  const [dompet, kategori] = await Promise.all([queryNotion(env, 'dompet'), queryNotion(env, 'kategori')]);
  return { dompet: dompet.rows, kategori: kategori.rows };
}

const PROVIDERS = [
  { key: 'BCA', type: 'bank', re: /\bbca\b|klikbca|mybca|bca\.co\.id/i },
  { key: 'BRI', type: 'bank', re: /\bbri\b|brimo|bri\.co\.id/i },
  { key: 'BSI', type: 'bank', re: /\bbsi\b|bankbsi|bsi mobile|byond/i },
  { key: 'Mandiri', type: 'bank', re: /mandiri|livin/i },
  { key: 'BNI', type: 'bank', re: /\bbni\b|wondr/i },
  { key: 'Jago', type: 'bank', re: /bank jago/i },
  { key: 'SeaBank', type: 'bank', re: /seabank/i },
  { key: 'GoPay', type: 'ewallet', re: /gopay|gojek/i },
  { key: 'OVO', type: 'ewallet', re: /\bovo\b/i },
  { key: 'DANA', type: 'ewallet', re: /\bDANA\b|dana\.id|aplikasi dana/ },
  { key: 'ShopeePay', type: 'ewallet', re: /shopee ?pay|\bspay\b/i },
  { key: 'LinkAja', type: 'ewallet', re: /linkaja/i },
  { key: 'Tunai', type: 'cash', re: /\b(tunai|cash|uang kas)\b/i },
];

// Kata kunci → nama kategori di Notion. Urutan penting: yang lebih khusus di atas.
const CATEGORY_RULES = [
  ['Pengeluaran', 'Langganan Digital', /netflix|spotify|youtube premium|youtube music|apple\.com|icloud|google one|google storage|canva|chatgpt|openai|claude|anthropic|capcut|adobe|disney|vidio|prime video|\bviu\b|wetv|iqiyi|notion|figma|envato|langganan/],
  ['Pengeluaran', 'Pulsa & Internet', /pulsa|paket data|kuota|telkomsel|indosat|\bim3\b|\bxl\b|axis|\btri\b|smartfren|indihome|biznet|first ?media|myrepublic|iconnet|wifi|internet/],
  ['Pengeluaran', 'Listrik & Air', /\bpln\b|token listrik|listrik|pdam|tagihan air/],
  ['Pengeluaran', 'Makan & Minum', /gofood|go-food|grabfood|grab food|shopeefood|shopee food|resto|restoran|rumah makan|warung|warteg|cafe|kafe|kopi|coffee|starbucks|kenangan|janji jiwa|\bfore\b|tomoro|mcd|mcdonald|kfc|burger|pizza|hokben|richeese|solaria|bakso|\bmie\b|mi ayam|sate|nasi|geprek|martabak|roti|bakery|chatime|mixue|es teh|makan|minum|jajan|snack/],
  ['Pengeluaran', 'Transportasi & BBM', /goride|go-ride|gocar|go-car|grabbike|grabcar|\bgrab\b|maxim|indrive|pertamina|shell|\bbbm\b|bensin|pertalite|pertamax|\bsolar\b|spbu|parkir|\btol\b|e-?toll|flazz|\bkrl\b|commuter|\bkai\b|tiket kereta|damri|transjakarta|ojek|ojol|angkot|bengkel|servis motor|servis mobil/],
  ['Pengeluaran', 'Belanja Dapur', /indomaret|alfamart|alfamidi|superindo|hypermart|transmart|lotte ?mart|\bgiant\b|ranch market|sayur|pasar|beras|minyak goreng|telur|\bgula\b|sembako|grosir|belanja bulanan|dapur|elpiji|\blpg\b|galon/],
  ['Pengeluaran', 'Kesehatan', /apotek|apotik|kimia farma|\bk-?24\b|guardian|klinik|rumah sakit|\brs\b|dokter|halodoc|alodokter|bpjs|\bobat\b|vitamin/],
  ['Pengeluaran', 'Kebutuhan Anak', /susu formula|popok|pampers|mamypoko|mainan|baju anak|keperluan anak|sekolah anak|\banak\b/],
  ['Pengeluaran', 'Pendidikan & Kursus', /kursus|udemy|coursera|skillshare|ruangguru|zenius|\bbuku\b|gramedia|\bspp\b|\bukt\b|seminar|webinar|pelatihan|sertifikasi/],
  ['Pengeluaran', 'Sedekah & Zakat', /sedekah|zakat|infaq|infak|wakaf|donasi|kitabisa|baznas|dompet dhuafa|rumah zakat|masjid|musholla|kotak amal/],
  ['Pengeluaran', 'Cicilan & Utang', /cicilan|angsuran|kredivo|akulaku|paylater|kartu kredit|\bkpr\b|pinjaman|bayar utang|leasing|adira|\bfif\b/],
  ['Pengeluaran', 'Hiburan & Jalan-jalan', /bioskop|\bcgv\b|\bxxi\b|cinepolis|tiket\.com|traveloka|pegipegi|hotel|villa|wisata|liburan|karaoke|\bgame\b|steam|playstation|diamond|konser/],
  ['Pengeluaran', 'Pakaian & Perawatan', /barber|pangkas rambut|salon|uniqlo|zara|h&m|matahari|erigo|\bbaju\b|celana|sepatu|sandal|skincare|kosmetik|parfum|sabun|shampo|laundry/],
  ['Pengeluaran', 'Keluarga & Orang Tua', /orang tua|\bortu\b|kirim ibu|kirim bapak|untuk ibu|untuk ayah|keluarga|mertua|arisan/],
  ['Pengeluaran', 'Bangun Rumah', /bangunan|semen|pasir|batu bata|keramik|cat tembok|tukang|material|toko besi|renovasi|bangun rumah/],
  ['Pengeluaran', 'Modal Usaha', /modal usaha|stok barang|kulakan|bibit|supplier|bahan baku|kemasan|packaging/],
  ['Pemasukan', 'Gaji Kampus', /gaji|payroll|salary|universitas|kampus|yayasan/],
  ['Pemasukan', 'Honor & Lembur', /honor|lembur|insentif|tunjangan|narasumber/],
  ['Pemasukan', 'Jasa Edit Video', /edit video|jasa video|editing/],
  ['Pemasukan', 'Template Canva', /canva creator|template canva|penjualan template/],
  ['Pemasukan', 'Vektor Stok', /shutterstock|adobe stock|freepik|vector|vektor|microstock|payoneer/],
  ['Pemasukan', 'Jual Durian', /durian/],
];

const lower = (s) => String(s || '').toLowerCase();
function findCategory(ctx, nama) { return ctx.kategori.find((k) => lower(k.nama) === lower(nama)) || null; }

function guessCategory(hay, jenis, ctx) {
  for (const [tipe, nama, re] of CATEGORY_RULES) {
    if (tipe !== jenis) continue;
    if (re.test(hay)) { const k = findCategory(ctx, nama); if (k) return k; }
  }
  // Nama kategori yang disebut langsung, mis. "kesehatan 50rb".
  return ctx.kategori.find((k) => (!k.tipe || k.tipe === jenis) && k.nama.length > 3 && hay.includes(lower(k.nama))) || null;
}

function parseAmountToken(raw, unit) {
  let s = String(raw).replace(/\s/g, '');
  if (unit) {
    const v = parseFloat(s.replace(',', '.'));
    const mult = /^(jt|juta)$/i.test(unit) ? 1e6 : 1e3;
    return Number.isFinite(v) ? Math.round(v * mult) : null;
  }
  s = s.replace(/[.,]\d{1,2}$/, '');
  s = s.replace(/[.,]/g, '');
  const v = Number(s);
  return Number.isFinite(v) && v > 0 ? v : null;
}

function findAmount(text) {
  const found = [];
  const push = (m, value) => { if (value && value >= 100 && value < 5e10) found.push({ i: m.index, value }); };
  let m;
  const reRp = /(?:rp\.?|idr)\s*([0-9][0-9.,]*)/gi;
  while ((m = reRp.exec(text))) push(m, parseAmountToken(m[1]));
  const reUnit = /(?:^|[^\w.,])([0-9]+(?:[.,][0-9]+)?)\s?(rb|ribu|k|jt|juta)\b/gi;
  while ((m = reUnit.exec(text))) push(m, parseAmountToken(m[1], m[2].toLowerCase() === 'k' ? 'rb' : m[2]));
  if (!found.length) {
    const reBare = /(?:sebesar|nominal|jumlah|total|amount|senilai|bayar|transfer)\s*:?\s*([0-9]{1,3}(?:[.,][0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]{4,})/gi;
    while ((m = reBare.exec(text))) push(m, parseAmountToken(m[1]));
  }
  if (!found.length && text.length < 80) {
    const reNum = /(?:^|\s)([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{4,9})(?=\s|$)/g;
    while ((m = reNum.exec(text))) push(m, parseAmountToken(m[1]));
  }
  // Abaikan angka saldo/sisa saldo/limit: itu bukan nilai transaksi.
  const usable = found.filter((f) => !/(saldo|balance|limit)[^0-9]{0,18}$/i.test(text.slice(Math.max(0, f.i - 26), f.i)));
  const pool = usable.length ? usable : found;
  if (!pool.length) return null;
  const kw = /(sebesar|nominal|jumlah|total|amount|senilai|pembayaran|pembelian|transfer|bayar)/i;
  const near = pool.find((f) => kw.test(text.slice(Math.max(0, f.i - 30), f.i)));
  return (near || pool[0]).value;
}

const RE_IN = /(dana masuk|uang masuk|transfer masuk|telah menerima|kamu menerima|anda menerima|kamu dapat|diterima dari|terima uang|menerima (dana|uang|transfer|saldo)|\bkredit\b|\bcr\b|incoming|refund|pengembalian dana|cashback|\bgaji\b|\bhonor\b|pemasukan|dibayar oleh|pembayaran dari|transfer dari)/i;
const RE_OUT = /(\bdebit\b|\bdb\b|pembayaran|membayar|\bbayar\b|dibayar|pembelian|\bbeli\b|transfer ke|kirim uang|mengirim|tarik tunai|penarikan|\bqris\b|purchase|payment|belanja|pengeluaran|\bkeluar\b|terpotong|autodebet|auto debet|transaksi berhasil|\bmakan\b|\bjajan\b)/i;
const RE_SAVE = /(setor tabungan|nabung|menabung|ke tabungan|tabungan rencana|deposito)/i;
const RE_TOPUP = /(top ?up|isi saldo)/i;

function firstIndex(re, text) { const m = re.exec(text); return m ? m.index : -1; }

function cleanName(s) {
  return String(s || '')
    .replace(/\s+(pada|tanggal|tgl|sebesar|senilai|nominal|melalui|via|dengan|berhasil|telah|ref|no\.?|nomor|sejumlah|ke rekening|ke rek|ke akun|ke saldo|anda|kamu)\b.*$/i, '')
    .replace(new RegExp('\\s*(' + PROVIDERS.map((p) => p.re.source).join('|') + ')(\\s+mobile)?\\s*$', 'i'), '')
    .replace(/\b(rp\.?|idr)\s*[0-9.,]+/gi, '')
    .replace(/[|*#_>]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/[.,:;\-]+$/, '')
    .slice(0, 60);
}

function findMerchant(text) {
  const pats = [
    /(?:nama merchant|merchant|toko|penjual|outlet)\s*[:\-]\s*([^\n|]{2,60})/i,
    /(?:nama penerima|penerima|tujuan transfer|tujuan|kepada|beneficiary|recipient)\s*[:\-]\s*([^\n|]{2,60})/i,
    /(?:nama pengirim|pengirim|sender)\s*[:\-]\s*([^\n|]{2,60})/i,
    /(?:keterangan|berita|catatan|deskripsi|description|remark)\s*[:\-]\s*([^\n|]{2,60})/i,
    /\ba\.?\s?n\.?\s+([A-Z][A-Za-z.' ]{2,40})/,
    /\b(?:di|at)\s+([A-Z][A-Za-z0-9&'.\- ]{2,40})/,
    /\b(?:ke|to|kepada)\s+([A-Z][A-Za-z0-9&'.\- ]{2,40})/,
    /\b(?:dari|from)\s+([A-Z][A-Za-z0-9&'.\- ]{2,40})/,
  ];
  for (const re of pats) {
    const m = re.exec(text);
    if (m) { const n = cleanName(m[1]); if (n.length >= 2 && !/^(rp|idr|rekening|akun|saldo|anda|kamu)$/i.test(n)) return n; }
  }
  return '';
}

function pad2(n) { return String(n).padStart(2, '0'); }
function tzMinutes(tz) {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(String(tz || DEFAULT_TZ));
  if (!m) return 420;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}
function todayIn(tz) {
  const d = new Date(Date.now() + tzMinutes(tz) * 60000);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

const BULAN = { jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, jul: 7, juli: 7, agu: 8, agt: 8, ags: 8, agustus: 8, aug: 8, sep: 9, sept: 9, september: 9, okt: 10, oct: 10, oktober: 10, nov: 11, november: 11, des: 12, dec: 12, desember: 12 };

function findDate(text, tz) {
  let m = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:[ ,]+(?:pukul|jam)?\s*(\d{1,2})[:.](\d{2}))?/.exec(text);
  let y, mo, d, hh, mm;
  if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; hh = m[4]; mm = m[5]; }
  else {
    m = /\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})(?:[ ,]+(?:pukul|jam)?\s*(\d{1,2})[:.](\d{2}))?/.exec(text);
    if (m && BULAN[m[2].toLowerCase()]) { d = +m[1]; mo = BULAN[m[2].toLowerCase()]; y = +m[3]; hh = m[4]; mm = m[5]; }
  }
  if (!y) return null;
  if (y < 100) y += 2000;
  if (mo > 12 && d <= 12) [d, mo] = [mo, d];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2015 || y > 2100) return null;
  const date = `${y}-${pad2(mo)}-${pad2(d)}`;
  if (hh == null || +hh > 23 || +mm > 59) return date;
  const z = /^[+-]\d{2}:\d{2}$/.test(String(tz || '')) ? tz : DEFAULT_TZ;
  return `${date}T${pad2(hh)}:${mm}:00${z}`;
}

function pickWallet(ctx, prov) {
  if (!prov) return null;
  const named = ctx.dompet.find((w) => lower(w.nama).includes(lower(prov.key)));
  if (named) return named;
  const want = prov.type === 'bank' ? 'Rekening Bank' : prov.type === 'ewallet' ? 'E-Wallet' : 'Tunai';
  return ctx.dompet.find((w) => w.jenis_akun === want) || null;
}

/**
 * Membaca teks notifikasi / email / catatan cepat menjadi transaksi.
 * Contoh: "Transaksi QRIS di KOPI KENANGAN Rp 28.000 berhasil", "makan bakso 25rb gopay".
 */
function parseTransaction(text, ctx, opt = {}) {
  const raw = String(text || '').replace(/\r/g, '').trim().slice(0, 6000);
  const flat = raw.replace(/\s+/g, ' ');
  const hay = lower(flat);
  const res = { ok: false, alasan: '', jenis: '', jumlah: null, nama: '', kategori: null, dompet: null, ke_dompet: null, tanggal: null, perlu_cek: false, catatan: [] };
  if (!flat && opt.jumlah == null) { res.alasan = 'Teks kosong.'; return res; }
  if (/\b(otp|kode verifikasi|kode rahasia|one[- ]time password)\b/i.test(flat)) {
    res.alasan = 'Ini pesan kode OTP, bukan transaksi.'; return res;
  }
  if (/\b(promo|diskon|cashback hingga|voucher|dapatkan|penawaran|s\.d\.?|hingga)\b/i.test(flat) && !/(berhasil|telah|sukses|success|diterima|terima kasih atas pembayaran)/i.test(flat)) {
    res.alasan = 'Sepertinya pesan promo, bukan transaksi.'; return res;
  }
  const amount = opt.jumlah != null && opt.jumlah !== '' ? num(opt.jumlah) : findAmount(flat);
  if (!amount) { res.alasan = 'Nominal (Rp) tidak ditemukan.'; return res; }
  res.jumlah = amount;

  // Jenis transaksi.
  const providers = PROVIDERS.filter((p) => p.re.test(flat));
  const ew = providers.find((p) => p.type === 'ewallet');
  const bank = providers.find((p) => p.type === 'bank');
  const iIn = firstIndex(RE_IN, flat), iOut = firstIndex(RE_OUT, flat);
  if (['Pengeluaran', 'Pemasukan', 'Tabungan', 'Transfer'].includes(opt.jenis)) res.jenis = opt.jenis;
  else if (RE_SAVE.test(flat)) res.jenis = 'Tabungan';
  else if (RE_TOPUP.test(flat) && ew && bank && !/game|diamond|pulsa/i.test(flat)) res.jenis = 'Transfer';
  else if (iIn >= 0 && (iOut < 0 || iIn < iOut)) res.jenis = 'Pemasukan';
  else if (iOut >= 0) res.jenis = 'Pengeluaran';
  else if (flat.length <= 90) res.jenis = 'Pengeluaran';
  else { res.jenis = 'Pengeluaran'; res.perlu_cek = true; res.catatan.push('Jenis ditebak sebagai pengeluaran.'); }

  // Dompet.
  const hint = opt.dompet ? ctx.dompet.find((w) => w.id === opt.dompet || lower(w.nama) === lower(opt.dompet)) : null;
  if (hint) res.dompet = hint;
  else if (res.jenis === 'Transfer') { res.dompet = pickWallet(ctx, bank); res.ke_dompet = pickWallet(ctx, ew); }
  else res.dompet = pickWallet(ctx, ew || bank || providers[0]);
  if (!res.dompet) { res.perlu_cek = true; res.catatan.push('Dompet belum dikenali.'); }

  // Nama.
  let nama = opt.nama || findMerchant(raw);
  if (!nama && flat.length <= 90 && !/\n/.test(raw)) {
    nama = cleanName(flat
      .replace(/(?:rp\.?|idr)\s*[0-9][0-9.,]*/gi, '')
      .replace(/\b[0-9]+(?:[.,][0-9]+)?\s?(rb|ribu|k|jt|juta)\b/gi, '')
      .replace(/\b[0-9]{4,}\b/g, '')
      .replace(new RegExp(PROVIDERS.map((p) => p.re.source).join('|'), 'gi'), '')
      .replace(/\s+(pakai|pake|via|dari|lewat|ke|di)\s*$/i, ''));
  }
  if (res.jenis === 'Transfer' && ew && RE_TOPUP.test(flat)) nama = `Top up ${ew.key}`;
  else if (nama && !opt.nama && res.jenis === 'Pengeluaran' && /(transfer ke|kirim uang|ke rekening|debit .{0,40}\bke\b)/i.test(flat) && !/^transfer/i.test(nama)) nama = `Transfer ke ${nama}`;
  else if (nama && !opt.nama && res.jenis === 'Pemasukan' && /(dari|pengirim|from)/i.test(flat) && !/^(dari|terima)/i.test(nama) && flat.length > 90 === false && /\bdari\s+[A-Z]/.test(flat)) nama = `Dari ${nama}`;
  if (!nama) nama = res.jenis === 'Pemasukan' ? 'Uang masuk' : res.jenis === 'Transfer' ? 'Top up / transfer' : 'Pengeluaran';
  res.nama = nama.charAt(0).toUpperCase() + nama.slice(1);

  // Kategori.
  if (res.jenis === 'Pengeluaran' || res.jenis === 'Pemasukan') {
    const fromHistory = opt.riwayat && opt.riwayat.find((t) => lower(t.nama) === lower(res.nama) && t.kategori);
    res.kategori = fromHistory ? ctx.kategori.find((k) => k.id === fromHistory.kategori) || null : null;
    if (!res.kategori && opt.kategori) res.kategori = ctx.kategori.find((k) => k.id === opt.kategori || lower(k.nama) === lower(opt.kategori)) || null;
    if (!res.kategori) res.kategori = guessCategory(lower(res.nama) + ' ' + hay, res.jenis, ctx);
    if (!res.kategori) {
      res.kategori = findCategory(ctx, res.jenis === 'Pemasukan' ? 'Pemasukan Lain' : 'Lain-lain');
      res.perlu_cek = true; res.catatan.push('Kategori belum yakin.');
    }
  } else if (res.jenis === 'Transfer') { res.perlu_cek = true; res.catatan.push('Top up/transfer: pastikan dompet asal & tujuan benar.'); }
  else if (res.jenis === 'Tabungan') { res.perlu_cek = true; res.catatan.push('Pilih pos tabungannya.'); }

  res.tanggal = opt.tanggal || findDate(flat, opt.tz) || todayIn(opt.tz);
  res.ok = true;
  return res;
}

async function sha(text) {
  const h = await crypto.subtle.digest('SHA-256', te.encode(text));
  return [...new Uint8Array(h)].slice(0, 10).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const SUMBER = ['iPhone', 'Gmail', 'Claude Duet', 'Website', 'Manual'];

async function ingestOne(env, ctx, item, defaults) {
  const text = clip(item.text || item.teks || '', 6000);
  const s = item.sumber || item.source || defaults.sumber;
  const sumber = SUMBER.includes(s) ? s : 'iPhone';
  const ref = clip(item.ref || `${sumber}:${await sha(lower(text).replace(/\s+/g, ' ') + '|' + (item.tanggal || item.date || todayIn(item.tz)))}`, 200);

  const dup = await queryNotion(env, 'trx', { filter: { property: 'Ref', rich_text: { equals: ref } }, pages: 1, size: 1 });
  if (dup.rows.length) return { status: 'dobel', pesan: '↩️ Sudah pernah dicatat sebelumnya.', ref };

  const merchant = item.nama || findMerchant(text);
  let riwayat = [];
  if (merchant) {
    try { riwayat = (await queryNotion(env, 'trx', { filter: { property: 'Nama', title: { equals: merchant } }, pages: 1, size: 5 })).rows; } catch (e) { riwayat = []; }
  }
  const p = parseTransaction(text, ctx, {
    tz: item.tz, riwayat, jumlah: item.jumlah, jenis: item.jenis, nama: item.nama, dompet: item.dompet, kategori: item.kategori,
    tanggal: item.tanggal || (item.date ? String(item.date) : null),
  });
  if (!p.ok) return { status: 'lewati', pesan: '⏭️ ' + p.alasan, ref };

  const row = await createRow(env, 'trx', {
    nama: p.nama, jumlah: p.jumlah, jenis: p.jenis, tanggal: p.tanggal,
    kategori: p.kategori && p.kategori.id, dompet: p.dompet && p.dompet.id, ke_dompet: p.ke_dompet && p.ke_dompet.id,
    sumber, ref, teks: text, perlu_cek: p.perlu_cek,
  });
  const rp = 'Rp' + Math.round(p.jumlah).toLocaleString('id-ID');
  const label = [p.nama, p.jenis, rp, p.kategori && p.kategori.nama, p.dompet && p.dompet.nama].filter(Boolean).join(' · ');
  return { status: 'tercatat', perlu_cek: p.perlu_cek, pesan: (p.perlu_cek ? '⚠️ Tercatat, cek lagi: ' : '✅ Tercatat: ') + label, id: row.id, ref };
}

async function apiIngest(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Gunakan POST.' }, 405);
  if (!env.NOTION_TOKEN) return json({ ok: false, error: 'Server belum siap.' }, 503);
  const url = new URL(request.url);
  let body = null;
  const ctype = request.headers.get('Content-Type') || '';
  if (/json/i.test(ctype)) body = await request.json().catch(() => null);
  else if (/form/i.test(ctype)) { const f = await request.formData().catch(() => null); body = f ? Object.fromEntries(f) : null; }
  else { const t = await request.text().catch(() => ''); body = { text: t }; }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'Isi permintaan tidak terbaca.' }, 400);

  const given = String((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '') || request.headers.get('X-LifeOS-Key') || body.key || '').trim();
  if (!given || !sameBytes(given, await ingestKey(env))) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ ok: false, pesan: '❌ Kunci otomatisasi salah.', error: 'Kunci otomatisasi salah.' }, 401);
  }

  const items = Array.isArray(body.items) ? body.items.slice(0, 25) : [body];
  try {
    const ctx = await ingestContext(env);
    const hasil = [];
    for (const it of items) {
      try { hasil.push(await ingestOne(env, ctx, it || {}, { sumber: body.sumber || body.source })); }
      catch (e) { hasil.push({ status: 'gagal', pesan: '❌ ' + String((e && e.message) || e) }); }
    }
    if (hasil.some((h) => h.status === 'tercatat')) await dropCache();
    const n = (s) => hasil.filter((h) => h.status === s).length;
    const pesan = hasil.length === 1 ? hasil[0].pesan : `${n('tercatat')} tercatat, ${n('dobel')} sudah ada, ${n('lewati')} dilewati, ${n('gagal')} gagal`;
    return json({ ok: !n('gagal'), pesan, hasil });
  } catch (e) {
    return json({ ok: false, pesan: '❌ ' + String((e && e.message) || e), error: String((e && e.message) || e) }, 502);
  }
}

/* ---------- Sistem: perangkat notifikasi, agenda Google, kunci (database "Sistem Life OS") ---------- */

const SYS_DS = '436c7cef-c495-81bf-a1de-000b703ad6c1';
const SYS_CHUNK = 1900;
const SYS_MAX = 24; // Notion hanya mengembalikan 25 potongan teks pertama per properti
const SYS_LIMIT = SYS_CHUNK * SYS_MAX;

function chunkText(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    let j = Math.min(s.length, i + SYS_CHUNK);
    if (j < s.length) { const c = s.charCodeAt(j - 1); if (c >= 0xd800 && c <= 0xdbff) j--; }
    out.push(s.slice(i, j)); i = j;
  }
  if (out.length > SYS_MAX) throw new Error('Data sistem terlalu besar.');
  return out;
}

function sysRow(page) {
  const P = page.properties || {};
  let data = {};
  try { data = JSON.parse(pv(P['Data']) || '{}') || {}; } catch (e) { data = {}; }
  return { id: pid(page), nama: pv(P['Nama']) || '', jenis: pv(P['Jenis']) || '', aktif: pv(P['Aktif']) === true, data, dibuat: page.created_time || '', diubah: page.last_edited_time || '' };
}

async function sysList(env) {
  const json = await notion(env, 'POST', `data_sources/${SYS_DS}/query`, { page_size: 100, sorts: [{ timestamp: 'created_time', direction: 'ascending' }] });
  return (json.results || []).filter((p) => p.object === 'page' && !p.in_trash).map(sysRow);
}

async function sysSave(env, id, row) {
  const props = {};
  if (row.nama != null) props['Nama'] = toProp('title', row.nama);
  if (row.jenis != null) props['Jenis'] = toProp('select', row.jenis);
  if (row.data != null) props['Data'] = { rich_text: chunkText(JSON.stringify(row.data)).map((c) => ({ type: 'text', text: { content: c } })) };
  if (row.aktif != null) props['Aktif'] = toProp('checkbox', row.aktif);
  const page = id
    ? await notion(env, 'PATCH', `pages/${notionId(id)}`, { properties: props })
    : await notion(env, 'POST', 'pages', { parent: { type: 'data_source_id', data_source_id: SYS_DS }, properties: props });
  return sysRow(page);
}

const sysDrop = (env, id) => notion(env, 'PATCH', `pages/${notionId(id)}`, { in_trash: true });

/* ---------- Web Push (RFC 8030/8291/8292), tanpa layanan berbayar ---------- */

const b64d = (s) => {
  const t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const cat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

// Hanya layanan push resmi peramban, supaya server tidak bisa disuruh menghubungi alamat lain.
const PUSH_HOST = /^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/i;
function pushUrlOk(u) {
  try { const x = new URL(u); return x.protocol === 'https:' && !x.port && !x.username && !x.password && PUSH_HOST.test(x.hostname); }
  catch (e) { return false; }
}
function cleanSub(sub) {
  if (!sub || typeof sub !== 'object' || !sub.keys) return null;
  const endpoint = String(sub.endpoint || '');
  const p256dh = String(sub.keys.p256dh || ''), auth = String(sub.keys.auth || '');
  if (endpoint.length > 1000 || !pushUrlOk(endpoint)) return null;
  try { if (b64d(p256dh).length !== 65 || b64d(auth).length !== 16) return null; } catch (e) { return null; }
  return { endpoint, keys: { p256dh, auth } };
}

let VAPID = null;
async function vapid(env, rows) {
  if (VAPID) return VAPID;
  rows = rows || await sysList(env);
  let data = (rows.find((r) => r.jenis === 'Kunci' && r.nama === 'vapid' && r.data && r.data.d) || {}).data;
  if (!data) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
    data = { d: jwk.d, x: jwk.x, y: jwk.y };
    await sysSave(env, null, { nama: 'vapid', jenis: 'Kunci', data, aktif: true });
  }
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: data.d, x: data.x, y: data.y, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  VAPID = { key, pub: b64url(cat(new Uint8Array([4]), b64d(data.x), b64d(data.y))) };
  return VAPID;
}

async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}

async function encryptPush(sub, text) {
  const ua = b64d(sub.keys.p256dh), auth = b64d(sub.keys.auth);
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(auth, secret, cat(te.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, cat(te.encode(text), new Uint8Array([2]))));
  const head = new Uint8Array(21);
  head.set(salt); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
  return cat(head, asPub, ct);
}

async function vapidHeader(v, endpoint, origin) {
  const enc = (o) => b64url(te.encode(JSON.stringify(o)));
  const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: origin })}`;
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, te.encode(unsigned));
  return `vapid t=${unsigned}.${b64url(sig)}, k=${v.pub}`;
}

async function sendPush(v, sub, msg, origin) {
  if (!pushUrlOk(sub.endpoint)) return { ok: false, gone: true, status: 0 };
  const body = await encryptPush(sub, JSON.stringify({ title: clip(msg.title, 120), body: clip(msg.body, 400), url: clip(msg.url || '/', 200), tag: clip(msg.k || '', 120) }));
  const res = await fetch(sub.endpoint, {
    method: 'POST', body,
    headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(msg.ttl || 21600), Urgency: msg.urgent ? 'high' : 'normal', Authorization: await vapidHeader(v, sub.endpoint, origin) },
  });
  return { ok: res.ok, gone: res.status === 404 || res.status === 410, status: res.status };
}

/* ---------- Preferensi & pengingat ---------- */

const NOTIF_TYPES = ['pagi', 'acara', 'tugas', 'tagihan', 'malam', 'mingguan'];
const PREF_PUSH = { pagi: '06:30', malam: '20:30', lead: 15, on: { pagi: true, acara: true, tugas: true, tagihan: true, malam: true, mingguan: true } };
const PREF_EMAIL = { pagi: '06:30', malam: '20:30', lead: 15, on: { pagi: true, acara: false, tugas: false, tagihan: true, malam: false, mingguan: true } };

function cleanPrefs(p, base) {
  p = p && typeof p === 'object' ? p : {};
  const hm = (v, d) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : d);
  const on = {};
  for (const t of NOTIF_TYPES) on[t] = p.on && typeof p.on[t] === 'boolean' ? p.on[t] : base.on[t];
  return { pagi: hm(p.pagi, base.pagi), malam: hm(p.malam, base.malam), lead: [5, 10, 15, 30, 60].includes(Number(p.lead)) ? Number(p.lead) : base.lead, on };
}

const TZ_MIN = tzMinutes(DEFAULT_TZ);
const ymdOf = (ms) => { const d = new Date(ms + TZ_MIN * 60000); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; };
const hmOf = (ms) => { const d = new Date(ms + TZ_MIN * 60000); return `${pad2(d.getUTCHours())}.${pad2(d.getUTCMinutes())}`; };
const addDay = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const minOf = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + m; };
const rupiah = (n) => 'Rp' + String(Math.round(Math.abs(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const sisaOf = (u) => Math.max(0, (Number(u.jumlah) || 0) - (Number(u.terbayar) || 0));
// Tanggal & jam tugas selalu dibaca dalam WIB, apa pun zona waktu yang dikirim Notion.
function wib(s) {
  if (!s) return { d: null, jam: null };
  if (!/T\d{2}:\d{2}/.test(s)) return { d: String(s).slice(0, 10), jam: null };
  const t = Date.parse(s);
  if (!Number.isFinite(t)) return { d: String(s).slice(0, 10), jam: null };
  return { d: ymdOf(t), jam: hmOf(t).replace('.', ':') };
}
const evStart = (e) => (e.a ? Date.parse(`${e.s.slice(0, 10)}T00:00:00${DEFAULT_TZ}`) : Date.parse(e.s));

function reminders(D, events, prefs, nowMs) {
  const today = ymdOf(nowMs), tmr = addDay(today, 1);
  const L = new Date(nowMs + TZ_MIN * 60000);
  const min = L.getUTCHours() * 60 + L.getUTCMinutes(), dow = L.getUTCDay();
  const pm = minOf(prefs.pagi), mm = minOf(prefs.malam), lead = prefs.lead;
  const out = [];
  const open = D.tugas.filter((t) => t.status !== 'Selesai');
  const dueNow = open.filter((t) => t.tenggat && t.tenggat <= today);

  if (min >= pm && min < pm + 240) {
    const evToday = events.filter((e) => ymdOf(evStart(e)) === today || (e.a && e.s.slice(0, 10) <= today && (e.e || e.s).slice(0, 10) > today));
    const timed = evToday.filter((e) => !e.a).sort((a, b) => evStart(a) - evStart(b));
    const late = dueNow.filter((t) => t.tenggat < today).length;
    const bills = D.tagihan.filter((b) => b.aktif && b.jatuh_tempo && b.jatuh_tempo <= tmr);
    const parts = [];
    if (evToday.length) parts.push(`📅 ${evToday.length} acara${timed[0] ? `, pertama ${hmOf(evStart(timed[0]))} ${clip(timed[0].t, 50)}` : ''}`);
    if (dueNow.length) parts.push(`✅ ${dueNow.length} tugas${late ? ` (${late} terlambat)` : ''}`);
    if (bills.length) parts.push(`🧾 ${bills.length} tagihan jatuh tempo ≤ besok`);
    out.push({ k: `pagi:${today}`, type: 'pagi', title: '☀️ Selamat pagi. Rencana hari ini', body: parts.join(' · ') || 'Hari ini longgar. Pilih 3 prioritas di Agenda.', url: '/#/hariini/rencana' });
    for (const b of D.tagihan) {
      if (b.aktif && !b.autodebet && b.jatuh_tempo && b.jatuh_tempo >= today && b.jatuh_tempo <= tmr) out.push({ k: `tagihan:${b.id}:${b.jatuh_tempo}`, type: 'tagihan', title: `🧾 ${clip(b.nama, 60)}${b.jumlah ? ' ' + rupiah(b.jumlah) : ''}`, body: `Jatuh tempo ${b.jatuh_tempo === today ? 'hari ini' : 'besok'}. Tandai lunas di Life OS setelah dibayar.`, url: '/#/finansial/langganan' });
      if (b.aktif && b.trial && b.trial >= today && b.trial <= addDay(today, 2)) out.push({ k: `trial:${b.id}:${b.trial}`, type: 'tagihan', title: `⏳ Uji coba ${clip(b.nama, 60)} segera berakhir`, body: `Berakhir ${b.trial === today ? 'hari ini' : b.trial === tmr ? 'besok' : 'lusa'}. Batalkan dulu bila tidak dipakai${b.jumlah ? `, supaya tidak tertagih ${rupiah(b.jumlah)}` : ''}.`, url: '/#/finansial/langganan' });
    }
    for (const u of D.utang) {
      if (!u.lunas && u.jatuh_tempo && u.jatuh_tempo >= addDay(today, -3) && u.jatuh_tempo <= tmr) out.push({ k: `utang:${u.id}:${u.jatuh_tempo}`, type: 'tagihan', title: u.arah === 'Utang' ? `🤝 Bayar ${clip(u.nama, 40)} ${rupiah(sisaOf(u))}` : `🤝 Tagih ${clip(u.nama, 40)} ${rupiah(sisaOf(u))}`, body: u.jatuh_tempo < today ? 'Sudah lewat janji.' : `Janjinya ${u.jatuh_tempo === today ? 'hari ini' : 'besok'}.`, url: '/#/finansial/utang' });
    }
  }

  for (const e of events) {
    if (e.a) continue;
    const st = evStart(e), diff = (st - nowMs) / 60000;
    if (diff > -3 && diff <= lead) out.push({ k: `acara:${e.id}:${e.s}`, type: 'acara', urgent: true, ttl: 1800, title: `📅 ${hmOf(st)} · ${clip(e.t, 80)}`, body: `${diff < 1 ? 'Mulai sekarang' : `${Math.round(diff)} menit lagi`}${e.l ? ' · ' + clip(e.l, 80) : ''}`, url: '/#/hariini/kalender' });
  }
  for (const t of open) {
    if (t.tenggat !== today || !t.jam) continue;
    const st = Date.parse(`${today}T${t.jam}:00${DEFAULT_TZ}`), diff = (st - nowMs) / 60000;
    if (diff > -3 && diff <= lead) out.push({ k: `tugas:${t.id}:${today}T${t.jam}`, type: 'tugas', urgent: true, ttl: 1800, title: `⏰ ${clip(t.nama, 90)}`, body: `Jam ${t.jam}${t.prioritas === 'Tinggi' ? ' · prioritas tinggi' : ''}`, url: '/#/hariini/rencana' });
  }
  if (min >= mm && min < mm + 180) {
    const noTrx = !D.trx.some((x) => x.tanggal === today);
    const left = open.filter((t) => t.tenggat === today).length;
    if (noTrx || left) out.push({ k: `malam:${today}`, type: 'malam', title: '🌙 Tutup hari', body: [noTrx ? 'Belum ada catatan uang hari ini.' : '', left ? `${left} tugas hari ini belum selesai.` : ''].filter(Boolean).join(' '), url: noTrx ? '/?catat=Pengeluaran#/beranda' : '/#/hariini/tutup' });
  }
  if (dow === 0 && min >= 19 * 60 && min < 23 * 60) out.push({ k: `mingguan:${today}`, type: 'mingguan', title: '🗓️ Waktunya review mingguan', body: 'Lihat yang selesai, uang minggu ini, dan 3 prioritas minggu depan.', url: '/#/asisten/review' });
  return out;
}

// Item Life OS yang dicerminkan ke kalender Google "Life OS" oleh Apps Script.
function mirrorItems(D, today, origin) {
  const from = addDay(today, -7), to = addDay(today, 60);
  const inW = (d) => d && d >= from && d <= to;
  const out = [];
  const add = (id, t, d, jam, hash) => out.push({ id, t: clip(t, 200), d, jam: jam || null, ket: `Dari Life OS · ${origin}/${hash}` });
  for (const t of D.tugas) if (t.status !== 'Selesai' && inW(t.tenggat)) add(`tugas:${t.id}`, `✅ ${t.nama}`, t.tenggat, t.jam, '#/pekerjaan/todo');
  for (const b of D.tagihan) {
    if (b.aktif && inW(b.jatuh_tempo)) add(`tagihan:${b.id}`, `🧾 ${b.nama}${b.jumlah ? ' ' + rupiah(b.jumlah) : ''}`, b.jatuh_tempo, null, '#/finansial/langganan');
    if (b.aktif && inW(b.trial)) add(`trial:${b.id}`, `⏳ Uji coba ${b.nama} berakhir`, b.trial, null, '#/finansial/langganan');
  }
  for (const u of D.utang) if (!u.lunas && inW(u.jatuh_tempo)) add(`utang:${u.id}`, `🤝 ${u.arah === 'Utang' ? 'Bayar' : 'Tagih'} ${u.nama} ${rupiah(sisaOf(u))}`, u.jatuh_tempo, null, '#/finansial/utang');
  for (const k of D.konten) if (k.status !== 'Tayang' && inW(k.tayang)) add(`konten:${k.id}`, `🎬 ${k.nama}`, k.tayang, null, '#/pekerjaan/konten');
  for (const p of D.proyek) if (p.status !== 'Selesai' && inW(p.tenggat)) add(`proyek:${p.id}`, `⚑ ${p.nama}`, p.tenggat, null, '#/pekerjaan/proyek');
  return out.slice(0, 300);
}

// Agenda Google dari Apps Script, dipadatkan supaya muat di satu baris Notion.
function cleanEvents(list, cals, today) {
  const from = addDay(today, -7), to = addDay(today, 62);
  const ev = [];
  for (const e of Array.isArray(list) ? list.slice(0, 1500) : []) {
    if (!e || typeof e !== 'object') continue;
    const s = String(e.s || ''), en = String(e.e || s);
    if (!Number.isFinite(Date.parse(s.length === 10 ? s + 'T00:00:00Z' : s))) continue;
    const a = !!e.a || s.length === 10;
    const day0 = a ? s.slice(0, 10) : ymdOf(Date.parse(s));
    if (day0 > to || (a ? en.slice(0, 10) : ymdOf(Date.parse(en) || Date.parse(s))) < from) continue;
    ev.push({ id: clip(e.id, 120), t: clip(e.t || '(tanpa judul)', 140), s: clip(s, 40), e: clip(en, 40), a, c: Math.max(0, Math.min(29, Number(e.c) || 0)), l: clip(e.l || '', 80) });
  }
  const names = (Array.isArray(cals) ? cals : []).slice(0, 30).map((c) => clip(c, 60));
  // Bila terlalu banyak, simpan yang paling dekat dengan hari ini.
  const now = Date.now();
  ev.sort((x, y) => Math.abs(evStart(x) - now) - Math.abs(evStart(y) - now));
  let size = JSON.stringify(names).length + 40;
  const keep = [];
  for (const e of ev) { size += JSON.stringify(e).length + 1; if (size > SYS_LIMIT - 600) break; keep.push(e); }
  keep.sort((x, y) => evStart(x) - evStart(y));
  const out = { cals: names, ev: keep };
  return out;
}

async function tickData(env, today) {
  const yest = addDay(today, -1);
  const q = async (id, extra) => { try { return (await queryNotion(env, id, extra)).rows; } catch (e) { return []; } };
  const [tugas, tagihan, utang, trx, konten, proyek] = await Promise.all([
    q('tugas', { filter: { property: 'Status', status: { does_not_equal: 'Selesai' } } }),
    q('tagihan', { filter: { property: 'Aktif', checkbox: { equals: true } } }),
    q('utang', { filter: { property: 'Lunas', checkbox: { equals: false } } }),
    q('trx', { pages: 1, size: 100, filter: { property: 'Tanggal', date: { on_or_after: yest } } }),
    q('konten', { pages: 1 }),
    q('proyek'),
  ]);
  return { tugas, tagihan, utang, trx, konten, proyek };
}

function pruneSent(sent, nowMs) {
  const out = {};
  for (const [k, t] of Object.entries(sent || {})) if (nowMs - Number(t) * 60000 < 4 * 86400000) out[k] = t;
  return out;
}

async function apiTick(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Gunakan POST.' }, 405);
  if (!env.NOTION_TOKEN) return json({ ok: false, error: 'Server belum siap.' }, 503);
  const given = String((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')).trim();
  if (!given || !sameBytes(given, await ingestKey(env))) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ ok: false, error: 'Kunci otomatisasi salah.' }, 401);
  }
  const body = await request.json().catch(() => ({})) || {};
  const origin = new URL(request.url).origin;
  const nowMs = Date.now(), nowMin = Math.floor(nowMs / 60000), today = ymdOf(nowMs);
  try {
    const rows = await sysList(env);
    // 1) Agenda Google
    let gRow = rows.find((r) => r.jenis === 'Agenda Google');
    let gData = gRow ? gRow.data : { cals: [], ev: [] };
    if (Array.isArray(body.events)) {
      const fresh = cleanEvents(body.events, body.cals, today);
      const h = await sha(JSON.stringify(fresh));
      if (!gRow || gRow.data.h !== h) {
        gData = { ...fresh, h };
        gRow = await sysSave(env, gRow && gRow.id, { nama: 'Google Calendar', jenis: 'Agenda Google', data: gData, aktif: true });
      }
    }
    // 2) Pengingat untuk tiap perangkat (dan email bila diminta)
    const D = await tickData(env, today);
    let devices = rows.filter((r) => r.jenis === 'Perangkat' && r.aktif && r.data && r.data.endpoint);
    if (body.email === true && !devices.some((d) => d.data.endpoint === 'email')) {
      devices.push(await sysSave(env, null, { nama: 'Email (Gmail)', jenis: 'Perangkat', aktif: true, data: { endpoint: 'email', label: 'Email (Gmail)', prefs: PREF_EMAIL, sent: {} } }));
    }
    const email = [];
    let sent = 0, failed = 0;
    let v = null;
    for (const d of devices) {
      const isMail = d.data.endpoint === 'email';
      if (isMail && body.email !== true) continue;
      const prefs = cleanPrefs(d.data.prefs, isMail ? PREF_EMAIL : PREF_PUSH);
      const log = pruneSent(d.data.sent, nowMs);
      const due = reminders(D, gData.ev || [], prefs, nowMs).filter((n) => prefs.on[n.type] && !log[n.k]).slice(0, 5);
      let changed = Object.keys(log).length !== Object.keys(d.data.sent || {}).length, gone = false, err = null;
      for (const n of due) {
        if (isMail) { email.push({ title: n.title, body: n.body, url: origin + n.url }); log[n.k] = nowMin; changed = true; continue; }
        try {
          v = v || await vapid(env, rows);
          const r = await sendPush(v, d.data, n, origin);
          if (r.ok) { log[n.k] = nowMin; sent++; changed = true; }
          else if (r.gone || r.status === 401 || r.status === 403) { gone = true; err = `Ditolak layanan push (${r.status})`; break; }
          else { failed++; err = `Layanan push menjawab ${r.status}`; }
        } catch (e) { failed++; err = String((e && e.message) || e); }
      }
      if (changed || gone || err !== (d.data.err || null)) {
        await sysSave(env, d.id, { aktif: !gone, data: { ...d.data, prefs, sent: log, err } });
      }
    }
    // 3) Status jembatan
    const stRow = rows.find((r) => r.jenis === 'Status' && r.nama === 'Jembatan Google');
    const status = { last: new Date(nowMs).toISOString(), versi: clip(body.versi || '', 20), kalender: Array.isArray(body.events), email: body.email === true, nEv: (gData.ev || []).length, sent };
    await sysSave(env, stRow && stRow.id, { nama: 'Jembatan Google', jenis: 'Status', data: status, aktif: true });
    return json({ ok: true, pesan: `${sent} notifikasi terkirim${failed ? `, ${failed} gagal` : ''}${email.length ? `, ${email.length} email` : ''}.`, terkirim: sent, email, mirror: body.mirror === false ? [] : mirrorItems(D, today, origin) });
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) }, 502);
  }
}

/* ---------- API notifikasi & agenda untuk halaman (butuh login) ---------- */

function sameSite(request) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: 'Asal permintaan ditolak.' }, 403);
  if (request.headers.get('X-LifeOS') !== '1') return json({ ok: false, error: 'Permintaan tidak dikenal.' }, 400);
  return null;
}

const deviceView = (d, me) => ({ id: d.id, label: d.data.label || d.nama, email: d.data.endpoint === 'email', aktif: d.aktif, me: !!me && d.data.endpoint === me, prefs: cleanPrefs(d.data.prefs, d.data.endpoint === 'email' ? PREF_EMAIL : PREF_PUSH), err: d.data.err || null, diubah: d.diubah });

async function apiPush(request, env, path) {
  const bad = sameSite(request); if (bad) return bad;
  const origin = new URL(request.url).origin;
  try {
    if (path === '/api/agenda' && request.method === 'GET') {
      const rows = await sysList(env);
      const g = rows.find((r) => r.jenis === 'Agenda Google');
      const st = rows.find((r) => r.jenis === 'Status' && r.nama === 'Jembatan Google');
      return json({ ok: true, cals: g ? g.data.cals || [] : [], ev: g ? g.data.ev || [] : [], diubah: g ? g.diubah : null, jembatan: st ? st.data : null });
    }
    if (request.method !== 'POST') return json({ ok: false, error: 'Metode tidak didukung.' }, 405);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'Isi permintaan harus JSON.' }, 400);
    const rows = await sysList(env);
    const devs = rows.filter((r) => r.jenis === 'Perangkat');
    const me = typeof body.endpoint === 'string' ? body.endpoint : null;
    const mine = (id) => devs.find((d) => d.id === String(id || '').replace(/-/g, ''));

    if (path === '/api/push/status') {
      const st = rows.find((r) => r.jenis === 'Status' && r.nama === 'Jembatan Google');
      const v = await vapid(env, rows);
      return json({ ok: true, pub: v.pub, perangkat: devs.map((d) => deviceView(d, me)), jembatan: st ? st.data : null });
    }
    if (path === '/api/push/daftar') {
      const sub = cleanSub(body.sub);
      if (!sub) return json({ ok: false, error: 'Langganan notifikasi tidak valid.' }, 400);
      const old = devs.find((d) => d.data.endpoint === sub.endpoint);
      const label = clip(String(body.label || 'Perangkat').replace(/[\u0000-\u001f]/g, ''), 60);
      const prefs = cleanPrefs(old ? old.data.prefs : body.prefs, PREF_PUSH);
      const row = await sysSave(env, old && old.id, { nama: label, jenis: 'Perangkat', aktif: true, data: { ...sub, label, prefs, sent: old ? old.data.sent || {} : {}, err: null } });
      return json({ ok: true, perangkat: deviceView(row, sub.endpoint) });
    }
    if (path === '/api/push/pengaturan') {
      const d = mine(body.id); if (!d) return json({ ok: false, error: 'Perangkat tidak ditemukan.' }, 404);
      const prefs = cleanPrefs(body.prefs, d.data.endpoint === 'email' ? PREF_EMAIL : PREF_PUSH);
      const row = await sysSave(env, d.id, { data: { ...d.data, prefs } });
      return json({ ok: true, perangkat: deviceView(row, me) });
    }
    if (path === '/api/push/hapus') {
      const d = mine(body.id); if (!d) return json({ ok: false, error: 'Perangkat tidak ditemukan.' }, 404);
      await sysDrop(env, d.id);
      return json({ ok: true });
    }
    if (path === '/api/push/tes') {
      const d = mine(body.id); if (!d || d.data.endpoint === 'email') return json({ ok: false, error: 'Perangkat tidak ditemukan.' }, 404);
      const r = await sendPush(await vapid(env, rows), d.data, { k: 'tes', title: '🔔 Notifikasi Life OS aktif', body: 'Begini tampilannya. Pengingat berikutnya datang otomatis.', url: '/#/pengaturan/notifikasi', urgent: true }, origin);
      if (!r.ok) {
        if (r.gone || r.status === 401 || r.status === 403) await sysSave(env, d.id, { aktif: false, data: { ...d.data, err: `Ditolak layanan push (${r.status})` } });
        return json({ ok: false, error: `Layanan push menolak (${r.status}). Matikan lalu aktifkan lagi notifikasi di perangkat ini.` }, 502);
      }
      return json({ ok: true });
    }
    return json({ ok: false, error: 'Tidak dikenal.' }, 404);
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) }, e && e.status === 404 ? 503 : 502);
  }
}

/* ---------- Login ---------- */

const te = new TextEncoder();
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function key(env) {
  return crypto.subtle.importKey('raw', te.encode(`life-os|v1|${env.SITE_PASSWORD}|${env.NOTION_TOKEN || ''}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function sign(env, text) { return b64url(await crypto.subtle.sign('HMAC', await key(env), te.encode(text))); }

function sameBytes(a, b) {
  const x = te.encode(a), y = te.encode(b);
  if (x.length !== y.length) return false;
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(x, y);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}

async function validSession(request, env) {
  const c = request.headers.get('Cookie') || '';
  const m = c.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split('.');
  if (!exp || !sig || !(Number(exp) > Date.now())) return false;
  return sameBytes(sig, await sign(env, `session:${exp}`));
}

async function passwordOk(env, given) {
  return sameBytes(await sign(env, `pw:${given}`), await sign(env, `pw:${env.SITE_PASSWORD}`));
}

// Rem tebak-tebakan password: setelah 5 kali salah dari IP yang sama, IP itu ditahan 15 menit.
const FAILS = new Map();
const FAIL_MAX = 5, FAIL_WIN = 15 * 60000;
function failState(ip, now) {
  const f = FAILS.get(ip);
  if (!f || now - f.t > FAIL_WIN) return { n: 0, t: now };
  return f;
}
function noteFail(ip, now) {
  if (FAILS.size > 5000) FAILS.clear();
  const f = failState(ip, now); FAILS.set(ip, { n: f.n + 1, t: f.n ? f.t : now });
}

async function handleLogin(request, env) {
  if (request.method === 'POST') {
    const ip = request.headers.get('CF-Connecting-IP') || 'lokal';
    const now = Date.now();
    if (failState(ip, now).n >= FAIL_MAX) {
      await new Promise((r) => setTimeout(r, 1200));
      return html(loginPage('Terlalu banyak percobaan salah. Tunggu 15 menit lalu coba lagi.'), 429);
    }
    const len = Number(request.headers.get('Content-Length') || 0);
    const form = len > 4096 ? null : await request.formData().catch(() => null);
    const given = form ? String(form.get('password') || '').slice(0, 256) : '';
    if (given && await passwordOk(env, given)) {
      FAILS.delete(ip);
      const exp = Date.now() + SESSION_DAYS * 86400000;
      const value = `${exp}.${await sign(env, `session:${exp}`)}`;
      return withSecurity(new Response(null, {
        status: 303,
        headers: { Location: '/', 'Set-Cookie': `${COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` },
      }));
    }
    noteFail(ip, now);
    await new Promise((r) => setTimeout(r, 1200));
    return html(loginPage('Password salah. Coba lagi.'), 401);
  }
  if (await validSession(request, env)) return withSecurity(Response.redirect(new URL('/', request.url).toString(), 303));
  return html(loginPage(''));
}

function logout(request) {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'none') return withSecurity(Response.redirect(new URL('/', request.url).toString(), 303));
  return withSecurity(new Response(null, {
    status: 303,
    headers: { Location: '/login', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` },
  }));
}

/* ---------- Jawaban ---------- */

function withSecurity(res) {
  const r = new Response(res.body, res);
  r.headers.set('Cache-Control', 'no-store');
  r.headers.set('X-Frame-Options', 'DENY');
  r.headers.set('X-Content-Type-Options', 'nosniff');
  r.headers.set('Referrer-Policy', 'no-referrer');
  r.headers.set('X-Robots-Tag', 'noindex, nofollow');
  r.headers.set('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)');
  r.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  if ((r.headers.get('Content-Type') || '').includes('text/html')) r.headers.set('Content-Security-Policy', CSP);
  r.headers.delete('Access-Control-Allow-Origin');
  return r;
}
// Hanya skrip milik situs sendiri (plus satu skrip tema inline yang di-hash). Mencegah skrip asing berjalan
// walau ada teks berbahaya yang lolos dari Notion/Google.
const CSP = [
  "default-src 'self'", "script-src 'self' 'sha256-ICWGkYKqtD2plg+ZP5rIvMWMYcQW4586cj71+AwQojM='",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:", "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');
function json(data, status = 200, raw = false) {
  return withSecurity(new Response(raw ? data : JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
}
function html(body, status = 200) {
  return withSecurity(new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function shell(title, inner) {
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#14112b"><title>${esc(title)}</title>
<link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Life OS">
<style>
:root{color-scheme:light dark;--bg:#f5f4fa;--card:#fff;--fg:#17152b;--mut:#6c6888;--line:#e4e1f0;--acc:#6d5efc}
@media (prefers-color-scheme:dark){:root{--bg:#0d0c16;--card:#171526;--fg:#eeedf7;--mut:#a3a0bd;--line:#2c2a42}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);
font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px}
.box{width:100%;max-width:380px;background:var(--card);border:1px solid var(--line);border-radius:24px;padding:32px 28px;box-shadow:0 24px 60px -30px rgba(36,29,92,.5)}
.logo{width:48px;height:48px;border-radius:15px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:19px;
background:radial-gradient(120% 90% at 85% 0%,#7b6cff 0%,transparent 60%),linear-gradient(160deg,#2a2170,#14112b);margin-bottom:18px}
h1{margin:0 0 6px;font-size:24px;letter-spacing:-.02em}p{margin:0 0 20px;color:var(--mut);font-size:14px;line-height:1.5}
label{display:block;font-size:13px;font-weight:600;margin-bottom:8px}
input{width:100%;height:48px;border-radius:14px;border:1px solid var(--line);background:transparent;color:inherit;padding:0 14px;font:inherit;font-size:16px}
input:focus{outline:2px solid var(--acc);outline-offset:1px;border-color:transparent}
button{margin-top:14px;width:100%;height:48px;border:0;border-radius:14px;background:var(--acc);color:#fff;font:inherit;font-weight:700;font-size:15px;cursor:pointer}
button:hover{filter:brightness(1.07)}.err{margin:14px 0 0;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#ef6461 14%,transparent);color:#d44a47;font-size:13.5px;font-weight:600}
</style></head><body>${inner}</body></html>`;
}

function loginPage(error) {
  return shell('Masuk · Life OS', `<form class="box" method="post" action="/login" autocomplete="on">
<div class="logo">L</div><h1>Life OS</h1><p>Asisten pribadi. Masukkan password untuk melanjutkan.</p>
<label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Masuk</button>${error ? `<div class="err" role="alert">${esc(error)}</div>` : ''}</form>`);
}

function notConfigured() {
  return html(shell('Life OS terkunci', `<div class="box"><div class="logo">L</div><h1>Website terkunci</h1>
<p>Password belum diatur. Pemilik perlu menambahkan <b>SITE_PASSWORD</b> dan <b>NOTION_TOKEN</b> di Cloudflare Pages → Settings → Variables and Secrets, lalu deploy ulang.</p></div>`), 503);
}

/* ---------- Pintu masuk ---------- */

// Ikon & manifest boleh dibaca tanpa login (dipakai iPhone saat "Tambah ke Layar Utama").
const PUBLIC = new Set(['/sw.js', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest', '/favicon.ico']);

export default {
  async fetch(request, env, ctx) {
    if (!env.SITE_PASSWORD) return notConfigured();
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/login') return handleLogin(request, env);
    if (path === '/logout') return logout(request);
    if (path === '/api/ingest') return apiIngest(request, env);
    if (path === '/api/tick') return apiTick(request, env);
    if (PUBLIC.has(path)) return withSecurity(await env.ASSETS.fetch(request));

    if (!(await validSession(request, env))) {
      if (path.startsWith('/api/')) return json({ ok: false, error: 'Belum masuk.' }, 401);
      return withSecurity(Response.redirect(new URL('/login', request.url).toString(), 303));
    }

    if (path === '/api/data' || path === '/api/delta' || path === '/api/kunci') { const bad = sameSite(request); if (bad) return bad; }
    if (path === '/api/data') return apiData(request, env, ctx);
    if (path === '/api/delta') return apiDelta(request, env);
    if (path === '/api/kunci') return json({ ok: true, kunci: await ingestKey(env), url: `${url.origin}/api/ingest` });
    if (path.startsWith('/api/push/') || path === '/api/agenda') return apiPush(request, env, path);
    if (path.startsWith('/api/')) return apiWrite(request, env, path);
    if (path.startsWith('/_worker')) return withSecurity(new Response('Not found', { status: 404 }));

    return withSecurity(await env.ASSETS.fetch(request));
  },
};
