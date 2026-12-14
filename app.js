/* Life OS — inti aplikasi: data, perhitungan, navigasi, formulir, grafik. Halaman ada di pages.js. */
'use strict';

/* ---------- Ikon ---------- */
const ICONS = {
  gem: '<path d="M6 3.5h12l3.5 5L12 20.5 2.5 8.5z"/><path d="M2.5 8.5h19M9 3.5 7.5 8.5 12 20.5 16.5 8.5 15 3.5"/>',
  hourglass: '<path d="M6.5 3h11M6.5 21h11M7.5 3c0 4.5 4.5 6 4.5 9s-4.5 4.5-4.5 9M16.5 3c0 4.5-4.5 6-4.5 9s4.5 4.5 4.5 9"/>',
  chat: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.2A2.5 2.5 0 0 1 4 13.5z"/><path d="M8.5 8.5h7M8.5 12h4.5"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15"/>',
  scale: '<path d="M12 4v16M7.5 20h9M5 7h14M5 7l-2.5 6a3 3 0 0 0 5 0zM19 7l-2.5 6a3 3 0 0 0 5 0z"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="3.5" y="8" width="17" height="12" rx="2.5"/><circle cx="16" cy="14" r="1.2"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18"/>',
  note: '<path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M8.5 12.5h7M8.5 16.5h5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
  bot: '<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 3v4M9 12.5v1M15 12.5v1M9.5 16.5h5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  notion: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M9 8v8M9 8l6 8M15 8v8"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>', arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>', piggy: '<path d="M5 11a7 6 0 0 1 12.6-3.6L20 6.5V10l1 1v3l-2 .5-1.5 3H15v2h-3v-2H9v2H6v-3.2A6 6 0 0 1 5 11z"/><circle cx="15" cy="10.5" r=".8"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  repeat: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11V9a3 3 0 0 1 3-3h14M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v2a3 3 0 0 1-3 3h-14"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', pie: '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  folder: '<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', inbox: '<path d="M3.5 13.5 6 5h12l2.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z"/><path d="M3.5 13.5H9a3 3 0 0 0 6 0h5.5"/>',
  heart: '<path d="M12 20s-7.5-4.5-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.5-7.5 10-7.5 10z"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  alert: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  zap: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/>', shield: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 2h13v-4"/>',
  menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>', keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7 14h10"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M19 6.5l1.5-1.5"/>', play: '<path d="M7 4.5v15l12.5-7.5z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  chevL: '<path d="m15 5-7 7 7 7"/>', chevR: '<path d="m9 5 7 7-7 7"/>', layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  sunrise: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 4v5M5.6 9.6 7 11M18.4 9.6 17 11M2.5 14h2M19.5 14h2"/>', live: '<circle cx="12" cy="12" r="2.5"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
  dumbbell: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>', hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7 6 6 0 0 1-5-3l-2.5-4a1.5 1.5 0 0 1 2.5-1.6L8 15"/>',
};
function icon(name) { return `<span class="ic">${ICONS[name] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>` : ''}</span>`; }
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-ic]').forEach((el) => { if (!el.firstChild) el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[el.dataset.ic] || ''}</svg>`; });
}

/* ---------- Format ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('id-ID');
const PRIV = () => document.documentElement.classList.contains('privat');
const rp = (n) => (n < 0 ? '−' : '') + (PRIV() ? 'Rp •••••' : 'Rp' + nf.format(Math.round(Math.abs(n || 0))));
function rps(n) {
  const a = Math.abs(n || 0), s = n < 0 ? '−' : '';
  if (PRIV()) return s + 'Rp •••';
  if (a >= 1e9) return `${s}Rp${(a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  if (a >= 1e6) return `${s}Rp${(a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (a >= 1e4) return `${s}Rp${Math.round(a / 1e3).toLocaleString('id-ID')} rb`;
  return rp(n);
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const monthKey = (s) => String(s || '').slice(0, 7);
const thisMonth = () => today().slice(0, 7);
const prevMonth = (k, n = 1) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 - n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BLN_L = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
function fmtDate(s, withYear) {
  if (!s) return '—';
  const d = new Date(`${String(s).slice(0, 10)}T12:00:00`);
  return `${d.getDate()} ${BLN[d.getMonth()]}${withYear || d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
}
function fmtLong(s) { const d = new Date(`${s}T12:00:00`); return `${HARI[d.getDay()]}, ${d.getDate()} ${BLN_L[d.getMonth()]} ${d.getFullYear()}`; }
function monthLabel(k, long) { const [y, m] = k.split('-').map(Number); return `${(long ? BLN_L : BLN)[m - 1]}${long ? ' ' + y : ''}`; }
function relDay(s) {
  if (!s) return '';
  const n = daysBetween(today(), String(s).slice(0, 10));
  if (n === 0) return 'Hari ini';
  if (n === 1) return 'Besok';
  if (n === -1) return 'Kemarin';
  if (n > 1 && n <= 6) return `${n} hari lagi`;
  if (n < -1) return `Lewat ${-n} hari`;
  return fmtDate(s);
}
function timeOf(w) { const m = /T(\d{2}):(\d{2})/.exec(w || ''); return m ? `${m[1]}.${m[2]}` : ''; }
const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const by = (f, dir = 1) => (a, b) => { const x = f(a), y = f(b); return x < y ? -dir : x > y ? dir : 0; };
const notionUrl = (id) => `https://www.notion.so/${String(id).replace(/-/g, '')}`;

/* ---------- Data ---------- */
const DS = ['trx', 'dompet', 'kategori', 'pos', 'tugas', 'proyek', 'konten', 'jurnal', 'tagihan', 'target', 'catatan', 'utang', 'wish', 'aset', 'nw'];
// Database tambahan: bila koneksi Notion belum punya akses, hanya halamannya sendiri yang memberi tahu.
const OPT_DS = new Set(['utang', 'wish', 'aset', 'nw']);
const S = { data: Object.fromEntries(DS.map((k) => [k, []])), errors: {}, loaded: false, fetchedAt: null, ver: 0, busy: false,
  syncedAt: null, fullAt: 0, pending: new Set(), live: 'idle', dirty: false, flash: new Set() };
const byId = (ds, id) => (id ? S.data[ds].find((r) => r.id === String(id).replace(/-/g, '')) : null);

