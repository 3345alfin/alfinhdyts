/* Life OS fitur3: Google Calendar dua arah, notifikasi push, pusat pengingat, linimasa & blok waktu,
   jam pada tugas, input suara, dan menu yang dirampingkan. Butuh app.js, pages.js, fitur.js, fitur2.js. */
'use strict';

Object.assign(ICONS, {
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2 1.2M17.8 15.3l2 1.2M4.2 16.5l2-1.2M17.8 8.7l2-1.2"/><circle cx="12" cy="12" r="6.8"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
});

/* ================= Jam pada tugas ================= */
const hm2min = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const min2hm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const dotTime = (s) => String(s || '').replace(':', '.');

const _parseQuickTask3 = parseQuickTask;
parseQuickTask = function (text) {
  let t = String(text), jam = null, tgl = null;
  const now = today();
  // "tgl 20" / "tanggal 5": tanggal terdekat yang belum lewat
  const mt = /\b(?:tgl|tanggal)\s*(\d{1,2})\b/i.exec(t);
  if (mt) {
    const n = Number(mt[1]);
    if (n >= 1 && n <= 31) {
      const [y, m] = now.split('-').map(Number);
      let d = new Date(y, m - 1, n);
      if (d.getMonth() !== m - 1 || ymd(d) < now) d = new Date(y, m, n);
      tgl = ymd(d); t = t.replace(mt[0], ' ');
    }
  }
  // "jam 3 sore", "pukul 09.30", "15:00"
  const mj = /\b(?:jam|pukul|pkl\.?)\s*(\d{1,2})(?:[.:](\d{2}))?\s*(pagi|siang|sore|malam)?\b/i.exec(t) || /\b(\d{1,2})[.:](\d{2})\s*(pagi|siang|sore|malam)?\b/.exec(t);
  if (mj) {
    let h = Number(mj[1]); const mi = Number(mj[2] || 0); const w = (mj[3] || '').toLowerCase();
    if ((w === 'sore' || w === 'malam' || (w === 'siang' && h < 11)) && h < 12) h += 12;
    else if (!w && h >= 1 && h <= 6 && /jam|pukul|pkl/i.test(mj[0])) h += 12; // "jam 3" biasanya sore
    if (h <= 23 && mi <= 59) { jam = min2hm(h * 60 + mi); t = t.replace(mj[0], ' '); }
  }
  const q = _parseQuickTask3(t.replace(/\s{2,}/g, ' ').trim());
  if (tgl && !q.tenggat) q.tenggat = tgl;
  if (jam) { q.jam = jam; if (!q.tenggat) q.tenggat = now; }
  return q;
};

const _taskRow3 = taskRow;
taskRow = function (t, opt) {
  const out = _taskRow3(t, opt);
  if (!t.jam || !t.tenggat) return out;
  const lbl = esc(relDay(t.tenggat));
  return out.replace(`>${lbl}</span>`, `>${lbl} · ${esc(dotTime(t.jam))}</span>`);
};

// Memindah tanggal tugas tidak menghapus jamnya.
const _quickPatch3 = quickPatch;
quickPatch = function (ds, id, fields, msg, noUndo) {
  if (ds === 'tugas' && fields && fields.tenggat && !('jam' in fields)) {
    const r = byId('tugas', id);
    if (r && r.jam) fields = { ...fields, jam: r.jam };
  }
  return _quickPatch3(ds, id, fields, msg, noUndo);
};
const _spawnNext3 = spawnNext;
spawnNext = async function (t) {
  if (!t || !t.jam) return _spawnNext3(t);
  const before = new Set(S.data.tugas.map((x) => x.id));
  await _spawnNext3(t);
  const fresh = S.data.tugas.find((x) => !before.has(x.id) && x.nama === t.nama && x.status !== 'Selesai');
  if (fresh && !fresh.jam) quickPatch('tugas', fresh.id, { tenggat: fresh.tenggat, jam: t.jam }, null, true);
};

/* ================= Agenda Google (lewat skrip Google milik pengguna) ================= */
const AG = { ev: [], cals: [], loaded: false, jembatan: null, at: 0, err: null };
const typing = () => { const a = document.activeElement; return !!(a && a.closest && a.closest('input,textarea,select')); };
async function loadAgenda(force) {
  if (!force && Date.now() - AG.at < 90000) return;
  AG.at = Date.now();
  try {
    const j = await api('/api/agenda');
    const sig = JSON.stringify([j.ev, j.jembatan && j.jembatan.last]);
    const changed = sig !== AG.sig;
    Object.assign(AG, { ev: j.ev || [], cals: j.cals || [], jembatan: j.jembatan, loaded: true, err: null, sig });
    if (changed && S.loaded && !typing() && $('#sheet').hidden) render();
  } catch (e) { AG.err = e.message; AG.loaded = true; }
}
const evStartD = (e) => (e.a ? new Date(`${e.s.slice(0, 10)}T00:00:00`) : new Date(e.s));
const evEndD = (e) => (e.a ? new Date(`${(e.e || e.s).slice(0, 10)}T00:00:00`) : new Date(e.e || e.s));
const evHM = (d) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
function eventsOn(d) {
  const a = new Date(`${d}T00:00:00`), b = new Date(`${addDays(d, 1)}T00:00:00`);
  return AG.ev.filter((e) => { const s = evStartD(e), en = evEndD(e); return e.a ? s < b && (en > a || +en === +s && s >= a) : s < b && (en > a || +s >= +a); })
    .sort((x, y) => (x.a === y.a ? evStartD(x) - evStartD(y) : x.a ? -1 : 1));
}
const calName = (e) => AG.cals[e.c] || 'Google Calendar';
const gcalDayUrl = (d) => `https://calendar.google.com/calendar/r/day/${d.replace(/-/g, '/')}`;

