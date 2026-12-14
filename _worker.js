/*
 * Life OS — server Cloudflare Pages (mode _worker.js).
 *
 * Semua permintaan lewat sini. Tanpa sesi login yang sah, hanya halaman login
 * yang bisa dibuka. Data dibaca langsung dari Notion memakai token integrasi.
 *
 * Variabel di Cloudflare (Settings → Variables and Secrets), keduanya tipe Secret:
 *   SITE_PASSWORD  password untuk masuk ke website ini
 *   NOTION_TOKEN   token integrasi internal Notion (ntn_...)
 */

const NOTION_VERSION = '2025-09-03';
const COOKIE = 'lo_session';
const SESSION_DAYS = 30;
const CACHE_SECONDS = 60;

const SOURCES = {
  trx:      { ds: '436c7cef-c495-813f-9b2c-000be6e307b7', pages: 10 },
  dompet:   { ds: '436c7cef-c495-8122-8ad2-000ba9b6154d' },
  kategori: { ds: '436c7cef-c495-818b-a687-000b5c83dadd' },
  pos:      { ds: '436c7cef-c495-81c0-ae62-000b5bea21ee' },
  tugas:    { ds: '436c7cef-c495-8165-854e-000b2c2e01c8', pages: 3 },
  proyek:   { ds: '436c7cef-c495-81f6-9103-000b5dda4511' },
  konten:   { ds: '436c7cef-c495-8162-a360-000b2557748e' },
  jurnal:   { ds: '436c7cef-c495-81ca-9eea-000bc6d3504e', pages: 1, size: 62, sorts: [{ property: 'Tanggal', direction: 'descending' }] },
  tagihan:  { ds: '436c7cef-c495-811a-bd51-000bcbd006f4' },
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
    case 'multi_select': return (p.multi_select || []).map((s) => s.name).join(', ');
    case 'date': return p.date && p.date.start ? String(p.date.start).slice(0, 10) : null;
    case 'checkbox': return !!p.checkbox;
    case 'relation': return p.relation && p.relation[0] ? String(p.relation[0].id).replace(/-/g, '') : null;
    case 'formula': {
      const f = p.formula || {};
      if (f.type === 'date') return f.date && f.date.start ? String(f.date.start).slice(0, 10) : null;
      return f[f.type] == null ? null : f[f.type];
    }
    case 'rollup': {
      const r = p.rollup || {};
      if (r.type === 'number') return r.number;
      if (r.type === 'date') return r.date && r.date.start ? String(r.date.start).slice(0, 10) : null;
      if (r.type === 'array') return r.array && r.array.length ? pv(r.array[0]) : null;
      return null;
    }
    case 'url':
    case 'email':
    case 'phone_number': return p[p.type];
    default: return null;
  }
}

const num = (v) => (v == null || v === '' ? null : Number(v));
const pid = (page) => String(page.id).replace(/-/g, '');