async function api(path, opt = {}) {
  const res = await fetch(path, {
    method: opt.method || 'GET', credentials: 'same-origin',
    headers: { 'X-LifeOS': '1', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined,
  });
  if (res.status === 401) { location.href = '/login'; throw new Error('Sesi habis, silakan masuk lagi.'); }
  const j = await res.json().catch(() => ({ ok: false, error: `Server menjawab ${res.status}` }));
  if (!res.ok || j.ok === false) throw new Error(j.error || `Gagal (${res.status})`);
  return j;
}

async function load(fresh) {
  S.busy = true; setSync();
  $$('[data-act="refresh"]').forEach((b) => b.classList.add('spin'));
  try {
    const j = await api('/api/data' + (fresh ? '?fresh=1' : ''));
    const errs = {};
    for (const k of DS) {
      const d = j.datasets[k];
      if (!d) continue;
      if (d.error) errs[k] = d.error; else S.data[k] = d.rows;
    }
    S.errors = errs; S.loaded = true; S.fetchedAt = new Date(j.fetchedAt); S.ver++;
    if (fresh || !S.syncedAt) S.syncedAt = j.fetchedAt;
    if (fresh) S.fullAt = Date.now();
    render();
  } catch (e) {
    S.errors = { _: String(e.message || e) };
    render();
  } finally {
    S.busy = false; setSync();
    $$('[data-act="refresh"]').forEach((b) => b.classList.remove('spin'));
  }
}

function setSync() {
  const el = $('#sync'); if (!el) return;
  const bad = Object.keys(S.errors).filter((k) => !OPT_DS.has(k)).length;
  const off = !navigator.onLine;
  const t = S.syncedAt ? new Date(S.syncedAt) : S.fetchedAt;
  el.className = 'sync' + (S.busy ? '' : off || bad ? ' bad' : S.loaded ? ' ok live' : '');
  el.title = 'Sinkron dua arah: perubahan di Notion muncul di sini otomatis (± 20 detik), dan yang diubah di sini langsung tersimpan ke Notion.';
  el.querySelector('span').textContent = off ? 'Offline · menunggu koneksi' : S.busy ? 'Menyinkronkan…' : bad ? 'Sebagian gagal dimuat' : t ? `Live · ${pad(t.getHours())}.${pad(t.getMinutes())}.${pad(t.getSeconds())}` : '—';
  const al = $('#alert');
  if (bad) {
    const first = Object.entries(S.errors).filter(([k]) => !OPT_DS.has(k))[0];
    al.hidden = false; al.className = 'alert bad';
    al.textContent = `Sebagian data gagal dimuat (${Object.keys(S.errors).filter((k) => k !== '_' && !OPT_DS.has(k)).join(', ') || 'server'}): ${first[1]}`;
  } else al.hidden = true;
}

/* ---------- Sinkron dua arah ---------- */
// Website → Notion: setiap simpan langsung ditulis ke Notion lewat /api.
// Notion → website: tiap ±20 detik (saat tab terbuka) minta baris yang berubah, lalu digabung.
// Tiap 4 menit muat penuh agar baris yang dihapus di Notion juga hilang di sini.
const SYNC_MS = 20000, FULL_MS = 4 * 60000;
let syncing = false;
function userBusy() {
  const a = document.activeElement;
  return !$('#sheet').hidden || !$('#cmdk').hidden || (a && a.matches && a.matches('input,textarea,select') && a.closest('#view')) || document.body.classList.contains('dragging');
}
async function syncDelta() {
  if (syncing || !S.loaded || document.hidden || !navigator.onLine) return;
  if (Date.now() - S.fullAt > FULL_MS && !userBusy()) { S.fullAt = Date.now(); return load(true); }
  syncing = true;
  try {
    const since = new Date(new Date(S.syncedAt || Date.now()).getTime() - 120000).toISOString();
    const j = await api(`/api/delta?since=${encodeURIComponent(since)}`);
    let n = 0;
    for (const k of DS) {
      const d = j.datasets[k]; if (!d || d.error) continue;
      for (const row of d.rows) {
        if (S.pending.has(row.id)) continue;
        const arr = S.data[k], i = arr.findIndex((r) => r.id === row.id);
        if (i >= 0) {
          const { _e: a, ...x } = arr[i], { _e: b, ...y } = row;
          if (JSON.stringify(x) === JSON.stringify(y)) { arr[i]._e = row._e; continue; }
          arr[i] = row;
        } else arr.unshift(row);
        if (k === 'trx') arr.sort(by((t) => t.tanggal || '', -1));
        S.flash.add(row.id); n++;
      }
    }
    S.syncedAt = j.now; S.errors = {};
    if (n) { S.ver++; if (userBusy()) S.dirty = true; else render(); toast(`${n} perubahan dari Notion diterapkan`); }
  } catch (e) { /* diam; dicoba lagi pada putaran berikutnya */ }
  finally { syncing = false; setSync(); }
}
setInterval(syncDelta, SYNC_MS);
setInterval(() => { if (S.dirty && !userBusy()) { S.dirty = false; render(); } setSync(); }, 1500);
window.addEventListener('online', () => { setSync(); syncDelta(); });
window.addEventListener('offline', setSync);

/* ---------- Perhitungan ---------- */
let CALC = null, CALC_VER = -1;
function calc() {
  if (CALC_VER === S.ver && CALC) return CALC;
  const D = S.data, now = today(), mk = thisMonth();
  const trx = D.trx;
  const walletEffect = (t, w) => {
    let v = 0;
    if (t.dompet === w) v += t.jenis === 'Pemasukan' ? t.jumlah : -t.jumlah;
    if (t.jenis === 'Transfer' && t.ke_dompet === w) v += t.jumlah;
    return v;
  };
  const wallets = D.dompet.map((w) => ({ ...w, saldo: w.saldo_awal + sum(trx, (t) => walletEffect(t, w.id)) })).sort(by((w) => -w.saldo));
  const unassigned = sum(trx.filter((t) => !t.dompet), (t) => (t.jenis === 'Pemasukan' ? t.jumlah : t.jenis === 'Transfer' ? 0 : -t.jumlah));
  const saldo = sum(wallets, (w) => w.saldo) + unassigned;
  const pots = D.pos.map((p) => {
    const terkumpul = sum(trx.filter((t) => t.jenis === 'Tabungan' && t.pos === p.id), (t) => t.jumlah);
    return { ...p, terkumpul, pct: p.target ? Math.min(1, terkumpul / p.target) : null };
  });
  const tabungan = sum(pots, (p) => p.terkumpul);

  const months = [];
  for (let i = 5; i >= 0; i--) months.push(prevMonth(mk, i));
  const flow = months.map((m) => {
    const ts = trx.filter((t) => monthKey(t.tanggal) === m);
    return { m, masuk: sum(ts.filter((t) => t.jenis === 'Pemasukan'), (t) => t.jumlah), keluar: sum(ts.filter((t) => t.jenis === 'Pengeluaran'), (t) => t.jumlah), tabung: sum(ts.filter((t) => t.jenis === 'Tabungan'), (t) => t.jumlah) };
  });
  const cur = flow[flow.length - 1], last = flow[flow.length - 2];

  const spendBy = (m) => {
    const map = new Map();
    for (const t of trx) if (t.jenis === 'Pengeluaran' && monthKey(t.tanggal) === m) map.set(t.kategori || '_', (map.get(t.kategori || '_') || 0) + t.jumlah);
    return map;
  };
  const spendNow = spendBy(mk), spendPrev = spendBy(prevMonth(mk));
  const cats = D.kategori.filter((k) => k.tipe !== 'Pemasukan').map((k) => ({ ...k, pakai: spendNow.get(k.id) || 0, lalu: spendPrev.get(k.id) || 0 }));
  if (spendNow.get('_')) cats.push({ id: '_', nama: 'Tanpa kategori', pakai: spendNow.get('_'), lalu: 0, batas: null });
  const budget = sum(cats, (k) => k.batas || 0);
  const over = cats.filter((k) => k.batas && k.pakai > k.batas);
  const incomeCats = D.kategori.filter((k) => k.tipe === 'Pemasukan').map((k) => ({ ...k, dapat: sum(trx.filter((t) => t.jenis === 'Pemasukan' && t.kategori === k.id && monthKey(t.tanggal) === mk), (t) => t.jumlah) }));

  // Total saldo di akhir tiap minggu (12 minggu).
  const weeks = [];
  for (let i = 11; i >= 0; i--) weeks.push(addDays(now, -7 * i));
  const netUntil = (d) => sum(D.dompet, (w) => w.saldo_awal) + sum(trx.filter((t) => (t.tanggal || '') <= d), (t) => (t.jenis === 'Pemasukan' ? t.jumlah : t.jenis === 'Transfer' ? 0 : -t.jumlah));
  const trend = weeks.map((d) => ({ d, v: netUntil(d) }));

  const perBulan = (b) => (b.jumlah || 0) * (b.siklus === 'Tahunan' ? 1 / 12 : b.siklus === 'Mingguan' ? 52 / 12 : b.siklus === 'Sekali' ? 0 : 1);
  const bills = D.tagihan.map((b) => ({ ...b, per_bulan: perBulan(b), sisa: b.jatuh_tempo ? daysBetween(now, b.jatuh_tempo) : null })).sort(by((b) => (b.aktif ? 0 : 1) * 1e6 + (b.sisa == null ? 9e5 : b.sisa)));
  const billsActive = bills.filter((b) => b.aktif);
  const billsSoon = billsActive.filter((b) => b.sisa != null && b.sisa <= 7);

  const done = (t) => t.status === 'Selesai';
  const tasks = D.tugas;
  const active = tasks.filter((t) => !done(t));
  const overdue = active.filter((t) => t.tenggat && t.tenggat < now);
  const dueToday = active.filter((t) => t.tenggat === now);
  const week = active.filter((t) => t.tenggat && t.tenggat > now && t.tenggat <= addDays(now, 7));
  const prio = { Tinggi: 0, Sedang: 1, Rendah: 2 };
  const focus = [...active].sort(by((t) => `${t.tenggat && t.tenggat <= now ? 0 : 1}${prio[t.prioritas] ?? 3}${t.status === 'Dikerjakan' ? 0 : 1}${t.tenggat || '9999'}`)).slice(0, 6);
  const projects = D.proyek.map((p) => {
    const ts = tasks.filter((t) => t.proyek === p.id);
    const fin = trx.filter((t) => t.proyek === p.id);
    return { ...p, n: ts.length, selesai: ts.filter(done).length, pct: ts.length ? ts.filter(done).length / ts.length : null,
      masuk: sum(fin.filter((t) => t.jenis === 'Pemasukan'), (t) => t.jumlah), keluar: sum(fin.filter((t) => t.jenis === 'Pengeluaran'), (t) => t.jumlah) };
  });
  const review = trx.filter((t) => t.perlu_cek);
  const jurnalToday = D.jurnal.find((j) => j.tanggal === now) || null;
  const auto = trx.filter((t) => ['iPhone', 'Gmail', 'Claude Duet'].includes(t.sumber));

  CALC = { wallets, saldo, unassigned, pots, tabungan, flow, cur, last, cats, budget, over, incomeCats, trend, bills, billsActive, billsSoon,
    active, overdue, dueToday, week, focus, projects, review, jurnalToday, auto, mk };
  CALC_VER = S.ver;
  return CALC;
}

/* ---------- Navigasi ---------- */
const ROUTES = {
  beranda: { title: 'Beranda', icon: 'home', short: 'Beranda', tab: 1, key: 'b' },
  hariini: { title: 'Agenda', icon: 'calendar', short: 'Agenda', tab: 1, key: 'h', tabs: [['rencana', 'Hari ini'], ['kalender', 'Kalender'], ['fokus', 'Mode fokus'], ['tutup', 'Tutup hari']] },
  finansial: { title: 'Finansial', icon: 'wallet', short: 'Uang', tab: 1, key: 'f', tabs: [['ringkasan', 'Ringkasan'], ['transaksi', 'Transaksi'], ['pemasukan', 'Pemasukan'], ['pengeluaran', 'Pengeluaran'], ['tabungan', 'Tabungan'], ['langganan', 'Langganan & Tagihan'], ['anggaran', 'Anggaran'], ['dompet', 'Dompet'], ['utang', 'Utang & Piutang'], ['tunggu', 'Daftar tunggu belanja']] },
  kekayaan: { title: 'Kekayaan', icon: 'gem', short: 'Kekayaan', key: 'u', tabs: [['bersih', 'Kekayaan bersih'], ['aset', 'Aset & emas'], ['darurat', 'Dana darurat'], ['zakat', 'Zakat']] },
  pekerjaan: { title: 'Pekerjaan', icon: 'work', short: 'Kerja', tab: 1, key: 'p', tabs: [['todo', 'To-do'], ['proyek', 'Proyek'], ['konten', 'Konten Media'], ['target', 'Target']] },
  catatan: { title: 'Catatan & Jurnal', icon: 'note', short: 'Catatan', key: 'c', tabs: [['catatan', 'Catatan'], ['jurnal', 'Jurnal & Kebiasaan']] },
  asisten: { title: 'Asisten & Insight', icon: 'bot', short: 'Asisten', key: 'a', tabs: [['tanya', 'Tanya'], ['keuangan', 'Insight uang'], ['produktivitas', 'Produktivitas'], ['review', 'Review mingguan'], ['otomatis', 'Otomatisasi'], ['cek', 'Perlu dicek'], ['coba', 'Coba pembaca'], ['ekspor', 'Ekspor & cadangan']] },
  pengaturan: { title: 'Pengaturan', icon: 'gear', short: 'Pengaturan', key: 's', hide: 1, tabs: [['notifikasi', 'Notifikasi'], ['google', 'Google Calendar']] },
};
// Alamat lama tetap berfungsi setelah menu dirampingkan.
const ALIAS = { kalender: 'hariini/kalender', tanya: 'asisten/tanya', insight: 'asisten/keuangan', 'insight/keuangan': 'asisten/keuangan', 'insight/produktivitas': 'asisten/produktivitas', 'insight/review': 'asisten/review' };
const ALIAS_KEY = { k: 'hariini/kalender', t: 'asisten/tanya', i: 'asisten/keuangan' };
const PAGES = {}; // diisi pages.js: PAGES['finansial/transaksi'] = { title, sub, render(), after() }
const VIEW_STATE = {}; // filter per halaman

function route() {
  let [a, b] = location.hash.replace(/^#\/?/, '').split('/');
  const al = ALIAS[b ? `${a}/${b}` : a] || ALIAS[a];
  if (al) [a, b] = al.split('/');
  const r = ROUTES[a] ? a : 'beranda';
  const tabs = ROUTES[r].tabs;
  const t = tabs ? (tabs.find((x) => x[0] === b) ? b : tabs[0][0]) : '';
  return { r, t, key: t ? `${r}/${t}` : r };
}

function renderNav() {
  const { r, t } = route();
  const c = S.loaded ? calc() : null;
  const badge = (k) => {
    if (!c) return '';
    const n = k === 'hariini' ? c.overdue.length + c.dueToday.length : k === 'asisten' ? c.review.length : k === 'finansial' ? c.billsSoon.filter((b) => b.sisa <= 3).length : 0;
    return n ? `<span class="badge">${n}</span>` : '';
  };
  let html = '';
  for (const [k, v] of Object.entries(ROUTES)) {
    if (v.hide) continue;
    html += `<a href="#/${k}" title="${esc(v.title)} (G lalu ${v.key.toUpperCase()})" ${k === r ? 'aria-current="page"' : ''}>${icon(v.icon)}<span class="lbl">${esc(v.title)}</span>${badge(k)}</a>`;
  }
  $('#nav').innerHTML = html;
  $('#tabbar').innerHTML = Object.entries(ROUTES).filter(([, v]) => v.tab).map(([k, v]) => `<a href="#/${k}" ${k === r ? 'aria-current="page"' : ''}>${icon(v.icon)}${esc(v.short)}${badge(k)}</a>`).join('')
    + `<button type="button" data-act="drawer" class="${ROUTES[r].tab ? '' : 'on'}">${icon('menu')}Lainnya</button>`;
  const tabs = ROUTES[r].tabs;
  const tb = $('#tabs');
  if (tabs) {
    tb.hidden = false;
    tb.innerHTML = tabs.map(([tk, tl]) => {
      const n = c && r === 'asisten' && tk === 'cek' && c.review.length ? `<span class="badge">${c.review.length}</span>` : '';
      return `<a role="tab" href="#/${r}/${tk}" aria-selected="${tk === t}">${esc(tl)}${n}</a>`;
    }).join('');
    const on = tb.querySelector('[aria-selected="true"]'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  } else tb.hidden = true;
}

function render() {
  renderNav();
  const { key } = route();
  const page = PAGES[key];
  $('#page-title').textContent = page && page.title ? page.title : ROUTES[route().r].title;
  $('#page-sub').textContent = page && page.sub ? (typeof page.sub === 'function' ? page.sub() : page.sub) : '';
  document.title = `${$('#page-title').textContent} · Life OS`;
  const view = $('#view');
  if (!S.loaded) { view.innerHTML = skeleton(); return; }
  try { view.innerHTML = page ? page.render() : '<div class="empty">Halaman belum ada.</div>'; if (page && page.after) page.after(view); }
  catch (e) { console.error(e); view.innerHTML = `<div class="card empty"><b>Halaman gagal ditampilkan</b>${esc(e.message)}</div>`; }
  hydrateIcons(view);
  if (S.flash.size) { for (const id of S.flash) view.querySelectorAll(`[data-id="${id}"]`).forEach((el) => { const r = el.closest('.row,.kcard,.cal-chip,.tl,.card') || el; r.classList.add('flash'); }); S.flash.clear(); }
  if (window.AFTER_RENDER) window.AFTER_RENDER(view);
}

function skeleton() {
  return `<div class="grid">${[7, 5, 4, 4, 4, 6, 6].map((s) => `<div class="card s${s}" style="height:${s > 5 ? 220 : 180}px"><div class="skel" style="height:18px;width:40%"></div><div class="skel" style="height:34px;width:60%;margin-top:16px"></div><div class="skel" style="height:80px;margin-top:16px"></div></div>`).join('')}</div>`;
}

/* ---------- Komponen kecil ---------- */
const TYPE = {
  Pengeluaran: { cls: 'out', sign: '−', ic: 'arrowUp' }, Pemasukan: { cls: 'in', sign: '+', ic: 'arrowDown' },
  Tabungan: { cls: 'save', sign: '→', ic: 'piggy' }, Transfer: { cls: 'xfer', sign: '⇄', ic: 'swap' },
};
const CAT_EMOJI = [
  [/makan|minum/i, '🍜'], [/transport|bbm/i, '🛵'], [/pulsa|internet/i, '📶'], [/langganan/i, '🔁'], [/listrik|air/i, '💡'], [/dapur|belanja/i, '🛒'],
  [/kesehatan/i, '💊'], [/anak/i, '🧸'], [/pendidikan|kursus/i, '📚'], [/sedekah|zakat/i, '🤲'], [/cicilan|utang/i, '🧾'], [/hiburan|jalan/i, '🎬'],
  [/pakaian|perawatan/i, '👕'], [/keluarga|orang tua/i, '👨‍👩‍👧'], [/rumah/i, '🏠'], [/modal|usaha/i, '📦'], [/gaji/i, '🏛️'], [/honor|lembur/i, '💼'],
  [/video/i, '🎬'], [/canva|template/i, '🎨'], [/vektor|stok/i, '🖼️'], [/durian/i, '🌳'], [/lain/i, '✳️'],
];
function catEmoji(nama, jenis) {
  if (jenis === 'Transfer') return '⇄';
  if (jenis === 'Tabungan') return '🐷';
  const hit = CAT_EMOJI.find(([re]) => re.test(nama || ''));
  return hit ? hit[1] : jenis === 'Pemasukan' ? '💰' : '💸';
}
const SOURCE_PILL = { iPhone: 'blue', Gmail: 'red', 'Claude Duet': 'amber', Website: 'violet', Manual: '' };

function trxRow(t, opt = {}) {
  const k = byId('kategori', t.kategori), w = byId('dompet', t.dompet), tw = byId('dompet', t.ke_dompet), p = byId('pos', t.pos);
  const ty = TYPE[t.jenis] || TYPE.Pengeluaran;
  const sub = [t.jenis === 'Transfer' ? `${w ? w.nama : 'luar'} → ${tw ? tw.nama : 'luar'}` : t.jenis === 'Tabungan' ? (p ? p.nama : 'Tabungan') : k ? k.nama : 'Tanpa kategori',
    t.jenis !== 'Transfer' && w ? w.nama : '', opt.date ? fmtDate(t.tanggal) : timeOf(t.waktu)].filter(Boolean).join(' · ');
  return `<li class="row click" data-act="edit" data-ds="trx" data-id="${t.id}">
    <span class="av ${ty.cls}">${catEmoji(k && k.nama, t.jenis)}</span>
    <div class="main-t"><div class="t">${esc(t.nama || t.jenis)}</div><div class="s">${esc(sub)}</div></div>
    ${t.perlu_cek ? '<span class="pill amber">Cek</span>' : t.sumber && t.sumber !== 'Manual' && t.sumber !== 'Website' && !opt.noSrc ? `<span class="pill ${SOURCE_PILL[t.sumber] || ''}">${esc(t.sumber)}</span>` : ''}
    <span class="amt ${ty.cls}">${ty.sign}${rp(t.jumlah).replace('−', '')}</span></li>`;
}

function trxList(rows, opt = {}) {
  if (!rows.length) return emptyState('wallet', opt.emptyTitle || 'Belum ada transaksi', opt.emptyText || 'Catat lewat tombol + atau biarkan otomatisasi Gmail & iPhone mencatat sendiri.');
  if (opt.flat) return `<ul class="list">${rows.map((t) => trxRow(t, { date: true, ...opt })).join('')}</ul>`;
  const groups = new Map();
  for (const t of rows) { const d = t.tanggal || '—'; if (!groups.has(d)) groups.set(d, []); groups.get(d).push(t); }
  let html = '';
  for (const [d, ts] of groups) {
    const net = sum(ts, (t) => (t.jenis === 'Pemasukan' ? t.jumlah : t.jenis === 'Pengeluaran' ? -t.jumlah : 0));
    html += `<div class="day-h"><span>${d === '—' ? 'Tanpa tanggal' : `${relDay(d) === fmtDate(d) ? '' : relDay(d) + ' · '}${fmtLong(d)}`}</span><span class="${net >= 0 ? 'in' : 'out'}">${net ? (net > 0 ? '+' : '') + rp(net) : ''}</span></div><ul class="list">${ts.map((t) => trxRow(t, opt)).join('')}</ul>`;
  }
  return html;
}

function taskRow(t, opt = {}) {
  const pr = byId('proyek', t.proyek);
  const now = today();
  const late = t.tenggat && t.tenggat < now && t.status !== 'Selesai';
  const due = t.tenggat ? `<span class="pill ${late ? 'red' : t.tenggat === now ? 'amber' : ''}">${esc(relDay(t.tenggat))}</span>` : '';
  const prio = t.prioritas === 'Tinggi' ? '<span class="pill red">Tinggi</span>' : '';
  const sub = [t.status, pr ? pr.nama : t.area].filter(Boolean).join(' · ');
  return `<li class="row ${t.status === 'Selesai' ? 'done' : ''}">
    <button type="button" class="tick ${t.status === 'Selesai' ? 'on' : ''}" data-act="toggle-task" data-id="${t.id}" aria-label="Tandai selesai: ${esc(t.nama)}">${icon('check')}</button>
    <div class="main-t click" data-act="edit" data-ds="tugas" data-id="${t.id}" style="cursor:pointer"><div class="t">${esc(t.nama)}</div><div class="s">${esc(sub)}</div></div>
    ${opt.noPrio ? '' : prio}${due}</li>`;
}

function emptyState(ic, title, text, btn) {
  return `<div class="empty">${icon(ic)}<b>${esc(title)}</b>${esc(text || '')}${btn ? `<div style="margin-top:12px">${btn}</div>` : ''}</div>`;
}
function bar(pct, cls) { return `<div class="bar ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, pct * 100)).toFixed(1)}%"></i></div>`; }
function ring(pct, label, color) {
  const r = 26, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return `<div class="ring"><svg viewBox="0 0 62 62"><circle class="bg" cx="31" cy="31" r="${r}"/><circle class="fg" cx="31" cy="31" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" ${color ? `style="stroke:${color}"` : ''}/></svg><b>${esc(label)}</b></div>`;
}
const PALETTE = ['#6d5efc', '#16a37a', '#f2a43a', '#e5484d', '#2f80ed', '#d946ef', '#14b8a6', '#f97316', '#8b5cf6', '#64748b'];
const AREA_COLOR = { 'Media Kampus': 'blue', 'Usaha Sampingan': 'green', Keuangan: 'amber', Rumah: 'amber', Keluarga: 'violet', Ibadah: 'violet', Kesehatan: 'red', Pribadi: '' };

/* ---------- Grafik (d3) ---------- */
function chartArea(el, data, opt = {}) {
  if (!el || !window.d3) return;
  const W = el.clientWidth || 600, H = opt.h || 170, m = { t: 10, r: 8, b: 22, l: 8 };
  const x = d3.scalePoint().domain(data.map((d) => d.d)).range([m.l, W - m.r]);
  const ext = d3.extent(data, (d) => d.v); const pad0 = (ext[1] - ext[0]) * 0.15 || Math.abs(ext[1]) * 0.1 || 1;
  const y = d3.scaleLinear().domain([ext[0] - pad0, ext[1] + pad0]).range([H - m.b, m.t]);
  const svg = d3.select(el).html('').append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const id = 'g' + Math.random().toString(36).slice(2, 7);
  const g = svg.append('defs').append('linearGradient').attr('id', id).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
  g.append('stop').attr('offset', 0).attr('stop-color', opt.color || '#8b7fff').attr('stop-opacity', 0.45);
  g.append('stop').attr('offset', 1).attr('stop-color', opt.color || '#8b7fff').attr('stop-opacity', 0);
  svg.append('path').datum(data).attr('fill', `url(#${id})`).attr('d', d3.area().x((d) => x(d.d)).y0(H - m.b).y1((d) => y(d.v)).curve(d3.curveMonotoneX));
  svg.append('path').datum(data).attr('fill', 'none').attr('stroke', opt.color || '#a79dff').attr('stroke-width', 2.5).attr('d', d3.line().x((d) => x(d.d)).y((d) => y(d.v)).curve(d3.curveMonotoneX));
  const lastD = data[data.length - 1];
  svg.append('circle').attr('cx', x(lastD.d)).attr('cy', y(lastD.v)).attr('r', 4.5).attr('fill', '#fff').attr('stroke', opt.color || '#a79dff').attr('stroke-width', 2.5);
  const step = Math.ceil(data.length / (W < 420 ? 4 : 6));
  svg.selectAll('text.x').data(data.filter((d, i) => i % step === (data.length - 1) % step)).enter().append('text').attr('x', (d) => x(d.d)).attr('y', H - 4).attr('text-anchor', 'middle').text((d) => fmtDate(d.d));
}

function chartBars(el, data) {
  if (!el || !window.d3) return;
  const W = el.clientWidth || 600, H = 190, m = { t: 12, r: 6, b: 24, l: 44 };
  const x0 = d3.scaleBand().domain(data.map((d) => d.m)).range([m.l, W - m.r]).paddingInner(0.32).paddingOuter(0.1);
  const x1 = d3.scaleBand().domain(['masuk', 'keluar']).range([0, x0.bandwidth()]).padding(0.12);
  const mx = d3.max(data, (d) => Math.max(d.masuk, d.keluar)) || 1;
  const y = d3.scaleLinear().domain([0, mx * 1.1]).nice(4).range([H - m.b, m.t]);
  const svg = d3.select(el).html('').append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const gr = svg.append('g').attr('class', 'grid');
  y.ticks(4).forEach((v) => { gr.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v)); svg.append('text').attr('x', m.l - 8).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v >= 1e6 ? `${(v / 1e6).toLocaleString('id-ID')} jt` : v >= 1e3 ? `${v / 1e3} rb` : v); });
  const css = getComputedStyle(document.documentElement);
  const col = { masuk: css.getPropertyValue('--in').trim() || '#16a37a', keluar: css.getPropertyValue('--out').trim() || '#e5484d' };
  const grp = svg.selectAll('g.m').data(data).enter().append('g').attr('transform', (d) => `translate(${x0(d.m)},0)`);
  grp.selectAll('rect').data((d) => ['masuk', 'keluar'].map((k) => ({ k, v: d[k] }))).enter().append('rect')
    .attr('x', (d) => x1(d.k)).attr('width', x1.bandwidth()).attr('rx', Math.min(6, x1.bandwidth() / 2))
    .attr('y', (d) => y(d.v)).attr('height', (d) => Math.max(0, H - m.b - y(d.v))).attr('fill', (d) => col[d.k])
    .append('title').text((d) => `${d.k === 'masuk' ? 'Masuk' : 'Keluar'} ${rp(d.v)}`);
  svg.selectAll('text.x').data(data).enter().append('text').attr('x', (d) => x0(d.m) + x0.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => monthLabel(d.m));
}

