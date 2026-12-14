/* Life OS — fitur lanjutan: Hari Ini (rencana, fokus, tutup hari), Kalender, Insight, seret-lepas, timer.
   Butuh app.js dan pages.js. */
'use strict';

/* ================= Bantuan ================= */
const eDay = (r) => (r && r._e ? ymd(new Date(r._e)) : null);
const norm = (s) => String(s || '').toLowerCase().replace(/[0-9]+/g, ' ').replace(/[^a-zÀ-ɏ ]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
const GENERIC = new Set(['', 'pengeluaran', 'pemasukan', 'transfer', 'tabungan', 'belanja', 'bayar', 'lain lain', 'lainnya']);
function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return ymd(new Date(y, m - 1 + n, Math.min(d, last)));
}
function weekStart(s) { const d = new Date(`${s}T12:00:00`); return addDays(s, -((d.getDay() + 6) % 7)); }
function timeAgo(iso) {
  if (!iso) return '';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} menit lalu`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return relDay(ymd(new Date(iso))).toLowerCase();
}
function median(a) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const i = Math.floor(s.length / 2); return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; }
function vbars(items, fmt) {
  const mx = Math.max(1, ...items.map((i) => i.v));
  return `<div class="vbars">${items.map((i) => `<div class="vb ${i.cls || ''}" title="${esc(i.l)}: ${esc(fmt ? fmt(i.v) : i.v)}"><em>${i.v ? esc(fmt ? fmt(i.v) : i.v) : ''}</em><i style="height:${Math.max(i.v ? 3 : 0, (i.v / mx) * 120).toFixed(0)}px"></i><span>${esc(i.s || '')}</span></div>`).join('')}</div>`;
}
const DATE_FIELD = { tugas: 'tenggat', proyek: 'tenggat', konten: 'tayang', tagihan: 'jatuh_tempo', trx: 'tanggal' };

// Ubah banyak baris sekaligus (mis. pindahkan semua tugas terlambat ke hari ini), bisa diurungkan.
async function patchMany(ds, ids, fields, msg) {
  const rows = ids.map((id) => byId(ds, id)).filter(Boolean);
  if (!rows.length) return;
  const prev = rows.map((r) => [r.id, Object.fromEntries(Object.keys(fields).map((k) => [k, r[k] ?? null]))]);
  rows.forEach((r) => { Object.assign(r, fields); S.pending.add(r.id); }); S.ver++; render();
  let fail = 0;
  for (let i = 0; i < rows.length; i += 3) {
    await Promise.all(rows.slice(i, i + 3).map(async (r) => {
      try { const j = await api(`/api/${ds}/${r.id}`, { method: 'PATCH', body: fields }); Object.assign(r, j.row); } catch (e) { fail++; }
      finally { S.pending.delete(r.id); }
    }));
  }
  S.ver++; render();
  const undo = () => Promise.all(prev.map(([id, f]) => api(`/api/${ds}/${id}`, { method: 'PATCH', body: f }).then((j) => upsert(ds, j.row))));
  setUndo(msg, undo);
  if (fail) toast(`${fail} gagal disimpan, coba sinkronkan ulang.`, true);
  else toast(`${msg} ✓`, false, { label: 'Urungkan', fn: () => { UNDO = null; undo().then(() => toast('Diurungkan')).catch((e) => toast(e.message, true)); } });
}

/* ================= Seret & lepas ================= */
let DRAG = null;
document.addEventListener('dragstart', (ev) => {
  const el = ev.target.closest && ev.target.closest('[data-drag]');
  if (!el) return;
  DRAG = { ds: el.dataset.drag, id: el.dataset.id };
  ev.dataTransfer.effectAllowed = 'move';
  try { ev.dataTransfer.setData('text/plain', JSON.stringify(DRAG)); } catch (e) {}
  document.body.classList.add('dragging'); el.classList.add('drag-src');
});
document.addEventListener('dragend', () => {
  DRAG = null; document.body.classList.remove('dragging');
  $$('.drag-src,.drop-on').forEach((e) => e.classList.remove('drag-src', 'drop-on'));
});
document.addEventListener('dragover', (ev) => {
  const z = ev.target.closest && ev.target.closest('[data-drop]');
  if (!z || !DRAG) return;
  if (z.dataset.drop === 'status' && z.dataset.ds !== DRAG.ds) return;
  ev.preventDefault(); ev.dataTransfer.dropEffect = 'move';
  $$('.drop-on').forEach((e) => e !== z && e.classList.remove('drop-on')); z.classList.add('drop-on');
});
document.addEventListener('drop', (ev) => {
  const z = ev.target.closest && ev.target.closest('[data-drop]');
  if (!z || !DRAG) return;
  ev.preventDefault();
  const { ds, id } = DRAG; const v = z.dataset.v || null;
  DRAG = null; document.body.classList.remove('dragging'); z.classList.remove('drop-on');
  const row = byId(ds, id); if (!row) return;
  if (z.dataset.drop === 'status') { if (row.status !== v) quickPatch(ds, id, { status: v }, `Dipindah ke ${v}`); return; }
  const f = DATE_FIELD[ds]; if (!f || row[f] === v) return;
  quickPatch(ds, id, { [f]: v }, v ? `Dijadwalkan ${relDay(v).toLowerCase()} (${fmtDate(v)})` : 'Jadwal dikosongkan');
});

/* ================= Timer fokus (Pomodoro) ================= */
const FK_KEY = 'lo-fokus', SESI_KEY = 'lo-sesi';
const fkGet = () => { try { return JSON.parse(localStorage.getItem(FK_KEY) || 'null'); } catch (e) { return null; } };
const fkSet = (v) => { try { v ? localStorage.setItem(FK_KEY, JSON.stringify(v)) : localStorage.removeItem(FK_KEY); } catch (e) {} };
const sesiAll = () => { try { return JSON.parse(localStorage.getItem(SESI_KEY) || '[]'); } catch (e) { return []; } };
function fkLeft(st) { return !st ? 0 : st.end ? Math.max(0, st.end - Date.now()) : st.left || 0; }
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
function defaultFocusTask() { const c = calc(); return (c.focus[0] || c.active[0] || {}).id || ''; }

function fkStart(taskId, dur, mode = 'fokus') {
  fkSet({ taskId: taskId || '', dur, mode, end: Date.now() + dur * 60000 });
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  fkTick(); if (route().key === 'hariini/fokus') render();
}
function fkPause() { const st = fkGet(); if (!st || !st.end) return; st.left = st.end - Date.now(); delete st.end; fkSet(st); fkTick(); render(); }
function fkResume() { const st = fkGet(); if (!st || st.end) return; st.end = Date.now() + (st.left || 0); delete st.left; fkSet(st); fkTick(); render(); }
function logSession(taskId, min) {
  if (min < 1) return;
  const all = sesiAll(); all.push({ taskId: taskId || '', min, at: new Date().toISOString() });
  try { localStorage.setItem(SESI_KEY, JSON.stringify(all.slice(-400))); } catch (e) {}
  const t = byId('tugas', taskId);
  if (t) quickPatch('tugas', t.id, { fokus: (t.fokus || 0) + min }, `+${min} menit fokus dicatat ke Notion`, true);
  else toast(`Sesi fokus ${min} menit tersimpan`);
}
function fkStop(log) {
  const st = fkGet(); if (!st) return;
  fkSet(null);
  if (log && st.mode === 'fokus') logSession(st.taskId, Math.round((st.dur * 60000 - fkLeft(st)) / 60000));
  fkTick(); render();
}
function beep() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach((t) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 880; o.connect(g); g.connect(A.destination); g.gain.setValueAtTime(0.0001, A.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, A.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, A.currentTime + t + 0.28); o.start(A.currentTime + t); o.stop(A.currentTime + t + 0.3); });
  } catch (e) {}
}
function fkFinish(st) {
  fkSet(null); beep();
  const t = byId('tugas', st.taskId);
  const msg = st.mode === 'fokus' ? `Sesi fokus ${st.dur} menit selesai${t ? `: ${t.nama}` : ''} 🎉` : 'Istirahat selesai. Siap lanjut?';
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Life OS', { body: msg, icon: '/icon-192.png' }); } catch (e) {}
  if (st.mode === 'fokus') {
    logSession(st.taskId, st.dur);
    toast(msg, false, { label: 'Istirahat 5 mnt', fn: () => fkStart(st.taskId, 5, 'istirahat') });
  } else toast(msg, false, { label: 'Fokus 25 mnt', fn: () => fkStart(st.taskId, 25) });
  render();
}
let baseTitle = '';
function fkTick() {
  const st = fkGet();
  let pill = $('#fk-pill');
  if (!pill) {
    const host = $('.top-r'); if (!host) return;
    host.insertAdjacentHTML('afterbegin', '<button type="button" id="fk-pill" class="fk-pill" data-act="go" data-href="#/hariini/fokus" hidden></button>');
    pill = $('#fk-pill');
  }
  const t = document.title.replace(/^⏱ [\d:]+ · |^⏸ [\d:]+ · /, '');
  if (!st) { pill.hidden = true; document.title = t; return; }
  if (st.end && Date.now() >= st.end) { fkFinish(st); return; }
  const left = fkLeft(st);
  pill.hidden = false; pill.className = `fk-pill ${st.end ? 'run' : 'paused'} ${st.mode}`;
  pill.innerHTML = `${icon(st.end ? 'timer' : 'pause')}<b>${mmss(left)}</b>`;
  document.title = `${st.end ? '⏱' : '⏸'} ${mmss(left)} · ${t}`;
  const big = $('#fk-time'); if (big) big.textContent = mmss(left);
  const arc = $('#fk-arc'); if (arc) { const C = +arc.dataset.c; arc.style.strokeDashoffset = String(C * (1 - left / (st.dur * 60000))); }
}
setInterval(fkTick, 1000);

Object.assign(ACT, {
  'fokus-mulai': () => { closeCmdk(); if (!fkGet()) fkStart(defaultFocusTask(), 25); location.hash = '#/hariini/fokus'; },
  'fokus-toggle': () => { const st = fkGet(); if (!st) { fkStart(defaultFocusTask(), 25); toast('Fokus 25 menit dimulai'); } else if (st.end) { fkPause(); toast('Timer dijeda'); } else { fkResume(); toast('Timer dilanjutkan'); } },
  'task-cmd': async (el) => {
    closeCmdk();
    const q = parseQuickTask(el.dataset.text);
    try {
      const j = await api('/api/tugas', { method: 'POST', body: { ...q, status: 'To-do' } }); upsert('tugas', j.row);
      const undo = async () => { await api(`/api/tugas/${j.row.id}`, { method: 'DELETE' }); S.data.tugas = S.data.tugas.filter((r) => r.id !== j.row.id); S.ver++; render(); };
      setUndo('tugas baru', undo);
      toast(`Tugas “${q.nama}” ditambahkan${q.tenggat ? ' · ' + relDay(q.tenggat) : ''}`, false, { label: 'Urungkan', fn: () => { UNDO = null; undo(); } });
    } catch (e) { toast(e.message, true); }
  },
});

/* ================= HARI INI: Rencana ================= */
function planCard(t, now) {
  const pr = byId('proyek', t.proyek);
  const late = t.tenggat && t.tenggat < now && t.status !== 'Selesai';
  const done = t.status === 'Selesai';
  const btn = (to, l) => `<button type="button" data-act="plan-move" data-id="${t.id}" data-to="${to}">${l}</button>`;
  return `<div class="kcard plan ${done ? 'done' : ''}" draggable="${!done}" data-drag="tugas" data-id="${t.id}">
    <div class="plan-top"><button type="button" class="tick ${done ? 'on' : ''}" data-act="toggle-task" data-id="${t.id}" aria-label="Selesai: ${esc(t.nama)}">${icon('check')}</button>
    <div class="t" data-act="edit" data-ds="tugas" data-id="${t.id}">${esc(t.nama)}</div></div>
    <div class="meta">${late ? `<span class="pill red">${esc(relDay(t.tenggat))}</span>` : ''}${t.prioritas === 'Tinggi' ? '<span class="pill red">Tinggi</span>' : ''}${t.fokus ? `<span class="pill violet">${icon('timer')}${t.fokus} mnt</span>` : ''}${pr ? `<span>${esc(pr.nama)}</span>` : t.area ? `<span>${esc(t.area)}</span>` : ''}</div>
    ${done ? '' : `<div class="mv">${t.tenggat === now && !late ? '' : btn('today', 'Hari ini')}${t.tenggat === addDays(now, 1) ? '' : btn('tomorrow', 'Besok')}${btn('focus', '▶ Fokus')}</div>`}</div>`;
}

PAGES['hariini/rencana'] = {
  title: 'Rencana hari ini', sub: () => `${fmtLong(today())} · seret tugas ke kolom hari untuk menjadwalkan`,
  render() {
    const c = calc(), now = today(), tmr = addDays(now, 1);
    const prio = { Tinggi: 0, Sedang: 1, Rendah: 2 };
    const sortT = by((t) => `${t.status === 'Selesai' ? 1 : 0}${t.tenggat || '9999'}${prio[t.prioritas] ?? 3}`);
    const doneToday = S.data.tugas.filter((t) => t.status === 'Selesai' && eDay(t) === now);
    const todayCol = [...c.overdue, ...c.dueToday, ...doneToday.filter((t) => !c.dueToday.includes(t))].sort(sortT);
    const tmrCol = c.active.filter((t) => t.tenggat === tmr).sort(sortT);
    const later = c.active.filter((t) => t.tenggat && t.tenggat > tmr).sort(sortT).slice(0, 12);
    const backlog = c.active.filter((t) => !t.tenggat).sort(sortT);
    const planned = c.overdue.length + c.dueToday.length;
    const focusMin = sum(sesiAll().filter((s) => ymd(new Date(s.at)) === now), (s) => s.min);
    const spent = sum(S.data.trx.filter((t) => t.tanggal === now && t.jenis === 'Pengeluaran'), (t) => t.jumlah);
    const agendaToday = [
      ...c.billsActive.filter((b) => b.jatuh_tempo && b.jatuh_tempo <= now).map((b) => `<li class="row click" data-act="edit" data-ds="tagihan" data-id="${b.id}"><span class="av out">🧾</span><div class="main-t"><div class="t">${esc(b.nama)}</div><div class="s">${b.jatuh_tempo < now ? `Lewat ${-b.sisa} hari` : 'Jatuh tempo hari ini'}${b.autodebet ? ' · autodebet' : ''}</div></div><span class="amt out">${b.jumlah ? rp(b.jumlah) : ''}</span></li>`),
      ...S.data.konten.filter((k) => k.tayang === now && k.status !== 'Tayang').map((k) => `<li class="row click" data-act="edit" data-ds="konten" data-id="${k.id}"><span class="av">🎬</span><div class="main-t"><div class="t">${esc(k.nama)}</div><div class="s">Jadwal tayang · ${esc(k.status)}</div></div></li>`),
      ...S.data.proyek.filter((p) => p.tenggat === now && p.status !== 'Selesai').map((p) => `<li class="row click" data-act="edit" data-ds="proyek" data-id="${p.id}"><span class="av">📁</span><div class="main-t"><div class="t">${esc(p.nama)}</div><div class="s">Tenggat proyek hari ini</div></div></li>`),
    ];
    const col = (title, sub, day, rows, extra = '') => `<div class="col plan-col" data-drop="date" data-v="${day}"><div class="col-h"><span>${title}</span><span class="muted">${sub}</span></div>${extra}${rows.map((t) => planCard(t, now)).join('') || `<div class="drop-hint">Seret tugas ke sini</div>`}</div>`;
    return `<div class="grid">
      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('target')}Direncanakan hari ini</div><div class="val">${planned}</div><div class="note">${planned > 7 ? '<span class="out">Terlalu padat; pindahkan sebagian ke besok</span>' : planned ? 'Kapasitas wajar' : 'Belum ada rencana'}</div></section>
        <section class="card kpi"><div class="lbl">${icon('check')}Selesai hari ini</div><div class="val">${doneToday.length}</div>${bar(planned + doneToday.length ? doneToday.length / (planned + doneToday.length) : 0, 'ok')}</section>
        <section class="card kpi"><div class="lbl">${icon('timer')}Waktu fokus</div><div class="val">${focusMin}<small class="muted" style="font-size:13px;font-weight:600"> menit</small></div><div class="note"><a class="link" href="#/hariini/fokus">Mulai sesi fokus →</a></div></section>
        <section class="card kpi"><div class="lbl">${icon('wallet')}Keluar hari ini</div><div class="val">${rps(spent)}</div><div class="note"><a class="link" href="#/insight/keuangan">Batas aman harian →</a></div></section>
      </div>
      <section class="card s12">
        <div class="toolbar"><input class="input grow" data-plan-add="${now}" placeholder="＋ Tugas untuk hari ini… (ketik “besok” atau “jumat” untuk hari lain) lalu Enter">
          ${c.overdue.length ? `<button type="button" class="btn btn-soft" data-act="plan-rollover">${icon('undo')}Pindahkan ${c.overdue.length} yang terlewat ke hari ini</button>` : ''}</div>
        <div class="kanban plan-board">
          ${col('☀️ Hari ini', `${planned} tugas`, now, todayCol)}
          ${col('🌙 Besok', `${tmrCol.length} tugas`, tmr, tmrCol)}
          ${col('📥 Belum dijadwalkan', `${backlog.length}`, '', backlog)}
          ${col('🗓️ Nanti', `${later.length}`, addDays(now, 7), later, '<div class="drop-hint sm">Lepas di sini = 7 hari lagi</div>')}
        </div>
      </section>
      ${card('s6', 'Agenda hari ini', agendaToday.length ? `<ul class="list">${agendaToday.join('')}</ul>` : emptyState('calendar', 'Tidak ada tagihan atau jadwal hari ini', ''), '<a class="link" href="#/kalender">Kalender →</a>', 'calendar')}
      ${card('s6', 'Ritual harian', `<ul class="list ritual">
        <li class="row"><span class="av">🌅</span><div class="main-t"><div class="t">Pagi: rencanakan</div><div class="s">Pilih maksimal 3–5 tugas penting untuk kolom Hari ini.</div></div></li>
        <li class="row click" data-act="go" data-href="#/hariini/fokus"><span class="av">⏱️</span><div class="main-t"><div class="t">Siang: kerjakan dengan fokus</div><div class="s">Satu tugas, 25–50 menit, tanpa notifikasi.</div></div>${icon('chevR')}</li>
        <li class="row click" data-act="go" data-href="#/hariini/tutup"><span class="av">🌙</span><div class="main-t"><div class="t">Malam: tutup hari</div><div class="s">${localStorage.getItem('lo-tutup-' + now) ? 'Sudah ditutup hari ini ✓' : 'Rapikan sisa tugas, cek uang, isi jurnal.'}</div></div>${icon('chevR')}</li>
      </ul>`, '', 'sunrise')}
    </div>`;
  },
};

Object.assign(window.PAGE_ACT, {
  'plan-move': (el) => {
    const now = today(), to = el.dataset.to, id = el.dataset.id;
    if (to === 'focus') { fkStart(id, 25); location.hash = '#/hariini/fokus'; return; }
    const d = to === 'today' ? now : to === 'tomorrow' ? addDays(now, 1) : null;
    quickPatch('tugas', id, { tenggat: d }, d ? `Dijadwalkan ${relDay(d).toLowerCase()}` : 'Jadwal dikosongkan');
  },
  'plan-rollover': () => { const c = calc(); patchMany('tugas', c.overdue.map((t) => t.id), { tenggat: today() }, `${c.overdue.length} tugas dipindah ke hari ini`); },
  'tutup-besok': () => { const c = calc(); const ids = [...c.overdue, ...c.dueToday].map((t) => t.id); patchMany('tugas', ids, { tenggat: addDays(today(), 1) }, `${ids.length} tugas dipindah ke besok`); },
  'tutup-selesai': () => { try { localStorage.setItem('lo-tutup-' + today(), '1'); } catch (e) {} toast('Hari ini ditutup. Istirahat yang cukup 🌙'); render(); },
  'kal-nav': (el) => { const st = VS('kal', {}); st.m = el.dataset.v === 'now' ? thisMonth() : addMonths(`${st.m}-01`, Number(el.dataset.v)).slice(0, 7); if (el.dataset.v === 'now') st.sel = today(); render(); },
  'kal-day': (el, ev) => { if (ev && ev.target.closest('.cal-chip')) return; VS('kal', {}).sel = el.dataset.d; render(); if (window.innerWidth <= 860) setTimeout(() => { const p = $('#kal-day'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); },
  'kal-f': (el) => { const st = VS('kal', {}); const h = new Set(st.hide || []); h.has(el.dataset.v) ? h.delete(el.dataset.v) : h.add(el.dataset.v); st.hide = [...h]; render(); },
  'fk-dur': (el) => { VS('fokus', {}).dur = Number(el.dataset.v); render(); },
  'fk-start': () => { const st = VS('fokus', {}); const s = $('#fk-task'); fkStart(s ? s.value : '', st.dur || 25); },
  'fk-pause': () => fkPause(),
  'fk-resume': () => fkResume(),
  'fk-stop': () => fkStop(true),
  'fk-reset': () => fkStop(false),
  'fk-done-task': () => { const st = fkGet(); const id = (st && st.taskId) || ($('#fk-task') || {}).value; if (!id) return; if (st) fkStop(true); quickPatch('tugas', id, { status: 'Selesai' }, 'Tugas selesai 🎉'); },
  'tagihan-dari': (el) => { const d = JSON.parse(el.dataset.v); openForm('tagihan', {}, d); },
  'review-w': (el) => { const st = VS('review', { w: 0 }); st.w = Math.min(0, st.w + Number(el.dataset.v)); render(); },
  'review-save': async (el) => {
    const r = VIEW_STATE.reviewText; if (!r) return;
    const refl = ['r1', 'r2', 'r3'].map((k) => ($(`#rv-${k}`) || {}).value || '').map((x) => x.trim());
    const isi = r.body + (refl.some(Boolean) ? `\n# Refleksi\n- Berjalan baik: ${refl[0] || '–'}\n- Perlu diperbaiki: ${refl[1] || '–'}\n- Fokus minggu depan: ${refl[2] || '–'}` : '');
    el.disabled = true;
    try { const j = await api('/api/catatan', { method: 'POST', body: { nama: r.title, isi } }); upsert('catatan', j.row); toast('Review tersimpan ke Notion (Catatan) ✓', false, { label: 'Buka', fn: () => window.open(notionUrl(j.row.id), '_blank', 'noopener') }); }
    catch (e) { toast(e.message, true); el.disabled = false; }
  },
});