KAL_TYPES.splice(0, 0, ['gcal', 'Google', 'gcal']);
const _kalItems3 = kalItems;
kalItems = function (from, to, hide) {
  const map = _kalItems3(from, to, hide), h = new Set(hide || []);
  if (h.has('gcal') || !AG.ev.length) return map;
  AG.ev.forEach((e, i) => {
    let d = e.a ? e.s.slice(0, 10) : ymd(evStartD(e));
    const last = e.a ? addDays((e.e || e.s).slice(0, 10), -1) : d;
    for (let g = 0; d <= last && g < 40; g++, d = addDays(d, 1)) {
      if (d < from || d > to) continue;
      if (!map.has(d)) map.set(d, []);
      map.get(d).push({ ds: 'gcal', id: String(i), act: 'gcal-open', t: `${e.a ? '' : evHM(evStartD(e)) + ' '}${e.t}`, cls: 'gcal', drag: false, o: e.a ? -2 : -1 });
    }
  });
  for (const v of map.values()) v.sort(by((i) => i.o));
  return map;
};

function openEvent(i) {
  const e = AG.ev[Number(i)]; if (!e) return;
  const s = evStartD(e), en = evEndD(e), d = e.a ? e.s.slice(0, 10) : ymd(s);
  const when = e.a ? `${fmtLong(d)} · seharian` : `${fmtLong(d)} · ${evHM(s)}–${evHM(en)}`;
  openSheet(e.t, `<div class="ev-sheet">
    <p class="sub" style="margin:0 0 6px">${icon('clock')}${esc(when)}</p>
    ${e.l ? `<p class="sub" style="margin:0 0 6px">📍 ${esc(e.l)}</p>` : ''}
    <p class="sub" style="margin:0 0 14px">${icon('calendar')}${esc(calName(e))}</p>
    <div class="toolbar" style="margin:0">
      <a class="btn btn-soft" href="${gcalDayUrl(d)}" target="_blank" rel="noopener">${icon('link')}Buka di Google Calendar</a>
      <button type="button" class="btn btn-ghost" data-act="ev-task" data-i="${esc(i)}">${icon('check')}Buat tugas persiapan</button>
    </div></div>`);
}

/* ================= Linimasa hari ini & blok waktu ================= */
const DAY_FROM = 8 * 60, DAY_TO = 21 * 60;
function dayPlan(d) {
  const evs = eventsOn(d);
  const busy = [];
  for (const e of evs) {
    if (e.a) continue;
    const s = evStartD(e), en = evEndD(e);
    const sm = ymd(s) < d ? 0 : s.getHours() * 60 + s.getMinutes();
    const em = ymd(en) > d ? 24 * 60 : en.getHours() * 60 + en.getMinutes();
    busy.push({ s: sm, e: Math.max(em, sm + 15), t: e.t, kind: 'gcal', i: AG.ev.indexOf(e), sub: calName(e) + (e.l ? ' · ' + e.l : '') });
  }
  for (const t of S.data.tugas) {
    if (t.tenggat !== d || !t.jam || t.status === 'Selesai') continue;
    const m = hm2min(t.jam); busy.push({ s: m, e: m + 30, t: t.nama, kind: 'tugas', id: t.id, sub: 'Tugas' });
  }
  busy.sort((a, b) => a.s - b.s);
  const nowM = d === today() ? (() => { const n = new Date(); return Math.ceil((n.getHours() * 60 + n.getMinutes()) / 15) * 15; })() : 0;
  let cur = Math.max(DAY_FROM, nowM);
  const free = [];
  for (const b of busy) { if (b.s - cur >= 30 && cur < DAY_TO) free.push({ s: cur, e: Math.min(b.s, DAY_TO) }); cur = Math.max(cur, b.e); }
  if (DAY_TO - cur >= 30) free.push({ s: cur, e: DAY_TO });
  return { allDay: evs.filter((e) => e.a), busy, free };
}

function timelineCard(d) {
  const p = dayPlan(d);
  const cands = nextTasks().map((x) => x.t).filter((t) => !(t.tenggat === d && t.jam));
  const rows = [];
  for (const e of p.allDay) rows.push({ s: -1, h: `<li class="row click tl-row" data-act="gcal-open" data-id="${AG.ev.indexOf(e)}"><span class="tl-time">Seharian</span><div class="main-t"><div class="t">${esc(e.t)}</div><div class="s">${esc(calName(e))}</div></div><span class="pill gcal">Google</span></li>` });
  for (const b of p.busy) rows.push({ s: b.s, h: `<li class="row click tl-row" ${b.kind === 'gcal' ? `data-act="gcal-open" data-id="${b.i}"` : `data-act="edit" data-ds="tugas" data-id="${b.id}"`}><span class="tl-time">${dotTime(min2hm(b.s))}</span><div class="main-t"><div class="t">${esc(b.t)}</div><div class="s">${esc(b.sub)}${b.kind === 'gcal' ? ` · s/d ${dotTime(min2hm(Math.min(b.e, 1439)))}` : ''}</div></div><span class="pill ${b.kind === 'gcal' ? 'gcal' : 'violet'}">${b.kind === 'gcal' ? 'Google' : 'Tugas'}</span></li>` });
  let k = 0;
  for (const f of p.free.slice(0, 4)) {
    const t = cands[k];
    const len = f.e - f.s;
    rows.push({ s: f.s + 0.5, h: `<li class="row tl-free"><span class="tl-time">${dotTime(min2hm(f.s))}</span><div class="main-t"><div class="t">Waktu kosong ${len >= 60 ? `${Math.floor(len / 60)} jam${len % 60 ? ' ' + (len % 60) + ' mnt' : ''}` : len + ' mnt'}</div><div class="s">${t ? `Saran: ${esc(t.nama)}` : 'Cocok untuk istirahat atau kerja mendalam'}</div></div>${t ? `<button type="button" class="btn btn-sm btn-soft" data-act="blok" data-id="${t.id}" data-d="${d}" data-jam="${min2hm(f.s)}">${icon('timer')}Jadwalkan ${dotTime(min2hm(f.s))}</button>` : ''}</li>` });
    if (t) k++;
  }
  rows.sort((a, b) => a.s - b.s);
  const hint = !AG.jembatan ? `<p class="sub" style="margin:10px 0 0">Acara Google Calendar belum tersambung. <a class="link" href="#/pengaturan/google">Sambungkan sekali, gratis →</a></p>` : '';
  return card('s12', d === today() ? 'Linimasa hari ini' : `Linimasa ${esc(fmtLong(d))}`, (rows.length ? `<ul class="list tl-list">${rows.map((r) => r.h).join('')}</ul>` : emptyState('calendar', 'Belum ada jadwal', 'Beri jam pada tugas, atau sambungkan Google Calendar.')) + hint,
    `<span class="muted" style="font-size:12.5px">Blok waktu: tugas dijadwalkan ke jam kosong, lalu diingatkan</span>`, 'clock');
}