function chartDonut(el, items, total, centerLabel) {
  if (!el || !window.d3) return;
  const S2 = el.clientWidth || 170, r = S2 / 2;
  const svg = d3.select(el).html('').append('svg').attr('viewBox', `0 0 ${S2} ${S2}`).attr('height', S2);
  const g = svg.append('g').attr('transform', `translate(${r},${r})`);
  const css = getComputedStyle(document.documentElement);
  if (!items.length) g.append('circle').attr('r', r - 12).attr('fill', 'none').attr('stroke', css.getPropertyValue('--bg2')).attr('stroke-width', 18);
  const arcs = d3.pie().value((d) => d.v).sort(null).padAngle(0.025)(items);
  g.selectAll('path').data(arcs).enter().append('path').attr('d', d3.arc().innerRadius(r * 0.64).outerRadius(r - 2).cornerRadius(4)).attr('fill', (d, i) => items[i].c).append('title').text((d) => `${d.data.n}: ${rp(d.data.v)}`);
  g.append('text').attr('text-anchor', 'middle').attr('y', -2).style('font-size', '17px').style('font-weight', 800).style('fill', 'var(--fg)').text(rps(total));
  g.append('text').attr('text-anchor', 'middle').attr('y', 16).style('font-size', '11px').text(centerLabel || 'bulan ini');
}