const MAP = {
  trx: (P, page) => ({
    id: pid(page), nama: pv(P['Nama']) || '', jumlah: Number(pv(P['Jumlah'])) || 0, jenis: pv(P['Jenis']) || '',
    tanggal: pv(P['Tanggal']), kategori: pv(P['Kategori']), dompet: pv(P['Dompet']), ke_dompet: pv(P['Ke dompet']),
    pos: pv(P['Pos tabungan']), proyek: pv(P['Proyek']),
  }),
  dompet: (P, page) => ({ id: pid(page), nama: pv(P['Nama']) || '', jenis_akun: pv(P['Jenis akun']) || '', saldo_awal: Number(pv(P['Saldo awal'])) || 0 }),
  kategori: (P, page) => ({ id: pid(page), nama: pv(P['Nama']) || '', tipe: pv(P['Tipe']) || '', batas: num(pv(P['Batas bulanan'])) }),
  pos: (P, page) => ({ id: pid(page), nama: pv(P['Nama']) || '', target: num(pv(P['Target dana'])), tenggat: pv(P['Tenggat']), status: pv(P['Status']) || '' }),
  tugas: (P, page) => ({
    id: pid(page), nama: pv(P['Nama']) || '', status: pv(P['Status']) || '', tenggat: pv(P['Tenggat']),
    prioritas: pv(P['Prioritas']) || '', area: pv(P['Area']) || '', proyek: pv(P['Proyek']),
  }),
  proyek: (P, page) => ({ id: pid(page), nama: pv(P['Nama']) || '', area: pv(P['Area']) || '', status: pv(P['Status']) || '', tenggat: pv(P['Tenggat']) }),
  konten: (P, page) => ({ id: pid(page), nama: pv(P['Nama']) || '', status: pv(P['Status']) || '', jenis: pv(P['Jenis konten']) || '', tayang: pv(P['Tanggal tayang']) }),
  jurnal: (P, page) => ({
    id: pid(page), nama: pv(P['Nama']) || '', tanggal: pv(P['Tanggal']),
    sholat: pv(P['Sholat 5 waktu']) === true, dzikir: pv(P['Dzikir pagi petang']) === true, sedekah: pv(P['Sedekah']) === true,
    tilawah: num(pv(P['Tilawah (halaman)'])), olahraga: num(pv(P['Olahraga (menit)'])), tidur: num(pv(P['Tidur (jam)'])),
    suasana: pv(P['Suasana hati']) || '',
  }),
  tagihan: (P, page) => ({
    id: pid(page), nama: pv(P['Nama']) || '', jumlah: num(pv(P['Jumlah'])), jatuh_tempo: pv(P['Jatuh tempo']),
    siklus: pv(P['Siklus']) || '', aktif: pv(P['Aktif']) === true,
  }),
};