const _rencana3 = PAGES['hariini/rencana'].render;
PAGES['hariini/rencana'].render = function () {
  const html = _rencana3.call(this);
  const at = html.indexOf('<section class="card s12">');
  const add = timelineCard(today());
  return at > 0 ? html.slice(0, at) + add + html.slice(at) : html.replace(/<\/div>\s*$/, `${add}</div>`);
};

function agendaCard() {
  const now = new Date(), d0 = today(), d1 = addDays(d0, 1);
  const items = [];
  for (const d of [d0, d1]) {
    for (const e of eventsOn(d)) if (e.a || evEndD(e) > now) items.push({ d, k: e.a ? `${d} ` : `${d}T${evHM(evStartD(e))}`, h: `<li class="row click" data-act="gcal-open" data-id="${AG.ev.indexOf(e)}"><span class="tl-time">${e.a ? 'Seharian' : evHM(evStartD(e))}</span><div class="main-t"><div class="t">${esc(e.t)}</div><div class="s">${d === d0 ? 'Hari ini' : 'Besok'} · ${esc(calName(e))}</div></div></li>` });
    for (const t of S.data.tugas) if (t.tenggat === d && t.jam && t.status !== 'Selesai') items.push({ d, k: `${d}T${dotTime(t.jam)}`, h: `<li class="row click" data-act="edit" data-ds="tugas" data-id="${t.id}"><span class="tl-time">${esc(dotTime(t.jam))}</span><div class="main-t"><div class="t">${esc(t.nama)}</div><div class="s">${d === d0 ? 'Hari ini' : 'Besok'} · tugas</div></div></li>` });
  }
  const seen = new Set();
  const list = items.sort(by((x) => x.k)).filter((x) => !seen.has(x.h) && seen.add(x.h)).slice(0, 5);
  if (!list.length && !AG.jembatan) return '';
  return card('s6', 'Jadwal berikutnya', list.length ? `<ul class="list">${list.map((x) => x.h).join('')}</ul>` : emptyState('calendar', 'Tidak ada jadwal hari ini & besok', ''), '<a class="link" href="#/hariini/rencana">Linimasa →</a>', 'calendar');
}
const _beranda3 = PAGES.beranda.render;
PAGES.beranda.render = function () {
  const html = _beranda3.call(this);
  const add = agendaCard(); if (!add) return html;
  const i = html.indexOf('next-card');
  const at = i > 0 ? html.lastIndexOf('<section', i) : -1;
  return at > 0 ? html.slice(0, at) + add + html.slice(at) : html;
};

/* ================= Notifikasi push ================= */
const PUSH = { ok: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, reg: null, sub: null, st: null, err: null, busy: false, loaded: false };
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const u8b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64u8 = (s) => { const t = s.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(t + '='.repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0)); };
function deviceLabel() {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || isIOS ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Perangkat';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return `${os} · ${br}${isStandalone() ? ' (aplikasi)' : ''}`;
}
async function swReg() {
  if (!('serviceWorker' in navigator)) return null;
  if (!PUSH.reg) PUSH.reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  return PUSH.reg;
}
async function pushRefresh(rerender) {
  PUSH.err = null;
  try {
    const reg = PUSH.ok ? await swReg() : null;
    PUSH.sub = reg ? await reg.pushManager.getSubscription() : null;
  } catch (e) { PUSH.sub = null; PUSH.swErr = e.message; }
  try {
    PUSH.st = await api('/api/push/status', { method: 'POST', body: { endpoint: PUSH.sub ? PUSH.sub.endpoint : null } });
    // Kunci server berganti (mis. token diganti): langganan lama tidak berlaku, daftar ulang diam-diam.
    const key = PUSH.sub && PUSH.sub.options && PUSH.sub.options.applicationServerKey;
    if (key && Notification.permission === 'granted' && u8b64(key) !== PUSH.st.pub) { await PUSH.sub.unsubscribe(); PUSH.sub = null; await pushEnable(true); return; }
  } catch (e) { PUSH.err = e.message; }
  PUSH.loaded = true;
  if (rerender && route().r === 'pengaturan' && !typing()) render();
}
const myDevice = () => (PUSH.st && PUSH.st.perangkat.find((d) => d.me)) || null;
async function pushEnable(silent) {
  if (!PUSH.ok) { toast(isIOS && !isStandalone() ? 'Di iPhone, pasang dulu Life OS ke Layar Utama, lalu buka dari ikonnya.' : 'Browser ini belum mendukung notifikasi push.', true); return; }
  if (PUSH.busy) return; PUSH.busy = true;
  try {
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') { toast('Izin notifikasi belum diberikan. Izinkan di pengaturan browser/HP, lalu coba lagi.', true); return; }
    const reg = await swReg(); await navigator.serviceWorker.ready;
    const st = PUSH.st || await api('/api/push/status', { method: 'POST', body: {} });
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && u8b64(sub.options.applicationServerKey) !== st.pub) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u8(st.pub) });
    const j = await api('/api/push/daftar', { method: 'POST', body: { sub: sub.toJSON(), label: deviceLabel() } });
    PUSH.sub = sub;
    if (!silent) {
      await api('/api/push/tes', { method: 'POST', body: { id: j.perangkat.id } }).catch(() => {});
      toast('Notifikasi aktif di perangkat ini ✓ Notifikasi uji dikirim.');
    }
  } catch (e) { toast('Gagal mengaktifkan notifikasi: ' + e.message, true); }
  finally { PUSH.busy = false; await pushRefresh(true); }
}
async function pushDisable(id) {
  try {
    const d = PUSH.st && PUSH.st.perangkat.find((x) => x.id === id);
    await api('/api/push/hapus', { method: 'POST', body: { id } });
    if (d && d.me && PUSH.sub) await PUSH.sub.unsubscribe().catch(() => {});
    toast(d && d.email ? 'Pengingat email dihapus. Ubah KIRIM_EMAIL di skrip Google agar tidak dibuat lagi.' : 'Perangkat dihapus dari daftar notifikasi');
  } catch (e) { toast(e.message, true); }
  await pushRefresh(true);
}