/* ---------- Toast ---------- */
function toast(msg, bad, action) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : '');
  const t = document.createElement('span'); t.textContent = msg; el.appendChild(t);
  if (action) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-act'; b.textContent = action.label;
    b.onclick = () => { el.remove(); action.fn(); }; el.appendChild(b);
  }
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, bad ? 6000 : action ? 7000 : 2800);
}
// Urungkan (Ctrl+Z): menyimpan satu langkah terakhir.
let UNDO = null;
function setUndo(label, fn) { UNDO = { label, fn }; }
async function runUndo() {
  if (!UNDO) { toast('Tidak ada yang bisa diurungkan'); return; }
  const u = UNDO; UNDO = null;
  try { await u.fn(); toast(`Diurungkan: ${u.label}`); } catch (e) { toast(e.message, true); }
}

/* ---------- Lembar & formulir ---------- */
const AREAS = ['Media Kampus', 'Usaha Sampingan', 'Keuangan', 'Rumah', 'Keluarga', 'Ibadah', 'Kesehatan', 'Pribadi'];
const PRIOS = ['Tinggi', 'Sedang', 'Rendah'];
const opts = (arr, cur, blank) => (blank != null ? `<option value="">${esc(blank)}</option>` : '') + arr.map((o) => {
  const [v, l] = Array.isArray(o) ? o : [o, o];
  return `<option value="${esc(v)}" ${String(v) === String(cur ?? '') ? 'selected' : ''}>${esc(l)}</option>`;
}).join('');
const rel = (ds, filter) => S.data[ds].filter(filter || (() => true)).sort(by((r) => r.nama.toLowerCase())).map((r) => [r.id, r.nama]);

