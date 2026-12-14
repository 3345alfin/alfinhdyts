/* Life OS — halaman. Butuh app.js. */
'use strict';

const VS = (k, def) => (VIEW_STATE[k] = VIEW_STATE[k] || def);
const monthsWithData = () => {
  const set = new Set(S.data.trx.map((t) => monthKey(t.tanggal)).filter(Boolean)); set.add(thisMonth());
  return [...set].sort().reverse();
};
const chip = (act, val, cur, label, extra = '') => `<button type="button" class="chip" data-act="${act}" data-v="${esc(val)}" aria-pressed="${String(val) === String(cur)}" ${extra}>${label}</button>`;
const sel = (name, options, cur, blank) => `<select class="select" data-filter="${name}">${opts(options, cur, blank)}</select>`;
const card = (cls, title, body, right = '', ic = '') => `<section class="card ${cls}"><div class="card-h"><h3>${ic ? icon(ic) : ''}${title}</h3>${right}</div>${body}</section>`;
function greet() { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
function habitScore(j) { return j ? [j.sholat, j.dzikir, j.sedekah, (j.tilawah || 0) > 0, (j.olahraga || 0) >= 15, (j.tidur || 0) >= 6].filter(Boolean).length : 0; }

/* ================= BERANDA ================= */
function insights(c) {
  const out = [], now = today();
  const D = S.data;
  if (c.overdue.length) out.push(['bad', 'alert', `${c.overdue.length} tugas sudah lewat tenggat, mis. “${c.overdue[0].nama}”.`]);
  if (c.dueToday.length) out.push(['warn', 'clock', `${c.dueToday.length} tugas jatuh tempo hari ini.`]);
  for (const b of c.billsSoon.slice(0, 2)) out.push([b.sisa < 0 ? 'bad' : 'warn', 'repeat', `${b.nama}${b.jumlah ? ' ' + rp(b.jumlah) : ''} ${b.sisa < 0 ? `lewat ${-b.sisa} hari` : b.sisa === 0 ? 'jatuh tempo hari ini' : `jatuh tempo ${b.sisa} hari lagi`}${b.autodebet ? ' (autodebet)' : ''}.`]);
  const d = new Date().getDate();
  const lastSame = sum(D.trx.filter((t) => t.jenis === 'Pengeluaran' && monthKey(t.tanggal) === prevMonth(c.mk) && Number(String(t.tanggal).slice(8, 10)) <= d), (t) => t.jumlah);
  if (c.cur.keluar || lastSame) {
    const diff = lastSame ? (c.cur.keluar - lastSame) / lastSame : null;
    out.push([diff != null && diff > 0.15 ? 'warn' : 'ok', 'wallet', `Pengeluaran bulan ini ${rp(c.cur.keluar)}${diff != null ? `, ${diff > 0 ? 'naik' : 'turun'} ${Math.abs(Math.round(diff * 100))}% dibanding periode sama bulan lalu` : ''}.`]);
  }
  if (c.over.length) out.push(['bad', 'pie', `Lewat batas anggaran: ${c.over.map((k) => k.nama).join(', ')}.`]);
  if (c.review.length) out.push(['warn', 'bot', `${c.review.length} transaksi otomatis perlu dicek kategorinya.`]);
  const tayang = D.konten.filter((k) => k.tayang === now && k.status !== 'Tayang');
  if (tayang.length) out.push(['', 'video', `Jadwal tayang hari ini: ${tayang.map((k) => k.nama).join(', ')}.`]);
  if (D.dompet.length && D.dompet.every((w) => !w.saldo_awal)) out.push(['', 'info', 'Saldo awal dompet belum diisi, jadi total saldo belum akurat. Isi di Finansial › Dompet.']);
  if (!c.jurnalToday && new Date().getHours() >= 17) out.push(['', 'heart', 'Jurnal & kebiasaan hari ini belum diisi.']);
  if (!out.length) out.push(['ok', 'check', 'Semua aman. Tidak ada tenggat mendesak hari ini.']);
  return out.slice(0, 7);
}

function agenda(c) {
  const now = today(), end = addDays(now, 7), items = [];
  for (const b of c.billsActive) if (b.jatuh_tempo && b.jatuh_tempo <= end) items.push({ d: b.jatuh_tempo, t: b.nama, s: `Tagihan ${b.siklus || ''}`.trim(), r: b.jumlah ? rp(b.jumlah) : '', ds: 'tagihan', id: b.id, cls: 'red' });
  for (const t of c.active) if (t.tenggat && t.tenggat <= end) items.push({ d: t.tenggat, t: t.nama, s: `Tugas · ${t.prioritas || ''}`, r: '', ds: 'tugas', id: t.id, cls: 'violet' });
  for (const k of S.data.konten) if (k.tayang && k.tayang >= now && k.tayang <= end && k.status !== 'Tayang') items.push({ d: k.tayang, t: k.nama, s: `Konten · ${k.status}`, r: '', ds: 'konten', id: k.id, cls: 'blue' });
  for (const p of S.data.proyek) if (p.tenggat && p.tenggat >= now && p.tenggat <= end && p.status !== 'Selesai') items.push({ d: p.tenggat, t: p.nama, s: 'Tenggat proyek', r: '', ds: 'proyek', id: p.id, cls: 'amber' });
  items.sort(by((i) => i.d));
  if (!items.length) return emptyState('calendar', 'Minggu ini lapang', 'Tidak ada tagihan, tenggat, atau jadwal tayang 7 hari ke depan.');
  return `<div class="timeline">${items.slice(0, 8).map((i) => {
    const dt = new Date(`${i.d}T12:00:00`);
    return `<div class="tl click" data-act="edit" data-ds="${i.ds}" data-id="${i.id}" style="cursor:pointer"><div class="d"><b class="${i.d < now ? 'out' : ''}">${dt.getDate()}</b><span>${BLN[dt.getMonth()]}</span></div>
      <div style="min-width:0"><div class="t" style="font-weight:620;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(i.t)}</div><div class="s muted" style="font-size:12.5px">${esc(relDay(i.d))} · ${esc(i.s)}</div></div>
      <span class="pill ${i.cls}">${esc(i.r || relDay(i.d))}</span></div>`;
  }).join('')}</div>`;
}

function habitsToday(c) {
  const j = c.jurnalToday || {};
  const H = [['sholat', 'Sholat 5 waktu', '🕌'], ['dzikir', 'Dzikir pagi petang', '📿'], ['sedekah', 'Sedekah', '🤲']];
  return `<div class="habits">${H.map(([k, l, e]) => `<button type="button" class="habit ${j[k] ? 'on' : ''}" data-act="habit" data-k="${k}"><span class="tick ${j[k] ? 'on' : ''}">${icon('check')}</span>${e} ${l}</button>`).join('')}</div>
    <div class="sub" style="margin-top:10px">Skor hari ini ${habitScore(c.jurnalToday)}/6 · <a class="link" href="#/catatan/jurnal">isi tilawah, olahraga & tidur →</a></div>`;
}

PAGES.beranda = {
  title: 'Beranda',
  sub: () => fmtLong(today()),
  render() {
    const c = calc();
    const ins = insights(c);
    const proj = c.projects.filter((p) => p.status === 'Berjalan').slice(0, 5);
    const recent = S.data.trx.slice(0, 7);
    const catItems = c.cats.filter((k) => k.pakai > 0).sort(by((k) => -k.pakai));
    return `<div class="grid">
      <section class="card s7"><div class="brief">
        <p class="brief-hi">${greet()}, Alfin 👋</p>
        <ul>${ins.map(([cls, ic, t]) => `<li class="${cls}">${icon(ic)}<span>${esc(t)}</span></li>`).join('')}</ul>
        <div class="quick" style="margin-top:8px">
          <button type="button" data-act="new" data-ds="trx" data-jenis="Pengeluaran"><span class="qi out">${icon('arrowUp')}</span>Pengeluaran</button>
          <button type="button" data-act="new" data-ds="trx" data-jenis="Pemasukan"><span class="qi in">${icon('arrowDown')}</span>Pemasukan</button>
          <button type="button" data-act="new" data-ds="tugas"><span class="qi acc">${icon('check')}</span>Tugas</button>
          <button type="button" data-act="new" data-ds="catatan"><span class="qi info">${icon('note')}</span>Catatan</button>
        </div></div></section>
      <section class="card hero s5">
        <div class="card-h"><h3>${icon('wallet')}Total saldo</h3><a class="btn btn-sm" href="#/finansial/dompet">${c.wallets.length} dompet</a></div>
        <div class="hero-num">${rp(c.saldo)}</div>
        <div class="sub">+ tabungan ${rps(c.tabungan)} · <a class="link" href="#/kekayaan/bersih" style="color:inherit">kekayaan bersih ${rps(typeof wealth === 'function' ? wealth().bersih : c.saldo + c.tabungan)} →</a></div>
        <div class="chart" id="ch-trend" style="margin-top:10px"></div>
        <div class="hero-row"><div><span>Masuk ${monthLabel(c.mk)}</span><b>${rps(c.cur.masuk)}</b></div><div><span>Keluar</span><b>${rps(c.cur.keluar)}</b></div><div><span>Ditabung</span><b>${rps(c.cur.tabung)}</b></div></div>
      </section>

      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('pie')}Anggaran bulan ini</div><div class="val">${c.budget ? Math.round((c.cur.keluar / c.budget) * 100) + '%' : rps(c.cur.keluar)}</div>${c.budget ? bar(c.cur.keluar / c.budget, c.cur.keluar > c.budget ? 'bad' : c.cur.keluar > c.budget * 0.8 ? 'warn' : 'ok') : ''}<div class="note">${c.budget ? `${rps(c.cur.keluar)} dari ${rps(c.budget)}` : '<a class="link" href="#/finansial/anggaran">Atur batas anggaran →</a>'}</div></section>
        <section class="card kpi"><div class="lbl">${icon('check')}Tugas</div><div class="val">${c.dueToday.length + c.overdue.length}<small class="muted" style="font-size:13px;font-weight:600"> mendesak</small></div><div class="note">${c.active.length} aktif · ${c.week.length} tenggat minggu ini</div></section>
        <section class="card kpi"><div class="lbl">${icon('repeat')}Langganan & tagihan</div><div class="val">${rps(sum(c.billsActive, (b) => b.per_bulan))}<small class="muted" style="font-size:13px;font-weight:600"> /bln</small></div><div class="note">${c.billsSoon.length} jatuh tempo ≤ 7 hari</div></section>
        <section class="card kpi"><div class="lbl">${icon('bot')}Dicatat otomatis</div><div class="val">${c.auto.filter((t) => monthKey(t.tanggal) === c.mk).length}</div><div class="note">${c.review.length ? `<a class="link" href="#/asisten/cek">${c.review.length} perlu dicek →</a>` : 'bulan ini · semua beres'}</div></section>
      </div>

      ${card('s7', 'Fokus hari ini', c.focus.length ? `<ul class="list">${c.focus.map((t) => taskRow(t)).join('')}</ul>` : emptyState('check', 'Tidak ada tugas aktif', 'Tambah tugas lewat tombol +.'), '<a class="link" href="#/pekerjaan/todo">Semua tugas →</a>', 'target')}
      ${card('s5', '7 hari ke depan', agenda(c), '', 'calendar')}
      ${card('s7', 'Transaksi terbaru', trxList(recent, { flat: true }), '<a class="link" href="#/finansial/transaksi">Semua →</a>', 'list')}
      ${card('s5', `Pengeluaran ${monthLabel(c.mk, true)}`, catItems.length ? `<div class="donut-wrap"><div class="chart" id="ch-donut"></div><ul class="legend">${catItems.slice(0, 6).map((k, i) => `<li><i style="background:${PALETTE[i % 10]}"></i><span>${esc(k.nama)}</span><b>${rps(k.pakai)}</b></li>`).join('')}</ul></div>` : emptyState('pie', 'Belum ada pengeluaran bulan ini', 'Pengeluaran yang tercatat akan dikelompokkan per kategori di sini.'), '<a class="link" href="#/finansial/pengeluaran">Detail →</a>', 'pie')}
      ${card('s6', 'Proyek berjalan', proj.length ? `<ul class="list">${proj.map((p) => `<li class="row click" data-act="edit" data-ds="proyek" data-id="${p.id}"><span class="av">📁</span><div class="main-t"><div class="t">${esc(p.nama)}</div><div class="s">${esc(p.area || '')}${p.tenggat ? ' · ' + relDay(p.tenggat) : ''} · ${p.selesai}/${p.n} tugas</div>${p.n ? `<div style="margin-top:6px">${bar(p.pct, 'ok')}</div>` : ''}</div><b>${p.pct != null ? Math.round(p.pct * 100) + '%' : '–'}</b></li>`).join('')}</ul>` : emptyState('folder', 'Tidak ada proyek berjalan', ''), '<a class="link" href="#/pekerjaan/proyek">Semua proyek →</a>', 'folder')}
      ${card('s6', 'Kebiasaan hari ini', habitsToday(c), '', 'heart')}
    </div>`;
  },
  after() {
    const c = calc();
    chartArea($('#ch-trend'), c.trend, { h: 120, color: '#b3a9ff' });
    const items = c.cats.filter((k) => k.pakai > 0).sort(by((k) => -k.pakai)).map((k, i) => ({ n: k.nama, v: k.pakai, c: PALETTE[i % 10] }));
    chartDonut($('#ch-donut'), items, c.cur.keluar);
  },
};

/* ================= FINANSIAL ================= */
PAGES['finansial/ringkasan'] = {
  title: 'Finansial', sub: 'Ringkasan uang, arus kas & kekayaan bersih',
  render() {
    const c = calc();
    const sisa = c.cur.masuk - c.cur.keluar - c.cur.tabung;
    const rate = c.cur.masuk ? (c.cur.tabung + Math.max(0, sisa)) / c.cur.masuk : null;
    const big = S.data.trx.filter((t) => t.jenis === 'Pengeluaran' && monthKey(t.tanggal) === c.mk).sort(by((t) => -t.jumlah)).slice(0, 6);
    const items = c.cats.filter((k) => k.pakai > 0).sort(by((k) => -k.pakai));
    return `<div class="grid">
      <section class="card hero s5"><div class="card-h"><h3>${icon('shield')}Kekayaan bersih</h3></div>
        <div class="hero-num">${rp(c.saldo + c.tabungan)}</div><div class="sub">Saldo dompet ${rps(c.saldo)} + tabungan ${rps(c.tabungan)}</div>
        <ul class="list" style="margin-top:12px">${c.wallets.map((w) => `<li class="row" style="border-color:rgba(255,255,255,.1)"><span class="av" style="background:rgba(255,255,255,.1)">${w.jenis_akun === 'E-Wallet' ? '📱' : w.jenis_akun === 'Tunai' ? '💵' : w.jenis_akun.startsWith('Investasi') ? '🪙' : '🏦'}</span><div class="main-t"><div class="t">${esc(w.nama)}</div><div class="s" style="color:#b9b3f0">${esc(w.jenis_akun)}</div></div><b>${rp(w.saldo)}</b></li>`).join('')}</ul>
      </section>
      ${card('s7', 'Arus kas 6 bulan', `<div class="chart" id="ch-bars"></div><div class="chips" style="margin-top:8px"><span class="pill green">● Masuk</span><span class="pill red">● Keluar</span></div>`, '', 'chart')}
      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('arrowDown')}Masuk ${monthLabel(c.mk)}</div><div class="val in">${rp(c.cur.masuk)}</div><div class="note">${c.last.masuk ? `${c.cur.masuk >= c.last.masuk ? '▲' : '▼'} vs ${rps(c.last.masuk)} bulan lalu` : '—'}</div></section>
        <section class="card kpi"><div class="lbl">${icon('arrowUp')}Keluar</div><div class="val out">${rp(c.cur.keluar)}</div><div class="note">rata-rata ${rps(c.cur.keluar / new Date().getDate())}/hari</div></section>
        <section class="card kpi"><div class="lbl">${icon('piggy')}Ditabung</div><div class="val save">${rp(c.cur.tabung)}</div><div class="note">${rate != null ? `rasio menabung ${Math.round(rate * 100)}%` : '—'}</div></section>
        <section class="card kpi"><div class="lbl">${icon('wallet')}Sisa bulan ini</div><div class="val ${sisa >= 0 ? 'in' : 'out'}">${rp(sisa)}</div><div class="note">masuk − keluar − tabungan</div></section>
      </div>
      ${card('s6', 'Pengeluaran per kategori', items.length ? `<div class="donut-wrap"><div class="chart" id="ch-donut"></div><ul class="legend">${items.slice(0, 8).map((k, i) => `<li><i style="background:${PALETTE[i % 10]}"></i><span>${esc(k.nama)}</span><b>${rps(k.pakai)}</b></li>`).join('')}</ul></div>` : emptyState('pie', 'Belum ada pengeluaran', ''), '<a class="link" href="#/finansial/pengeluaran">Detail →</a>', 'pie')}
      ${card('s6', 'Pengeluaran terbesar bulan ini', trxList(big, { flat: true, emptyTitle: 'Belum ada pengeluaran' }), '', 'arrowUp')}
      ${card('s6', 'Langganan & tagihan', `<div class="mid">${rp(sum(c.billsActive, (b) => b.per_bulan))}<small class="muted" style="font-size:13px"> / bulan</small></div><div class="sub">${c.billsActive.length} aktif · ${rps(sum(c.billsActive, (b) => b.per_bulan) * 12)} setahun</div><ul class="list" style="margin-top:10px">${c.billsActive.slice(0, 4).map(billRow).join('')}</ul>`, '<a class="link" href="#/finansial/langganan">Kelola →</a>', 'repeat')}
      ${card('s6', 'Tabungan', c.pots.length ? `<ul class="list">${c.pots.slice(0, 5).map((p) => `<li class="row click" data-act="edit" data-ds="pos" data-id="${p.id}"><span class="av save">🐷</span><div class="main-t"><div class="t">${esc(p.nama)}</div><div class="s">${rps(p.terkumpul)}${p.target ? ' dari ' + rps(p.target) : ''}</div>${p.target ? `<div style="margin-top:6px">${bar(p.pct, 'info')}</div>` : ''}</div><b>${p.pct != null ? Math.round(p.pct * 100) + '%' : ''}</b></li>`).join('')}</ul>` : emptyState('piggy', 'Belum ada pos tabungan', ''), '<a class="link" href="#/finansial/tabungan">Semua →</a>', 'piggy')}
    </div>`;
  },
  after() {
    const c = calc();
    chartBars($('#ch-bars'), c.flow);
    chartDonut($('#ch-donut'), c.cats.filter((k) => k.pakai > 0).sort(by((k) => -k.pakai)).map((k, i) => ({ n: k.nama, v: k.pakai, c: PALETTE[i % 10] })), c.cur.keluar);
  },
};

function filteredTrx(st) {
  const q = (st.q || '').toLowerCase();
  return S.data.trx.filter((t) => (!st.jenis || t.jenis === st.jenis) && (!st.bulan || monthKey(t.tanggal) === st.bulan) && (!st.dompet || t.dompet === st.dompet || t.ke_dompet === st.dompet)
    && (!st.kategori || t.kategori === st.kategori) && (!st.sumber || t.sumber === st.sumber) && (!st.cek || t.perlu_cek) && (!q || t.nama.toLowerCase().includes(q) || String(t.jumlah).includes(q)));
}

PAGES['finansial/transaksi'] = {
  title: 'Transaksi', sub: 'Semua uang masuk, keluar, tabungan & transfer',
  render() {
    const st = VS('trx', { jenis: '', bulan: thisMonth(), dompet: '', kategori: '', sumber: '', q: '', cek: false, n: 150 });
    const rows = filteredTrx(st);
    const masuk = sum(rows.filter((t) => t.jenis === 'Pemasukan'), (t) => t.jumlah), keluar = sum(rows.filter((t) => t.jenis === 'Pengeluaran'), (t) => t.jumlah);
    return `<section class="card">
      <div class="toolbar">
        <input class="input grow" type="search" data-filter="q" placeholder="Cari keterangan atau nominal…" value="${esc(st.q)}">
        ${sel('bulan', monthsWithData().map((m) => [m, monthLabel(m, true)]), st.bulan, 'Semua bulan')}
        ${sel('dompet', rel('dompet'), st.dompet, 'Semua dompet')}
        ${sel('kategori', rel('kategori'), st.kategori, 'Semua kategori')}
        ${sel('sumber', ['Website', 'iPhone', 'Gmail', 'Claude Duet', 'Manual'], st.sumber, 'Semua sumber')}
      </div>
      <div class="toolbar"><div class="chips">${chip('f-jenis', '', st.jenis, 'Semua')}${['Pengeluaran', 'Pemasukan', 'Tabungan', 'Transfer'].map((j) => chip('f-jenis', j, st.jenis, j)).join('')}
        <button type="button" class="chip" data-act="f-cek" aria-pressed="${st.cek}">⚠️ Perlu cek</button></div>
        <span class="grow"></span><span class="muted" style="font-size:13px">${rows.length} transaksi · <span class="in">+${rps(masuk)}</span> · <span class="out">−${rps(keluar)}</span></span>
        <button type="button" class="btn btn-pri btn-sm" data-act="new" data-ds="trx">${icon('plus')}Catat</button></div>
      ${trxList(rows.slice(0, st.n), { emptyTitle: 'Tidak ada transaksi', emptyText: 'Ubah filter atau catat transaksi baru.' })}
      ${rows.length > st.n ? `<div style="text-align:center;margin-top:14px"><button type="button" class="btn" data-act="more">Tampilkan lebih banyak</button></div>` : ''}
    </section>`;
  },
};

function monthPicker(key) {
  const st = VS(key, { bulan: thisMonth() });
  return `<div class="toolbar">${sel('bulan', monthsWithData().map((m) => [m, monthLabel(m, true)]), st.bulan)}<span class="grow"></span></div>`;
}

PAGES['finansial/pemasukan'] = {
  title: 'Pemasukan', sub: 'Catatan uang masuk per sumber',
  render() {
    const st = VS('in', { bulan: thisMonth() });
    const rows = S.data.trx.filter((t) => t.jenis === 'Pemasukan' && monthKey(t.tanggal) === st.bulan);
    const total = sum(rows, (t) => t.jumlah);
    const prev = sum(S.data.trx.filter((t) => t.jenis === 'Pemasukan' && monthKey(t.tanggal) === prevMonth(st.bulan)), (t) => t.jumlah);
    const byCat = rel('kategori', (k) => k.tipe === 'Pemasukan').map(([id, n]) => ({ n, v: sum(rows.filter((t) => t.kategori === id), (t) => t.jumlah) })).filter((x) => x.v).sort(by((x) => -x.v));
    const lain = sum(rows.filter((t) => !t.kategori), (t) => t.jumlah); if (lain) byCat.push({ n: 'Tanpa kategori', v: lain });
    return `<div data-scope="in">${monthPicker('in')}</div><div class="grid">
      <section class="card s5"><div class="card-h"><h3>${icon('arrowDown')}Total pemasukan</h3><button type="button" class="btn btn-sm btn-pri" data-act="new" data-ds="trx" data-jenis="Pemasukan">${icon('plus')}Catat</button></div>
        <div class="big in">${rp(total)}</div><p class="sub">${monthLabel(st.bulan, true)} · ${rows.length} transaksi${prev ? ` · ${total >= prev ? '▲' : '▼'} ${Math.abs(Math.round(((total - prev) / prev) * 100))}% vs bulan lalu` : ''}</p>
        <div style="margin-top:16px;display:flex;flex-direction:column;gap:12px">${byCat.map((x) => `<div><div style="display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:6px"><span>${catEmoji(x.n, 'Pemasukan')} ${esc(x.n)}</span><b>${rp(x.v)}</b></div>${bar(total ? x.v / total : 0, 'ok')}</div>`).join('') || emptyState('arrowDown', 'Belum ada pemasukan', 'Gaji, honor, dan penjualan akan muncul di sini.')}</div></section>
      ${card('s7', 'Daftar pemasukan', trxList(rows), '', 'list')}
    </div>`;
  },
};

PAGES['finansial/pengeluaran'] = {
  title: 'Pengeluaran', sub: 'Ke mana uang pergi, per kategori & per hari',
  render() {
    const st = VS('out', { bulan: thisMonth() });
    const rows = S.data.trx.filter((t) => t.jenis === 'Pengeluaran' && monthKey(t.tanggal) === st.bulan);
    const total = sum(rows, (t) => t.jumlah);
    const days = st.bulan === thisMonth() ? new Date().getDate() : new Date(+st.bulan.slice(0, 4), +st.bulan.slice(5, 7), 0).getDate();
    const cats = S.data.kategori.filter((k) => k.tipe !== 'Pemasukan').map((k) => ({ ...k, v: sum(rows.filter((t) => t.kategori === k.id), (t) => t.jumlah) })).filter((k) => k.v).sort(by((k) => -k.v));
    const lain = sum(rows.filter((t) => !t.kategori), (t) => t.jumlah); if (lain) cats.push({ id: '', nama: 'Tanpa kategori', v: lain });
    VIEW_STATE.outCats = cats;
    return `<div data-scope="out">${monthPicker('out')}</div><div class="grid">
      <section class="card s5"><div class="card-h"><h3>${icon('arrowUp')}Total pengeluaran</h3><button type="button" class="btn btn-sm btn-pri" data-act="new" data-ds="trx" data-jenis="Pengeluaran">${icon('plus')}Catat</button></div>
        <div class="big out">${rp(total)}</div><p class="sub">${monthLabel(st.bulan, true)} · ${rows.length} transaksi · rata-rata ${rps(total / days)}/hari</p>
        ${cats.length ? `<div class="donut-wrap" style="margin-top:14px"><div class="chart" id="ch-donut"></div><ul class="legend">${cats.slice(0, 7).map((k, i) => `<li><i style="background:${PALETTE[i % 10]}"></i><span>${esc(k.nama)}</span><b>${Math.round((k.v / total) * 100)}%</b></li>`).join('')}</ul></div>` : emptyState('pie', 'Belum ada pengeluaran', '')}
        <div style="margin-top:16px;display:flex;flex-direction:column;gap:12px">${cats.map((k) => `<div><div style="display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:6px"><span>${catEmoji(k.nama)} ${esc(k.nama)}</span><span><b>${rp(k.v)}</b>${k.batas ? `<span class="muted"> / ${rps(k.batas)}</span>` : ''}</span></div>${bar(k.batas ? k.v / k.batas : total ? k.v / total : 0, k.batas && k.v > k.batas ? 'bad' : k.batas && k.v > k.batas * 0.8 ? 'warn' : '')}</div>`).join('')}</div></section>
      ${card('s7', 'Daftar pengeluaran', trxList(rows), '', 'list')}
    </div>`;
  },
  after() {
    const cats = VIEW_STATE.outCats || [];
    chartDonut($('#ch-donut'), cats.map((k, i) => ({ n: k.nama, v: k.v, c: PALETTE[i % 10] })), sum(cats, (k) => k.v));
  },
};

PAGES['finansial/tabungan'] = {
  title: 'Tabungan', sub: 'Pos tabungan & progres menuju target',
  render() {
    const c = calc();
    const now = today();
    const totalTarget = sum(c.pots, (p) => p.target || 0);
    return `<div class="grid">
      <section class="card hero s12"><div class="card-h"><h3>${icon('piggy')}Total tabungan</h3><button type="button" class="btn btn-sm" data-act="new" data-ds="pos">${icon('plus')}Pos baru</button></div>
        <div class="hero-num">${rp(c.tabungan)}</div><div class="sub">${totalTarget ? `${Math.round((c.tabungan / totalTarget) * 100)}% dari total target ${rps(totalTarget)}` : 'Tetapkan target di tiap pos agar progres terlihat.'}</div></section>
      <div class="s12 cards">${c.pots.map((p) => {
        const sisa = p.target ? Math.max(0, p.target - p.terkumpul) : null;
        const bln = p.tenggat ? Math.max(1, Math.round(daysBetween(now, p.tenggat) / 30.4)) : null;
        const setor = S.data.trx.filter((t) => t.jenis === 'Tabungan' && t.pos === p.id).slice(0, 3);
        return `<section class="card goal"><div class="goal-top">${ring(p.pct || 0, p.pct != null ? Math.round(p.pct * 100) + '%' : '–', '#2f80ed')}
          <div style="min-width:0;flex:1"><div style="font-weight:750;font-size:15.5px">${esc(p.nama)}</div><div class="sub">${rp(p.terkumpul)}${p.target ? ' dari ' + rps(p.target) : ''}</div>
          <div class="chips" style="margin-top:6px">${p.status ? `<span class="pill ${p.status === 'Tercapai' ? 'green' : p.status === 'Berjalan' ? 'blue' : ''}">${esc(p.status)}</span>` : ''}${p.tenggat ? `<span class="pill">${fmtDate(p.tenggat, true)}</span>` : ''}</div></div></div>
          ${sisa && bln ? `<div class="sub">💡 Sisihkan <b>${rps(sisa / bln)}/bulan</b> selama ${bln} bulan agar tercapai tepat waktu.</div>` : sisa ? `<div class="sub">Kurang ${rps(sisa)} lagi.</div>` : ''}
          ${setor.length ? `<ul class="list">${setor.map((t) => `<li class="row" style="padding:6px 0"><div class="main-t"><div class="s">${fmtDate(t.tanggal)}</div></div><span class="amt save">+${rp(t.jumlah)}</span></li>`).join('')}</ul>` : ''}
          <div style="display:flex;gap:8px"><button type="button" class="btn btn-soft btn-sm" data-act="new" data-ds="trx" data-preset='${esc(JSON.stringify({ jenis: 'Tabungan', pos: p.id, nama: 'Setor ' + p.nama }))}'>${icon('plus')}Setor</button><button type="button" class="btn btn-ghost btn-sm" data-act="edit" data-ds="pos" data-id="${p.id}">${icon('edit')}Ubah</button></div></section>`;
      }).join('') || emptyState('piggy', 'Belum ada pos tabungan', '', `<button class="btn btn-pri" data-act="new" data-ds="pos">Buat pos tabungan</button>`)}</div>
    </div>`;
  },
};

function billRow(b) {
  const cls = !b.aktif ? '' : b.sisa == null ? '' : b.sisa < 0 ? 'red' : b.sisa <= 3 ? 'amber' : '';
  return `<li class="row"><span class="av">${catEmoji(b.nama.match(/listrik|pln|air/i) ? 'listrik' : b.nama.match(/pulsa|internet|wifi|indihome/i) ? 'internet' : b.nama.match(/cicil|kredit|angsur/i) ? 'cicilan' : 'langganan')}</span>
    <div class="main-t click" data-act="edit" data-ds="tagihan" data-id="${b.id}" style="cursor:pointer"><div class="t">${esc(b.nama)}</div><div class="s">${b.jumlah ? rp(b.jumlah) : 'Jumlah belum diisi'} · ${esc(b.siklus || '—')}${b.autodebet ? ' · autodebet' : ''}</div></div>
    ${b.aktif && b.jatuh_tempo ? `<span class="pill ${cls}">${esc(relDay(b.jatuh_tempo))}</span>` : b.aktif ? '<span class="pill">Isi jatuh tempo</span>' : '<span class="pill">Nonaktif</span>'}
    ${b.aktif ? `<button type="button" class="btn btn-sm btn-soft" data-act="pay" data-id="${b.id}">Bayar</button>` : ''}</li>`;
}

PAGES['finansial/langganan'] = {
  title: 'Langganan & Tagihan', sub: 'Biaya rutin, hitung mundur jatuh tempo, dan pembayaran',
  render() {
    const c = calc();
    const act = c.billsActive, off = c.bills.filter((b) => !b.aktif);
    const pb = sum(act, (b) => b.per_bulan);
    const noData = act.filter((b) => !b.jumlah || !b.jatuh_tempo).length;
    return `<div class="grid"><div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('repeat')}Per bulan</div><div class="val">${rp(pb)}</div><div class="note">${act.length} langganan/tagihan aktif</div></section>
        <section class="card kpi"><div class="lbl">${icon('calendar')}Per tahun</div><div class="val">${rp(pb * 12)}</div><div class="note">jika semua tetap aktif</div></section>
        <section class="card kpi"><div class="lbl">${icon('clock')}Jatuh tempo ≤ 7 hari</div><div class="val">${c.billsSoon.length}</div><div class="note">${c.billsSoon.length ? rp(sum(c.billsSoon, (b) => b.jumlah || 0)) : 'aman'}</div></section>
        <section class="card kpi"><div class="lbl">${icon('pie')}Porsi dari pemasukan</div><div class="val">${c.cur.masuk ? Math.round((pb / c.cur.masuk) * 100) + '%' : '—'}</div><div class="note">${c.cur.masuk ? 'dari pemasukan bulan ini' : 'belum ada pemasukan'}</div></section>
      </div>
      ${card('s8', 'Aktif', (noData ? `<div class="alert" style="margin:0 0 10px">${noData} item belum punya jumlah atau tanggal jatuh tempo. Klik namanya untuk melengkapi.</div>` : '') + (act.length ? `<ul class="list">${act.map(billRow).join('')}</ul>` : emptyState('repeat', 'Belum ada langganan', 'Tambahkan Netflix, Spotify, listrik, internet, cicilan, dll.')), `<button type="button" class="btn btn-sm btn-pri" data-act="new" data-ds="tagihan">${icon('plus')}Tambah</button>`, 'repeat')}
      ${card('s4', 'Cara kerja', `<ul class="steps"><li>Tekan <b>Bayar</b> saat tagihan dibayar: asisten mencatat pengeluarannya dan memajukan jatuh tempo ke periode berikutnya.</li><li>Tagihan yang jatuh tempo ≤ 3 hari muncul di Beranda dan di briefing Claude Duet.</li><li>Centang <b>Autodebet</b> untuk tagihan yang terpotong otomatis; notifikasi bank-nya akan ikut tercatat otomatis.</li></ul>${off.length ? `<h4 style="margin:18px 0 6px">Nonaktif</h4><ul class="list">${off.map(billRow).join('')}</ul>` : ''}`, '', 'info')}
    </div>`;
  },
};

PAGES['finansial/anggaran'] = {
  title: 'Anggaran', sub: 'Batas pengeluaran bulanan per kategori',
  render() {
    const c = calc();
    const cats = [...c.cats].sort(by((k) => -(k.batas ? k.pakai / k.batas : k.pakai / 1e12)));
    const days = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate(), d = new Date().getDate();
    return `<div class="grid">
      <section class="card s4"><div class="card-h"><h3>${icon('pie')}Total ${monthLabel(c.mk, true)}</h3></div>
        <div class="big">${rp(c.cur.keluar)}</div><p class="sub">${c.budget ? `dari batas ${rp(c.budget)} · sisa ${rp(c.budget - c.cur.keluar)}` : 'Belum ada batas anggaran.'}</p>
        ${c.budget ? `<div style="margin-top:12px">${bar(c.cur.keluar / c.budget, c.cur.keluar > c.budget ? 'bad' : 'ok')}</div><p class="sub">Waktu berjalan ${Math.round((d / days) * 100)}% · terpakai ${Math.round((c.cur.keluar / c.budget) * 100)}%${c.cur.keluar / c.budget > d / days ? ' · <b class="out">lebih cepat dari jadwal</b>' : ' · <b class="in">sesuai jadwal</b>'}</p>
        <p class="sub">Aman dibelanjakan: <b>${rps(Math.max(0, (c.budget - c.cur.keluar) / Math.max(1, days - d + 1)))}/hari</b> sampai akhir bulan.</p>` : `<p class="sub">Klik kategori di samping untuk mengisi batas bulanannya.</p>`}
      </section>
      ${card('s8', 'Per kategori', `<ul class="list">${cats.map((k) => `<li class="row click" ${k.id !== '_' ? `data-act="edit" data-ds="kategori" data-id="${k.id}"` : ''}><span class="av">${catEmoji(k.nama)}</span>
        <div class="main-t"><div style="display:flex;justify-content:space-between;gap:10px"><span class="t">${esc(k.nama)}</span><span style="white-space:nowrap"><b>${rps(k.pakai)}</b><span class="muted"> / ${k.batas ? rps(k.batas) : 'atur'}</span></span></div>
        <div style="margin-top:7px">${bar(k.batas ? k.pakai / k.batas : 0, k.batas && k.pakai > k.batas ? 'bad' : k.batas && k.pakai > k.batas * 0.8 ? 'warn' : 'ok')}</div>
        ${k.lalu ? `<div class="s" style="margin-top:4px">Bulan lalu ${rps(k.lalu)}</div>` : ''}</div></li>`).join('')}</ul>`, '', 'list')}
    </div>`;
  },
};

const WALLET_PRESETS = [['BCA', 'Rekening Bank'], ['BRI', 'Rekening Bank'], ['BSI', 'Rekening Bank'], ['GoPay', 'E-Wallet'], ['OVO', 'E-Wallet'], ['DANA', 'E-Wallet'], ['ShopeePay', 'E-Wallet']];
PAGES['finansial/dompet'] = {
  title: 'Dompet', sub: 'Saldo tiap rekening, e-wallet & uang tunai',
  render() {
    const c = calc();
    const have = (n) => S.data.dompet.some((w) => w.nama.toLowerCase().includes(n.toLowerCase()));
    const missing = WALLET_PRESETS.filter(([n]) => !have(n));
    return `<div class="grid">
      <section class="card hero s12"><div class="card-h"><h3>${icon('wallet')}Total saldo semua dompet</h3><button type="button" class="btn btn-sm" data-act="new" data-ds="dompet">${icon('plus')}Dompet baru</button></div>
        <div class="hero-num">${rp(c.saldo)}</div><div class="sub">Saldo = saldo awal + semua transaksi yang tercatat.${c.unassigned ? ` ${rps(c.unassigned)} berasal dari transaksi tanpa dompet.` : ''}</div></section>
      <div class="s12 cards">${c.wallets.map((w) => {
        const n = S.data.trx.filter((t) => t.dompet === w.id || t.ke_dompet === w.id);
        return `<section class="card click" data-act="edit" data-ds="dompet" data-id="${w.id}" style="cursor:pointer"><div class="card-h"><h3><span class="av" style="width:34px;height:34px">${w.jenis_akun === 'E-Wallet' ? '📱' : w.jenis_akun === 'Tunai' ? '💵' : w.jenis_akun.startsWith('Investasi') ? '🪙' : '🏦'}</span>${esc(w.nama)}</h3><span class="pill">${esc(w.jenis_akun)}</span></div>
          <div class="mid ${w.saldo < 0 ? 'out' : ''}">${rp(w.saldo)}</div><p class="sub">Saldo awal ${w.saldo_awal ? rp(w.saldo_awal) : '<b class="out">belum diisi</b>'} · ${n.length} transaksi</p></section>`;
      }).join('')}</div>
      ${missing.length ? card('s12', 'Tambahkan rekening & e-wallet Anda', `<p class="sub" style="margin:0 0 12px">Pencatat otomatis mengenali BCA, BRI, BSI, GoPay, OVO, DANA, dan ShopeePay. Dengan dompet bernama sama, transaksi otomatis langsung masuk ke dompet yang tepat (tanpa itu masuk ke “Rekening Utama” / “E-Wallet”).</p><div class="chips">${missing.map(([n, j]) => `<button type="button" class="chip" data-act="new" data-ds="dompet" data-preset='${esc(JSON.stringify({ nama: n, jenis_akun: j }))}'>＋ ${n}</button>`).join('')}</div>`, '', 'plus') : ''}
    </div>`;
  },
};

/* ================= PEKERJAAN ================= */
const TASK_STATUS = ['Inbox', 'To-do', 'Dikerjakan', 'Revisi', 'Menunggu', 'Selesai'];
const STATUS_COLOR = { Inbox: '#9894b2', 'To-do': '#2f80ed', Dikerjakan: '#f2a43a', Revisi: '#f97316', Menunggu: '#8b5cf6', Selesai: '#16a37a', Ide: '#9894b2', 'Brief masuk': '#2f80ed', Produksi: '#f2a43a', Editing: '#f97316', 'Review / ACC': '#8b5cf6', Terjadwal: '#a16207', Tayang: '#16a37a' };

function parseQuickTask(text) {
  let t = text.trim(), tenggat = null, prioritas = 'Sedang';
  const now = today();
  const rules = [[/\b(hari ini|today)\b/i, now], [/\b(besok|tomorrow)\b/i, addDays(now, 1)], [/\blusa\b/i, addDays(now, 2)], [/\bminggu depan\b/i, addDays(now, 7)]];
  for (const [re, d] of rules) if (re.test(t)) { tenggat = d; t = t.replace(re, '').trim(); break; }
  const hari = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
  const m = /\b(?:hari\s+)?(senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b/i.exec(t);
  if (!tenggat && m) { const target = hari.indexOf(m[1].toLowerCase()); let dd = (target - new Date().getDay() + 7) % 7 || 7; tenggat = addDays(now, dd); t = t.replace(m[0], '').trim(); }
  if (/!{1,}|\b(penting|urgent)\b/i.test(t)) { prioritas = 'Tinggi'; t = t.replace(/!+|\b(penting|urgent)\b/gi, '').trim(); }
  return { nama: t.replace(/\s{2,}/g, ' '), tenggat, prioritas };
}

PAGES['pekerjaan/todo'] = {
  title: 'To-do', sub: 'Tugas harian dari semua area',
  render() {
    const c = calc();
    const st = VS('todo', { f: 'fokus', view: 'list', area: '' });
    const now = today();
    let rows = S.data.tugas.filter((t) => !st.area || t.area === st.area);
    const prio = { Tinggi: 0, Sedang: 1, Rendah: 2 };
    if (st.f === 'fokus') rows = rows.filter((t) => t.status !== 'Selesai' && ((t.tenggat && t.tenggat <= now) || t.status === 'Dikerjakan' || t.prioritas === 'Tinggi'));
    else if (st.f === 'minggu') rows = rows.filter((t) => t.status !== 'Selesai' && t.tenggat && t.tenggat <= addDays(now, 7));
    else if (st.f === 'aktif') rows = rows.filter((t) => t.status !== 'Selesai');
    else if (st.f === 'selesai') rows = rows.filter((t) => t.status === 'Selesai');
    rows.sort(by((t) => `${t.tenggat || '9999'}${prio[t.prioritas] ?? 3}`));
    const areas = [...new Set(S.data.tugas.map((t) => t.area).filter(Boolean))];
    const body = st.view === 'papan'
      ? `<div class="kanban">${TASK_STATUS.map((s) => { const col = rows.filter((t) => t.status === s); return `<div class="col" data-drop="status" data-ds="tugas" data-v="${s}"><div class="col-h"><span><i style="background:${STATUS_COLOR[s]}"></i>${s}</span><span class="muted">${col.length}</span></div>${col.map((t) => kTask(t)).join('')}</div>`; }).join('')}</div>`
      : rows.length ? `<ul class="list">${rows.map((t) => taskRow(t)).join('')}</ul>` : emptyState('check', st.f === 'fokus' ? 'Tidak ada yang mendesak 🎉' : 'Tidak ada tugas', 'Ketik tugas baru di atas, mis. “Kirim desain poster besok !”.');
    return `<section class="card">
      <div class="toolbar"><input class="input grow" data-quick-task placeholder="＋ Tambah tugas… (mis. “Edit video profil prodi jumat !”) lalu Enter"><button type="button" class="btn btn-pri" data-act="new" data-ds="tugas">${icon('plus')}Detail</button></div>
      <div class="toolbar"><div class="chips">${[['fokus', `Fokus (${c.overdue.length + c.dueToday.length})`], ['minggu', '7 hari'], ['aktif', `Semua aktif (${c.active.length})`], ['selesai', 'Selesai']].map(([v, l]) => chip('f-todo', v, st.f, l)).join('')}</div>
        <span class="grow"></span>${sel('area', areas, st.area, 'Semua area')}<div class="seg" style="width:180px">${['list', 'papan'].map((v) => `<button type="button" data-act="todo-view" data-v="${v}" aria-pressed="${st.view === v}">${v === 'list' ? 'Daftar' : 'Papan'}</button>`).join('')}</div></div>
      ${body}</section>`;
  },
};
function kTask(t) {
  const pr = byId('proyek', t.proyek);
  const i = TASK_STATUS.indexOf(t.status);
  return `<div class="kcard" draggable="true" data-drag="tugas" data-id="${t.id}"><div class="t" data-act="edit" data-ds="tugas" data-id="${t.id}">${esc(t.nama)}</div><div class="meta">${t.prioritas === 'Tinggi' ? '<span class="pill red">Tinggi</span>' : ''}${t.tenggat ? `<span class="pill ${t.tenggat < today() && t.status !== 'Selesai' ? 'red' : ''}">${esc(relDay(t.tenggat))}</span>` : ''}${pr ? `<span>${esc(pr.nama)}</span>` : t.area ? `<span>${esc(t.area)}</span>` : ''}</div>
    <div class="mv">${i > 0 ? `<button type="button" data-act="mv-task" data-id="${t.id}" data-to="${TASK_STATUS[i - 1]}">← ${TASK_STATUS[i - 1]}</button>` : ''}${i < TASK_STATUS.length - 1 ? `<button type="button" data-act="mv-task" data-id="${t.id}" data-to="${TASK_STATUS[i + 1]}">${TASK_STATUS[i + 1]} →</button>` : ''}</div></div>`;
}

PAGES['pekerjaan/proyek'] = {
  title: 'Proyek', sub: 'Progres, tugas, dan keuangan tiap proyek',
  render() {
    const c = calc();
    const st = VS('proyek', { f: 'aktif' });
    const rows = c.projects.filter((p) => (st.f === 'aktif' ? p.status !== 'Selesai' : st.f === 'semua' ? true : p.status === st.f)).sort(by((p) => `${['Berjalan', 'Rencana', 'Tertahan', 'Selesai'].indexOf(p.status)}${p.tenggat || '9999'}`));
    return `<div class="toolbar"><div class="chips">${['aktif', 'Berjalan', 'Rencana', 'Tertahan', 'Selesai', 'semua'].map((v) => chip('f-proyek', v, st.f, v === 'aktif' ? 'Aktif' : v === 'semua' ? 'Semua' : v)).join('')}</div><span class="grow"></span><button type="button" class="btn btn-pri btn-sm" data-act="new" data-ds="proyek">${icon('plus')}Proyek baru</button></div>
      <div class="cards">${rows.map((p) => {
        const open = S.data.tugas.filter((t) => t.proyek === p.id && t.status !== 'Selesai').slice(0, 3);
        const color = { Berjalan: 'blue', Rencana: '', Tertahan: 'amber', Selesai: 'green' }[p.status] || '';
        return `<section class="card goal"><div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1;min-width:0;cursor:pointer" data-act="edit" data-ds="proyek" data-id="${p.id}"><div style="font-weight:750;font-size:15.5px">${esc(p.nama)}</div><div class="sub">${esc([p.area, p.pemohon].filter(Boolean).join(' · ') || '—')}</div></div><span class="pill ${color}">${esc(p.status || '—')}</span></div>
          <div><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px" class="muted"><span>${p.selesai}/${p.n} tugas selesai</span><b>${p.pct != null ? Math.round(p.pct * 100) + '%' : '—'}</b></div>${bar(p.pct || 0, 'ok')}</div>
          ${p.tenggat ? `<div class="sub">${icon('flag')} Tenggat ${fmtDate(p.tenggat, true)} · ${esc(relDay(p.tenggat))}</div>` : ''}
          ${p.masuk || p.keluar ? `<div class="sub">Masuk <b class="in">${rps(p.masuk)}</b> · Keluar <b class="out">${rps(p.keluar)}</b> · Laba <b>${rps(p.masuk - p.keluar)}</b></div>` : ''}
          ${open.length ? `<ul class="list">${open.map((t) => taskRow(t, { noPrio: true })).join('')}</ul>` : ''}
          <button type="button" class="btn btn-ghost btn-sm" style="align-self:flex-start" data-act="new" data-ds="tugas" data-preset='${esc(JSON.stringify({ proyek: p.id, area: p.area || null }))}'>${icon('plus')}Tugas untuk proyek ini</button></section>`;
      }).join('') || emptyState('folder', 'Tidak ada proyek', '')}</div>`;
  },
};

const KONTEN_STATUS = ['Ide', 'Brief masuk', 'Produksi', 'Editing', 'Review / ACC', 'Terjadwal', 'Tayang'];
PAGES['pekerjaan/konten'] = {
  title: 'Konten Media', sub: 'Pipeline media kampus dari brief sampai tayang',
  render() {
    const mk = thisMonth();
    const k = S.data.konten;
    const tayang = k.filter((x) => x.status === 'Tayang' && monthKey(x.tayang) === mk).length;
    return `<div class="toolbar"><span class="muted">Seret kartu ke kolom lain untuk mengubah status · ${k.filter((x) => x.status !== 'Tayang').length} konten dalam proses · ${tayang} tayang bulan ini</span><span class="grow"></span><button type="button" class="btn btn-pri btn-sm" data-act="new" data-ds="konten">${icon('plus')}Konten baru</button></div>
      <div class="kanban">${KONTEN_STATUS.map((s, i) => {
        const col = k.filter((x) => x.status === s && (s !== 'Tayang' || monthKey(x.tayang) >= prevMonth(mk)));
        return `<div class="col" data-drop="status" data-ds="konten" data-v="${s}"><div class="col-h"><span><i style="background:${STATUS_COLOR[s]}"></i>${s}</span><span class="muted">${col.length}</span></div>${col.map((x) => `<div class="kcard" draggable="true" data-drag="konten" data-id="${x.id}"><div class="t" data-act="edit" data-ds="konten" data-id="${x.id}">${esc(x.nama)}</div>
          <div class="meta">${x.jenis ? `<span class="pill violet">${esc(x.jenis)}</span>` : ''}${x.prioritas === 'Tinggi' ? '<span class="pill red">Tinggi</span>' : ''}${x.tayang ? `<span class="pill">${esc(relDay(x.tayang))}</span>` : ''}${x.pemohon ? `<span>${esc(x.pemohon)}</span>` : ''}</div>
          <div class="mv">${i > 0 ? `<button type="button" data-act="mv-konten" data-id="${x.id}" data-to="${KONTEN_STATUS[i - 1]}">←</button>` : ''}${i < KONTEN_STATUS.length - 1 ? `<button type="button" data-act="mv-konten" data-id="${x.id}" data-to="${KONTEN_STATUS[i + 1]}">${KONTEN_STATUS[i + 1]} →</button>` : ''}</div></div>`).join('') || '<div class="muted" style="font-size:12.5px;padding:6px 4px">Kosong</div>'}</div>`;
      }).join('')}</div>`;
  },
};

PAGES['pekerjaan/target'] = {
  title: 'Target', sub: 'Target besar tahunan & jangka panjang',
  render() {
    const rows = [...S.data.target].sort(by((t) => `${t.status === 'Tercapai' ? 1 : 0}${t.periode}`));
    return `<div class="toolbar"><span class="grow"></span><button type="button" class="btn btn-pri btn-sm" data-act="new" data-ds="target">${icon('plus')}Target baru</button></div>
      <div class="cards">${rows.map((t) => `<section class="card goal click" data-act="edit" data-ds="target" data-id="${t.id}" style="cursor:pointer"><div class="goal-top">${ring((t.progres || 0) / 100, `${Math.round(t.progres || 0)}%`, t.status === 'Tercapai' ? '#16a37a' : null)}
        <div style="min-width:0"><div style="font-weight:750;font-size:15.5px">${esc(t.nama)}</div><div class="chips" style="margin-top:6px">${t.area ? `<span class="pill ${AREA_COLOR[t.area] || ''}">${esc(t.area)}</span>` : ''}${t.periode ? `<span class="pill">${esc(t.periode)}</span>` : ''}<span class="pill ${t.status === 'Tercapai' ? 'green' : t.status === 'Berjalan' ? 'blue' : ''}">${esc(t.status || '—')}</span></div>
        ${t.tenggat ? `<div class="sub">Tenggat ${fmtDate(t.tenggat, true)}</div>` : ''}</div></div></section>`).join('') || emptyState('flag', 'Belum ada target', 'Tulis target besar: umroh 2027, rumah lantai 2, tabungan pendidikan anak…', `<button class="btn btn-pri" data-act="new" data-ds="target">Buat target</button>`)}</div>`;
  },
};

/* ================= CATATAN ================= */
PAGES['catatan/catatan'] = {
  title: 'Catatan', sub: 'Tangkap ide dengan cepat, proses saat review mingguan',
  render() {
    const st = VS('catatan', { f: 'inbox', area: '' });
    const rows = S.data.catatan.filter((n) => (st.f === 'inbox' ? !n.diproses : st.f === 'diproses' ? n.diproses : true) && (!st.area || n.area === st.area)).sort(by((n) => n.dibuat || '', -1));
    return `<section class="card">
      <div class="toolbar"><input class="input grow" data-quick-note placeholder="＋ Tulis catatan lalu Enter…"><button type="button" class="btn btn-pri" data-act="new" data-ds="catatan">${icon('plus')}Detail</button></div>
      <div class="toolbar"><div class="chips">${[['inbox', `Inbox (${S.data.catatan.filter((n) => !n.diproses).length})`], ['diproses', 'Sudah diproses'], ['semua', 'Semua']].map(([v, l]) => chip('f-catatan', v, st.f, l)).join('')}</div><span class="grow"></span>${sel('area', AREAS, st.area, 'Semua area')}</div>
      ${rows.length ? `<ul class="list">${rows.map((n) => `<li class="row ${n.diproses ? 'done' : ''}"><button type="button" class="tick ${n.diproses ? 'on' : ''}" data-act="toggle-note" data-id="${n.id}" aria-label="Tandai diproses">${icon('check')}</button>
        <div class="main-t" data-act="edit" data-ds="catatan" data-id="${n.id}" style="cursor:pointer"><div class="t" style="white-space:normal">${esc(n.nama)}</div><div class="s">${n.dibuat ? fmtDate(n.dibuat.slice(0, 10)) : ''}${n.area ? ' · ' + esc(n.area) : ''}</div></div></li>`).join('')}</ul>` : emptyState('note', st.f === 'inbox' ? 'Inbox kosong ✨' : 'Tidak ada catatan', '')}
    </section>`;
  },
};

PAGES['catatan/jurnal'] = {
  title: 'Jurnal & Kebiasaan', sub: 'Check-in harian: ibadah, kesehatan, suasana hati',
  render() {
    const c = calc();
    const j = c.jurnalToday || {};
    const mk = thisMonth();
    const month = S.data.jurnal.filter((x) => monthKey(x.tanggal) === mk);
    const days = [];
    for (let i = 83; i >= 0; i--) days.push(addDays(today(), -i));
    const map = new Map(S.data.jurnal.map((x) => [x.tanggal, habitScore(x)]));
    const shade = (s) => (s == null ? '' : `background:color-mix(in srgb, var(--ok) ${Math.round(18 + (s / 6) * 82)}%, var(--bg2))`);
    let streak = 0; for (let i = 0; ; i++) { const d = addDays(today(), -i); if ((map.get(d) || 0) >= 4) streak++; else if (i > 0 || !map.has(d)) { if (i === 0) continue; break; } }
    return `<div class="grid">
      <section class="card s7"><div class="card-h"><h3>${icon('sun')}Check-in hari ini</h3><span class="pill ${c.jurnalToday ? 'green' : 'amber'}">${c.jurnalToday ? 'Tersimpan' : 'Belum diisi'}</span></div>
        <form class="form" id="jurnal-form">
          <div class="habits">${[['sholat', '🕌 Sholat 5 waktu'], ['dzikir', '📿 Dzikir pagi petang'], ['sedekah', '🤲 Sedekah']].map(([k, l]) => `<label class="habit ${j[k] ? 'on' : ''}"><input type="checkbox" name="${k}" ${j[k] ? 'checked' : ''} hidden><span class="tick ${j[k] ? 'on' : ''}">${icon('check')}</span>${l}</label>`).join('')}</div>
          <div class="grid2"><label class="field"><span>📖 Tilawah (halaman)</span><input class="input" type="number" inputmode="numeric" name="tilawah" value="${j.tilawah ?? ''}"></label>
          <label class="field"><span>🏃 Olahraga (menit)</span><input class="input" type="number" inputmode="numeric" name="olahraga" value="${j.olahraga ?? ''}"></label>
          <label class="field"><span>😴 Tidur (jam)</span><input class="input" type="number" inputmode="decimal" step="0.5" name="tidur" value="${j.tidur ?? ''}"></label>
          <label class="field"><span>⚡ Energi (1–5)</span><input class="input" type="number" inputmode="numeric" min="1" max="5" name="energi" value="${j.energi ?? ''}"></label></div>
          <div class="field"><span>Suasana hati</span><div class="seg" data-mood>${['Senang', 'Baik', 'Biasa', 'Lelah', 'Sedih'].map((m) => `<button type="button" data-act="mood" data-v="${m}" aria-pressed="${j.suasana === m}">${{ Senang: '😄', Baik: '🙂', Biasa: '😐', Lelah: '🥱', Sedih: '😢' }[m]}</button>`).join('')}</div></div>
          <div class="form-foot"><span class="muted">Skor ${habitScore(c.jurnalToday)}/6</span><button type="button" class="btn btn-pri" data-act="save-jurnal">${icon('check')}Simpan check-in</button></div>
        </form></section>
      <section class="card s5"><div class="card-h"><h3>${icon('chart')}12 minggu terakhir</h3><span class="pill green">🔥 ${streak} hari beruntun</span></div>
        <div class="heat">${days.map((d) => `<i title="${fmtDate(d)}: skor ${map.has(d) ? map.get(d) : '–'}" style="${shade(map.has(d) ? map.get(d) : null)}"></i>`).join('')}</div>
        <div class="kpis" style="grid-template-columns:1fr 1fr;margin-top:16px">
          <div class="kpi"><div class="lbl">Tercatat bulan ini</div><div class="val">${month.length}<small class="muted" style="font-size:13px"> hari</small></div></div>
          <div class="kpi"><div class="lbl">Skor rata-rata</div><div class="val">${month.length ? (sum(month, habitScore) / month.length).toLocaleString('id-ID', { maximumFractionDigits: 1 }) : '–'}<small class="muted" style="font-size:13px"> /6</small></div></div>
          <div class="kpi"><div class="lbl">Tilawah</div><div class="val">${sum(month, (x) => x.tilawah)}<small class="muted" style="font-size:13px"> hlm</small></div></div>
          <div class="kpi"><div class="lbl">Olahraga</div><div class="val">${sum(month, (x) => x.olahraga)}<small class="muted" style="font-size:13px"> mnt</small></div></div>
        </div></section>
    </div>`;
  },
};

/* ================= ASISTEN ================= */
const SITE = () => location.origin;
function gasCode() {
  return `// Life OS: pencatat otomatis dari Gmail (gratis, jalan sendiri tiap 10 menit).
// 1) Simpan kunci otomatisasi di Project Settings → Script properties: LIFEOS_KEY
// 2) Jalankan fungsi pasangJadwal() sekali, lalu izinkan akses Gmail.
const LIFEOS_URL = '${SITE()}/api/ingest';
const LABEL = 'LifeOS-tercatat';
// Pengirim email notifikasi transaksi. Tambah/hapus sesuai bank & e-wallet Anda.
const PENGIRIM = ['bca.co.id', 'klikbca.com', 'bri.co.id', 'bankbsi.co.id', 'gojek.com', 'gopay.co.id', 'dana.id', 'ovo.id', 'shopee.co.id', 'shopeepay.co.id', 'linkaja.id'];

function catatTransaksi() {
  const key = PropertiesService.getScriptProperties().getProperty('LIFEOS_KEY');
  if (!key) throw new Error('Isi LIFEOS_KEY di Project Settings → Script properties.');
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
    const res = UrlFetchApp.fetch(LIFEOS_URL, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + key }, payload: JSON.stringify({ items }),
    });
    console.log(res.getContentText());
    if (res.getResponseCode() < 300) th.addLabel(label);
  }
}

function pasangJadwal() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('catatTransaksi').timeBased().everyMinutes(10).create();
  catatTransaksi();
}`;
}
const DUET = {
  pagi: `Setiap hari pukul 05.30 WIB, buatkan briefing pagi untuk saya dalam Bahasa Indonesia.
Ambil dari:
1) Google Calendar: acara hari ini.
2) Gmail: email 24 jam terakhir yang butuh balasan saya (abaikan promo).
3) Notion, halaman "Life OS":
   - database Tugas: tenggat hari ini atau sudah lewat dan Status bukan Selesai;
   - database Tagihan & Langganan: Aktif dan Jatuh tempo dalam 3 hari;
   - database Konten Media: Tanggal tayang hari ini.
Tulis ringkas: 3 prioritas utama, jadwal, tagihan yang harus dibayar, dan satu pengingat ibadah/kesehatan.
Jangan mengirim email, membayar, atau mengubah apa pun tanpa bertanya.`,
  uang: `Setiap hari pukul 21.00 WIB, periksa keuangan saya:
1) Cari di Gmail email notifikasi transaksi 24 jam terakhir dari BCA, BRI, BSI, GoPay, OVO, DANA, ShopeePay.
2) Untuk tiap email, cek database Notion "Transaksi" (di halaman Life OS): apakah sudah ada baris dengan Ref = "gmail:" + ID pesan itu. Kalau sudah ada, lewati.
3) Kalau belum ada, buat baris baru: Nama (merchant/penerima), Jumlah, Jenis (Pengeluaran/Pemasukan/Transfer), Tanggal, Dompet dan Kategori yang paling cocok dari database Dompet & Kategori, Sumber = "Claude Duet", Ref = "gmail:<ID pesan>". Centang "Perlu cek" bila ragu.
4) Buka baris Transaksi yang "Perlu cek" dicentang: kalau yakin, perbaiki Kategori/Dompet lalu hilangkan centangnya.
5) Akhiri dengan ringkasan: total masuk & keluar hari ini, kategori yang melewati "Batas bulanan", dan tagihan yang jatuh tempo besok.
Jangan pernah melakukan pembayaran, transfer, atau menghapus data.`,
  mingguan: `Setiap Jumat pukul 16.00 WIB, buat review mingguan dari Notion "Life OS":
- tugas yang selesai minggu ini, yang terlambat, dan 5 prioritas minggu depan;
- progres tiap Proyek berstatus Berjalan;
- total pengeluaran minggu ini per kategori dibanding minggu lalu, dan saran penghematan yang realistis;
- konten media yang tayang minggu ini dan yang harus tayang minggu depan;
- catatan di database Catatan yang belum diproses: usulkan mau dijadikan tugas, proyek, atau diarsipkan.
Tulis dalam Bahasa Indonesia, singkat, berbentuk poin. Jangan mengubah data tanpa bertanya.`,
};
function copyBlock(id, text) { return `<div class="code"><button type="button" class="btn btn-sm" data-act="copy" data-from="#${id}">${icon('copy')}Salin</button><span id="${id}">${esc(text)}</span></div>`; }

PAGES['asisten/otomatis'] = {
  title: 'Asisten', sub: 'Pencatatan otomatis dari iPhone, Gmail, dan Claude Duet',
  render() {
    const c = calc();
    const since = addDays(today(), -30);
    const src = (s) => S.data.trx.filter((t) => t.sumber === s && (t.tanggal || '') >= since);
    const last = (s) => { const t = S.data.trx.filter((x) => x.sumber === s).sort(by((x) => x.dibuat || '', -1))[0]; return t ? `terakhir ${relDay((t.dibuat || t.tanggal || '').slice(0, 10)).toLowerCase()}` : 'belum ada'; };
    const k = VIEW_STATE.kunci;
    return `<div class="grid">
      <section class="card s12"><div class="card-h"><h3>${icon('zap')}Alur otomatis</h3>${c.review.length ? `<a class="btn btn-sm btn-soft" href="#/asisten/cek">${c.review.length} perlu dicek</a>` : '<span class="pill green">Semua beres</span>'}</div>
        <div class="flow">
          <div><span class="qi info">${icon('phone')}</span><b>iPhone · Pintasan</b><span>Siri, Tombol Tindakan, atau Ketuk Belakang untuk notifikasi e-wallet. ${src('iPhone').length} transaksi / 30 hari · ${last('iPhone')}</span></div>
          <div><span class="qi out">${icon('mail')}</span><b>Gmail · otomatis</b><span>Email notifikasi BCA, BRI, BSI & e-wallet dibaca tiap 10 menit. ${src('Gmail').length} transaksi / 30 hari · ${last('Gmail')}</span></div>
          <div><span class="qi acc">${icon('bot')}</span><b>Claude Duet</b><span>Briefing pagi, pemeriksa keuangan malam, review mingguan. ${src('Claude Duet').length} transaksi / 30 hari · ${last('Claude Duet')}</span></div>
          <div><span class="qi in">${icon('shield')}</span><b>Life OS → Notion</b><span>Kategori & dompet ditebak otomatis, dicek dobel, yang ragu masuk antrean “Perlu dicek”.</span></div>
        </div></section>

      <section class="card s12"><div class="card-h"><h3>${icon('key')}Kunci otomatisasi</h3><span class="muted" style="font-size:12.5px">Dipakai Pintasan iPhone & skrip Gmail. Jangan dibagikan.</span></div>
        <div class="grid2"><div class="field"><span>Alamat (URL)</span><div class="keybox"><code>${esc(SITE())}/api/ingest</code><button type="button" class="btn btn-sm" data-act="copy" data-copy="${esc(SITE())}/api/ingest">${icon('copy')}Salin</button></div></div>
        <div class="field"><span>Kunci</span><div class="keybox"><code>${k ? (VIEW_STATE.showKey ? esc(k) : '•'.repeat(24) + esc(k.slice(-4))) : 'Klik “Tampilkan”'}</code>${k ? `<button type="button" class="btn btn-sm" data-act="copy" data-copy="${esc(k)}">${icon('copy')}Salin</button><button type="button" class="btn btn-sm btn-ghost" data-act="show-key">${icon('eye')}</button>` : `<button type="button" class="btn btn-sm btn-soft" data-act="load-key">${icon('eye')}Tampilkan</button>`}</div></div></div>
        <p class="sub">Kunci berubah otomatis kalau password website atau token Notion diganti. Setelah itu, perbarui kunci di Pintasan & skrip Gmail.</p></section>

      <div class="s12">
        <details class="acc" open><summary><span class="qi info">${icon('phone')}</span>iPhone 1 · “Catat” lewat Siri / Tombol Tindakan</summary><div class="acc-b">
          <p class="sub" style="margin:0">Ucapkan <b>“Hai Siri, Catat”</b> lalu sebut “bakso dua puluh lima ribu gopay”, atau pasang di <b>Tombol Tindakan</b> iPhone 15 Pro Max (Pengaturan → Tombol Tindakan → Pintasan).</p>
          <ol class="steps"><li>Buka app <b>Pintasan</b> → <b>+</b> → beri nama <b>Catat</b>.</li>
            <li>Tambah tindakan <b>Minta Input</b> (Teks), pertanyaan: <i>Catat apa?</i></li>
            <li>Tambah <b>Dapatkan Konten URL</b>: URL = alamat di atas · Metode <b>POST</b> · Header <code>Authorization</code> = <code>Bearer </code> + kunci · Isi Permintaan <b>JSON</b>: <code>text</code> = <i>Input yang Diberikan</i>, <code>sumber</code> = <code>iPhone</code>.</li>
            <li>Tambah <b>Dapatkan Nilai Kamus</b> → kunci <code>pesan</code>.</li>
            <li>Tambah <b>Tampilkan Pemberitahuan</b> → <i>Nilai Kamus</i>. Selesai.</li></ol></div></details>
        <details class="acc"><summary><span class="qi info">${icon('eye')}</span>iPhone 2 · Catat notifikasi e-wallet dari layar (Ketuk Belakang)</summary><div class="acc-b">
          <p class="sub" style="margin:0">iPhone tidak mengizinkan aplikasi membaca notifikasi GoPay/DANA/OVO. Jalan pintasnya: saat notifikasi atau struk tampil, <b>ketuk dua kali bagian belakang iPhone</b>. Pintasan memotret layar, membaca teksnya di HP (Live Text, gratis & offline), lalu mengirim ke Life OS.</p>
          <ol class="steps"><li>Pintasan baru <b>Catat dari layar</b>: <b>Ambil Jepretan Layar</b> → <b>Ekstrak Teks dari Gambar</b>.</li>
            <li><b>Dapatkan Konten URL</b> seperti Pintasan 1, tapi <code>text</code> = <i>Teks</i> hasil ekstrak.</li>
            <li><b>Dapatkan Nilai Kamus</b> <code>pesan</code> → <b>Tampilkan Pemberitahuan</b>.</li>
            <li>Pengaturan → Aksesibilitas → Sentuh → <b>Ketuk Belakang</b> → Ketuk Dua Kali → pilih <b>Catat dari layar</b>.</li>
            <li>Opsional: aktifkan juga di lembar Bagikan (Share Sheet) untuk tangkapan layar lama di Foto.</li></ol></div></details>
        <details class="acc"><summary><span class="qi out">${icon('mail')}</span>Gmail · pencatat otomatis tiap 10 menit (Google Apps Script, gratis)</summary><div class="acc-b">
          <ol class="steps"><li>Buka <a class="link" href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> → proyek baru → nama <b>Life OS Gmail</b>.</li>
            <li>Hapus isi editor, tempel kode di bawah, simpan.</li>
            <li>⚙️ Project Settings → <b>Script properties</b> → tambah <code>LIFEOS_KEY</code> = kunci di atas.</li>
            <li>Pilih fungsi <b>pasangJadwal</b> → <b>Run</b> → izinkan akses Gmail (akun Anda sendiri).</li>
            <li>Aktifkan notifikasi email transaksi di myBCA, BRImo, BSI Mobile, dan e-wallet. Email yang sudah tercatat diberi label <b>LifeOS-tercatat</b>.</li></ol>
          ${copyBlock('gas', gasCode())}</div></details>
        <details class="acc"><summary><span class="qi acc">${icon('bot')}</span>Claude Duet · rutinitas siap pakai</summary><div class="acc-b">
          <p class="sub" style="margin:0">Duet bekerja di cloud memakai koneksi Gmail, Google Calendar & Notion di akun Claude Anda. Pastikan Notion sudah tersambung di Claude (Pengaturan → Konektor), lalu buka app Claude → Duet → tempel salah satu teks ini sebagai rutinitas. Duet tidak bisa membaca notifikasi iPhone; ia membaca email.</p>
          <b>☀️ Briefing pagi</b>${copyBlock('duet1', DUET.pagi)}
          <b>💸 Pemeriksa keuangan malam</b>${copyBlock('duet2', DUET.uang)}
          <b>🗓️ Review mingguan</b>${copyBlock('duet3', DUET.mingguan)}</div></details>
      </div>
    </div>`;
  },
};

PAGES['asisten/cek'] = {
  title: 'Perlu dicek', sub: 'Transaksi otomatis yang kategori/dompetnya belum pasti',
  render() {
    const c = calc();
    if (!c.review.length) return `<section class="card">${emptyState('check', 'Semua beres ✨', 'Transaksi yang dicatat otomatis tapi ragu akan muncul di sini untuk dikonfirmasi.')}</section>`;
    return `<section class="card"><ul class="list">${c.review.map((t) => {
      const kats = rel('kategori', (k) => (t.jenis === 'Pemasukan' ? k.tipe === 'Pemasukan' : k.tipe !== 'Pemasukan'));
      return `<li class="row" style="flex-wrap:wrap;align-items:flex-start;gap:10px 12px;padding:16px 4px">
        <span class="av ${(TYPE[t.jenis] || TYPE.Pengeluaran).cls}">${catEmoji((byId('kategori', t.kategori) || {}).nama, t.jenis)}</span>
        <div class="main-t" style="min-width:200px"><div class="t">${esc(t.nama)} · <span class="${(TYPE[t.jenis] || TYPE.Pengeluaran).cls}">${rp(t.jumlah)}</span></div><div class="s">${esc(t.jenis)} · ${fmtDate(t.tanggal)} · ${esc(t.sumber || '')}</div>${t.teks ? `<div class="s" style="white-space:normal;margin-top:4px;font-style:italic">“${esc(t.teks.slice(0, 180))}${t.teks.length > 180 ? '…' : ''}”</div>` : ''}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center" data-review="${t.id}">
          ${t.jenis === 'Transfer' || t.jenis === 'Tabungan' ? '' : `<select class="select" style="height:38px;width:auto;font-size:14px" name="kategori">${opts(kats, t.kategori, '— Kategori —')}</select>`}
          <select class="select" style="height:38px;width:auto;font-size:14px" name="dompet">${opts(rel('dompet'), t.dompet, '— Dompet —')}</select>
          <button type="button" class="btn btn-sm btn-pri" data-act="confirm-review" data-id="${t.id}">${icon('check')}Benar</button>
          <button type="button" class="btn btn-sm btn-ghost" data-act="edit" data-ds="trx" data-id="${t.id}">${icon('edit')}</button></div></li>`;
    }).join('')}</ul></section>`;
  },
};

PAGES['asisten/coba'] = {
  title: 'Coba pembaca', sub: 'Tempel teks notifikasi/email bank untuk melihat hasil bacaan asisten',
  render() {
    const r = VIEW_STATE.parse;
    return `<div class="grid"><section class="card s6"><div class="card-h"><h3>${icon('zap')}Teks notifikasi</h3></div>
      <textarea class="textarea" id="parse-in" style="min-height:160px" placeholder="Contoh: Transaksi QRIS di KOPI KENANGAN sebesar Rp 28.000 berhasil. Saldo GoPay kamu Rp 112.500">${esc(VIEW_STATE.parseText || '')}</textarea>
      <div class="form-foot"><div class="chips">${['bakso 25rb gopay', 'Dana masuk Rp1.250.000 dari PT SHUTTERSTOCK ke rekening BRI', 'Pembayaran token listrik PLN Rp 102.500 berhasil BRImo'].map((s) => `<button type="button" class="chip" data-act="parse-ex" data-v="${esc(s)}">${esc(s.slice(0, 26))}…</button>`).join('')}</div><button type="button" class="btn btn-pri" data-act="parse">Baca</button></div></section>
      <section class="card s6"><div class="card-h"><h3>${icon('bot')}Hasil bacaan</h3></div>${r ? (r.ok ? `<div class="parse">
        <div><span>Jenis</span><b class="${(TYPE[r.jenis] || {}).cls}">${esc(r.jenis)}</b></div><div><span>Jumlah</span><b>${rp(r.jumlah)}</b></div><div><span>Tanggal</span><b>${fmtDate(String(r.tanggal).slice(0, 10), true)}${timeOf(r.tanggal) ? ' ' + timeOf(r.tanggal) : ''}</b></div>
        <div><span>Keterangan</span><b>${esc(r.nama)}</b></div><div><span>Kategori</span><b>${esc(r.kategori ? r.kategori.nama : '—')}</b></div><div><span>Dompet</span><b>${esc(r.dompet ? r.dompet.nama : '—')}${r.ke_dompet ? ' → ' + esc(r.ke_dompet.nama) : ''}</b></div></div>
        ${r.catatan.length ? `<p class="sub">⚠️ ${esc(r.catatan.join(' '))}</p>` : '<p class="sub">✅ Yakin. Akan dicatat tanpa perlu dicek.</p>'}
        <button type="button" class="btn btn-soft" style="margin-top:10px" data-act="parse-save">${icon('plus')}Catat ini</button>` : `<div class="empty">${icon('info')}<b>Tidak dicatat</b>${esc(r.alasan)}</div>`) : emptyState('bot', 'Belum ada', 'Tempel teks di kiri lalu tekan Baca. Tidak ada yang disimpan sampai Anda menekan “Catat ini”.')}</section></div>`;
  },
};

/* ---------- Aksi khusus halaman ---------- */
window.PAGE_ACT = {
  'f-jenis': (el) => { VS('trx', {}).jenis = el.dataset.v; render(); },
  'f-cek': () => { const s = VS('trx', {}); s.cek = !s.cek; render(); },
  more: () => { VS('trx', {}).n += 150; render(); },
  'f-todo': (el) => { VS('todo', {}).f = el.dataset.v; render(); },
  'todo-view': (el) => { VS('todo', {}).view = el.dataset.v; render(); },
  'f-proyek': (el) => { VS('proyek', {}).f = el.dataset.v; render(); },
  'f-catatan': (el) => { VS('catatan', {}).f = el.dataset.v; render(); },
  'mv-task': (el) => quickPatch('tugas', el.dataset.id, { status: el.dataset.to }, `Dipindah ke ${el.dataset.to}`),
  'mv-konten': (el) => quickPatch('konten', el.dataset.id, { status: el.dataset.to }, `Konten: ${el.dataset.to}`),
  'toggle-note': (el) => { const n = byId('catatan', el.dataset.id); if (n) quickPatch('catatan', n.id, { diproses: !n.diproses }, n.diproses ? 'Kembali ke inbox' : 'Diproses ✓'); },
  habit: async (el) => {
    const c = calc(); const k = el.dataset.k;
    if (c.jurnalToday) return quickPatch('jurnal', c.jurnalToday.id, { [k]: !c.jurnalToday[k] }, 'Kebiasaan tersimpan ✓');
    try { const j = await api('/api/jurnal', { method: 'POST', body: { nama: `Jurnal ${fmtDate(today(), true)}`, tanggal: today(), [k]: true } }); upsert('jurnal', j.row); toast('Kebiasaan tersimpan ✓'); } catch (e) { toast(e.message, true); }
  },
  mood: (el) => { $$('[data-mood] button').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); },
  'save-jurnal': async (el) => {
    const f = $('#jurnal-form'); const c = calc();
    const n = (k) => (f.elements[k].value === '' ? null : Number(f.elements[k].value));
    const mood = $('[data-mood] button[aria-pressed="true"]');
    const body = { sholat: f.elements.sholat.checked, dzikir: f.elements.dzikir.checked, sedekah: f.elements.sedekah.checked, tilawah: n('tilawah'), olahraga: n('olahraga'), tidur: n('tidur'), energi: n('energi'), suasana: mood ? mood.dataset.v : null };
    el.disabled = true;
    try {
      const j = c.jurnalToday ? await api(`/api/jurnal/${c.jurnalToday.id}`, { method: 'PATCH', body }) : await api('/api/jurnal', { method: 'POST', body: { ...body, nama: `Jurnal ${fmtDate(today(), true)}`, tanggal: today() } });
      upsert('jurnal', j.row); toast('Check-in tersimpan ✓');
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  pay: (el) => {
    const b = byId('tagihan', el.dataset.id); if (!b) return;
    openSheet(`Bayar ${b.nama}`, `<form class="form" id="pay-form"><div class="field"><span>Jumlah</span><div class="money"><input class="input" name="jumlah" inputmode="numeric" value="${b.jumlah ? nf.format(b.jumlah) : ''}"></div></div>
      <div class="grid2"><label class="field"><span>Dibayar dari</span><select class="select" name="dompet">${opts(rel('dompet'), '', '— Pilih dompet —')}</select></label><label class="field"><span>Tanggal</span><input class="input" type="date" name="tanggal" value="${today()}"></label></div>
      <p class="sub">Pengeluaran akan dicatat${b.siklus && b.siklus !== 'Sekali' && b.jatuh_tempo ? ` dan jatuh tempo dimajukan ke periode berikutnya (${b.siklus.toLowerCase()})` : ''}.</p>
      <div class="form-foot"><span class="grow"></span><button type="button" class="btn btn-pri" data-act="pay-go" data-id="${b.id}">${icon('check')}Tandai sudah dibayar</button></div></form>`);
  },
  'pay-go': async (el) => {
    const f = $('#pay-form'); el.disabled = true;
    try {
      const j = await api(`/api/tagihan/${el.dataset.id}/bayar`, { method: 'POST', body: { jumlah: Number(f.elements.jumlah.value.replace(/[^\d]/g, '')) || null, dompet: f.elements.dompet.value || null, tanggal: f.elements.tanggal.value } });
      upsert('trx', j.trx);
      const b = byId('tagihan', el.dataset.id); if (b && j.jatuh_tempo_baru) { b.jatuh_tempo = j.jatuh_tempo_baru; S.ver++; }
      closeSheet(); render(); toast(`Tercatat ✓${j.jatuh_tempo_baru ? ' · jatuh tempo berikutnya ' + fmtDate(j.jatuh_tempo_baru, true) : ''}`);
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'confirm-review': (el) => {
    const box = $(`[data-review="${el.dataset.id}"]`);
    const body = { perlu_cek: false };
    const k = box.querySelector('[name=kategori]'), d = box.querySelector('[name=dompet]');
    if (k) body.kategori = k.value || null;
    if (d) body.dompet = d.value || null;
    quickPatch('trx', el.dataset.id, body, 'Dikonfirmasi ✓');
  },
  'load-key': async () => { try { const j = await api('/api/kunci'); VIEW_STATE.kunci = j.kunci; render(); } catch (e) { toast(e.message, true); } },
  'show-key': () => { VIEW_STATE.showKey = !VIEW_STATE.showKey; render(); },
  'parse-ex': (el) => { VIEW_STATE.parseText = el.dataset.v; render(); window.PAGE_ACT.parse(); },
  parse: async () => {
    const text = ($('#parse-in') || {}).value || VIEW_STATE.parseText || '';
    VIEW_STATE.parseText = text;
    try { const j = await api('/api/parse', { method: 'POST', body: { text, tz: tzOffset() } }); VIEW_STATE.parse = j.hasil; render(); } catch (e) { toast(e.message, true); }
  },
  'parse-save': () => {
    const h = VIEW_STATE.parse; if (!h || !h.ok) return;
    openForm('trx', {}, { jenis: h.jenis, jumlah: h.jumlah, nama: h.nama, tanggal: String(h.tanggal).slice(0, 10), kategori: h.kategori && h.kategori.id, dompet: h.dompet && h.dompet.id, ke_dompet: h.ke_dompet && h.ke_dompet.id });
  },
};

window.PAGE_CHANGE = (ev) => {
  const f = ev.target.dataset && ev.target.dataset.filter;
  if (!f) return;
  const { key } = route();
  const k = key === 'finansial/transaksi' ? 'trx' : key === 'finansial/pemasukan' ? 'in' : key === 'finansial/pengeluaran' ? 'out' : key === 'pekerjaan/todo' ? 'todo' : key === 'catatan/catatan' ? 'catatan' : null;
  if (!k || f === 'q') return;
  VS(k, {})[f] = ev.target.value; render();
};
let qT;
window.PAGE_INPUT = (ev) => {
  if (ev.target.dataset && ev.target.dataset.filter === 'q') {
    clearTimeout(qT); const v = ev.target.value;
    qT = setTimeout(() => { VS('trx', {}).q = v; render(); const i = $('[data-filter="q"]'); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } }, 250);
  }
};
document.addEventListener('keydown', async (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing) return;
  const t = ev.target;
  if (t.matches('[data-quick-task]') && t.value.trim()) {
    ev.preventDefault();
    const q = parseQuickTask(t.value); t.disabled = true;
    try { const j = await api('/api/tugas', { method: 'POST', body: { ...q, status: 'To-do' } }); upsert('tugas', j.row); toast(`Tugas ditambahkan${q.tenggat ? ' · ' + relDay(q.tenggat) : ''} ✓`); setTimeout(() => { const i = $('[data-quick-task]'); if (i) i.focus(); }, 30); }
    catch (e) { toast(e.message, true); t.disabled = false; }
  }
  if (t.matches('[data-quick-note]') && t.value.trim()) {
    ev.preventDefault(); const v = t.value.trim(); t.disabled = true;
    try { const j = await api('/api/catatan', { method: 'POST', body: { nama: v } }); upsert('catatan', j.row); toast('Catatan tersimpan ✓'); setTimeout(() => { const i = $('[data-quick-note]'); if (i) i.focus(); }, 30); }
    catch (e) { toast(e.message, true); t.disabled = false; }
  }
});
document.addEventListener('change', (ev) => {
  const l = ev.target.closest('#jurnal-form .habit');
  if (l) { const on = ev.target.checked; l.classList.toggle('on', on); l.querySelector('.tick').classList.toggle('on', on); }
});