const NOTIF_LBL = [
  ['pagi', 'Briefing pagi', 'Ringkasan acara, tugas, dan tagihan hari ini'],
  ['acara', 'Acara Google Calendar', 'Sebelum acara dimulai'],
  ['tugas', 'Tugas berjam', 'Sebelum jam tugas'],
  ['tagihan', 'Tagihan, uji coba & utang', 'Jatuh tempo hari ini/besok, uji coba hampir habis'],
  ['malam', 'Tutup hari', 'Malam hari bila belum mencatat uang atau tugas tersisa'],
  ['mingguan', 'Review mingguan', 'Minggu malam'],
];
function prefsForm(dev) {
  const p = dev.prefs;
  return `<form class="prefs" data-prefs="${esc(dev.id)}">
    <div class="pref-list">${NOTIF_LBL.map(([k, l, s]) => `<label class="pref"><input type="checkbox" name="${k}" ${p.on[k] ? 'checked' : ''}><span><b>${l}</b><small>${s}</small></span></label>`).join('')}</div>
    <div class="grid2" style="margin-top:12px">
      <label class="field"><span>Jam briefing pagi</span><input class="input" type="time" name="jpagi" value="${esc(p.pagi)}"></label>
      <label class="field"><span>Jam tutup hari</span><input class="input" type="time" name="jmalam" value="${esc(p.malam)}"></label>
      <label class="field"><span>Ingatkan acara & tugas</span><select class="select" name="lead">${[5, 10, 15, 30, 60].map((m) => `<option value="${m}" ${p.lead === m ? 'selected' : ''}>${m} menit sebelumnya</option>`).join('')}</select></label>
      <div class="field" style="align-self:end"><button type="button" class="btn btn-pri" data-act="pref-save" data-id="${esc(dev.id)}">${icon('check')}Simpan pengaturan</button></div>
    </div></form>`;
}
function bridgeState() {
  const j = (PUSH.st && PUSH.st.jembatan) || AG.jembatan;
  if (!j || !j.last) return { on: false, txt: 'Belum tersambung' };
  const age = (Date.now() - Date.parse(j.last)) / 60000;
  return { on: age < 40, txt: `${age < 40 ? 'Aktif' : 'Terhenti'} · terakhir ${timeAgo(j.last)}`, j };
}