document.addEventListener('keydown', async (ev) => {
  const t = ev.target;
  if (ev.key !== 'Enter' || ev.isComposing || !t.matches || !t.matches('[data-plan-add]') || !t.value.trim()) return;
  ev.preventDefault();
  const q = parseQuickTask(t.value); if (!q.tenggat) q.tenggat = t.dataset.planAdd || today();
  t.disabled = true;
  try { const j = await api('/api/tugas', { method: 'POST', body: { ...q, status: 'To-do' } }); upsert('tugas', j.row); toast(`Ditambahkan · ${relDay(q.tenggat)}`); setTimeout(() => { const i = $('[data-plan-add]'); if (i) i.focus(); }, 30); }
  catch (e) { toast(e.message, true); t.disabled = false; }
});

/* ================= HARI INI: Mode fokus ================= */
PAGES['hariini/fokus'] = {
  title: 'Mode fokus', sub: 'Satu tugas, satu waktu. Menit fokus tercatat otomatis ke Notion.',
  render() {
    const c = calc(), now = today();
    const st = fkGet(), vs = VS('fokus', { dur: 25 });
    const dur = st ? st.dur : vs.dur;
    const left = st ? fkLeft(st) : dur * 60000;
    const R = 120, C = 2 * Math.PI * R;
    const cur = st ? byId('tugas', st.taskId) : null;
    const tasks = [...c.focus, ...c.active.filter((t) => !c.focus.includes(t))];
    const sel = st ? st.taskId : defaultFocusTask();
    const sesi = sesiAll(), todayS = sesi.filter((s) => ymd(new Date(s.at)) === now);
    const days = []; for (let i = 13; i >= 0; i--) days.push(addDays(now, -i));
    const perDay = days.map((d) => ({ l: fmtDate(d), s: String(new Date(`${d}T12:00:00`).getDate()), v: sum(sesi.filter((s) => ymd(new Date(s.at)) === d), (s) => s.min), cls: d === now ? 'on' : '' }));
    const topT = [...S.data.tugas].filter((t) => t.fokus).sort(by((t) => -t.fokus)).slice(0, 6);
    const mode = st ? st.mode : 'fokus';
    return `<div class="grid">
      <section class="card s7 fk-card ${mode}">
        <div class="fk-ring"><svg viewBox="0 0 280 280"><circle class="bg" cx="140" cy="140" r="${R}"/><circle id="fk-arc" class="fg" data-c="${C}" cx="140" cy="140" r="${R}" stroke-dasharray="${C}" style="stroke-dashoffset:${C * (1 - left / (dur * 60000))}"/></svg>
          <div class="fk-mid"><span>${mode === 'istirahat' ? 'Istirahat' : st ? (st.end ? 'Fokus berjalan' : 'Dijeda') : 'Siap fokus'}</span><b id="fk-time">${mmss(left)}</b><em>${cur ? esc(cur.nama) : st ? 'Tanpa tugas' : ''}</em></div></div>
        ${st ? '' : `<label class="field" style="width:100%;max-width:440px"><span>Tugas yang dikerjakan</span><select class="select" id="fk-task"><option value="">— Tanpa tugas tertentu —</option>${tasks.map((t) => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${esc(t.nama)}${t.tenggat ? ' · ' + esc(relDay(t.tenggat)) : ''}</option>`).join('')}</select></label>
          <div class="chips" style="justify-content:center">${[15, 25, 50, 90].map((m) => chip('fk-dur', m, vs.dur, `${m} menit`)).join('')}</div>`}
        <div class="fk-btns">${!st ? `<button type="button" class="btn btn-pri btn-lg" data-act="fk-start">${icon('play')}Mulai fokus</button>`
          : st.end ? `<button type="button" class="btn btn-pri btn-lg" data-act="fk-pause">${icon('pause')}Jeda</button><button type="button" class="btn btn-lg" data-act="fk-stop">${icon('check')}Akhiri & catat</button>`
          : `<button type="button" class="btn btn-pri btn-lg" data-act="fk-resume">${icon('play')}Lanjutkan</button><button type="button" class="btn btn-lg" data-act="fk-stop">${icon('check')}Akhiri & catat</button>`}
          ${st ? `<button type="button" class="btn btn-ghost" data-act="fk-reset">Batalkan</button>` : ''}
          ${(st && st.taskId) || (!st && sel) ? `<button type="button" class="btn btn-ghost" data-act="fk-done-task">${icon('check')}Tugas selesai</button>` : ''}</div>
        <p class="sub" style="text-align:center;margin:0">Tekan <kbd>F</kbd> untuk mulai/jeda dari halaman mana pun. Timer tetap berjalan walau pindah halaman. Saran: aktifkan mode Fokus di iPhone selama sesi.</p>
      </section>
      <div class="s5 stack">
        ${card('', 'Hari ini', `<div class="kpis2"><div><span>Menit fokus</span><b>${sum(todayS, (s) => s.min)}</b></div><div><span>Sesi</span><b>${todayS.length}</b></div><div><span>Target</span><b>120</b></div></div>${bar(sum(todayS, (s) => s.min) / 120, 'ok')}
          ${todayS.length ? `<ul class="list" style="margin-top:8px">${todayS.slice(-5).reverse().map((s) => { const t = byId('tugas', s.taskId); return `<li class="row"><span class="av">⏱️</span><div class="main-t"><div class="t">${esc(t ? t.nama : 'Tanpa tugas')}</div><div class="s">${new Date(s.at).toTimeString().slice(0, 5).replace(':', '.')}</div></div><b>${s.min} mnt</b></li>`; }).join('')}</ul>` : ''}`, '', 'timer')}
        ${card('', '14 hari terakhir', vbars(perDay, (v) => `${v} mnt`), '', 'chart')}
        ${card('', 'Tugas paling banyak difokuskan', topT.length ? `<ul class="list">${topT.map((t) => `<li class="row click" data-act="edit" data-ds="tugas" data-id="${t.id}"><div class="main-t"><div class="t">${esc(t.nama)}</div><div class="s">${esc(t.status)}</div></div><b>${t.fokus} mnt</b></li>`).join('')}</ul>` : emptyState('timer', 'Belum ada catatan fokus', 'Menit fokus disimpan di kolom “Fokus (menit)” pada database Tugas di Notion.'), '', 'target')}
      </div></div>`;
  },
};

/* ================= HARI INI: Tutup hari ================= */
PAGES['hariini/tutup'] = {
  title: 'Tutup hari', sub: 'Ritual 2 menit sebelum istirahat: rapikan, cek uang, rencanakan besok',
  render() {
    const c = calc(), now = today(), tmr = addDays(now, 1);
    const doneToday = S.data.tugas.filter((t) => t.status === 'Selesai' && eDay(t) === now);
    const left = [...c.overdue, ...c.dueToday];
    const tTrx = S.data.trx.filter((t) => t.tanggal === now);
    const out = sum(tTrx.filter((t) => t.jenis === 'Pengeluaran'), (t) => t.jumlah), inn = sum(tTrx.filter((t) => t.jenis === 'Pemasukan'), (t) => t.jumlah);
    const tmrT = c.active.filter((t) => t.tenggat === tmr);
    const sugg = c.active.filter((t) => !t.tenggat && t.prioritas === 'Tinggi').slice(0, 4);
    const closed = localStorage.getItem('lo-tutup-' + now);
    const fmin = sum(sesiAll().filter((s) => ymd(new Date(s.at)) === now), (s) => s.min);
    const step = (n, title, body, ok) => `<section class="card step ${ok ? 'ok' : ''}"><div class="step-n">${ok ? icon('check') : n}</div><div class="step-b"><h3>${title}</h3>${body}</div></section>`;
    return `<div class="steps">
      ${step(1, `Yang selesai hari ini (${doneToday.length})`, doneToday.length ? `<ul class="list">${doneToday.map((t) => taskRow(t)).join('')}</ul><p class="sub">Plus ${fmin} menit fokus. Kerja bagus 👏</p>` : '<p class="sub">Belum ada tugas yang ditandai selesai hari ini. Centang di bawah kalau ada yang sudah beres.</p>', doneToday.length > 0)}
      ${step(2, `Sisa tugas (${left.length})`, left.length ? `<ul class="list">${left.map((t) => taskRow(t)).join('')}</ul><div class="toolbar" style="margin:10px 0 0"><button type="button" class="btn btn-soft" data-act="tutup-besok">${icon('undo')}Pindahkan semua ke besok</button><a class="btn btn-ghost" href="#/hariini/rencana">Atur satu per satu</a></div>` : '<p class="sub">Tidak ada sisa. Semua tugas hari ini beres 🎉</p>', !left.length)}
      ${step(3, 'Uang hari ini', `<div class="kpis2"><div><span>Keluar</span><b class="out">${rp(out)}</b></div><div><span>Masuk</span><b class="in">${rp(inn)}</b></div><div><span>Transaksi</span><b>${tTrx.length}</b></div></div>
        ${c.review.length ? `<p class="sub"><a class="link" href="#/asisten/cek">${c.review.length} transaksi otomatis perlu dicek →</a></p>` : '<p class="sub">Ada belanja tunai yang belum tercatat? <a class="link" href="#" data-act="add">Catat sekarang</a></p>'}`, !c.review.length)}
      ${step(4, `Rencana besok (${tmrT.length})`, `${tmrT.length ? `<ul class="list">${tmrT.map((t) => taskRow(t)).join('')}</ul>` : '<p class="sub">Belum ada tugas untuk besok.</p>'}
        ${sugg.length ? `<p class="sub" style="margin-top:10px">Saran (prioritas tinggi tanpa tanggal):</p><ul class="list">${sugg.map((t) => `<li class="row"><div class="main-t"><div class="t">${esc(t.nama)}</div><div class="s">${esc(t.area || '')}</div></div><button type="button" class="btn btn-sm btn-soft" data-act="plan-move" data-id="${t.id}" data-to="tomorrow">Jadwalkan besok</button></li>`).join('')}</ul>` : ''}`, tmrT.length > 0)}
      ${step(5, 'Jurnal & kebiasaan', `<p class="sub">${c.jurnalToday ? `Skor kebiasaan ${habitScore(c.jurnalToday)}/6${c.jurnalToday.suasana ? ' · suasana ' + esc(c.jurnalToday.suasana) : ''}.` : 'Jurnal hari ini belum diisi.'} <a class="link" href="#/catatan/jurnal">${c.jurnalToday ? 'Ubah' : 'Isi sekarang'} →</a></p>`, !!c.jurnalToday)}
      <div class="tutup-foot">${closed ? `<div class="pill green" style="height:34px;padding:0 14px">${icon('check')}Hari ini sudah ditutup</div>` : `<button type="button" class="btn btn-pri btn-lg" data-act="tutup-selesai">${icon('moon')}Tutup hari ini</button>`}</div>
    </div>`;
  },
};

/* ================= KALENDER ================= */
function billDates(b, from, to) {
  if (!b.aktif || !b.jatuh_tempo) return [];
  const out = [];
  let d = b.jatuh_tempo, i = 0;
  while (d <= to && i < 60) {
    if (d >= from) out.push({ d, real: i === 0 });
    if (b.siklus === 'Bulanan' || !b.siklus) d = addMonths(b.jatuh_tempo, ++i);
    else if (b.siklus === 'Mingguan') d = addDays(b.jatuh_tempo, 7 * ++i);
    else if (b.siklus === 'Tahunan') d = addMonths(b.jatuh_tempo, 12 * ++i);
    else break;
  }
  return out;
}
const KAL_TYPES = [['tugas', 'Tugas', 'violet'], ['tagihan', 'Tagihan', 'red'], ['konten', 'Konten', 'blue'], ['proyek', 'Proyek', 'amber'], ['uang', 'Uang', 'green']];
function kalItems(from, to, hide) {
  const map = new Map(), add = (d, it) => { if (!map.has(d)) map.set(d, []); map.get(d).push(it); };
  const h = new Set(hide || []);
  if (!h.has('tugas')) for (const t of S.data.tugas) if (t.tenggat && t.tenggat >= from && t.tenggat <= to) add(t.tenggat, { ds: 'tugas', id: t.id, t: t.nama, cls: t.status === 'Selesai' ? 'done' : 'violet', drag: t.status !== 'Selesai', o: 1 });
  if (!h.has('tagihan')) for (const b of S.data.tagihan) for (const x of billDates(b, from, to)) add(x.d, { ds: 'tagihan', id: b.id, t: `${b.nama}${b.jumlah ? ' ' + rps(b.jumlah) : ''}`, cls: x.real ? 'red' : 'red ghost', drag: x.real, o: 0 });
  if (!h.has('konten')) for (const k of S.data.konten) if (k.tayang && k.tayang >= from && k.tayang <= to) add(k.tayang, { ds: 'konten', id: k.id, t: k.nama, cls: k.status === 'Tayang' ? 'done' : 'blue', drag: true, o: 2 });
  if (!h.has('proyek')) for (const p of S.data.proyek) if (p.tenggat && p.tenggat >= from && p.tenggat <= to) add(p.tenggat, { ds: 'proyek', id: p.id, t: `⚑ ${p.nama}`, cls: 'amber', drag: true, o: 0 });
  for (const v of map.values()) v.sort(by((i) => i.o));
  return map;
}
PAGES.kalender = {
  title: 'Kalender', sub: 'Google Calendar, tugas, tagihan, jadwal tayang, dan uang dalam satu tampilan. Seret untuk menjadwal ulang.',
  render() {
    const st = VS('kal', { m: thisMonth(), sel: today(), hide: [] });
    const now = today();
    const [y, m] = st.m.split('-').map(Number);
    const first = `${st.m}-01`, dim = new Date(y, m, 0).getDate();
    const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const rows = Math.ceil((lead + dim) / 7);
    const start = addDays(first, -lead), end = addDays(start, rows * 7 - 1);
    const items = kalItems(start, end, st.hide);
    const money = new Map();
    if (!(st.hide || []).includes('uang')) for (const t of S.data.trx) if (t.tanggal >= start && t.tanggal <= end && (t.jenis === 'Pengeluaran' || t.jenis === 'Pemasukan')) { const v = money.get(t.tanggal) || { o: 0, i: 0 }; t.jenis === 'Pengeluaran' ? (v.o += t.jumlah) : (v.i += t.jumlah); money.set(t.tanggal, v); }
    let cells = '';
    for (let i = 0; i < rows * 7; i++) {
      const d = addDays(start, i), its = items.get(d) || [], mo = money.get(d);
      cells += `<div class="cal-cell ${d.slice(0, 7) !== st.m ? 'other' : ''} ${d === now ? 'today' : ''} ${d === st.sel ? 'sel' : ''}" data-drop="date" data-v="${d}" data-act="kal-day" data-d="${d}">
        <div class="cal-d"><b>${Number(d.slice(8))}</b>${mo ? `<span class="${mo.i > mo.o ? 'in' : 'out'}">${mo.i > mo.o ? '+' + rps(mo.i) : '−' + rps(mo.o).replace('−', '')}</span>` : ''}</div>
        <div class="cal-items">${its.slice(0, 3).map((x) => `<span class="cal-chip ${x.cls}" ${x.drag ? `draggable="true" data-drag="${x.ds}"` : ''} data-act="${x.act || 'edit'}" data-ds="${x.ds}" data-id="${x.id}" title="${esc(x.t)}">${esc(x.t)}</span>`).join('')}${its.length > 3 ? `<span class="cal-more">+${its.length - 3} lagi</span>` : ''}</div>
        ${its.length ? `<div class="cal-dots">${its.slice(0, 4).map((x) => `<i class="${x.cls}"></i>`).join('')}</div>` : ''}</div>`;
    }
    // panel hari terpilih
    const sd = st.sel || now, sIts = kalItems(sd, sd, []).get(sd) || [];
    const sTrx = S.data.trx.filter((t) => t.tanggal === sd);
    const dayTasks = sIts.filter((x) => x.ds === 'tugas').map((x) => byId('tugas', x.id)).filter(Boolean);
    const other = sIts.filter((x) => x.ds !== 'tugas');
    return `<div class="grid">
      <section class="card s8">
        <div class="toolbar cal-bar"><div class="cal-nav"><button type="button" class="icon-btn" data-act="kal-nav" data-v="-1" aria-label="Bulan sebelumnya">${icon('chevL')}</button><h3>${monthLabel(st.m, true)}</h3><button type="button" class="icon-btn" data-act="kal-nav" data-v="1" aria-label="Bulan berikutnya">${icon('chevR')}</button></div>
          <button type="button" class="btn btn-sm" data-act="kal-nav" data-v="now">Hari ini</button><span class="grow"></span>
          <div class="chips">${KAL_TYPES.map(([k, l, cls]) => `<button type="button" class="chip kal-f ${cls}" data-act="kal-f" data-v="${k}" aria-pressed="${!(st.hide || []).includes(k)}"><i></i>${l}</button>`).join('')}</div></div>
        <div class="cal"><div class="cal-h">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cal-g">${cells}</div></div>
        <p class="sub" style="margin:10px 0 0">Tagihan berulang diproyeksikan otomatis (garis putus-putus). Seret tugas/konten/tagihan ke tanggal lain untuk memindahkan, perubahan langsung tersimpan ke Notion.</p>
      </section>
      <section class="card s4" id="kal-day"><div class="card-h"><h3>${icon('calendar')}${esc(fmtLong(sd))}</h3><span class="pill ${sd === now ? 'violet' : ''}">${esc(relDay(sd))}</span></div>
        <div class="quick" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">
          <button type="button" data-act="new" data-ds="tugas" data-preset='${esc(JSON.stringify({ tenggat: sd }))}'><span class="qi acc">${icon('check')}</span>Tugas</button>
          <button type="button" data-act="new" data-ds="trx" data-preset='${esc(JSON.stringify({ jenis: 'Pengeluaran', tanggal: sd }))}'><span class="qi out">${icon('wallet')}</span>Transaksi</button>
          <button type="button" data-act="new" data-ds="konten" data-preset='${esc(JSON.stringify({ tayang: sd }))}'><span class="qi info">${icon('video')}</span>Konten</button></div>
        ${dayTasks.length ? `<div class="day-h"><span>Tugas</span></div><ul class="list">${dayTasks.map((t) => taskRow(t)).join('')}</ul>` : ''}
        ${other.length ? `<div class="day-h"><span>Jadwal</span></div><ul class="list">${other.map((x) => `<li class="row click" data-act="${x.act || 'edit'}" data-ds="${x.ds}" data-id="${x.id}"><span class="cal-chip ${x.cls}" style="flex:none;width:10px;height:10px;padding:0;border-radius:50%"></span><div class="main-t"><div class="t">${esc(x.t)}</div><div class="s">${{ tagihan: x.cls.includes('ghost') ? 'Tagihan (perkiraan berikutnya)' : 'Tagihan jatuh tempo', konten: 'Jadwal tayang', proyek: 'Tenggat proyek', gcal: 'Google Calendar', utang: 'Janji utang / piutang' }[x.ds] || ''}</div></div></li>`).join('')}</ul>` : ''}
        ${sTrx.length ? `<div class="day-h"><span>Transaksi</span><span class="out">${rp(-sum(sTrx.filter((t) => t.jenis === 'Pengeluaran'), (t) => t.jumlah))}</span></div><ul class="list">${sTrx.map((t) => trxRow(t)).join('')}</ul>` : ''}
        ${!dayTasks.length && !other.length && !sTrx.length ? emptyState('calendar', 'Tanggal ini kosong', 'Tambahkan tugas, transaksi, atau jadwal tayang dengan tombol di atas.') : ''}
      </section></div>`;
  },
};

/* ================= INSIGHT: Keuangan & prakiraan ================= */
function recurringIncome(now) {
  const from = addDays(now, -100), g = new Map();
  for (const t of S.data.trx) if (t.jenis === 'Pemasukan' && t.tanggal > from && t.tanggal <= now && t.jumlah > 0) {
    const k = t.kategori || norm(t.nama); if (!k) continue;
    if (!g.has(k)) g.set(k, []); g.get(k).push(t);
  }
  const out = [];
  for (const [k, ts] of g) {
    const months = new Set(ts.map((t) => monthKey(t.tanggal)));
    if (months.size < 2) continue;
    const day = Math.round(median(ts.map((t) => Number(t.tanggal.slice(8, 10)))));
    const perMonth = [...months].map((mk) => sum(ts.filter((t) => monthKey(t.tanggal) === mk), (t) => t.jumlah));
    let next = `${thisMonth()}-${pad(Math.min(day, 28))}`;
    if (next <= now || ts.some((t) => monthKey(t.tanggal) === thisMonth() && Number(t.tanggal.slice(8, 10)) >= day - 3)) next = addMonths(next, 1);
    const kat = byId('kategori', k);
    out.push({ nama: kat ? kat.nama : ts[0].nama, jumlah: median(perMonth), next });
  }
  return out.sort(by((x) => x.next));
}
function forecast(days = 30) {
  const c = calc(), now = today(), end = addDays(now, days);
  const billKeys = S.data.tagihan.filter((b) => b.aktif).map((b) => norm(b.nama)).filter(Boolean);
  const firstDate = S.data.trx.reduce((a, t) => (t.tanggal && t.tanggal < a ? t.tanggal : a), now);
  const span = Math.min(60, Math.max(7, daysBetween(firstDate, now) + 1));
  const exp = S.data.trx.filter((t) => t.jenis === 'Pengeluaran' && t.tanggal > addDays(now, -span) && t.tanggal <= now);
  const variable = exp.filter((t) => { const n = norm(t.nama); return !billKeys.some((b) => n && (n.includes(b) || b.includes(n))); });
  const avgDaily = sum(variable, (t) => t.jumlah) / span;
  const incomes = recurringIncome(now);
  const ev = new Map(), push = (d, e) => { if (!ev.has(d)) ev.set(d, []); ev.get(d).push(e); };
  for (const b of S.data.tagihan) {
    if (!b.aktif || !b.jumlah) continue;
    if (b.jatuh_tempo && b.jatuh_tempo < now) push(addDays(now, 1), { t: `${b.nama} (terlambat)`, v: -b.jumlah });
    for (const x of billDates(b, addDays(now, 1), end)) push(x.d, { t: b.nama, v: -b.jumlah });
  }
  for (const i of incomes) { let d = i.next; while (d <= end) { if (d > now) push(d, { t: i.nama, v: i.jumlah }); d = addMonths(d, 1); } }
  let bal = c.saldo; const series = [{ d: now, v: bal }]; let low = { d: now, v: bal };
  for (let i = 1; i <= days; i++) {
    const d = addDays(now, i); bal -= avgDaily;
    for (const e of ev.get(d) || []) bal += e.v;
    series.push({ d, v: bal }); if (bal < low.v) low = { d, v: bal };
  }
  const nextInc = incomes[0] ? incomes[0].next : null;
  const until = nextInc || addMonths(`${thisMonth()}-01`, 1);
  const daysLeft = Math.max(1, daysBetween(now, until));
  const billsBefore = sum([...ev.entries()].filter(([d]) => d < until), ([, es]) => sum(es.filter((e) => e.v < 0), (e) => -e.v));
  const safe = Math.max(0, (c.saldo - billsBefore) / daysLeft);
  return { series, avgDaily, ev, low, incomes, until, daysLeft, safe, billsBefore, end: bal };
}
function recurringExpenses() {
  const now = today(), from = addDays(now, -125), g = new Map();
  const known = S.data.tagihan.map((b) => norm(b.nama)).filter(Boolean);
  for (const t of S.data.trx) if (t.jenis === 'Pengeluaran' && t.tanggal > from && t.jumlah > 0) {
    const k = norm(t.nama); if (GENERIC.has(k) || k.length < 3) continue;
    if (!g.has(k)) g.set(k, []); g.get(k).push(t);
  }
  const out = [];
  for (const [k, ts] of g) {
    const months = [...new Set(ts.map((t) => monthKey(t.tanggal)))];
    if (months.length < 2 || ts.length > months.length * 3) continue;
    const med = median(ts.map((t) => t.jumlah));
    if (!ts.every((t) => Math.abs(t.jumlah - med) <= med * 0.2)) continue;
    if (known.some((b) => b.includes(k) || k.includes(b))) continue;
    const last = [...ts].sort(by((t) => t.tanggal, -1))[0];
    out.push({ nama: last.nama, jumlah: med, n: months.length, hari: Number(last.tanggal.slice(8, 10)), next: addMonths(last.tanggal, 1), kategori: last.kategori });
  }
  return out.sort(by((x) => -x.jumlah)).slice(0, 8);
}
function anomalies(c) {
  const now = today(), dom = new Date().getDate(), dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const out = [];
  for (const k of c.cats) {
    if (!k.pakai || k.id === '_') continue;
    const prev = [1, 2, 3].map((i) => sum(S.data.trx.filter((t) => t.jenis === 'Pengeluaran' && t.kategori === k.id && monthKey(t.tanggal) === prevMonth(c.mk, i)), (t) => t.jumlah)).filter((v) => v > 0);
    if (!prev.length) continue;
    const avg = sum(prev, (v) => v) / prev.length, pace = (k.pakai / dom) * dim;
    if (pace > avg * 1.3 && k.pakai > 50000) out.push({ t: `${k.nama}: laju bulan ini ±${rps(pace)}, ${Math.round((pace / avg - 1) * 100)}% di atas rata-rata ${prev.length} bulan (${rps(avg)}).`, cls: 'warn' });
  }
  const from90 = addDays(now, -90);
  for (const t of S.data.trx.filter((x) => x.jenis === 'Pengeluaran' && monthKey(x.tanggal) === c.mk && x.jumlah >= 100000)) {
    const peers = S.data.trx.filter((x) => x.jenis === 'Pengeluaran' && x.kategori === t.kategori && x.tanggal > from90 && x.id !== t.id).map((x) => x.jumlah);
    if (peers.length >= 4 && t.jumlah > median(peers) * 3) out.push({ t: `Transaksi besar: ${t.nama} ${rp(t.jumlah)} (${fmtDate(t.tanggal)}), ±${Math.round(t.jumlah / median(peers))}× biasanya.`, cls: 'bad', id: t.id });
  }
  return out.slice(0, 6);
}

PAGES['insight/keuangan'] = {
  title: 'Insight keuangan', sub: 'Prakiraan saldo, batas aman belanja, langganan terdeteksi, dan pola pengeluaran',
  render() {
    const c = calc(), now = today(), f = forecast(30);
    const rec = recurringExpenses(), an = anomalies(c);
    const from90 = addDays(now, -90);
    const exp90 = S.data.trx.filter((t) => t.jenis === 'Pengeluaran' && t.tanggal > from90 && t.tanggal <= now);
    const wd = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ l: HARI[d], s: HARI[d].slice(0, 3), v: Math.round(sum(exp90.filter((t) => new Date(`${t.tanggal}T12:00:00`).getDay() === d), (t) => t.jumlah) / 13) }));
    const days = []; for (let i = 83; i >= 0; i--) days.push(addDays(now, -i));
    const dmap = new Map(); for (const t of exp90) dmap.set(t.tanggal, (dmap.get(t.tanggal) || 0) + t.jumlah);
    const vals = [...dmap.values()].sort((a, b) => a - b), q = (p) => vals[Math.floor(p * (vals.length - 1))] || 0;
    const shade = (v) => !v ? '' : `background:var(--out);opacity:${v <= q(0.25) ? 0.25 : v <= q(0.5) ? 0.45 : v <= q(0.75) ? 0.7 : 1}`;
    const m30 = new Map(); for (const t of S.data.trx.filter((x) => x.jenis === 'Pengeluaran' && x.tanggal > addDays(now, -30))) { const k = norm(t.nama) || '—'; const v = m30.get(k) || { n: t.nama, v: 0, c: 0 }; v.v += t.jumlah; v.c++; m30.set(k, v); }
    const top = [...m30.values()].sort(by((x) => -x.v)).slice(0, 6);
    const noCat = S.data.trx.filter((t) => (t.jenis === 'Pengeluaran' || t.jenis === 'Pemasukan') && !t.kategori).length, noWal = S.data.trx.filter((t) => !t.dompet).length;
    const upcoming = [...f.ev.entries()].sort(by(([d]) => d)).slice(0, 8);
    return `<div class="grid">
      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('shield')}Aman dibelanjakan / hari</div><div class="val">${rps(f.safe)}</div><div class="note">sampai ${fmtDate(f.until)} (${f.daysLeft} hari), setelah tagihan ${rps(f.billsBefore)}</div></section>
        <section class="card kpi"><div class="lbl">${icon('trend')}Saldo 30 hari lagi</div><div class="val ${f.end < 0 ? 'out' : ''}">${rps(f.end)}</div><div class="note">perkiraan, dari saldo kini ${rps(c.saldo)}</div></section>
        <section class="card kpi"><div class="lbl">${icon('alert')}Titik terendah</div><div class="val ${f.low.v < 0 ? 'out' : ''}">${rps(f.low.v)}</div><div class="note">${f.low.d === now ? 'hari ini' : fmtDate(f.low.d)}${f.low.v < 0 ? ' · siapkan dana!' : ''}</div></section>
        <section class="card kpi"><div class="lbl">${icon('wallet')}Rata-rata belanja harian</div><div class="val">${rps(f.avgDaily)}</div><div class="note">di luar tagihan rutin</div></section>
      </div>
      ${card('s8', 'Prakiraan saldo 30 hari', `<div class="chart" id="ch-fc"></div><p class="sub">Dihitung dari saldo sekarang, rata-rata belanja harian, tagihan berulang, dan pemasukan rutin yang terdeteksi${f.incomes.length ? ` (${f.incomes.map((i) => esc(i.nama)).join(', ')})` : ''}. ${S.data.dompet.every((w) => !w.saldo_awal) ? '<b>Isi saldo awal dompet agar akurat.</b>' : ''}</p>`, '', 'trend')}
      ${card('s4', 'Arus kas mendatang', upcoming.length ? `<ul class="list">${upcoming.map(([d, es]) => es.map((e) => `<li class="row"><div class="main-t"><div class="t">${esc(e.t)}</div><div class="s">${esc(relDay(d))} · ${fmtDate(d)}</div></div><span class="amt ${e.v < 0 ? 'out' : 'in'}">${e.v < 0 ? '−' : '+'}${rp(Math.abs(e.v))}</span></li>`).join('')).join('')}</ul>` : emptyState('calendar', 'Belum ada tagihan/pemasukan rutin', 'Tambahkan langganan atau catat gaji minimal 2 bulan.'), '', 'calendar')}
      ${card('s6', 'Langganan terdeteksi otomatis', rec.length ? `<p class="sub" style="margin-top:0">Pembayaran yang berulang tiap bulan dengan nominal mirip, tapi belum ada di daftar Langganan:</p><ul class="list">${rec.map((r) => `<li class="row"><span class="av">🔁</span><div class="main-t"><div class="t">${esc(r.nama)}</div><div class="s">${r.n} bulan berturut · ±tgl ${r.hari}</div></div><b>${rps(r.jumlah)}</b><button type="button" class="btn btn-sm btn-soft" data-act="tagihan-dari" data-v='${esc(JSON.stringify({ nama: r.nama, jumlah: Math.round(r.jumlah), siklus: 'Bulanan', jatuh_tempo: r.next, aktif: true }))}'>Jadikan langganan</button></li>`).join('')}</ul>` : emptyState('repeat', 'Belum ada pola berulang baru', 'Asisten memeriksa transaksi 4 bulan terakhir; yang muncul tiap bulan dengan nominal mirip akan disarankan di sini.'), '', 'repeat')}
      ${card('s6', 'Peringatan & anomali', an.length ? `<div class="brief"><ul>${an.map((a) => `<li class="${a.cls}">${icon('alert')}<span>${esc(a.t)}</span></li>`).join('')}</ul></div>` : emptyState('shield', 'Tidak ada yang janggal', 'Pengeluaran per kategori masih sesuai pola 3 bulan terakhir.'), '', 'alert')}
      ${card('s6', 'Pola per hari (rata-rata 13 minggu)', vbars(wd, rps), '', 'chart')}
      ${card('s6', 'Peta pengeluaran 12 minggu', `<div class="heat">${days.map((d) => `<i title="${fmtDate(d)}: ${dmap.has(d) ? rp(dmap.get(d)) : 'tidak ada'}" style="${shade(dmap.get(d))}"></i>`).join('')}</div><p class="sub">Semakin pekat, semakin besar belanja hari itu.</p>`, '', 'calendar')}
      ${card('s6', 'Paling sering dibayar (30 hari)', top.length ? `<ul class="list">${top.map((x) => `<li class="row"><div class="main-t"><div class="t">${esc(x.n)}</div><div class="s">${x.c}× transaksi</div></div><b>${rps(x.v)}</b></li>`).join('')}</ul>` : emptyState('list', 'Belum ada data', ''), '', 'list')}
      ${card('s6', 'Rasio menabung 6 bulan', `<ul class="list">${c.flow.map((x) => { const r = x.masuk ? (x.masuk - x.keluar) / x.masuk : null; return `<li class="row"><div class="main-t"><div class="t">${monthLabel(x.m, true)}</div><div style="margin-top:6px">${bar(r == null ? 0 : Math.max(0, r), r != null && r < 0.1 ? 'warn' : 'ok')}</div></div><b class="${r != null && r < 0 ? 'out' : ''}">${r == null ? '–' : Math.round(r * 100) + '%'}</b></li>`; }).join('')}</ul><p class="sub">(Pemasukan − pengeluaran) ÷ pemasukan. Target sehat ≥ 20%.</p>${noCat || noWal ? `<p class="sub">${icon('info')} ${noCat} transaksi tanpa kategori, ${noWal} tanpa dompet. <a class="link" href="#/finansial/transaksi">Rapikan →</a></p>` : ''}`, '', 'piggy')}
    </div>`;
  },
  after() {
    const f = forecast(30);
    chartArea($('#ch-fc'), f.series, { h: 200, color: f.low.v < 0 ? '#e5484d' : '#6d5efc' });
  },
};

/* ================= INSIGHT: Produktivitas ================= */
PAGES['insight/produktivitas'] = {
  title: 'Insight produktivitas', sub: 'Tugas selesai, waktu fokus, area kerja, dan kebiasaan',
  render() {
    const c = calc(), now = today();
    const days = []; for (let i = 13; i >= 0; i--) days.push(addDays(now, -i));
    const done = S.data.tugas.filter((t) => t.status === 'Selesai');
    const doneDay = days.map((d) => ({ l: fmtDate(d), s: String(Number(d.slice(8))), v: done.filter((t) => eDay(t) === d).length, cls: d === now ? 'on' : '' }));
    const sesi = sesiAll();
    const focusDay = days.map((d) => ({ l: fmtDate(d), s: String(Number(d.slice(8))), v: sum(sesi.filter((s) => ymd(new Date(s.at)) === d), (s) => s.min), cls: d === now ? 'on' : '' }));
    const w0 = addDays(now, -6);
    const done7 = done.filter((t) => eDay(t) >= w0).length, focus7 = sum(sesi.filter((s) => ymd(new Date(s.at)) >= w0), (s) => s.min);
    const areas = new Map(); for (const t of c.active) areas.set(t.area || 'Tanpa area', (areas.get(t.area || 'Tanpa area') || 0) + 1);
    const areaList = [...areas.entries()].sort(by(([, v]) => -v));
    const j30 = S.data.jurnal.filter((j) => j.tanggal > addDays(now, -30));
    const H = [['sholat', 'Sholat 5 waktu'], ['dzikir', 'Dzikir'], ['sedekah', 'Sedekah'], ['tilawah', 'Tilawah'], ['olahraga', 'Olahraga ≥15 mnt'], ['tidur', 'Tidur ≥6 jam']];
    const hit = (j, k) => (k === 'olahraga' ? (j.olahraga || 0) >= 15 : k === 'tidur' ? (j.tidur || 0) >= 6 : k === 'tilawah' ? (j.tilawah || 0) > 0 : !!j[k]);
    const energi = j30.filter((j) => j.energi != null);
    const kStat = KONTEN_STATUS.map((s) => ({ l: s, s: s.split(' ')[0], v: S.data.konten.filter((k) => k.status === s).length }));
    return `<div class="grid">
      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('check')}Selesai 7 hari</div><div class="val">${done7}</div><div class="note">${c.active.length} masih aktif</div></section>
        <section class="card kpi"><div class="lbl">${icon('alert')}Terlambat</div><div class="val ${c.overdue.length ? 'out' : ''}">${c.overdue.length}</div><div class="note">${c.overdue.length ? '<a class="link" href="#/hariini/rencana">Jadwalkan ulang →</a>' : 'Semua tepat waktu 👏'}</div></section>
        <section class="card kpi"><div class="lbl">${icon('timer')}Fokus 7 hari</div><div class="val">${Math.floor(focus7 / 60)}<small class="muted" style="font-size:13px;font-weight:600"> jam </small>${focus7 % 60}<small class="muted" style="font-size:13px;font-weight:600"> mnt</small></div><div class="note">rata-rata ${Math.round(focus7 / 7)} mnt/hari</div></section>
        <section class="card kpi"><div class="lbl">${icon('heart')}Energi rata-rata</div><div class="val">${energi.length ? (sum(energi, (j) => j.energi) / energi.length).toFixed(1) : '–'}</div><div class="note">${j30.length} check-in dalam 30 hari</div></section>
      </div>
      ${card('s6', 'Tugas selesai per hari', vbars(doneDay), '', 'check')}
      ${card('s6', 'Menit fokus per hari', vbars(focusDay, (v) => `${v}m`), '', 'timer')}
      ${card('s4', 'Tugas aktif per area', areaList.length ? `<ul class="list">${areaList.map(([a, n]) => `<li class="row"><div class="main-t"><div class="t">${esc(a)}</div><div style="margin-top:6px">${bar(n / c.active.length)}</div></div><b>${n}</b></li>`).join('')}</ul>` : emptyState('check', 'Tidak ada tugas aktif', ''), '', 'layers')}
      ${card('s4', 'Kebiasaan 30 hari', j30.length ? `<ul class="list">${H.map(([k, l]) => { const n = j30.filter((j) => hit(j, k)).length; return `<li class="row"><div class="main-t"><div class="t">${l}</div><div style="margin-top:6px">${bar(n / 30, n / 30 >= 0.7 ? 'ok' : 'warn')}</div></div><b>${n}/30</b></li>`; }).join('')}</ul>` : emptyState('heart', 'Belum ada jurnal', 'Isi check-in harian di Catatan › Jurnal.'), '<a class="link" href="#/catatan/jurnal">Jurnal →</a>', 'heart')}
      ${card('s4', 'Pipeline konten', vbars(kStat), '<a class="link" href="#/pekerjaan/konten">Papan →</a>', 'video')}
    </div>`;
  },
};

/* ================= INSIGHT: Review mingguan ================= */
function weekData(start) {
  const end = addDays(start, 6), inR = (d) => d && d >= start && d <= end;
  const trx = S.data.trx.filter((t) => inR(t.tanggal));
  const masuk = sum(trx.filter((t) => t.jenis === 'Pemasukan'), (t) => t.jumlah), keluar = sum(trx.filter((t) => t.jenis === 'Pengeluaran'), (t) => t.jumlah), tabung = sum(trx.filter((t) => t.jenis === 'Tabungan'), (t) => t.jumlah);
  const cat = new Map(); for (const t of trx.filter((x) => x.jenis === 'Pengeluaran')) { const k = (byId('kategori', t.kategori) || {}).nama || 'Tanpa kategori'; cat.set(k, (cat.get(k) || 0) + t.jumlah); }
  const done = S.data.tugas.filter((t) => t.status === 'Selesai' && inR(eDay(t)));
  const tayang = S.data.konten.filter((k) => k.status === 'Tayang' && inR(k.tayang));
  const jur = S.data.jurnal.filter((j) => inR(j.tanggal));
  const focus = sum(sesiAll().filter((s) => inR(ymd(new Date(s.at)))), (s) => s.min);
  const big = [...trx.filter((t) => t.jenis === 'Pengeluaran')].sort(by((t) => -t.jumlah))[0];
  return { start, end, trx, masuk, keluar, tabung, cats: [...cat.entries()].sort(by(([, v]) => -v)), done, tayang, jur, focus, big };
}
PAGES['insight/review'] = {
  title: 'Review mingguan', sub: 'Ringkasan otomatis seminggu: uang, kerja, kebiasaan. Simpan ke Notion sekali klik.',
  render() {
    const st = VS('review', { w: 0 });
    const c = calc(), now = today();
    const start = addDays(weekStart(now), 7 * st.w);
    const W = weekData(start), P = weekData(addDays(start, -7));
    const nStart = addDays(start, 7), nEnd = addDays(start, 13);
    const nextT = S.data.tugas.filter((t) => t.status !== 'Selesai' && t.tenggat && t.tenggat >= nStart && t.tenggat <= nEnd);
    const nextB = S.data.tagihan.flatMap((b) => billDates(b, nStart, nEnd).map((x) => ({ ...b, d: x.d })));
    const late = c.overdue;
    const dk = P.keluar ? Math.round(((W.keluar - P.keluar) / P.keluar) * 100) : null;
    const habitAvg = W.jur.length ? sum(W.jur, (j) => habitScore(j)) / W.jur.length : null;
    const energi = W.jur.filter((j) => j.energi != null);
    const label = `${fmtDate(W.start)} – ${fmtDate(W.end, true)}`;
    const lines = [
      `# Keuangan`,
      `- Masuk ${rp(W.masuk)}, keluar ${rp(W.keluar)}${dk != null ? ` (${dk > 0 ? 'naik' : 'turun'} ${Math.abs(dk)}% dari minggu lalu)` : ''}, ditabung ${rp(W.tabung)}.`,
      W.cats.length ? `- Kategori terbesar: ${W.cats.slice(0, 3).map(([k, v]) => `${k} ${rps(v)}`).join(', ')}.` : '- Belum ada pengeluaran tercatat.',
      W.big ? `- Pengeluaran terbesar: ${W.big.nama} ${rp(W.big.jumlah)} (${fmtDate(W.big.tanggal)}).` : '',
      `# Pekerjaan`,
      `- ${W.done.length} tugas selesai${P.done.length ? ` (minggu lalu ${P.done.length})` : ''}${W.focus ? `, ${W.focus} menit fokus` : ''}.`,
      W.done.length ? `- Selesai: ${W.done.slice(0, 6).map((t) => t.nama).join('; ')}${W.done.length > 6 ? '; …' : ''}.` : '',
      W.tayang.length ? `- Konten tayang: ${W.tayang.map((k) => k.nama).join('; ')}.` : '',
      late.length ? `- Masih terlambat: ${late.length} tugas (${late.slice(0, 3).map((t) => t.nama).join('; ')}).` : '- Tidak ada tugas terlambat.',
      `# Diri`,
      W.jur.length ? `- ${W.jur.length}/7 check-in jurnal, skor kebiasaan rata-rata ${habitAvg.toFixed(1)}/6${energi.length ? `, energi ${(sum(energi, (j) => j.energi) / energi.length).toFixed(1)}` : ''}.` : '- Belum ada check-in jurnal minggu ini.',
      `# Minggu depan`,
      nextT.length ? `- ${nextT.length} tenggat: ${nextT.slice(0, 5).map((t) => `${t.nama} (${fmtDate(t.tenggat)})`).join('; ')}.` : '- Belum ada tenggat terjadwal.',
      nextB.length ? `- Tagihan: ${nextB.map((b) => `${b.nama}${b.jumlah ? ' ' + rps(b.jumlah) : ''} (${fmtDate(b.d)})`).join('; ')}.` : '',
    ].filter(Boolean);
    VIEW_STATE.reviewText = { title: `Review mingguan ${label}`, body: lines.join('\n') };
    const kpi = (l, v, sub, cls = '') => `<section class="card kpi"><div class="lbl">${l}</div><div class="val ${cls}">${v}</div><div class="note">${sub}</div></section>`;
    return `<div class="toolbar"><div class="cal-nav"><button type="button" class="icon-btn" data-act="review-w" data-v="-1" aria-label="Minggu sebelumnya">${icon('chevL')}</button><h3>${esc(label)}</h3><button type="button" class="icon-btn" data-act="review-w" data-v="1" aria-label="Minggu berikutnya" ${st.w >= 0 ? 'disabled' : ''}>${icon('chevR')}</button></div><span class="grow"></span>
      <button type="button" class="btn" data-act="copy" data-from="#rv-text">${icon('copy')}Salin</button><button type="button" class="btn btn-pri" data-act="review-save">${icon('notion')}Simpan ke Notion</button></div>
      <div class="grid">
      <div class="s12 kpis">${kpi(`${icon('arrowUp')}Keluar`, rps(W.keluar), dk == null ? 'minggu lalu belum ada data' : `${dk > 0 ? '▲' : '▼'} ${Math.abs(dk)}% vs minggu lalu`, '')}${kpi(`${icon('arrowDown')}Masuk`, rps(W.masuk), `ditabung ${rps(W.tabung)}`)}${kpi(`${icon('check')}Tugas selesai`, W.done.length, `${W.focus} menit fokus`)}${kpi(`${icon('heart')}Kebiasaan`, habitAvg == null ? '–' : habitAvg.toFixed(1) + '/6', `${W.jur.length}/7 check-in`)}</div>
      ${card('s7', 'Ringkasan otomatis', `<div class="review-text" id="rv-text">${esc(lines.join('\n'))}</div>`, '', 'spark')}
      ${card('s5', 'Refleksi (ikut tersimpan)', `<div class="form"><label class="field"><span>Apa yang berjalan baik?</span><textarea class="textarea" id="rv-r1" rows="2"></textarea></label><label class="field"><span>Apa yang perlu diperbaiki?</span><textarea class="textarea" id="rv-r2" rows="2"></textarea></label><label class="field"><span>Fokus utama minggu depan?</span><textarea class="textarea" id="rv-r3" rows="2"></textarea></label></div>`, '', 'edit')}
      </div>`;
  },
};