const FORMS = {
  trx: {
    title: (r) => (r.id ? 'Ubah transaksi' : 'Catat transaksi'),
    fields: [
      { k: 'jenis', type: 'seg', options: ['Pengeluaran', 'Pemasukan', 'Tabungan', 'Transfer'], def: 'Pengeluaran' },
      { k: 'jumlah', type: 'money', label: 'Jumlah', req: true },
      { k: 'nama', label: 'Keterangan', ph: 'mis. Kopi Kenangan, Gaji Desember' },
      { k: 'kategori', type: 'select', label: 'Kategori', half: true, options: (v) => rel('kategori', (k) => (v.jenis === 'Pemasukan' ? k.tipe === 'Pemasukan' : k.tipe !== 'Pemasukan')), blank: '— Pilih —', show: (v) => v.jenis === 'Pengeluaran' || v.jenis === 'Pemasukan' },
      { k: 'pos', type: 'select', label: 'Pos tabungan', half: true, options: () => rel('pos'), blank: '— Pilih —', show: (v) => v.jenis === 'Tabungan' },
      { k: 'dompet', type: 'select', label: (v) => (v.jenis === 'Transfer' ? 'Dari dompet' : 'Dompet'), half: true, options: () => rel('dompet'), blank: '— Pilih —' },
      { k: 'ke_dompet', type: 'select', label: 'Ke dompet', half: true, options: () => rel('dompet'), blank: '— Pilih —', show: (v) => v.jenis === 'Transfer' },
      { k: 'tanggal', type: 'date', label: 'Tanggal', half: true, def: () => today() },
      { k: 'proyek', type: 'select', label: 'Proyek (opsional)', half: true, options: () => rel('proyek'), blank: '— Tidak ada —' },
      { k: 'perlu_cek', type: 'check', label: 'Tandai perlu dicek', show: (v) => !!v.id },
    ],
  },
  tugas: {
    title: (r) => (r.id ? 'Ubah tugas' : 'Tugas baru'),
    fields: [
      { k: 'nama', label: 'Tugas', req: true, ph: 'mis. Kirim desain poster seminar' },
      { k: 'status', type: 'select', label: 'Status', half: true, options: ['Inbox', 'To-do', 'Dikerjakan', 'Revisi', 'Menunggu', 'Selesai'], def: 'To-do' },
      { k: 'prioritas', type: 'select', label: 'Prioritas', half: true, options: PRIOS, def: 'Sedang' },
      { k: 'tenggat', type: 'date', label: 'Tenggat', half: true },
      { k: 'jam', type: 'time', label: 'Jam (opsional, untuk pengingat)', half: true },
      { k: 'area', type: 'select', label: 'Area', half: true, options: AREAS, blank: '—' },
      { k: 'proyek', type: 'select', label: 'Proyek', half: true, options: () => rel('proyek'), blank: '— Tidak ada —' },
      { k: 'ulangi', type: 'select', label: 'Ulangi', half: true, options: ['Harian', 'Hari kerja', 'Mingguan', 'Bulanan', 'Tahunan'], blank: 'Tidak berulang' },
    ],
  },
  proyek: {
    title: (r) => (r.id ? 'Ubah proyek' : 'Proyek baru'),
    fields: [
      { k: 'nama', label: 'Nama proyek', req: true },
      { k: 'status', type: 'select', label: 'Status', half: true, options: ['Rencana', 'Berjalan', 'Tertahan', 'Selesai'], def: 'Rencana' },
      { k: 'prioritas', type: 'select', label: 'Prioritas', half: true, options: PRIOS, blank: '—' },
      { k: 'area', type: 'select', label: 'Area', half: true, options: AREAS, blank: '—' },
      { k: 'pemohon', label: 'Pemohon', half: true, ph: 'Unit / orang' },
      { k: 'mulai', type: 'date', label: 'Mulai', half: true },
      { k: 'tenggat', type: 'date', label: 'Tenggat', half: true },
    ],
  },
  konten: {
    title: (r) => (r.id ? 'Ubah konten' : 'Konten baru'),
    fields: [
      { k: 'nama', label: 'Judul konten', req: true },
      { k: 'status', type: 'select', label: 'Status', half: true, options: ['Ide', 'Brief masuk', 'Produksi', 'Editing', 'Review / ACC', 'Terjadwal', 'Tayang'], def: 'Ide' },
      { k: 'jenis', type: 'select', label: 'Jenis', half: true, options: ['USG News', 'USG Info', 'Prestasi', 'Dokumentasi', 'Hari Besar', 'Rekrutmen', 'Promo PMB', 'Video Penelitian', 'Monolog Prodi', 'Buku Ajar', 'Desain Cetak', 'Lainnya'], blank: '—' },
      { k: 'prioritas', type: 'select', label: 'Prioritas', half: true, options: PRIOS, blank: '—' },
      { k: 'tayang', type: 'date', label: 'Tanggal tayang', half: true },
      { k: 'pemohon', label: 'Pemohon', half: true },
      { k: 'link', label: 'Link hasil', half: true, ph: 'https://' },
    ],
  },
  target: {
    title: (r) => (r.id ? 'Ubah target' : 'Target baru'),
    fields: [
      { k: 'nama', label: 'Target', req: true },
      { k: 'area', type: 'select', label: 'Area', half: true, options: AREAS, blank: '—' },
      { k: 'periode', type: 'select', label: 'Periode', half: true, options: ['Q1 2027', 'Q2 2027', 'Q3 2027', 'Q4 2027', '2027', 'Jangka panjang'], blank: '—' },
      { k: 'status', type: 'select', label: 'Status', half: true, options: ['Belum mulai', 'Berjalan', 'Tercapai', 'Ditunda'], def: 'Belum mulai' },
      { k: 'progres', type: 'number', label: 'Progres (%)', half: true },
      { k: 'tenggat', type: 'date', label: 'Tenggat' },
    ],
  },
  catatan: {
    title: (r) => (r.id ? 'Ubah catatan' : 'Catatan cepat'),
    fields: [
      { k: 'nama', type: 'textarea', label: 'Catatan', req: true, ph: 'Tulis ide, info, atau hal yang perlu diingat…' },
      { k: 'area', type: 'select', label: 'Area', half: true, options: AREAS, blank: '—' },
      { k: 'diproses', type: 'check', label: 'Sudah diproses', half: true },
    ],
  },
  tagihan: {
    title: (r) => (r.id ? 'Ubah langganan / tagihan' : 'Langganan / tagihan baru'),
    fields: [
      { k: 'nama', label: 'Nama', req: true, ph: 'mis. Netflix, Listrik, Cicilan motor' },
      { k: 'jumlah', type: 'money', label: 'Jumlah per tagihan' },
      { k: 'siklus', type: 'select', label: 'Siklus', half: true, options: ['Bulanan', 'Tahunan', 'Mingguan', 'Sekali'], def: 'Bulanan' },
      { k: 'jatuh_tempo', type: 'date', label: 'Jatuh tempo berikutnya', half: true },
      { k: 'pakai', type: 'select', label: 'Seberapa sering dipakai', half: true, options: ['Sering', 'Kadang', 'Jarang'], blank: '—' },
      { k: 'trial', type: 'date', label: 'Uji coba gratis berakhir', half: true },
      { k: 'autodebet', type: 'check', label: 'Autodebet', half: true },
      { k: 'aktif', type: 'check', label: 'Aktif', half: true, def: true },
    ],
  },
  utang: {
    title: (r) => (r.id ? (r.arah === 'Utang' ? 'Ubah utang' : 'Ubah piutang') : 'Catat utang / piutang'),
    fields: [
      { k: 'arah', type: 'seg', options: ['Piutang', 'Utang'], def: 'Piutang' },
      { k: 'nama', label: (v) => (v.arah === 'Utang' ? 'Saya berutang ke' : 'Yang berutang ke saya'), req: true, ph: 'Nama orang' },
      { k: 'jumlah', type: 'money', label: 'Jumlah', req: true, half: true },
      { k: 'terbayar', type: 'money', label: 'Sudah dibayar', half: true, show: (v) => !!v.id },
      { k: 'ket', label: 'Keterangan', ph: 'mis. Pinjam untuk servis motor', half: true },
      { k: 'tanggal', type: 'date', label: 'Tanggal', half: true, def: () => today() },
      { k: 'jatuh_tempo', type: 'date', label: 'Janji dibayar', half: true },
      { k: 'wa', label: 'No. WhatsApp (untuk pengingat)', half: true, ph: '08xxxxxxxxxx' },
      { k: 'dompet', type: 'select', label: (v) => (v.arah === 'Utang' ? 'Uangnya masuk ke dompet' : 'Uangnya keluar dari dompet'), options: () => rel('dompet'), blank: '— Jangan ubah saldo dompet —', show: (v) => !v.id },
      { k: 'lunas', type: 'check', label: 'Lunas', show: (v) => !!v.id },
    ],
  },
  wish: {
    title: (r) => (r.id ? 'Ubah daftar tunggu' : 'Tahan dulu sebelum beli'),
    fields: [
      { k: 'nama', label: 'Barang yang ingin dibeli', req: true, ph: 'mis. Sepatu lari, headphone' },
      { k: 'harga', type: 'money', label: 'Harga', req: true },
      { k: 'tunggu', type: 'select', label: 'Tunggu dulu', half: true, options: [['1', '1 hari'], ['3', '3 hari'], ['7', '7 hari'], ['30', '30 hari']], def: '7' },
      { k: 'ditambahkan', type: 'date', label: 'Mulai ditahan', half: true, def: () => today() },
      { k: 'link', label: 'Link toko (opsional)', ph: 'https://' },
      { k: 'alasan', type: 'textarea', label: 'Kenapa ingin membelinya?', ph: 'Menulis alasan membantu menilai: butuh atau sekadar ingin.' },
      { k: 'status', type: 'select', label: 'Status', half: true, options: ['Menunggu', 'Dibeli', 'Batal'], def: 'Menunggu', show: (v) => !!v.id },
    ],
  },
  aset: {
    title: (r) => (r.id ? 'Ubah aset' : 'Aset baru'),
    fields: [
      { k: 'nama', label: 'Nama aset', req: true, ph: 'mis. Emas Antam, Reksa dana, Motor' },
      { k: 'jenis', type: 'select', label: 'Jenis', half: true, options: ['Emas', 'Investasi', 'Deposito', 'Properti', 'Kendaraan', 'Lainnya'], def: 'Emas' },
      { k: 'likuid', type: 'check', label: 'Bisa dicairkan cepat (dana darurat)', half: true },
      { k: 'gram', type: 'number', label: 'Berat (gram)', half: true, show: (v) => v.jenis === 'Emas' },
      { k: 'harga_gram', type: 'money', label: 'Harga jual per gram', half: true, show: (v) => v.jenis === 'Emas' },
      { k: 'nilai', type: 'money', label: (v) => (v.jenis === 'Emas' ? 'Nilai (kosongkan: dihitung gram × harga)' : 'Nilai sekarang') },
      { k: 'catatan', label: 'Catatan', ph: 'mis. disimpan di Pegadaian / platform' },
    ],
  },
  pos: {
    title: (r) => (r.id ? 'Ubah pos tabungan' : 'Pos tabungan baru'),
    fields: [
      { k: 'nama', label: 'Tujuan menabung', req: true, ph: 'mis. Dana darurat, Umroh' },
      { k: 'target', type: 'money', label: 'Target dana' },
      { k: 'tenggat', type: 'date', label: 'Target tercapai', half: true },
      { k: 'prioritas', type: 'select', label: 'Prioritas', half: true, options: PRIOS, blank: '—' },
      { k: 'status', type: 'select', label: 'Status', half: true, options: ['Belum mulai', 'Berjalan', 'Tercapai', 'Ditunda'], def: 'Berjalan' },
    ],
  },
  dompet: {
    title: (r) => (r.id ? 'Ubah dompet' : 'Dompet baru'),
    fields: [
      { k: 'nama', label: 'Nama', req: true, ph: 'mis. BCA, BRI, GoPay, DANA' },
      { k: 'jenis_akun', type: 'select', label: 'Jenis', options: ['Tunai', 'Rekening Bank', 'E-Wallet', 'Investasi & Emas'], def: 'Rekening Bank' },
      { k: 'saldo_awal', type: 'money', label: 'Saldo awal (saat mulai memakai Life OS)' },
    ],
  },
  kategori: {
    title: () => 'Batas anggaran',
    fields: [
      { k: 'nama', label: 'Kategori', req: true },
      { k: 'tipe', type: 'select', label: 'Tipe', half: true, options: ['Pengeluaran', 'Pemasukan'], def: 'Pengeluaran' },
      { k: 'batas', type: 'money', label: 'Batas per bulan' },
    ],
  },
};