PAGES['pengaturan/notifikasi'] = {
  title: 'Notifikasi', sub: 'Pengingat langsung ke HP dan laptop, walau Life OS sedang tidak dibuka',
  render() {
    if (!PUSH.loaded) { pushRefresh(true); return `<section class="card">${emptyState('bell', 'Memeriksa status notifikasi…', '')}</section>`; }
    const me = myDevice(), br = bridgeState();
    const perm = PUSH.ok ? Notification.permission : 'unsupported';
    let here;
    if (!PUSH.ok && isIOS && !isStandalone()) here = `<p class="sub" style="margin:0 0 10px">iPhone hanya mengizinkan notifikasi untuk web yang dipasang di Layar Utama (iOS 16.4 ke atas).</p>
      <ol class="steps"><li>Buka alamat ini di <b>Safari</b>.</li><li>Ketuk <b>Bagikan</b> → <b>Tambah ke Layar Utama</b>.</li><li>Buka Life OS dari ikon baru di Layar Utama, masuk, lalu kembali ke halaman ini dan ketuk <b>Aktifkan</b>.</li></ol>`;
    else if (!PUSH.ok) here = '<p class="sub" style="margin:0">Browser ini belum mendukung notifikasi push. Pakai Chrome, Edge, Firefox, atau Safari terbaru.</p>';
    else if (perm === 'denied') here = '<p class="sub" style="margin:0">Notifikasi diblokir untuk situs ini. Buka ikon gembok di bilah alamat (atau Pengaturan HP → Notifikasi → Life OS), izinkan notifikasi, lalu muat ulang halaman.</p>';
    else if (me && me.aktif) here = `<div class="push-on"><span class="qi in">${icon('bell')}</span><div><b>Aktif di perangkat ini</b><span>${esc(me.label)}</span></div></div>
      <div class="toolbar" style="margin:12px 0 0"><button type="button" class="btn btn-soft" data-act="push-tes" data-id="${esc(me.id)}">${icon('zap')}Kirim notifikasi uji</button><button type="button" class="btn btn-ghost" data-act="push-off" data-id="${esc(me.id)}">Matikan di perangkat ini</button></div>
      ${me.err ? `<p class="sub out" style="margin:8px 0 0">${esc(me.err)}</p>` : ''}`;
    else here = `<p class="sub" style="margin:0 0 12px">Aktifkan untuk menerima briefing pagi, pengingat acara & tugas, tagihan jatuh tempo, dan pengingat tutup hari.</p>
      <button type="button" class="btn btn-pri" data-act="push-on">${icon('bell')}Aktifkan notifikasi di perangkat ini</button>`;
    const devs = (PUSH.st && PUSH.st.perangkat) || [];
    return `<div class="grid">
      ${card('s6', 'Perangkat ini', here + (PUSH.err || PUSH.swErr ? `<p class="sub out" style="margin:10px 0 0">${esc(PUSH.err || 'Service worker tidak bisa dipasang di browser ini: ' + PUSH.swErr)}</p>` : ''), '', 'phone')}
      ${card('s6', 'Penjadwal pengingat', `<div class="push-on"><span class="qi ${br.on ? 'in' : 'out'}">${icon('clock')}</span><div><b>Jembatan Google: ${esc(br.txt)}</b><span>${br.on ? 'Server memeriksa pengingat tiap ±10 menit.' : 'Pengingat terjadwal (briefing pagi, jam acara, tagihan) dijalankan oleh skrip Google gratis milik Anda.'}</span></div></div>
        ${br.on ? '' : `<a class="btn btn-soft" style="margin-top:12px" href="#/pengaturan/google">${icon('calendar')}Pasang skrip (sekalian sambungkan Google Calendar)</a>`}
        <p class="sub" style="margin:12px 0 0">Tanpa skrip, notifikasi uji tetap jalan dan pusat pengingat ${icon('bell')} di atas tetap menampilkan semuanya saat Life OS dibuka.</p>`, '', 'clock')}
      ${me && me.aktif ? card('s12', 'Jenis pengingat di perangkat ini', prefsForm(me), '', 'bell') : ''}
      ${card('s12', 'Semua penerima', devs.length ? `<ul class="list">${devs.map((d) => `<li class="row"><span class="av">${d.email ? '✉️' : /iPhone|Android|iPad/.test(d.label) ? '📱' : '💻'}</span><div class="main-t"><div class="t">${esc(d.label)}${d.me ? ' <span class="pill violet">perangkat ini</span>' : ''}</div><div class="s">${d.aktif ? 'Aktif' : 'Nonaktif'}${d.err ? ' · ' + esc(d.err) : ''} · ${NOTIF_LBL.filter(([k]) => d.prefs.on[k]).map(([, l]) => l).join(', ') || 'semua jenis dimatikan'}</div></div>
          ${d.email && !d.me ? `<details class="row-more"><summary class="btn btn-sm btn-ghost">Atur</summary>${prefsForm(d)}</details>` : ''}<button type="button" class="btn btn-sm btn-ghost" data-act="push-off" data-id="${esc(d.id)}" aria-label="Hapus ${esc(d.label)}">${icon('trash')}</button></li>`).join('')}</ul>` : emptyState('bell', 'Belum ada perangkat', 'Aktifkan notifikasi di HP dan laptop yang Anda pakai.'), '', 'users')}
    </div>`;
  },
};

/* ================= Pengaturan › Google Calendar ================= */
PAGES['pengaturan/google'] = {
  title: 'Google Calendar', sub: 'Sinkron dua arah lewat skrip Google gratis di akun Anda sendiri',
  render() {
    const br = bridgeState(), j = br.j || {};
    if (!AG.loaded) loadAgenda(true);
    const evN = AG.ev.length;
    return `<div class="grid">
      ${card('s12', 'Status', `<div class="kpis2">${stat('Jembatan', esc(br.txt), br.on ? 'in' : 'out')}${stat('Acara Google tersalin', evN)}${stat('Kalender dibaca', AG.cals.length)}${stat('Email pengingat', j.email ? 'Aktif' : 'Mati')}</div>
        ${AG.cals.length ? `<p class="sub" style="margin:12px 0 0">Dibaca: ${AG.cals.map(esc).join(', ')}</p>` : ''}`, `<button type="button" class="btn btn-sm btn-ghost" data-act="ag-reload">${icon('refresh')}Muat ulang</button>`, 'calendar')}
      ${card('s12', 'Yang terjadi setelah tersambung', `<div class="flow">
          <div><span class="qi info">${icon('calendar')}</span><b>Google → Life OS</b><span>Acara semua kalender Anda (7 hari lalu s/d 60 hari ke depan) tampil di Agenda › Kalender, Linimasa hari ini, dan Beranda.</span></div>
          <div><span class="qi acc">${icon('check')}</span><b>Life OS → Google</b><span>Tugas bertenggat, tagihan, akhir uji coba, janji utang, jadwal tayang, dan tenggat proyek muncul di kalender Google bernama <b>Life OS</b>. Tugas berjam jadi acara 30 menit dengan pengingat.</span></div>
          <div><span class="qi in">${icon('bell')}</span><b>Pengingat terjadwal</b><span>Tiap 10 menit server mengirim notifikasi yang sudah waktunya ke perangkat Anda.</span></div>
          <div><span class="qi out">${icon('mail')}</span><b>Opsional: email</b><span>Ubah <code>KIRIM_EMAIL</code> jadi <code>true</code> agar briefing pagi & tagihan juga masuk Gmail.</span></div>
        </div>`, '', 'zap')}
      <section class="card s12"><div class="card-h"><h3>${icon('key')}Pasang (sekali, ±3 menit)</h3></div>
        <ol class="steps">
          <li>Buka <a class="link" href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a>. Bila sudah punya proyek <b>Life OS Gmail</b>, buka proyek itu. Bila belum, buat proyek baru bernama <b>Life OS Google</b>.</li>
          <li>Hapus seluruh isi editor, tempel kode di bawah, lalu simpan (Ctrl S).</li>
          <li>⚙️ Project Settings → <b>Script properties</b>: pastikan ada <code>LIFEOS_KEY</code> berisi kunci dari <a class="link" href="#/asisten/otomatis">Asisten › Otomatisasi</a>. Zona waktu proyek: <b>(GMT+07:00) Jakarta</b>.</li>
          <li>Kembali ke editor, pilih fungsi <b>pasangJadwal</b> → <b>Run</b> → izinkan akses (Gmail, Kalender, kirim email ke Anda sendiri). Semua berjalan di akun Google Anda; tidak ada pihak lain.</li>
          <li>Selesai. Dalam beberapa detik status di atas berubah jadi <b>Aktif</b>, lalu kalender <b>Life OS</b> muncul di Google Calendar.</li>
        </ol>
        ${copyBlock('gas3', gasCode())}
        <p class="sub" style="margin:10px 0 0">Skrip ini menggantikan skrip Gmail lama (pencatatan email bank tetap ada di dalamnya). Atur <code>CATAT_GMAIL</code>, <code>SINKRON_KALENDER</code>, dan <code>KIRIM_EMAIL</code> di baris atas sesuai kebutuhan.</p></section>
    </div>`;
  },
};