/* ================= Beranda: aktivitas & peringatan prakiraan ================= */
const _berandaRender = PAGES.beranda.render;
PAGES.beranda.render = function () {
  const html = _berandaRender.call(this);
  const ICON_DS = { trx: '💸', tugas: '✅', proyek: '📁', konten: '🎬', catatan: '📝', tagihan: '🔁', jurnal: '📔', target: '🎯', dompet: '👛', pos: '🐷', kategori: '🏷️' };
  const NAMA_DS = { trx: 'Transaksi', tugas: 'Tugas', proyek: 'Proyek', konten: 'Konten', catatan: 'Catatan', tagihan: 'Tagihan', jurnal: 'Jurnal', target: 'Target', dompet: 'Dompet', pos: 'Pos tabungan', kategori: 'Kategori' };
  const all = [];
  for (const k of DS) for (const r of S.data[k]) if (r._e) all.push([k, r]);
  all.sort(by(([, r]) => r._e, -1));
  const act = all.slice(0, 8).map(([k, r]) => `<li class="row click" data-act="edit" data-ds="${k}" data-id="${r.id}"><span class="av">${ICON_DS[k] || '•'}</span><div class="main-t"><div class="t">${esc(r.nama || NAMA_DS[k])}</div><div class="s">${NAMA_DS[k]} · diubah ${timeAgo(r._e)}</div></div></li>`).join('');
  const extra = card('s12', 'Aktivitas terbaru (Notion ⇄ website)', act ? `<ul class="list act-list">${act}</ul>` : emptyState('live', 'Belum ada aktivitas', ''), `<span class="pill green live-pill">${icon('live')}Sinkron dua arah aktif</span>`, 'live');
  return html.replace(/<\/div>\s*$/, `${extra}</div>`);
};
const _insights = insights;
insights = function (c) {
  const out = _insights(c);
  try {
    const f = forecast(30);
    if (f.low.v < 0 && S.data.dompet.some((w) => w.saldo_awal)) out.unshift(['bad', 'trend', `Prakiraan: saldo bisa minus ${rp(f.low.v)} sekitar ${fmtDate(f.low.d)}. Cek Insight › Keuangan.`]);
    const r = recurringExpenses();
    if (r.length) out.push(['', 'repeat', `${r.length} pembayaran rutin terdeteksi belum masuk daftar langganan, mis. ${r[0].nama}.`]);
    const st = fkGet(); if (st) out.unshift(['', 'timer', `Sesi fokus sedang ${st.end ? 'berjalan' : 'dijeda'}, sisa ${mmss(fkLeft(st))}.`]);
  } catch (e) { /* abaikan */ }
  return out.slice(0, 8);
};

fkTick();