let SHEET = null; // { ds, row, vals }
function openSheet(title, html, after) {
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = html;
  $('#sheet').hidden = false;
  document.body.style.overflow = 'hidden';
  hydrateIcons($('#sheet'));
  if (after) after($('#sheet-body'));
}
function closeSheet() { $('#sheet').hidden = true; document.body.style.overflow = ''; SHEET = null; if (S.dirty) { S.dirty = false; render(); } }

function fieldHtml(f, v) {
  if (f.show && !f.show(v)) return '';
  const label = typeof f.label === 'function' ? f.label(v) : f.label;
  const val = v[f.k];
  const name = `name="${f.k}"`;
  let ctl;
  switch (f.type) {
    case 'seg': return `<div class="seg" data-seg="${f.k}">${f.options.map((o) => `<button type="button" data-v="${esc(o)}" aria-pressed="${val === o}">${esc(o)}</button>`).join('')}</div>`;
    case 'money': ctl = `<div class="money"><input class="input" ${name} inputmode="numeric" autocomplete="off" value="${val ? nf.format(val) : ''}" ${f.req ? 'required' : ''} placeholder="0"></div>`; break;
    case 'select': ctl = `<select class="select" ${name}>${opts(typeof f.options === 'function' ? f.options(v) : f.options, val, f.blank)}</select>`; break;
    case 'date': ctl = `<input class="input" type="date" ${name} value="${esc(String(val || '').slice(0, 10))}">`; break;
    case 'time': ctl = `<input class="input" type="time" ${name} value="${esc(String(val || '').slice(0, 5))}">`; break;
    case 'number': ctl = `<input class="input" type="number" inputmode="decimal" ${name} value="${val ?? ''}">`; break;
    case 'textarea': ctl = `<textarea class="textarea" ${name} ${f.req ? 'required' : ''} placeholder="${esc(f.ph || '')}">${esc(val || '')}</textarea>`; break;
    case 'check': return `<label class="check" ${f.half ? '' : 'style="grid-column:1/-1"'}><input type="checkbox" ${name} ${val ? 'checked' : ''}>${esc(label)}</label>`;
    default: ctl = `<input class="input" ${name} value="${esc(val || '')}" ${f.req ? 'required' : ''} placeholder="${esc(f.ph || '')}" autocomplete="off">`;
  }
  return `<label class="field" ${f.half ? '' : 'style="grid-column:1/-1"'}><span>${esc(label)}</span>${ctl}</label>`;
}

function formHtml(ds, v) {
  const spec = FORMS[ds];
  const fields = spec.fields.map((f) => fieldHtml(f, v)).join('');
  return `<form class="form" data-form="${ds}" novalidate>
    <div class="grid2">${fields}</div>
    <div class="form-foot">
      ${v.id ? `<button type="button" class="btn btn-ghost btn-bad" data-act="delete">${icon('trash')}Hapus</button><a class="btn btn-ghost" href="${notionUrl(v.id)}" target="_blank" rel="noopener">${icon('notion')}Notion</a>` : ''}
      <span class="grow"></span>
      <button type="submit" class="btn btn-pri">${icon('check')}${v.id ? 'Simpan' : 'Catat'}</button>
    </div></form>`;
}

function readForm(form, ds) {
  const v = { ...(SHEET ? SHEET.vals : {}) };
  for (const f of FORMS[ds].fields) {
    const el = form.elements[f.k];
    if (f.type === 'seg' || !el) continue;
    if (f.type === 'check') v[f.k] = el.checked;
    else if (f.type === 'money') v[f.k] = el.value ? Number(el.value.replace(/[^\d]/g, '')) : null;
    else if (f.type === 'number') v[f.k] = el.value === '' ? null : Number(el.value);
    else v[f.k] = el.value || null;
  }
  return v;
}

function openForm(ds, row = {}, preset = {}) {
  const v = { ...row, ...preset };
  for (const f of FORMS[ds].fields) if (v[f.k] == null && f.def != null) v[f.k] = typeof f.def === 'function' ? f.def() : f.def;
  SHEET = { ds, row, vals: v };
  openSheet(FORMS[ds].title(v), (ds === 'trx' && !row.id ? smartBox() : '') + formHtml(ds, v), (b) => {
    const first = b.querySelector(ds === 'trx' && !row.id ? '[name="smart"]' : 'input:not([type=checkbox]),textarea');
    if (first && window.innerWidth > 860) first.focus();
  });
}

function rerenderForm() {
  if (!SHEET) return;
  const form = $('#sheet-body form[data-form]');
  SHEET.vals = readForm(form, SHEET.ds);
  form.outerHTML = formHtml(SHEET.ds, SHEET.vals);
  hydrateIcons($('#sheet-body'));
}

function smartBox() {
  return `<div class="field" style="margin-bottom:14px"><span>Ketik bebas, biar asisten yang isi ✨</span>
    <div class="keybox"><input class="input" name="smart" placeholder="mis. “bakso 25rb gopay” atau tempel notifikasi bank" autocomplete="off"><button type="button" class="btn btn-soft" data-act="smart">Isi</button></div></div>`;
}

async function saveForm(form) {
  const { ds, row } = SHEET;
  const v = readForm(form, ds);
  const spec = FORMS[ds];
  for (const f of spec.fields) if (f.req && (!f.show || f.show(v)) && (v[f.k] == null || v[f.k] === '')) { toast(`${typeof f.label === 'function' ? f.label(v) : f.label} wajib diisi`, true); return; }
  const payload = {};
  for (const f of spec.fields) if (!f.show || f.show(v)) payload[f.k] = v[f.k];
  if (ds === 'trx') {
    if (v.jenis !== 'Transfer') payload.ke_dompet = null;
    if (v.jenis !== 'Tabungan') payload.pos = null;
    if (!payload.nama) payload.nama = v.jenis === 'Pemasukan' ? 'Pemasukan' : v.jenis;
    if (row.id && row.perlu_cek && v.perlu_cek === row.perlu_cek && v.kategori && v.dompet) payload.perlu_cek = false;
  }
  const btn = form.querySelector('[type=submit]'); btn.disabled = true;
  try {
    const j = row.id ? await api(`/api/${ds}/${row.id}`, { method: 'PATCH', body: payload }) : await api(`/api/${ds}`, { method: 'POST', body: payload });
    upsert(ds, j.row);
    closeSheet();
    if (!row.id) setUndo('data baru', async () => { await api(`/api/${ds}/${j.row.id}`, { method: 'DELETE' }); S.data[ds] = S.data[ds].filter((r) => r.id !== j.row.id); S.ver++; render(); });
    else { const prev = Object.fromEntries(Object.keys(payload).map((k) => [k, row[k] ?? null])); setUndo('perubahan', () => quickPatch(ds, row.id, prev, null, true)); }
    toast(row.id ? 'Tersimpan ke Notion ✓' : ds === 'trx' ? `${v.jenis} ${rp(v.jumlah)} tercatat ✓` : 'Ditambahkan ke Notion ✓');
  } catch (e) { toast(e.message, true); btn.disabled = false; }
}

function upsert(ds, row) {
  const arr = S.data[ds];
  const i = arr.findIndex((r) => r.id === row.id);
  if (i >= 0) arr[i] = { ...arr[i], ...row }; else arr.unshift(row);
  if (ds === 'trx') arr.sort(by((t) => t.tanggal || '', -1));
  S.ver++; render();
}

async function quickPatch(ds, id, fields, msg, noUndo) {
  const row = byId(ds, id); if (!row) return;
  const before = { ...row };
  const prev = Object.fromEntries(Object.keys(fields).map((k) => [k, before[k] ?? null]));
  Object.assign(row, fields); S.ver++; render();
  S.pending.add(row.id);
  try {
    const j = await api(`/api/${ds}/${id}`, { method: 'PATCH', body: fields }); upsert(ds, j.row);
    if (!noUndo) {
      const undo = () => quickPatch(ds, id, prev, null, true);
      setUndo(msg || 'perubahan', undo);
      if (msg) toast(msg, false, { label: 'Urungkan', fn: () => { UNDO = null; undo(); } });
    } else if (msg) toast(msg);
  }
  catch (e) { Object.assign(row, before); S.ver++; render(); toast(e.message, true); }
  finally { S.pending.delete(row.id); }
}