// Skrip Google gabungan: Gmail → transaksi, Google Calendar ⇄ Life OS, penjadwal notifikasi.
gasCode = function () {
  return `// Life OS · Jembatan Google (gratis, berjalan sendiri tiap 10 menit di akun Google Anda)
//  - Gmail: email notifikasi bank & e-wallet dicatat jadi transaksi
//  - Google Calendar -> Life OS: acara Anda tampil di Kalender & Linimasa Life OS
//  - Life OS -> Google Calendar: tugas, tagihan, janji utang, jadwal tayang masuk kalender "Life OS"
//  - Pengingat: memicu notifikasi push ke HP/laptop yang mengaktifkan notifikasi
// Pasang: Project Settings -> Script properties -> LIFEOS_KEY = kunci otomatisasi. Lalu Run: pasangJadwal
const LIFEOS = '${SITE()}';
const CATAT_GMAIL = true;
const SINKRON_KALENDER = true;
const KIRIM_EMAIL = false; // true = briefing pagi, tagihan & review mingguan juga dikirim ke Gmail Anda
const NAMA_KALENDER = 'Life OS';
const LABEL = 'LifeOS-tercatat';
const PENGIRIM = ['bca.co.id', 'klikbca.com', 'bri.co.id', 'bankbsi.co.id', 'gojek.com', 'gopay.co.id', 'dana.id', 'ovo.id', 'shopee.co.id', 'shopeepay.co.id', 'linkaja.id'];

function pasangJadwal() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('jalankan').timeBased().everyMinutes(10).create();
  jalankan();
}

function jalankan() {
  if (CATAT_GMAIL) { try { catatTransaksi(); } catch (e) { console.error('Gmail: ' + e); } }
  sinkron();
}

function kunci_() {
  const k = PropertiesService.getScriptProperties().getProperty('LIFEOS_KEY');
  if (!k) throw new Error('Isi LIFEOS_KEY di Project Settings -> Script properties.');
  return k;
}

function kirim_(path, body) {
  const res = UrlFetchApp.fetch(LIFEOS + path, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + kunci_() }, payload: JSON.stringify(body),
  });
  let j = {};
  try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) { j = {}; }
  if (res.getResponseCode() >= 300) throw new Error(j.error || j.pesan || ('Life OS menjawab ' + res.getResponseCode()));
  return j;
}

function catatTransaksi() {
  const label = GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  const q = 'newer_than:3d -label:' + LABEL + ' {' + PENGIRIM.map((d) => 'from:' + d).join(' ') + '}';
  const tz = Session.getScriptTimeZone();
  for (const th of GmailApp.search(q, 0, 25)) {
    const items = th.getMessages().map((m) => ({
      text: (m.getSubject() + '\\n' + m.getFrom() + '\\n' + m.getPlainBody()).slice(0, 5000),
      ref: 'gmail:' + m.getId(),
      tanggal: Utilities.formatDate(m.getDate(), tz, "yyyy-MM-dd'T'HH:mm:ssXXX"),
      tz: Utilities.formatDate(m.getDate(), tz, 'XXX'),
      sumber: 'Gmail',
    }));
    try { console.log(kirim_('/api/ingest', { items }).pesan); th.addLabel(label); }
    catch (e) { console.error(e); }
  }
}

function sinkron() {
  const tz = Session.getScriptTimeZone();
  const body = { versi: '1', email: KIRIM_EMAIL, mirror: SINKRON_KALENDER };
  if (SINKRON_KALENDER) {
    const dari = new Date(Date.now() - 7 * 864e5), sampai = new Date(Date.now() + 60 * 864e5);
    const cals = CalendarApp.getAllCalendars().filter((c) => c.getName() !== NAMA_KALENDER && !c.isHidden());
    const ev = [];
    cals.forEach((c, i) => c.getEvents(dari, sampai).forEach((e) => {
      if (ev.length >= 600) return;
      const a = e.isAllDayEvent();
      const f = (d) => Utilities.formatDate(d, tz, a ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm:ssXXX");
      ev.push({ id: e.getId() + '@' + e.getStartTime().getTime(), t: e.getTitle(), a: a,
        s: f(a ? e.getAllDayStartDate() : e.getStartTime()), e: f(a ? e.getAllDayEndDate() : e.getEndTime()),
        c: i, l: e.getLocation() || '' });
    }));
    body.events = ev;
    body.cals = cals.map((c) => c.getName());
  }
  const j = kirim_('/api/tick', body);
  console.log(j.pesan);
  if (KIRIM_EMAIL && j.email && j.email.length) {
    const saya = Session.getEffectiveUser().getEmail();
    j.email.forEach((n) => MailApp.sendEmail(saya, '[Life OS] ' + n.title, n.body + '\\n\\n' + n.url));
  }
  if (SINKRON_KALENDER && j.mirror) cerminkan_(j.mirror);
}

function cerminkan_(items) {
  let cal = CalendarApp.getCalendarsByName(NAMA_KALENDER)[0];
  if (!cal) cal = CalendarApp.createCalendar(NAMA_KALENDER, { color: CalendarApp.Color.PURPLE, summary: 'Diisi otomatis oleh Life OS. Ubah datanya di Life OS, bukan di sini.' });
  const dari = new Date(Date.now() - 8 * 864e5), sampai = new Date(Date.now() + 62 * 864e5);
  const ada = {};
  cal.getEvents(dari, sampai).forEach((e) => {
    const k = e.getTag('lifeos');
    if (!k) return;
    if (ada[k]) e.deleteEvent(); else ada[k] = e;
  });
  const mau = {};
  items.forEach((it) => {
    mau[it.id] = true;
    const tanda = it.d + '|' + (it.jam || '') + '|' + it.t;
    const lama = ada[it.id];
    if (lama && lama.getTag('lifeos_v') === tanda) return;
    if (lama) lama.deleteEvent();
    const p = it.d.split('-').map(Number);
    let n;
    if (it.jam) {
      const h = it.jam.split(':').map(Number);
      const mulai = new Date(p[0], p[1] - 1, p[2], h[0], h[1]);
      n = cal.createEvent(it.t, mulai, new Date(mulai.getTime() + 30 * 60000), { description: it.ket });
      n.addPopupReminder(10);
    } else {
      n = cal.createAllDayEvent(it.t, new Date(p[0], p[1] - 1, p[2]), { description: it.ket });
    }
    n.setTag('lifeos', it.id);
    n.setTag('lifeos_v', tanda);
  });
  Object.keys(ada).forEach((k) => { if (!mau[k]) ada[k].deleteEvent(); });
}`;
};