async function queryNotion(env, id) {
  const src = SOURCES[id];
  const base = env.NOTION_API_BASE || 'https://api.notion.com';
  const rows = [];
  let cursor, truncated = false;
  for (let i = 0; ; i++) {
    if (i >= (src.pages || 1)) { truncated = true; break; }
    const body = { page_size: src.size || 100 };
    if (src.sorts) body.sorts = src.sorts;
    if (cursor) body.start_cursor = cursor;
    const res = await fetch(`${base}/v1/data_sources/${src.ds}/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${notionToken(env)}`, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((json.message || `Notion menjawab ${res.status}`) + (res.status === 401 ? ' ' + tokenHint(env) : ''));
    for (const page of json.results || []) {
      if (page.object === 'page' && !page.in_trash) rows.push(MAP[id](page.properties || {}, page));
    }
    if (!json.has_more || !json.next_cursor) break;
    if (src.size && src.pages === 1) { truncated = true; break; }
    cursor = json.next_cursor;
  }
  return { rows, truncated };
}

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

async function loadAll(env) {
  const ids = Object.keys(SOURCES);
  const out = {};
  for (let i = 0; i < ids.length; i += 3) {
    await Promise.all(ids.slice(i, i + 3).map(async (id) => {
      try { out[id] = await queryNotion(env, id); }
      catch (e) { out[id] = { error: String((e && e.message) || e) }; }
    }));
  }
  return out;
}

async function apiData(request, env, ctx) {
  if (!env.NOTION_TOKEN) {
    return json({ ok: false, error: 'NOTION_TOKEN belum diatur di Cloudflare (Settings → Variables and Secrets).' }, 500);
  }
  const fresh = new URL(request.url).searchParams.has('fresh');
  const cache = caches.default;
  const key = new Request('https://life-os.internal/data-v1');
  if (!fresh) {
    const hit = await cache.match(key);
    if (hit) return withSecurity(new Response(hit.body, hit));
  }
  const datasets = await loadAll(env);
  const body = JSON.stringify({ ok: true, fetchedAt: new Date().toISOString(), datasets });
  const anyError = Object.values(datasets).some((d) => d.error);
  if (!anyError) {
    ctx.waitUntil(cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${CACHE_SECONDS}` } })));
  }
  return json(body, 200, true);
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

async function handleLogin(request, env) {
  if (request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const given = form ? String(form.get('password') || '') : '';
    if (given && await passwordOk(env, given)) {
      const exp = Date.now() + SESSION_DAYS * 86400000;
      const value = `${exp}.${await sign(env, `session:${exp}`)}`;
      return withSecurity(new Response(null, {
        status: 303,
        headers: { Location: '/', 'Set-Cookie': `${COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` },
      }));
    }
    await new Promise((r) => setTimeout(r, 1200));
    return html(loginPage('Password salah. Coba lagi.'), 401);
  }
  if (await validSession(request, env)) return withSecurity(Response.redirect(new URL('/', request.url).toString(), 303));
  return html(loginPage(''));
}

function logout(request) {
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
  return r;
}
function json(data, status = 200, raw = false) {
  return withSecurity(new Response(raw ? data : JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
}
function html(body, status = 200) {
  return withSecurity(new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function shell(title, inner) {
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title>
<style>
:root{color-scheme:light dark;--bg:#f4f3f8;--card:#fff;--fg:#1c1a2e;--mut:#6e6a85;--line:#e3e0ee;--acc:#6c5ce7}
@media (prefers-color-scheme:dark){:root{--bg:#121119;--card:#1b1a26;--fg:#ecebf5;--mut:#a29fb8;--line:#34334a}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);
font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px}
.box{width:100%;max-width:380px;background:var(--card);border:1px solid var(--line);border-radius:22px;padding:30px 28px;box-shadow:0 18px 40px -24px rgba(36,29,92,.45)}
.logo{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:18px;
background:radial-gradient(120% 90% at 85% 0%,#3b2f8f 0%,transparent 55%),linear-gradient(160deg,#241d5c,#1b1645);margin-bottom:18px}
h1{margin:0 0 6px;font-size:24px;letter-spacing:-.02em}p{margin:0 0 20px;color:var(--mut);font-size:14px;line-height:1.5}
label{display:block;font-size:13px;font-weight:600;margin-bottom:8px}
input{width:100%;height:46px;border-radius:14px;border:1px solid var(--line);background:transparent;color:inherit;padding:0 14px;font:inherit;font-size:15px}
input:focus{outline:2px solid var(--acc);outline-offset:1px;border-color:transparent}
button{margin-top:14px;width:100%;height:46px;border:0;border-radius:14px;background:var(--acc);color:#fff;font:inherit;font-weight:700;font-size:15px;cursor:pointer}
button:hover{filter:brightness(1.07)}.err{margin:14px 0 0;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#ef6461 14%,transparent);color:#d44a47;font-size:13.5px;font-weight:600}
</style></head><body>${inner}</body></html>`;
}

function loginPage(error) {
  return shell('Masuk · Life OS', `<form class="box" method="post" action="/login" autocomplete="on">
<div class="logo">L</div><h1>Life OS</h1><p>Dashboard pribadi. Masukkan password untuk melanjutkan.</p>
<label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Masuk</button>${error ? `<div class="err" role="alert">${esc(error)}</div>` : ''}</form>`);
}

function notConfigured() {
  return html(shell('Life OS terkunci', `<div class="box"><div class="logo">L</div><h1>Website terkunci</h1>
<p>Password belum diatur. Pemilik perlu menambahkan <b>SITE_PASSWORD</b> dan <b>NOTION_TOKEN</b> di Cloudflare Pages → Settings → Variables and Secrets, lalu deploy ulang.</p></div>`), 503);
}

/* ---------- Pintu masuk ---------- */

export default {
  async fetch(request, env, ctx) {
    if (!env.SITE_PASSWORD) return notConfigured();
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/login') return handleLogin(request, env);
    if (path === '/logout') return logout(request);

    if (!(await validSession(request, env))) {
      if (path.startsWith('/api/')) return json({ ok: false, error: 'Belum masuk.' }, 401);
      return withSecurity(Response.redirect(new URL('/login', request.url).toString(), 303));
    }

    if (path === '/api/data') return apiData(request, env, ctx);
    if (path === '/_worker.js') return withSecurity(new Response('Not found', { status: 404 }));

    const asset = await env.ASSETS.fetch(request);
    return withSecurity(asset);
  },
};