/* ---------- Tambah cepat ---------- */
function openAdd() {
  openSheet('Catat cepat', `
    ${smartBox()}
    <div class="quick" style="grid-template-columns:repeat(3,1fr)">
      <button type="button" data-act="new" data-ds="trx" data-jenis="Pengeluaran"><span class="qi out">${icon('arrowUp')}</span>Pengeluaran</button>
      <button type="button" data-act="new" data-ds="trx" data-jenis="Pemasukan"><span class="qi in">${icon('arrowDown')}</span>Pemasukan</button>
      <button type="button" data-act="new" data-ds="trx" data-jenis="Tabungan"><span class="qi info">${icon('piggy')}</span>Setor tabungan</button>
      <button type="button" data-act="new" data-ds="trx" data-jenis="Transfer"><span class="qi acc">${icon('swap')}</span>Pindah dompet</button>
      <button type="button" data-act="new" data-ds="tugas"><span class="qi acc">${icon('check')}</span>Tugas</button>
      <button type="button" data-act="new" data-ds="catatan"><span class="qi acc">${icon('note')}</span>Catatan</button>
      <button type="button" data-act="new" data-ds="tagihan"><span class="qi out">${icon('repeat')}</span>Langganan</button>
      <button type="button" data-act="new" data-ds="proyek"><span class="qi acc">${icon('folder')}</span>Proyek</button>
      <button type="button" data-act="new" data-ds="konten"><span class="qi acc">${icon('video')}</span>Konten</button>
    </div>`, (b) => { const i = b.querySelector('[name=smart]'); if (i && window.innerWidth > 860) i.focus(); });
}

async function runSmart(btn) {
  const input = $('#sheet-body [name=smart]');
  const text = input && input.value.trim();
  if (!text) { toast('Ketik dulu, mis. “bakso 25rb gopay”', true); return; }
  btn.disabled = true;
  try {
    const j = await api('/api/parse', { method: 'POST', body: { text, tz: tzOffset() } });
    const h = j.hasil;
    if (!h.ok) { toast(h.alasan, true); btn.disabled = false; return; }
    openForm('trx', {}, {
      jenis: h.jenis, jumlah: h.jumlah, nama: h.nama, tanggal: String(h.tanggal).slice(0, 10),
      kategori: h.kategori && h.kategori.id, dompet: h.dompet && h.dompet.id, ke_dompet: h.ke_dompet && h.ke_dompet.id,
    });
    if (h.catatan && h.catatan.length) toast(h.catatan.join(' '));
  } catch (e) { toast(e.message, true); btn.disabled = false; }
}
function tzOffset() { const o = -new Date().getTimezoneOffset(); return `${o >= 0 ? '+' : '-'}${pad(Math.floor(Math.abs(o) / 60))}:${pad(Math.abs(o) % 60)}`; }

/* ---------- Palet perintah ---------- */
function openCmdk() {
  $('#cmdk').hidden = false; const q = $('#cmdk-q'); q.value = ''; renderCmdk(''); setTimeout(() => q.focus(), 10);
}
function closeCmdk() { $('#cmdk').hidden = true; }
function renderCmdk(q) {
  const s = q.trim().toLowerCase();
  const nav = [];
  for (const [k, v] of Object.entries(ROUTES)) {
    if (v.tabs) for (const [tk, tl] of v.tabs) nav.push({ t: `${v.title} › ${tl}`, href: `#/${k}/${tk}`, ic: v.icon });
    else nav.push({ t: v.title, href: `#/${k}`, ic: v.icon });
  }
  const cmds = [
    { t: 'Catat pengeluaran', act: 'new', ds: 'trx', jenis: 'Pengeluaran', ic: 'arrowUp' }, { t: 'Catat pemasukan', act: 'new', ds: 'trx', jenis: 'Pemasukan', ic: 'arrowDown' },
    { t: 'Tugas baru', act: 'new', ds: 'tugas', ic: 'check' }, { t: 'Catatan cepat', act: 'new', ds: 'catatan', ic: 'note' },
    { t: 'Langganan / tagihan baru', act: 'new', ds: 'tagihan', ic: 'repeat' }, { t: 'Sinkronkan sekarang dengan Notion', act: 'refresh', ic: 'refresh' },
    { t: 'Mulai fokus 25 menit', act: 'fokus-mulai', ic: 'timer' }, { t: 'Review mingguan', act: 'go', href: '#/asisten/review', ic: 'trend' },
    { t: 'Ciutkan / lebarkan sidebar', act: 'side', ic: 'menu' }, { t: 'Mode privasi (sembunyikan nominal)', act: 'privat', ic: 'eye' },
    { t: 'Ganti tema terang / gelap', act: 'tema', ic: 'moon' }, { t: 'Tema ikuti perangkat', act: 'tema-auto', ic: 'sun' },
    { t: 'Urungkan langkah terakhir', act: 'undo', ic: 'undo' }, { t: 'Pintasan keyboard', act: 'help', ic: 'keyboard' },
    { t: 'Catat utang / piutang', act: 'new', ds: 'utang', ic: 'users' }, { t: 'Patungan / bagi tagihan', act: 'patungan', ic: 'users' },
    { t: 'Tahan dulu sebelum beli (daftar tunggu)', act: 'new', ds: 'wish', ic: 'hourglass' }, { t: 'Aset / emas baru', act: 'new', ds: 'aset', ic: 'gem' },
    { t: 'Simpan potret kekayaan bulan ini', act: 'nw-snap', ic: 'gem' }, { t: 'Unduh cadangan semua data', act: 'ekspor-json', ic: 'download' },
  ];
  let html = '';
  const m = (t) => !s || t.toLowerCase().includes(s);
  if (window.looksLikeQuestion && looksLikeQuestion(q)) html += `<div class="grp">Tanya asisten</div><button data-act="tanya-cmd" data-text="${esc(q)}">${icon('chat')}Tanya: “${esc(q)}”<span class="s">Enter</span></button>`;
  if (s && /\d/.test(s) && !/^(t|tugas|todo)\s/i.test(s) && !(window.looksLikeQuestion && looksLikeQuestion(q))) html += `<div class="grp">Catat cepat</div><button data-act="smart-cmd" data-text="${esc(q)}">${icon('zap')}Catat “${esc(q)}”<span class="s">Enter</span></button>`;
  const c1 = cmds.filter((c) => m(c.t));
  const tq = /^(t|tugas|todo)\s+(.{2,})$/i.exec(q.trim());
  if (tq) html += `<div class="grp">Tugas cepat</div><button data-act="task-cmd" data-text="${esc(tq[2])}">${icon('check')}Buat tugas “${esc(tq[2])}”<span class="s">Enter</span></button>`;
  if (c1.length) html += `<div class="grp">Perintah</div>` + c1.map((c) => `<button data-act="${c.act}" ${c.ds ? `data-ds="${c.ds}"` : ''} ${c.jenis ? `data-jenis="${c.jenis}"` : ''} ${c.href ? `data-href="${c.href}"` : ''}>${icon(c.ic)}${esc(c.t)}</button>`).join('');
  const n1 = nav.filter((n) => m(n.t)).slice(0, s ? 6 : 8);
  if (n1.length) html += `<div class="grp">Buka</div>` + n1.map((n) => `<button data-act="go" data-href="${n.href}">${icon(n.ic)}${esc(n.t)}</button>`).join('');
  if (s.length >= 2) {
    const hits = [];
    for (const t of S.data.trx) if (t.nama.toLowerCase().includes(s)) hits.push({ ds: 'trx', id: t.id, t: t.nama, s: `${rp(t.jumlah)} · ${fmtDate(t.tanggal)}`, ic: 'wallet' });
    for (const t of S.data.tugas) if (t.nama.toLowerCase().includes(s)) hits.push({ ds: 'tugas', id: t.id, t: t.nama, s: t.status, ic: 'check' });
    for (const t of S.data.proyek) if (t.nama.toLowerCase().includes(s)) hits.push({ ds: 'proyek', id: t.id, t: t.nama, s: t.status, ic: 'folder' });
    for (const t of S.data.konten) if (t.nama.toLowerCase().includes(s)) hits.push({ ds: 'konten', id: t.id, t: t.nama, s: t.status, ic: 'video' });
    for (const t of S.data.catatan) if (t.nama.toLowerCase().includes(s)) hits.push({ ds: 'catatan', id: t.id, t: t.nama, s: t.area, ic: 'note' });
    for (const t of S.data.tagihan) if (t.nama.toLowerCase().includes(s)) hits.push({ ds: 'tagihan', id: t.id, t: t.nama, s: t.siklus, ic: 'repeat' });
    for (const t of S.data.utang) if (t.nama.toLowerCase().includes(s) || t.ket.toLowerCase().includes(s)) hits.push({ ds: 'utang', id: t.id, t: `${t.arah}: ${t.nama}`, s: rp(t.jumlah - t.terbayar), ic: 'users' });
    for (const t of S.data.wish) if (t.nama.toLowerCase().includes(s)) hits.push({ ds: 'wish', id: t.id, t: t.nama, s: t.status, ic: 'hourglass' });
    for (const t of S.data.aset) if (t.nama.toLowerCase().includes(s)) hits.push({ ds: 'aset', id: t.id, t: t.nama, s: t.jenis, ic: 'gem' });
    if (hits.length) html += `<div class="grp">Data</div>` + hits.slice(0, 12).map((h) => `<button data-act="edit" data-ds="${h.ds}" data-id="${h.id}">${icon(h.ic)}${esc(h.t)}<span class="s">${esc(h.s || '')}</span></button>`).join('');
  }
  $('#cmdk-list').innerHTML = html || '<div class="empty">Tidak ada hasil.</div>';
  const first = $('#cmdk-list button'); if (first) first.classList.add('on');
}