/* ================= Pusat pengingat (lonceng) ================= */
function upcomingSoon() {
  const now = Date.now(), out = [];
  for (const e of AG.ev) { if (e.a) continue; const s = +evStartD(e); if (s > now - 5 * 60000 && s < now + 3 * 3600000) out.push({ s, t: e.t, i: AG.ev.indexOf(e), kind: 'gcal' }); }
  const d = today();
  for (const t of S.data.tugas) if (t.tenggat === d && t.jam && t.status !== 'Selesai') { const s = +new Date(`${d}T${t.jam}:00`); if (s > now - 5 * 60000 && s < now + 3 * 3600000) out.push({ s, t: t.nama, id: t.id, kind: 'tugas' }); }
  return out.sort((a, b) => a.s - b.s);
}
let bellAt = 0;
function updateBell(force) {
  if (!S.loaded || (!force && Date.now() - bellAt < 20000)) return;
  bellAt = Date.now();
  let n = 0;
  try { n = insights(calc()).filter((x) => x[0] === 'bad' || x[0] === 'warn').length + upcomingSoon().filter((x) => x.s < Date.now() + 3600000).length; } catch (e) { n = 0; }
  const b = $('#bell-n'); if (!b) return;
  b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n);
}
function openBell() {
  const c = calc(), ins = insights(c), soon = upcomingSoon();
  const cls = { bad: 'out', warn: 'warn', ok: 'in', '': 'acc' };
  const me = myDevice();
  openSheet('Pusat pengingat', `
    ${soon.length ? `<div class="day-h"><span>Segera</span></div><ul class="list">${soon.map((x) => `<li class="row click" ${x.kind === 'gcal' ? `data-act="gcal-open" data-id="${x.i}"` : `data-act="edit" data-ds="tugas" data-id="${x.id}"`}><span class="tl-time">${evHM(new Date(x.s))}</span><div class="main-t"><div class="t">${esc(x.t)}</div><div class="s">${x.kind === 'gcal' ? 'Google Calendar' : 'Tugas'} · ${Math.max(0, Math.round((x.s - Date.now()) / 60000))} menit lagi</div></div></li>`).join('')}</ul>` : ''}
    <div class="day-h"><span>Perlu perhatian</span></div>
    ${ins.length ? `<ul class="list">${ins.map(([k, ic, txt]) => `<li class="row"><span class="qi ${cls[k] || 'acc'}">${icon(ic)}</span><div class="main-t"><div class="t" style="white-space:normal;font-weight:550">${esc(txt)}</div></div></li>`).join('')}</ul>` : emptyState('check', 'Semua aman', 'Tidak ada yang perlu ditindaklanjuti sekarang.')}
    <div class="toolbar" style="margin:14px 0 0">${me && me.aktif ? `<span class="pill green">${icon('bell')}Notifikasi aktif di perangkat ini</span>` : `<button type="button" class="btn btn-pri" data-act="push-on">${icon('bell')}Kirim juga ke perangkat ini</button>`}<a class="btn btn-ghost" href="#/pengaturan/notifikasi" data-act="close-go">Pengaturan</a></div>`);
}