/* ---------- Aksi ---------- */
function setTheme(t) {
  const r = document.documentElement;
  if (t) r.dataset.theme = t; else delete r.dataset.theme;
  try { t ? localStorage.setItem('lo-tema', t) : localStorage.removeItem('lo-tema'); } catch (e) {}
  if (S.loaded) render();
}
function toggleSide() {
  const r = document.documentElement;
  if (window.innerWidth <= 860) { r.classList.toggle('drawer-open'); return; }
  r.classList.toggle('side-min');
  try { localStorage.setItem('lo-side', r.classList.contains('side-min') ? 'min' : ''); } catch (e) {}
  setTimeout(() => { if (S.loaded) render(); }, 230);
}
function togglePriv() {
  const r = document.documentElement; r.classList.toggle('privat');
  try { localStorage.setItem('lo-privat', r.classList.contains('privat') ? '1' : ''); } catch (e) {}
  toast(r.classList.contains('privat') ? 'Mode privasi aktif: nominal disembunyikan' : 'Nominal ditampilkan');
  if (S.loaded) render();
}
const SHORTCUTS = [
  ['Ctrl K  atau  /', 'Cari & jalankan perintah'], ['C', 'Catat cepat (transaksi, tugas, dll.)'], ['T', 'Tugas baru'], ['N', 'Catatan baru'],
  ['G lalu B / H / K', 'Buka Beranda / Hari Ini / Kalender'], ['G lalu F / P / C', 'Buka Finansial / Pekerjaan / Catatan'], ['G lalu I / A', 'Buka Insight / Asisten'], ['G lalu T / U', 'Buka Tanya Asisten / Kekayaan'],
  ['[', 'Ciutkan / lebarkan sidebar'], ['Shift P', 'Mode privasi (sembunyikan nominal)'], ['Ctrl Z', 'Urungkan langkah terakhir'], ['R', 'Sinkronkan sekarang'],
  ['F', 'Mulai / jeda timer fokus'], ['?', 'Tampilkan daftar ini'], ['Esc', 'Tutup jendela'],
];
function openHelp() {
  openSheet('Pintasan keyboard', `<p class="sub" style="margin:0 0 12px">Terinspirasi Linear & Superhuman: hampir semua bisa tanpa mouse.</p><div class="keys">${SHORTCUTS.map(([k, d]) => `<div><span>${k.split('  ').map((x) => x.split(' ').map((y) => (y === 'lalu' || y === 'atau' || y === '/' ? `<i>${y}</i>` : `<kbd>${esc(y)}</kbd>`)).join(' ')).join(' ')}</span><b>${esc(d)}</b></div>`).join('')}</div>`);
}

const ACT = {
  refresh: () => { toast('Menyinkronkan dengan Notion…'); load(true); },
  side: () => toggleSide(),
  drawer: () => document.documentElement.classList.toggle('drawer-open'),
  privat: () => togglePriv(),
  tema: () => { const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; setTheme(dark ? 'light' : 'dark'); },
  'tema-auto': () => { closeCmdk(); setTheme(null); toast('Tema mengikuti perangkat'); },
  help: () => { closeCmdk(); openHelp(); },
  undo: () => { closeCmdk(); runUndo(); },
  add: () => openAdd(),
  close: () => closeSheet(),
  cmdk: () => openCmdk(),
  'close-cmdk': () => closeCmdk(),
  go: (el) => { closeCmdk(); location.hash = el.dataset.href; },
  new: (el) => { closeCmdk(); openForm(el.dataset.ds, {}, el.dataset.jenis ? { jenis: el.dataset.jenis } : JSON.parse(el.dataset.preset || '{}')); },
  edit: (el) => { closeCmdk(); const r = byId(el.dataset.ds, el.dataset.id); if (r) openForm(el.dataset.ds, r); },
  smart: (el) => runSmart(el),
  'smart-cmd': (el) => { closeCmdk(); openAdd(); $('#sheet-body [name=smart]').value = el.dataset.text; runSmart($('#sheet-body [data-act=smart]')); },
  delete: async (el) => {
    if (!SHEET || !SHEET.row.id) return;
    const { ds, row } = SHEET;
    el.disabled = true;
    try {
      await api(`/api/${ds}/${row.id}`, { method: 'DELETE' });
      S.data[ds] = S.data[ds].filter((r) => r.id !== row.id); S.ver++;
      closeSheet(); render();
      const undo = async () => { const j = await api(`/api/${ds}/${row.id}/pulihkan`, { method: 'POST' }); upsert(ds, j.row); };
      setUndo(`hapus “${row.nama || ''}”`, undo);
      toast('Dihapus (dipindah ke Sampah Notion)', false, { label: 'Urungkan', fn: () => { UNDO = null; undo().then(() => toast('Dipulihkan ✓')).catch((e) => toast(e.message, true)); } });
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'toggle-task': (el) => {
    const t = byId('tugas', el.dataset.id); if (!t) return;
    quickPatch('tugas', t.id, { status: t.status === 'Selesai' ? 'To-do' : 'Selesai' }, t.status === 'Selesai' ? 'Dibuka lagi' : 'Selesai 🎉');
  },
  copy: async (el) => {
    const text = el.dataset.copy != null ? el.dataset.copy : ($(el.dataset.from) || {}).textContent || '';
    try { await navigator.clipboard.writeText(text); toast('Disalin ✓'); } catch (e) { toast('Gagal menyalin; tekan lama lalu salin manual.', true); }
  },
};

document.addEventListener('click', (ev) => {
  const seg = ev.target.closest('[data-seg] button');
  if (seg && SHEET) { SHEET.vals = readForm($('#sheet-body form[data-form]'), SHEET.ds); SHEET.vals[seg.parentElement.dataset.seg] = seg.dataset.v; const f = $('#sheet-body form[data-form]'); f.outerHTML = formHtml(SHEET.ds, SHEET.vals); hydrateIcons($('#sheet-body')); $('#sheet-title').textContent = FORMS[SHEET.ds].title(SHEET.vals); return; }
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act] || (window.PAGE_ACT && window.PAGE_ACT[el.dataset.act]);
  if (fn) { ev.preventDefault(); fn(el, ev); }
});
document.addEventListener('submit', (ev) => {
  // Semua formulir di aplikasi diproses lewat JavaScript; jangan pernah kirim native (isi bisa bocor ke URL).
  ev.preventDefault();
  const f = ev.target.closest('form[data-form]');
  if (f) saveForm(f);
});
document.addEventListener('change', (ev) => { if (window.PAGE_CHANGE) window.PAGE_CHANGE(ev); });
document.addEventListener('input', (ev) => {
  if (ev.target.closest('.money')) {
    const el = ev.target, digits = el.value.replace(/[^\d]/g, '');
    el.value = digits ? nf.format(Number(digits)) : '';
  }
  if (ev.target.id === 'cmdk-q') renderCmdk(ev.target.value);
  if (window.PAGE_INPUT) window.PAGE_INPUT(ev);
});
let gKey = 0;
document.addEventListener('keydown', (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); $('#cmdk').hidden ? openCmdk() : closeCmdk(); return; }
  if (ev.key === 'Escape') { if (!$('#cmdk').hidden) closeCmdk(); else if (!$('#sheet').hidden) closeSheet(); else document.documentElement.classList.remove('drawer-open'); return; }
  const typing = ev.target.closest && ev.target.closest('input,textarea,select,[contenteditable]');
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !typing) { ev.preventDefault(); runUndo(); return; }
  if (!typing && !ev.ctrlKey && !ev.metaKey && !ev.altKey && $('#cmdk').hidden && $('#sheet').hidden) {
    const k = ev.key;
    if (Date.now() - gKey < 1200) {
      const hit = Object.entries(ROUTES).find(([, v]) => v.key === k.toLowerCase());
      const al = ALIAS_KEY[k.toLowerCase()];
      gKey = 0; if (al || hit) { ev.preventDefault(); location.hash = `#/${al || hit[0]}`; } return;
    }
    if (k === 'g' || k === 'G') { gKey = Date.now(); return; }
    const map = { '/': openCmdk, c: openAdd, t: () => openForm('tugas'), n: () => openForm('catatan'), '[': toggleSide, '?': openHelp, r: ACT.refresh, P: togglePriv, f: () => ACT['fokus-toggle'] && ACT['fokus-toggle']() };
    if (map[k]) { ev.preventDefault(); map[k](); return; }
  }
  if (!$('#cmdk').hidden && ['ArrowDown', 'ArrowUp', 'Enter'].includes(ev.key)) {
    const items = $$('#cmdk-list button'); if (!items.length) return;
    let i = items.findIndex((b) => b.classList.contains('on'));
    if (ev.key === 'Enter') { ev.preventDefault(); (items[i] || items[0]).click(); return; }
    ev.preventDefault(); items.forEach((b) => b.classList.remove('on'));
    i = ev.key === 'ArrowDown' ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
    items[i].classList.add('on'); items[i].scrollIntoView({ block: 'nearest' });
  }
  if (ev.key === 'Enter' && ev.target.name === 'smart') { ev.preventDefault(); runSmart($('#sheet-body [data-act=smart]')); }
});
window.addEventListener('hashchange', () => { document.documentElement.classList.remove('drawer-open'); render(); window.scrollTo(0, 0); });
let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { if (S.loaded) render(); }, 200); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncDelta(); });
window.addEventListener('focus', () => syncDelta());

document.addEventListener('DOMContentLoaded', () => {
  hydrateIcons();
  render();
  load(false);
  const q = new URLSearchParams(location.search);
  if (q.get('catat')) { history.replaceState(null, '', location.pathname + location.hash); setTimeout(() => openForm('trx', {}, { jenis: q.get('catat') }), 300); }
});