/* ================= Input suara di palet perintah ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let REC = null;
function micBtn() {
  const box = document.querySelector('.cmdk-in');
  if (!SR || !box || box.querySelector('.mic')) return;
  box.insertAdjacentHTML('beforeend', `<button type="button" class="icon-btn mic" data-act="mic" aria-label="Ucapkan perintah" title="Ucapkan, mis. “bakso 25 ribu gopay” atau “rapat klien besok jam 3”">${icon('mic')}</button>`);
}

/* ================= Aksi ================= */
Object.assign(ACT, {
  notif: () => { updateBell(true); openBell(); },
  'push-on': () => { closeSheet(); pushEnable(false); },
  'close-go': (el) => { closeSheet(); location.hash = el.getAttribute('href'); },
  'gcal-open': (el) => openEvent(el.dataset.id),
  mic: (el) => {
    if (!SR) return;
    if (REC) { REC.stop(); return; }
    const q = $('#cmdk-q');
    REC = new SR(); REC.lang = 'id-ID'; REC.interimResults = true; REC.maxAlternatives = 1;
    el.classList.add('on');
    REC.onresult = (e) => { const t = [...e.results].map((r) => r[0].transcript).join(''); q.value = t; renderCmdk(t); };
    REC.onerror = (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Mikrofon: ' + (e.error === 'not-allowed' ? 'izin ditolak' : e.error), true); };
    REC.onend = () => { el.classList.remove('on'); REC = null; q.focus(); };
    try { REC.start(); } catch (e) { REC = null; el.classList.remove('on'); }
  },
});
Object.assign(window.PAGE_ACT, {
  'push-tes': async (el) => { try { await api('/api/push/tes', { method: 'POST', body: { id: el.dataset.id } }); toast('Notifikasi uji dikirim. Cek bilah notifikasi.'); } catch (e) { toast(e.message, true); } },
  'push-off': (el) => pushDisable(el.dataset.id),
  'pref-save': async (el) => {
    const f = el.closest('form[data-prefs]'); if (!f) return;
    const on = {}; for (const [k] of NOTIF_LBL) on[k] = !!(f.elements[k] && f.elements[k].checked);
    el.disabled = true;
    try {
      await api('/api/push/pengaturan', { method: 'POST', body: { id: el.dataset.id, endpoint: PUSH.sub ? PUSH.sub.endpoint : null, prefs: { on, pagi: f.elements.jpagi.value, malam: f.elements.jmalam.value, lead: Number(f.elements.lead.value) } } });
      toast('Pengaturan notifikasi tersimpan ✓'); await pushRefresh(true);
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'ag-reload': () => { loadAgenda(true); pushRefresh(true); toast('Memuat ulang status…'); },
  blok: (el) => quickPatch('tugas', el.dataset.id, { tenggat: el.dataset.d, jam: el.dataset.jam }, `Dijadwalkan jam ${dotTime(el.dataset.jam)}${AG.jembatan ? ', akan muncul di Google Calendar' : ''}`),
  'ev-task': async (el) => {
    const e = AG.ev[Number(el.dataset.i)]; if (!e) return;
    const d = e.a ? e.s.slice(0, 10) : ymd(evStartD(e));
    closeSheet();
    openForm('tugas', {}, { nama: `Persiapan: ${e.t}`, tenggat: d < today() ? today() : d, prioritas: 'Sedang', status: 'To-do' });
  },
});

// Palet perintah: perintah tambahan
const _renderCmdk3 = renderCmdk;
renderCmdk = function (q) {
  _renderCmdk3(q);
  const s = String(q || '').trim().toLowerCase();
  const extra = [
    { t: 'Pengaturan notifikasi', href: '#/pengaturan/notifikasi', ic: 'bell' },
    { t: 'Sambungkan Google Calendar', href: '#/pengaturan/google', ic: 'calendar' },
    { t: 'Linimasa & blok waktu hari ini', href: '#/hariini/rencana', ic: 'clock' },
  ].filter((c) => !s || c.t.toLowerCase().includes(s));
  if (!extra.length) return;
  const list = $('#cmdk-list');
  list.insertAdjacentHTML('beforeend', `<div class="grp">Notifikasi & kalender</div>${extra.map((c) => `<button data-act="go" data-href="${c.href}">${icon(c.ic)}${esc(c.t)}</button>`).join('')}`);
};
const _openCmdk3 = openCmdk;
openCmdk = function () { micBtn(); hydrateIcons($('#cmdk')); return _openCmdk3(); };

// Halaman lama di alamat baru (menu dirampingkan)
for (const [from, to] of [['kalender', 'hariini/kalender'], ['tanya', 'asisten/tanya'], ['insight/keuangan', 'asisten/keuangan'], ['insight/produktivitas', 'asisten/produktivitas'], ['insight/review', 'asisten/review']]) {
  if (!Object.prototype.hasOwnProperty.call(PAGES, to)) Object.defineProperty(PAGES, to, { get: () => PAGES[from], enumerable: true, configurable: true });
}

const _after3 = window.AFTER_RENDER;
window.AFTER_RENDER = function (view) { if (_after3) _after3(view); updateBell(); };
const _refresh3 = ACT.refresh;
ACT.refresh = function () { loadAgenda(true); if (PUSH.loaded) pushRefresh(false); return _refresh3(); };

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => loadAgenda(true), 600);
  if (PUSH.ok) setTimeout(() => pushRefresh(false), 1500);
  setInterval(() => { if (!document.hidden) loadAgenda(false); }, 5 * 60000);
  setInterval(() => updateBell(true), 60000);
});
