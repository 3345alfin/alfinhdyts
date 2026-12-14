/* Life OS — fitur yang paling banyak diminta pengguna aplikasi keuangan & produktivitas (riset pasar Des 2026):
   Tanya Asisten, Utang & Piutang (+ patungan, pengingat WhatsApp), Daftar tunggu belanja (aturan 30 hari),
   Kekayaan bersih, Aset & emas, Dana darurat, Zakat, Tugas berulang, Catat sekali ketuk, Kerjakan berikutnya,
   Audit langganan & pengingat uji coba, Ekspor & cadangan. Butuh app.js, pages.js, fitur.js. */
'use strict';

/* ================= Bantuan ================= */
const LSX = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const NAMA_OPT = { utang: 'Utang & Piutang', wish: 'Daftar Tunggu Belanja', aset: 'Aset', nw: 'Riwayat Kekayaan' };
function optErr(...dss) {
  const bad = dss.filter((d) => S.errors[d]);
  if (!bad.length) return '';
  return `<div class="alert bad s12" style="margin:0">Database ${bad.map((d) => `“${NAMA_OPT[d]}”`).join(', ')} belum bisa dibaca dari Notion: ${esc(S.errors[bad[0]])}<br>
    Di Notion buka Life OS › Database › ${esc(NAMA_OPT[bad[0]])} → menu ••• → Koneksi → tambahkan “Life OS Dashboard”.</div>`;
}
const monthEnd = (k) => { const [y, m] = k.split('-').map(Number); return ymd(new Date(y, m, 0)); };
const dimNow = () => new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();

// Rata-rata per bulan dari bulan-bulan penuh terakhir yang ada datanya.
function avgMonthly(jenis, n = 3) {
  const mk = thisMonth(), vals = [];
  for (let i = 1; i <= n; i++) {
    const k = prevMonth(mk, i);
    const v = sum(S.data.trx.filter((t) => t.jenis === jenis && monthKey(t.tanggal) === k), (t) => t.jumlah);
    if (v > 0) vals.push(v);
  }
  if (vals.length) return sum(vals, (v) => v) / vals.length;
  const cur = sum(S.data.trx.filter((t) => t.jenis === jenis && monthKey(t.tanggal) === mk), (t) => t.jumlah);
  return jenis === 'Pemasukan' ? cur : (cur / new Date().getDate()) * dimNow();
}
const hourlyRate = () => avgMonthly('Pemasukan') / 173; // 40 jam × 4,33 minggu
const asetVal = (a) => (a.jenis === 'Emas' && a.gram && a.harga_gram ? a.gram * a.harga_gram : a.nilai || 0);
const sisaUtang = (u) => (u.lunas ? 0 : Math.max(0, (u.jumlah || 0) - (u.terbayar || 0)));
function goldPrice() {
  const ls = LSX.get('lo-emas', null);
  const fromAset = S.data.aset.filter((a) => a.jenis === 'Emas' && a.harga_gram).sort(by((a) => a._e || '', -1))[0];
  return (ls && ls.p) || (fromAset && fromAset.harga_gram) || 0;
}
function wealth() {
  const c = calc();
  const g = (j) => sum(S.data.aset.filter((a) => j.includes(a.jenis)), asetVal);
  const emas = g(['Emas']), invest = g(['Investasi', 'Deposito']), fisik = g(['Properti', 'Kendaraan']), lain = g(['Lainnya']);
  const piutang = sum(S.data.utang.filter((u) => u.arah !== 'Utang'), sisaUtang);
  const utang = sum(S.data.utang.filter((u) => u.arah === 'Utang'), sisaUtang);
  const kas = c.saldo, tab = c.tabungan;
  const aset = kas + tab + emas + invest + fisik + lain + piutang;
  return { kas, tab, emas, invest, fisik, lain, piutang, utang, aset, bersih: aset - utang };
}
function download(name, text, type) {
  const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function parseRp(s) {
  const m = /(\d[\d.,]*)\s*(rb|ribu|k|jt|juta)?\b/i.exec(String(s || ''));
  if (!m) return null;
  let n = Number(m[1].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
  const u = (m[2] || '').toLowerCase();
  if (u === 'rb' || u === 'ribu' || u === 'k') n *= 1000; else if (u === 'jt' || u === 'juta') n *= 1e6;
  return Number.isFinite(n) ? Math.round(n) : null;
}
async function postRow(ds, body) { const j = await api(`/api/${ds}`, { method: 'POST', body }); upsert(ds, j.row); return j.row; }
async function delRow(ds, id) { await api(`/api/${ds}/${id}`, { method: 'DELETE' }); S.data[ds] = S.data[ds].filter((r) => r.id !== id); S.ver++; render(); }

/* ================= Tugas berulang ================= */
function nextRepeat(d, rule) {
  switch (rule) {
    case 'Harian': return addDays(d, 1);
    case 'Hari kerja': { let x = addDays(d, 1); while ([0, 6].includes(new Date(`${x}T12:00:00`).getDay())) x = addDays(x, 1); return x; }
    case 'Mingguan': return addDays(d, 7);
    case 'Bulanan': return addMonths(d, 1);
    case 'Tahunan': return addMonths(d, 12);
    default: return null;
  }
}
async function spawnNext(t) {
  if (!t || !t.ulangi) return;
  const now = today();
  let d = nextRepeat(t.tenggat || now, t.ulangi), guard = 0;
  while (d && d < now && guard++ < 800) d = nextRepeat(d, t.ulangi);
  if (!d || S.data.tugas.some((x) => x.id !== t.id && x.nama === t.nama && x.tenggat === d && x.status !== 'Selesai')) return;
  try {
    await postRow('tugas', { nama: t.nama, status: 'To-do', prioritas: t.prioritas || null, area: t.area || null, proyek: t.proyek || null, tenggat: d, ulangi: t.ulangi });
    toast(`🔁 “${t.nama}” dijadwalkan lagi: ${relDay(d).toLowerCase()}`);
  } catch (e) { toast('Tugas berulang gagal dibuat: ' + e.message, true); }
}
const _quickPatch = quickPatch;
quickPatch = async function (ds, id, fields, msg, noUndo) {
  const before = ds === 'tugas' ? (byId('tugas', id) || {}).status : null;
  await _quickPatch(ds, id, fields, msg, noUndo);
  if (ds === 'tugas' && fields.status === 'Selesai' && before !== 'Selesai') {
    const t = byId('tugas', id);
    if (t && t.status === 'Selesai' && t.ulangi) spawnNext(t);
  }
};

// Simpan formulir: tugas berulang, nilai emas otomatis, dan saldo dompet untuk utang/piutang baru.
const _saveForm = saveForm;
saveForm = async function (form) {
  if (!SHEET) return _saveForm(form);
  const { ds, row } = SHEET;
  const before = row.status;
  const v = readForm(form, ds);
  if (ds === 'aset' && v.jenis === 'Emas' && v.gram && v.harga_gram && !v.nilai && form.elements.nilai) form.elements.nilai.value = nf.format(Math.round(v.gram * v.harga_gram));
  if (ds === 'utang' && v.terbayar != null && v.jumlah && v.terbayar >= v.jumlah && form.elements.lunas) form.elements.lunas.checked = true;
  await _saveForm(form);
  if (!$('#sheet').hidden) return; // gagal: formulir masih terbuka
  if (ds === 'tugas' && row.id && v.status === 'Selesai' && before !== 'Selesai' && v.ulangi) spawnNext({ ...row, ...v });
  if (ds === 'utang' && !row.id && v.dompet && v.jumlah) {
    const out = v.arah !== 'Utang';
    try {
      await postRow('trx', { jenis: 'Transfer', jumlah: v.jumlah, tanggal: v.tanggal || today(), nama: out ? `Pinjamkan ke ${v.nama}` : `Pinjaman dari ${v.nama}`, dompet: out ? v.dompet : null, ke_dompet: out ? null : v.dompet });
      toast(`Tercatat · saldo ${byId('dompet', v.dompet).nama} ${out ? 'berkurang' : 'bertambah'} ${rp(v.jumlah)}`);
    } catch (e) { toast('Utang tersimpan, tetapi saldo dompet gagal diubah: ' + e.message, true); }
  }
};

/* ================= Kerjakan berikutnya ================= */
function nextTasks() {
  const now = today(), skip = VIEW_STATE.skipNext || new Set();
  const P = { Tinggi: 30, Sedang: 15, Rendah: 5 };
  return calc().active.filter((t) => !skip.has(t.id) && t.status !== 'Menunggu').map((t) => {
    let s = P[t.prioritas] ?? 10; const why = [];
    if (t.tenggat) {
      const d = daysBetween(now, t.tenggat);
      if (d < 0) { s += 40 + Math.min(-d, 10) * 2; why.push(`lewat ${-d} hari`); }
      else if (d === 0) { s += 35; why.push('tenggat hari ini'); }
      else if (d === 1) { s += 20; why.push('tenggat besok'); }
      else if (d <= 3) { s += 10; why.push(`tenggat ${d} hari lagi`); }
    }
    if (t.status === 'Dikerjakan' || t.status === 'Revisi') { s += 15; why.push('sedang dikerjakan'); }
    if (t.prioritas === 'Tinggi') why.push('prioritas tinggi');
    if (t.fokus) s += 3;
    return { t, s, why };
  }).sort(by((x) => -x.s));
}
function nextCard() {
  const list = nextTasks(), n = list[0];
  if (!n) return card('s6', 'Kerjakan berikutnya', emptyState('check', 'Tidak ada tugas aktif', 'Semua beres. Tambah tugas dengan tombol T.'), '', 'target');
  const t = n.t, pr = byId('proyek', t.proyek);
  return card('s6 next-card', 'Kerjakan berikutnya', `<div class="next-t click" data-act="edit" data-ds="tugas" data-id="${t.id}">${esc(t.nama)}</div>
    <div class="next-why">${n.why.map((w) => `<span class="pill ${/lewat/.test(w) ? 'red' : /hari ini|tinggi/.test(w) ? 'amber' : ''}">${esc(w)}</span>`).join('')}${pr ? `<span class="pill violet">${esc(pr.nama)}</span>` : t.area ? `<span class="pill">${esc(t.area)}</span>` : ''}${t.ulangi ? `<span class="pill blue">🔁 ${esc(t.ulangi)}</span>` : ''}</div>
    <div class="next-btns"><button type="button" class="btn btn-pri btn-sm" data-act="fokus-task" data-id="${t.id}">${icon('play')}Fokus 25 menit</button>
      <button type="button" class="btn btn-soft btn-sm" data-act="toggle-task" data-id="${t.id}">${icon('check')}Selesai</button>
      <button type="button" class="btn btn-ghost btn-sm" data-act="next-skip" data-id="${t.id}">Lewati</button></div>
    ${list.length > 1 ? `<p class="sub" style="margin:10px 0 0">Setelah itu: ${list.slice(1, 3).map((x) => esc(x.t.nama)).join(' · ')}</p>` : ''}`,
  `<span class="pill">${list.length} antre</span>`, 'target');
}

/* ================= Catat sekali ketuk ================= */
function templates(n = 6) {
  const now = today(), from = addDays(now, -75), g = new Map();
  for (const t of S.data.trx) {
    if (t.jenis !== 'Pengeluaran' || !t.tanggal || t.tanggal < from || !(t.jumlah > 0)) continue;
    const nm = norm(t.nama); if (GENERIC.has(nm)) continue;
    const k = `${nm}|${t.jumlah}`, v = g.get(k) || { t, n: 0 };
    v.n++; if (t.tanggal >= v.t.tanggal) v.t = t; g.set(k, v);
  }
  return [...g.values()].filter((v) => v.n >= 2).sort(by((v) => -(v.n * 10 + (v.t.tanggal > addDays(now, -14) ? 5 : 0)))).slice(0, n).map((v) => v.t);
}
function tplButtons(list) {
  return `<div class="tpl-grid">${list.map((t) => { const k = byId('kategori', t.kategori); return `<button type="button" class="tpl" data-act="tpl" data-id="${t.id}" title="Catat lagi hari ini"><span>${catEmoji(k && k.nama, t.jenis)}</span><em>${esc(t.nama)}</em><b>${rps(t.jumlah)}</b></button>`; }).join('')}</div>`;
}
function tplCard() {
  const list = templates();
  return card('s6', 'Catat sekali ketuk', list.length ? `${tplButtons(list)}<p class="sub" style="margin:10px 0 0">Dari pengeluaran yang sering berulang. Sekali ketuk langsung tercatat hari ini (bisa diurungkan).</p>`
    : emptyState('zap', 'Belum ada pola', 'Pengeluaran yang kamu catat ≥ 2 kali (mis. kopi, bensin, parkir) akan muncul di sini sebagai tombol sekali ketuk.'), '', 'zap');
}
const _openAdd = openAdd;
openAdd = function () {
  _openAdd();
  const list = templates(6);
  if (list.length) $('#sheet-body').insertAdjacentHTML('afterbegin', `<div class="field" style="margin-bottom:14px"><span>Sekali ketuk (catat lagi hari ini)</span>${tplButtons(list)}</div>`);
  hydrateIcons($('#sheet-body'));
};

/* ================= Beranda ================= */
const _beranda2 = PAGES.beranda.render;
PAGES.beranda.render = function () {
  let html = _beranda2.call(this);
  const i = html.indexOf('Fokus hari ini</h3>');
  const at = i > 0 ? html.lastIndexOf('<section', i) : -1;
  const add = nextCard() + tplCard();
  return at > 0 ? html.slice(0, at) + add + html.slice(at) : html.replace(/<\/div>\s*$/, `${add}</div>`);
};
const _insights2 = insights;
insights = function (c) {
  const out = _insights2(c), now = today();
  try {
    for (const b of S.data.tagihan) if (b.aktif && b.trial && b.trial >= now && daysBetween(now, b.trial) <= 3) out.unshift(['warn', 'clock', `Uji coba ${b.nama} berakhir ${relDay(b.trial).toLowerCase()}. Batalkan sebelum tertagih${b.jumlah ? ' ' + rp(b.jumlah) : ''} bila tidak dipakai.`]);
    const due = S.data.utang.filter((u) => !u.lunas && u.jatuh_tempo && daysBetween(now, u.jatuh_tempo) <= 3);
    for (const u of due.slice(0, 2)) out.push([u.jatuh_tempo < now ? 'bad' : 'warn', 'users', u.arah === 'Utang' ? `Utang ke ${u.nama} ${rp(sisaUtang(u))} ${u.jatuh_tempo < now ? 'lewat janji' : 'dijanjikan ' + relDay(u.jatuh_tempo).toLowerCase()}.` : `${u.nama} janji bayar ${rp(sisaUtang(u))} ${u.jatuh_tempo < now ? 'dan sudah lewat' : relDay(u.jatuh_tempo).toLowerCase()}. Kirim pengingat dari Finansial › Utang.`]);
    const ready = S.data.wish.filter((w) => w.status === 'Menunggu' && addDays(w.ditambahkan || now, Number(w.tunggu) || 0) <= now);
    if (ready.length) out.push(['', 'hourglass', `${ready.length} barang di daftar tunggu sudah boleh diputuskan: beli atau batal.`]);
    if (new Date().getHours() >= 19 && S.data.trx.length && !S.data.trx.some((t) => t.tanggal === now)) out.push(['', 'wallet', 'Belum ada transaksi tercatat hari ini. Ada jajan atau belanja? Tekan C, atau pakai tombol sekali ketuk.']);
    if (c.cur.masuk >= ZAKAT.nisabBulan && !S.data.trx.some((t) => /zakat/i.test(t.nama) && monthKey(t.tanggal) === c.mk)) out.push(['', 'scale', `Penghasilan bulan ini ${rps(c.cur.masuk)} sudah mencapai nisab zakat. Perkiraan zakatnya ada di Kekayaan › Zakat.`]);
  } catch (e) { /* abaikan */ }
  return out.slice(0, 9);
};

/* ================= Kalender: janji utang & akhir uji coba ================= */
const _kalItems = kalItems;
kalItems = function (from, to, hide) {
  const map = _kalItems(from, to, hide), h = new Set(hide || []);
  const add = (d, it) => { if (!map.has(d)) map.set(d, []); map.get(d).push(it); };
  if (!h.has('tagihan')) {
    for (const u of S.data.utang) if (!u.lunas && u.jatuh_tempo && u.jatuh_tempo >= from && u.jatuh_tempo <= to) add(u.jatuh_tempo, { ds: 'utang', id: u.id, t: `${u.arah === 'Utang' ? 'Bayar' : 'Tagih'} ${u.nama} ${rps(sisaUtang(u))}`, cls: u.arah === 'Utang' ? 'red' : 'green', drag: false, o: 0 });
    for (const b of S.data.tagihan) if (b.aktif && b.trial && b.trial >= from && b.trial <= to) add(b.trial, { ds: 'tagihan', id: b.id, t: `Uji coba ${b.nama} berakhir`, cls: 'amber', drag: false, o: 0 });
  }
  return map;
};

/* ================= Tanya Asisten (dijawab di perangkat, tanpa AI berbayar) ================= */
function looksLikeQuestion(q) {
  const s = String(q || '').trim().toLowerCase();
  return s.length > 4 && (/\?$/.test(s) || /^(berapa|apa|apakah|kapan|mana|siapa|bagaimana|gimana|total|rincian|bandingkan|pengeluaran|pemasukan|saldo|sisa|rata|kategori|kemana|ke mana|paling|zakat|kekayaan|utang|hutang|piutang|aman|boros|tugas apa|tagihan apa)\b/.test(s));
}
window.looksLikeQuestion = looksLikeQuestion;
const BLN_RX = [['januari', 'jan'], ['februari', 'feb'], ['maret', 'mar'], ['april', 'apr'], ['mei', 'mei'], ['juni', 'jun'], ['juli', 'jul'], ['agustus', 'agu|ags|agt'], ['september', 'sep|sept'], ['oktober', 'okt'], ['november', 'nov|nop'], ['desember', 'des']];
function qPeriod(s) {
  const now = today(), mk = thisMonth(); let m;
  if (/hari ini|tadi/.test(s)) return { from: now, to: now, l: 'hari ini', words: /hari ini|tadi/g };
  if (/kemarin/.test(s)) { const y = addDays(now, -1); return { from: y, to: y, l: 'kemarin', words: /kemarin/g }; }
  if ((m = /(\d+)\s*hari\s*(terakhir|belakangan|ini)?/.exec(s))) return { from: addDays(now, -(+m[1] - 1)), to: now, l: `${m[1]} hari terakhir`, words: /\d+\s*hari\s*(terakhir|belakangan|ini)?/g };
  if ((m = /(\d+)\s*minggu\s*(terakhir|belakangan)?/.exec(s))) return { from: addDays(now, -(+m[1] * 7 - 1)), to: now, l: `${m[1]} minggu terakhir`, words: /\d+\s*minggu\s*(terakhir|belakangan)?/g };
  if ((m = /(\d+)\s*bulan\s*(terakhir|belakangan)?/.exec(s))) return { from: `${prevMonth(mk, +m[1] - 1)}-01`, to: now, l: `${m[1]} bulan terakhir`, words: /\d+\s*bulan\s*(terakhir|belakangan)?/g };
  if (/(minggu|pekan) ini/.test(s)) return { from: weekStart(now), to: now, l: 'minggu ini', words: /(minggu|pekan) ini/g };
  if (/(minggu|pekan) lalu/.test(s)) { const w = addDays(weekStart(now), -7); return { from: w, to: addDays(w, 6), l: 'minggu lalu', words: /(minggu|pekan) lalu/g }; }
  if (/bulan lalu|bulan kemarin/.test(s)) { const k = prevMonth(mk); return { from: `${k}-01`, to: monthEnd(k), l: monthLabel(k, true), words: /bulan (lalu|kemarin)/g }; }
  if (/tahun lalu/.test(s)) { const y = new Date().getFullYear() - 1; return { from: `${y}-01-01`, to: `${y}-12-31`, l: `tahun ${y}`, words: /tahun lalu/g }; }
  if (/tahun ini/.test(s)) return { from: `${now.slice(0, 4)}-01-01`, to: now, l: `tahun ${now.slice(0, 4)}`, words: /tahun ini/g };
  if (/semua|selama ini|sepanjang|total keseluruhan/.test(s)) return { from: '0000-01-01', to: now, l: 'sepanjang waktu', words: /semua|selama ini|sepanjang( waktu)?/g };
  for (let i = 0; i < 12; i++) {
    const rx = new RegExp(`\\b(${BLN_RX[i][0]}|${BLN_RX[i][1]})\\b\\s*(\\d{4})?`);
    if ((m = rx.exec(s))) {
      let y = m[2] ? +m[2] : new Date().getFullYear();
      if (!m[2] && i > new Date().getMonth()) y--;
      const k = `${y}-${pad(i + 1)}`;
      return { from: `${k}-01`, to: monthEnd(k) > now ? now : monthEnd(k), l: monthLabel(k, true), words: new RegExp(rx.source, 'g') };
    }
  }
  return { from: `${mk}-01`, to: now, l: 'bulan ini', def: true, words: /bulan ini/g };
}
function prevPeriod(p) {
  const now = today();
  if (p.from === `${thisMonth()}-01` && p.to === now) { const k = prevMonth(thisMonth()); const d = Math.min(Number(now.slice(8, 10)), Number(monthEnd(k).slice(8, 10))); return { from: `${k}-01`, to: `${k}-${pad(d)}`, l: `periode sama ${monthLabel(k, true)}` }; }
  if (p.from.endsWith('-01') && p.to === monthEnd(p.from.slice(0, 7))) { const k = prevMonth(p.from.slice(0, 7)); return { from: `${k}-01`, to: monthEnd(k), l: monthLabel(k, true) }; }
  const len = daysBetween(p.from, p.to) + 1;
  return { from: addDays(p.from, -len), to: addDays(p.from, -1), l: 'periode sebelumnya' };
}
const Q_STOP = new Set(('berapa apa apakah aja saja yang di ke dari untuk buat dengan total jumlah semua saya aku ku ini itu ada kah dong ya sih tolong cek lihat tampilkan rincian pengeluaran pengeluaranku pemasukan pemasukanku belanja belanjaku keluar masuk uang duit habis bulan minggu pekan hari tahun lalu kemarin terakhir belakangan sejak selama paling terbesar terbanyak termahal besar banyak mahal kali transaksi rata per perhari sehari kategori dompet dibanding bandingkan vs dengan tadi pada dalam bagaimana gimana kapan mana dan atau sudah udah aku kah buat boros terboros hemat naik turun sering seberapa frekuensi top lima tiga sepuluh saldo bisa berapakah habiskan menghabiskan dihabiskan keluarkan mengeluarkan dikeluarkan bayar membayar jajan jajanan beli membeli belanjaan biaya ongkos').split(' '));
function qFilters(s, period) {
  let rest = s.replace(period.words || /$^/, ' ');
  const toks = rest.split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !Q_STOP.has(w) && !/^\d+$/.test(w) && !BLN_RX.some(([a, b]) => a === w || b.split('|').includes(w)));
  const kat = [], dom = [], kw = [];
  const words = (n) => n.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (const w of toks) {
    const k = S.data.kategori.find((x) => words(x.nama).some((y) => (y.length >= 4 && (y.startsWith(w) || w.startsWith(y))) || y === w));
    if (k) { if (!kat.includes(k)) kat.push(k); continue; }
    const d = S.data.dompet.find((x) => words(x.nama).some((y) => y === w || (y.length >= 4 && y.startsWith(w))));
    if (d) { if (!dom.includes(d)) dom.push(d); continue; }
    kw.push(w);
  }
  return { kat, dom, kw };
}
function qTrx(jenis, p, f) {
  return S.data.trx.filter((t) => t.jenis === jenis && t.tanggal && t.tanggal >= p.from && t.tanggal <= p.to
    && (!f.kat.length || f.kat.some((k) => k.id === t.kategori))
    && (!f.dom.length || f.dom.some((d) => d.id === t.dompet || d.id === t.ke_dompet))
    && (!f.kw.length || f.kw.some((w) => (t.nama || '').toLowerCase().includes(w))));
}
const stat = (l, v, cls) => `<div><span>${esc(l)}</span><b class="${cls || ''}">${v}</b></div>`;
function answer(q) {
  const s = String(q || '').toLowerCase().trim();
  const c = calc(), now = today();
  const p = qPeriod(s);
  const link = (href, t) => `<a class="link" href="${href}">${t} →</a>`;
  if (/zakat/.test(s)) {
    const z = zakatCalc();
    return { h: z.penghasilan.wajib ? `Perkiraan zakat penghasilan bulan ini <b>${rp(z.penghasilan.zakat)}</b> (2,5% dari ${rp(z.penghasilan.income)}).` : `Penghasilan bulan ini ${rp(z.penghasilan.income)}, belum mencapai nisab bulanan ${rp(ZAKAT.nisabBulan)}.`,
      body: `<div class="kpis2">${stat('Nisab penghasilan/bulan', rps(ZAKAT.nisabBulan))}${stat('Harta zakat maal', rps(z.maal.harta))}${stat('Zakat maal (bila haul)', z.maal.wajib ? rps(z.maal.zakat) : 'belum nisab')}</div>${link('#/kekayaan/zakat', 'Rincian zakat')}` };
  }
  if (/kekayaan|net ?worth|harta|aset/.test(s)) {
    const w = wealth();
    return { h: `Kekayaan bersihmu sekarang <b>${rp(w.bersih)}</b>.`, body: `<div class="kpis2">${stat('Total aset', rps(w.aset))}${stat('Utang', rps(w.utang), w.utang ? 'out' : '')}${stat('Emas & investasi', rps(w.emas + w.invest))}</div>${link('#/kekayaan/bersih', 'Buka Kekayaan')}` };
  }
  if (/utang|hutang|piutang|pinjam/.test(s)) {
    const pi = S.data.utang.filter((u) => u.arah !== 'Utang' && sisaUtang(u)), ut = S.data.utang.filter((u) => u.arah === 'Utang' && sisaUtang(u));
    const li = (u) => `<li class="row click" data-act="edit" data-ds="utang" data-id="${u.id}"><span class="av">${u.arah === 'Utang' ? '📤' : '📥'}</span><div class="main-t"><div class="t">${esc(u.nama)}</div><div class="s">${esc(u.ket || u.arah)}${u.jatuh_tempo ? ' · ' + esc(relDay(u.jatuh_tempo)) : ''}</div></div><b>${rps(sisaUtang(u))}</b></li>`;
    return { h: `Orang berutang ke kamu <b>${rp(sum(pi, sisaUtang))}</b> (${pi.length} orang), kamu berutang <b>${rp(sum(ut, sisaUtang))}</b>.`, body: (pi.length || ut.length ? `<ul class="list">${[...pi, ...ut].slice(0, 8).map(li).join('')}</ul>` : '') + link('#/finansial/utang', 'Buka Utang & Piutang') };
  }
  if (/aman (di)?belanja|boleh (jajan|belanja)|batas aman|sisa uang|cukup (sampai|hingga)/.test(s)) {
    const f = forecast(30);
    return { h: `Aman dibelanjakan sekitar <b>${rp(f.safe)} per hari</b> sampai ${fmtDate(f.until)} (${f.daysLeft} hari).`, body: `<div class="kpis2">${stat('Saldo sekarang', rps(c.saldo))}${stat('Tagihan sebelum itu', rps(f.billsBefore))}${stat('Titik terendah 30 hari', rps(f.low.v), f.low.v < 0 ? 'out' : '')}</div>${link('#/insight/keuangan', 'Lihat prakiraan')}` };
  }
  if (/saldo/.test(s)) {
    const f = qFilters(s, p);
    const ws = f.dom.length ? c.wallets.filter((w) => f.dom.some((d) => d.id === w.id)) : c.wallets;
    return { h: f.dom.length ? `Saldo ${ws.map((w) => `${esc(w.nama)} <b>${rp(w.saldo)}</b>`).join(', ')}.` : `Total saldo semua dompet <b>${rp(c.saldo)}</b>.`, body: `<ul class="list">${ws.map((w) => `<li class="row"><span class="av">👛</span><div class="main-t"><div class="t">${esc(w.nama)}</div><div class="s">${esc(w.jenis_akun)}</div></div><b class="${w.saldo < 0 ? 'out' : ''}">${rp(w.saldo)}</b></li>`).join('')}</ul>` };
  }
  if (/anggaran|budget/.test(s)) {
    const over = c.cats.filter((k) => k.batas && k.pakai > k.batas);
    return { h: c.budget ? `Terpakai <b>${rp(c.cur.keluar)}</b> dari anggaran ${rp(c.budget)} (${Math.round((c.cur.keluar / c.budget) * 100)}%), sisa ${rp(c.budget - c.cur.keluar)}.` : 'Belum ada batas anggaran yang diatur.',
      body: `${over.length ? `<p class="sub">Lewat batas: <b class="out">${over.map((k) => esc(k.nama)).join(', ')}</b></p>` : ''}${link('#/finansial/anggaran', 'Buka Anggaran')}` };
  }
  if (/langganan|tagihan|jatuh tempo/.test(s)) {
    const soon = c.billsActive.filter((b) => b.jatuh_tempo).slice(0, 6);
    return { h: `${c.billsActive.length} langganan/tagihan aktif, total <b>${rp(sum(c.billsActive, (b) => b.per_bulan))}/bulan</b> (${rp(sum(c.billsActive, (b) => b.per_bulan) * 12)}/tahun).`,
      body: `<ul class="list">${soon.map((b) => `<li class="row click" data-act="edit" data-ds="tagihan" data-id="${b.id}"><span class="av">🔁</span><div class="main-t"><div class="t">${esc(b.nama)}</div><div class="s">${esc(relDay(b.jatuh_tempo))}</div></div><b>${rps(b.jumlah || 0)}</b></li>`).join('')}</ul>${link('#/finansial/langganan', 'Buka Langganan')}` };
  }
  if (/fokus|pomodoro/.test(s)) {
    const ses = sesiAll().filter((x) => { const d = x.at ? ymd(new Date(x.at)) : ''; return d >= p.from && d <= p.to; });
    return { h: `Waktu fokus ${esc(p.l)}: <b>${sum(ses, (x) => x.min)} menit</b> dalam ${ses.length} sesi.`, body: link('#/hariini/fokus', 'Buka Mode fokus') };
  }
  if (/tugas|to-?do|deadline|tenggat|kerjaan|pekerjaan|kerjain/.test(s)) {
    const inP = c.active.filter((t) => t.tenggat && t.tenggat >= p.from && t.tenggat <= (p.def ? monthEnd(thisMonth()) : p.to));
    const done = S.data.tugas.filter((t) => t.status === 'Selesai' && t.diubah && ymd(new Date(t.diubah)) >= p.from && ymd(new Date(t.diubah)) <= p.to);
    const list = /terlambat|lewat|telat/.test(s) ? c.overdue : /selesai|beres/.test(s) ? done : [...c.overdue, ...inP.filter((t) => !c.overdue.includes(t))];
    return { h: `${c.overdue.length ? `<b class="out">${c.overdue.length} tugas terlambat</b>, ` : ''}${inP.length} tugas bertenggat ${esc(p.l)}, ${done.length} diselesaikan ${esc(p.l)}.`,
      body: list.length ? `<ul class="list">${list.slice(0, 8).map((t) => taskRow(t)).join('')}</ul>` : '<p class="sub">Tidak ada tugas yang cocok.</p>' };
  }
  // Uang
  const jenis = /pemasukan|pendapatan|penghasilan|gaji|masuk|dapat|income|terima|honor/.test(s) ? 'Pemasukan' : /tabung|nabung/.test(s) ? 'Tabungan' : 'Pengeluaran';
  const f = qFilters(s, p);
  let rows = qTrx(jenis, p, f);
  let note = '';
  if (!rows.length && f.kw.length) { const f2 = { ...f, kw: [] }; const r2 = qTrx(jenis, p, f2); if (r2.length) { note = `<p class="sub">Tidak ada yang cocok dengan “${esc(f.kw.join(', '))}”; ditampilkan semua ${jenis.toLowerCase()}.</p>`; rows = r2; f.kw = []; } }
  const total = sum(rows, (t) => t.jumlah);
  const scope = [f.kat.map((k) => k.nama).join('/'), f.dom.map((d) => d.nama).join('/'), f.kw.length ? `“${f.kw.join(', ')}”` : ''].filter(Boolean).join(' · ');
  const what = `${jenis.toLowerCase()}${scope ? ' ' + esc(scope) : ''} ${esc(p.l)}`;
  const days = Math.max(1, daysBetween(p.from < '2000' ? (S.data.trx[S.data.trx.length - 1] || {}).tanggal || now : p.from, p.to) + 1);
  const pp = prevPeriod(p), prevTot = sum(qTrx(jenis, pp, f), (t) => t.jumlah);
  const diff = prevTot ? (total - prevTot) / prevTot : null;
  const cmp = diff == null ? '' : `${diff >= 0 ? 'naik' : 'turun'} ${Math.abs(Math.round(diff * 100))}% dibanding ${esc(pp.l)} (${rps(prevTot)})`;
  const byKat = () => { const m = new Map(); for (const t of rows) m.set(t.kategori || '_', (m.get(t.kategori || '_') || 0) + t.jumlah); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const katList = (n) => `<ul class="list">${byKat().slice(0, n).map(([id, v]) => { const k = byId('kategori', id); return `<li class="row"><span class="av">${catEmoji(k && k.nama, jenis)}</span><div class="main-t"><div class="t">${esc(k ? k.nama : 'Tanpa kategori')}</div><div style="margin-top:6px">${bar(total ? v / total : 0, 'ok')}</div></div><b>${rps(v)}</b></li>`; }).join('')}</ul>`;
  if (!rows.length) return { h: `Tidak ada ${what}.`, body: note };
  if (/terbesar|termahal|paling (besar|mahal)|\btop\b/.test(s)) {
    const top = [...rows].sort(by((t) => -t.jumlah)).slice(0, 5);
    return { h: `${jenis === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran'} terbesar ${esc(p.l)}: <b>${esc(top[0].nama)}</b> ${rp(top[0].jumlah)} (${fmtDate(top[0].tanggal)}).`, body: note + trxList(top, { flat: true }) };
  }
  if (/kategori|boros|ke ?mana|habis (di|buat|untuk) apa|rincian|paling banyak/.test(s)) {
    const [id, v] = byKat()[0]; const k = byId('kategori', id);
    return { h: `Paling banyak ${esc(p.l)} untuk <b>${esc(k ? k.nama : 'tanpa kategori')}</b>: ${rp(v)} (${Math.round((v / total) * 100)}% dari ${rp(total)}).`, body: note + katList(8) };
  }
  if (/berapa kali|berapa transaksi|frekuensi|seberapa sering|sering/.test(s)) {
    return { h: `${rows.length}× ${what}, total ${rp(total)} (rata-rata ${rp(total / rows.length)} per transaksi).`, body: note + trxList(rows.slice(0, 8), { flat: true }) };
  }
  if (/rata|per hari|sehari/.test(s)) {
    return { h: `Rata-rata ${what}: <b>${rp(total / days)} per hari</b> (${days} hari, total ${rp(total)}).`, body: `<div class="kpis2">${stat('Per transaksi', rps(total / rows.length))}${stat('Per minggu', rps((total / days) * 7))}${stat('Per bulan (±)', rps((total / days) * 30))}</div>${note}` };
  }
  return {
    h: `Total ${what}: <b>${rp(total)}</b>${cmp ? `, ${cmp}` : ''}.`,
    body: `<div class="kpis2">${stat('Transaksi', rows.length + '×')}${stat('Rata-rata/hari', rps(total / days))}${stat(diff == null ? 'Periode lalu' : 'Perubahan', diff == null ? '–' : (diff > 0 ? '+' : '') + Math.round(diff * 100) + '%', diff > 0.1 && jenis === 'Pengeluaran' ? 'out' : '')}</div>
      ${note}${!f.kat.length && jenis !== 'Tabungan' && byKat().length > 1 ? katList(4) : ''}${trxList([...rows].sort(by((t) => -t.jumlah)).slice(0, 5), { flat: true })}`,
  };
}
const TANYA_EX = ['Berapa pengeluaran bulan ini?', 'Kategori apa paling boros bulan lalu?', 'Pengeluaran terbesar 30 hari terakhir', 'Rata-rata jajan per hari minggu ini', 'Berapa kali beli kopi bulan ini?', 'Pemasukan tahun ini', 'Berapa saldo GoPay?', 'Aman belanja berapa per hari?', 'Siapa saja yang masih utang?', 'Tugas apa yang terlambat?', 'Berapa zakat bulan ini?', 'Kekayaan bersih saya'];
function tanyaLog() { return LSX.get('lo-tanya', []); }
function tanyaAsk(q) {
  q = String(q || '').trim(); if (!q) return;
  const log = tanyaLog().filter((x) => x.toLowerCase() !== q.toLowerCase());
  log.unshift(q); LSX.set('lo-tanya', log.slice(0, 8));
}
PAGES.tanya = {
  title: 'Tanya Asisten', sub: 'Tanya apa saja tentang uang & tugasmu dengan bahasa sehari-hari',
  render() {
    const log = tanyaLog();
    return `<div class="grid">
      <section class="card s12 tanya-box"><div class="keybox"><input class="input" data-tanya placeholder="mis. berapa pengeluaran makan bulan ini?" autocomplete="off" enterkeyhint="send"><button type="button" class="btn btn-pri" data-act="tanya-go">${icon('chat')}Tanya</button></div>
        <div class="chips" style="margin-top:12px">${TANYA_EX.map((x) => `<button type="button" class="chip" data-act="tanya-ex" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
        <p class="sub" style="margin:10px 0 0">${icon('shield')} Dijawab langsung di perangkatmu dari data Notion yang sudah dimuat: tanpa AI berbayar, tidak ada data yang dikirim ke pihak lain. Jawaban selalu dihitung ulang dari data terbaru.</p></section>
      ${log.length ? log.map((q, i) => { let a; try { a = answer(q); } catch (e) { a = { h: 'Maaf, pertanyaan ini belum bisa saya jawab.', body: '' }; }
        return `<section class="card s12 qa ${i ? '' : 'qa-new'}"><div class="qa-q"><span>${esc(q)}</span><button type="button" class="icon-btn" data-act="tanya-del" data-v="${esc(q)}" title="Hapus">${icon('x')}</button></div><div class="qa-a"><p class="qa-h">${a.h}</p>${a.body || ''}</div></section>`; }).join('')
        : `<section class="card s12">${emptyState('chat', 'Belum ada pertanyaan', 'Coba salah satu contoh di atas. Bisa menyebut periode (kemarin, minggu lalu, Oktober, 7 hari terakhir), kategori, dompet, atau nama barang.')}</section>`}
    </div>`;
  },
  after(v) { const i = v.querySelector('[data-tanya]'); if (i && window.innerWidth > 860 && !tanyaLog().length) i.focus(); },
};

/* ================= Utang & Piutang ================= */
function waNumber(s) {
  let d = String(s || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d;
  return d;
}
function waText(u) {
  const sisa = sisaUtang(u);
  return `Halo ${u.nama}, semoga sehat selalu 🙏\nMau mengingatkan soal ${u.ket ? u.ket.toLowerCase() : 'pinjaman'} sebesar ${rp(u.jumlah)}${u.terbayar ? `, sisa ${rp(sisa)}` : ''}${u.jatuh_tempo ? ` yang dijanjikan ${fmtLong(u.jatuh_tempo)}` : ''}.\nKalau sudah ada rezekinya, boleh ditransfer ya. Terima kasih banyak!`;
}
function debtRow(u) {
  const sisa = sisaUtang(u), now = today();
  const late = u.jatuh_tempo && u.jatuh_tempo < now && sisa;
  const pct = u.jumlah ? (u.terbayar || 0) / u.jumlah : 0;
  return `<li class="row debt">
    <span class="av">${u.arah === 'Utang' ? '📤' : '📥'}</span>
    <div class="main-t click" data-act="edit" data-ds="utang" data-id="${u.id}" style="cursor:pointer"><div class="t">${esc(u.nama)}</div>
      <div class="s">${esc(u.ket || (u.arah === 'Utang' ? 'Saya pinjam' : 'Dipinjamkan'))}${u.tanggal ? ' · sejak ' + fmtDate(u.tanggal) : ''}</div>
      ${u.terbayar ? `<div style="margin-top:6px">${bar(pct, 'ok')}</div><div class="s">dibayar ${rps(u.terbayar)} dari ${rps(u.jumlah)}</div>` : ''}</div>
    ${u.jatuh_tempo && sisa ? `<span class="pill ${late ? 'red' : daysBetween(now, u.jatuh_tempo) <= 3 ? 'amber' : ''}">${esc(relDay(u.jatuh_tempo))}</span>` : ''}
    <b class="${u.arah === 'Utang' ? 'out' : 'in'}" style="white-space:nowrap">${sisa ? rp(sisa) : 'Lunas'}</b>
    ${sisa ? `<span class="row-btns"><button type="button" class="btn btn-sm btn-soft" data-act="utang-bayar" data-id="${u.id}">${u.arah === 'Utang' ? 'Bayar' : 'Terima'}</button>
      ${u.arah !== 'Utang' ? `<button type="button" class="btn btn-sm btn-wa" data-act="utang-wa" data-id="${u.id}" title="${u.wa ? 'Kirim pengingat lewat WhatsApp' : 'Salin teks pengingat'}">${icon(u.wa ? 'chat' : 'copy')}${u.wa ? 'WA' : 'Salin'}</button>` : ''}</span>` : ''}
  </li>`;
}
PAGES['finansial/utang'] = {
  title: 'Utang & Piutang', sub: 'Catat pinjaman, cicilan pembayaran, patungan, dan kirim pengingat WhatsApp yang sopan',
  render() {
    const now = today();
    const open = S.data.utang.filter((u) => sisaUtang(u));
    const pi = open.filter((u) => u.arah !== 'Utang').sort(by((u) => u.jatuh_tempo || '9999')), ut = open.filter((u) => u.arah === 'Utang').sort(by((u) => u.jatuh_tempo || '9999'));
    const done = S.data.utang.filter((u) => !sisaUtang(u)).sort(by((u) => u._e || '', -1));
    const soon = open.filter((u) => u.jatuh_tempo && daysBetween(now, u.jatuh_tempo) <= 7);
    const people = new Set(pi.map((u) => u.nama.toLowerCase())).size;
    return `<div class="grid">${optErr('utang')}
      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('arrowDown')}Orang berutang ke saya</div><div class="val in">${rp(sum(pi, sisaUtang))}</div><div class="note">${people} orang · ${pi.length} catatan</div></section>
        <section class="card kpi"><div class="lbl">${icon('arrowUp')}Saya berutang</div><div class="val ${ut.length ? 'out' : ''}">${rp(sum(ut, sisaUtang))}</div><div class="note">${ut.length} catatan</div></section>
        <section class="card kpi"><div class="lbl">${icon('clock')}Jatuh tempo ≤ 7 hari</div><div class="val">${soon.length}</div><div class="note">${soon.filter((u) => u.jatuh_tempo < now).length} sudah lewat janji</div></section>
        <section class="card kpi"><div class="lbl">${icon('check')}Sudah lunas</div><div class="val">${done.length}</div><div class="note">${rps(sum(done, (u) => u.jumlah))} total</div></section>
      </div>
      ${card('s6', 'Orang berutang ke saya', pi.length ? `<ul class="list">${pi.map(debtRow).join('')}</ul>` : emptyState('users', 'Tidak ada piutang', 'Catat saat meminjamkan uang atau menalangi patungan, supaya tidak lupa ditagih.'), `<button type="button" class="btn btn-sm btn-pri" data-act="new" data-ds="utang" data-preset='{"arah":"Piutang"}'>${icon('plus')}Piutang</button>`, 'arrowDown')}
      ${card('s6', 'Saya berutang', ut.length ? `<ul class="list">${ut.map(debtRow).join('')}</ul>` : emptyState('check', 'Bebas utang 🎉', 'Utang ke teman, keluarga, atau paylater bisa dicatat di sini lengkap dengan janji bayarnya.'), `<button type="button" class="btn btn-sm btn-soft" data-act="new" data-ds="utang" data-preset='{"arah":"Utang"}'>${icon('plus')}Utang</button>`, 'arrowUp')}
      ${card('s6', 'Patungan / bagi tagihan', `<p class="sub" style="margin-top:0">Habis makan bareng atau bayar duluan? Masukkan total dan nama teman. Bagiannya dihitung otomatis (bisa ada yang bayar beda), lalu sekali klik jadi piutang + teks rincian untuk grup WhatsApp.</p><button type="button" class="btn btn-pri" data-act="patungan">${icon('users')}Mulai patungan</button>`, '', 'users')}
      ${card('s6', 'Cara kerja', `<ul class="steps"><li>Saat mencatat, pilih dompetnya agar saldo ikut berubah tanpa mengacaukan laporan pemasukan & pengeluaran (dicatat sebagai transfer ke/dari luar).</li><li><b>Terima / Bayar</b> mencatat cicilan; status lunas otomatis saat sisanya nol.</li><li>Isi nomor WhatsApp untuk mengirim pengingat yang sopan. Pesan dibuka di WhatsApp-mu, kamu sendiri yang menekan kirim.</li><li>Janji bayar muncul di Beranda (≤ 3 hari) dan Kalender.</li></ul>`, '', 'info')}
      ${done.length ? card('s12', 'Riwayat lunas', `<ul class="list">${done.slice(0, 12).map(debtRow).join('')}</ul>`, '', 'check') : ''}
    </div>`;
  },
};

// Patungan
function ptCalc(form) {
  const total = Number(String(form.elements.total.value || '').replace(/[^\d]/g, '')) || 0;
  const me = form.elements.saya.checked;
  const people = String(form.elements.peserta.value || '').split(/[\n,;]+/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const amt = /\d/.test(l) ? parseRp(l) : null;
    const nama = l.replace(/[:=-]?\s*(rp\.?\s*)?\d[\d.,]*\s*(rb|ribu|k|jt|juta)?\b/gi, '').trim() || l;
    return { nama, fixed: amt };
  });
  const fixedSum = sum(people.filter((x) => x.fixed != null), (x) => x.fixed);
  const flex = people.filter((x) => x.fixed == null).length + (me ? 1 : 0);
  const share = flex ? Math.ceil(Math.max(0, total - fixedSum) / flex / 100) * 100 : 0;
  const rows = people.map((x) => ({ nama: x.nama, jumlah: x.fixed != null ? x.fixed : share }));
  const mine = me ? Math.max(0, total - sum(rows, (r) => r.jumlah)) : 0;
  return { total, rows, mine, share, ket: form.elements.ket.value.trim() || 'Patungan', dompet: form.elements.dompet.value || null, gap: me ? 0 : total - sum(rows, (r) => r.jumlah) };
}
function ptText(p) { return `🧾 ${p.ket}\nTotal ${rp(p.total)}\n${p.rows.map((r) => `• ${r.nama}: ${rp(r.jumlah)}`).join('\n')}${p.mine ? `\n• Saya: ${rp(p.mine)}` : ''}\n\nTransfer ke saya ya, terima kasih 🙏`; }
function ptPreview() {
  const f = $('#pt-form'); if (!f) return;
  const p = ptCalc(f);
  $('#pt-prev').innerHTML = p.rows.length && p.total ? `<ul class="list">${p.rows.map((r) => `<li class="row"><span class="av">🙋</span><div class="main-t"><div class="t">${esc(r.nama)}</div></div><b>${rp(r.jumlah)}</b></li>`).join('')}${p.mine ? `<li class="row"><span class="av">🙂</span><div class="main-t"><div class="t">Bagian saya</div></div><b>${rp(p.mine)}</b></li>` : ''}</ul>${Math.abs(p.gap) > 0 ? `<p class="sub out">Selisih ${rp(p.gap)} dari total, cek nominal tetap.</p>` : ''}`
    : '<p class="sub">Isi total dan nama peserta untuk melihat pembagiannya.</p>';
}
function openPatungan() {
  closeCmdk();
  openSheet('Patungan', `<form class="form" id="pt-form" onsubmit="return false">
    <div class="grid2"><label class="field"><span>Untuk apa</span><input class="input" name="ket" placeholder="mis. Makan malam di Solaria" autocomplete="off"></label>
      <label class="field"><span>Total yang saya bayar</span><div class="money"><input class="input" name="total" inputmode="numeric" placeholder="0" autocomplete="off"></div></label></div>
    <label class="field" style="margin-top:12px"><span>Peserta lain (satu per baris; tulis nominal bila bagiannya beda, mis. “Budi 45rb”)</span><textarea class="textarea" name="peserta" rows="4" placeholder="Budi&#10;Sari&#10;Dimas 50rb"></textarea></label>
    <div class="grid2" style="margin-top:12px"><label class="check"><input type="checkbox" name="saya" checked>Saya ikut menanggung bagian</label>
      <label class="field"><span>Dibayar dari dompet (opsional)</span><select class="select" name="dompet">${opts(rel('dompet'), '', '— Jangan catat ke dompet —')}</select></label></div>
    <div id="pt-prev" style="margin-top:12px"></div>
    <div class="form-foot"><button type="button" class="btn btn-ghost" data-act="pt-copy">${icon('copy')}Salin rincian</button><span class="grow"></span><button type="button" class="btn btn-pri" data-act="pt-go">${icon('check')}Jadikan piutang</button></div></form>`,
  (b) => { ptPreview(); const i = b.querySelector('[name=ket]'); if (i && window.innerWidth > 860) i.focus(); });
}
document.addEventListener('input', (ev) => { if (ev.target.closest && ev.target.closest('#pt-form')) ptPreview(); });
document.addEventListener('change', (ev) => { if (ev.target.closest && ev.target.closest('#pt-form')) ptPreview(); });

// Bayar / terima cicilan
function openDebtPay(u) {
  const out = u.arah === 'Utang';
  openSheet(`${out ? 'Bayar utang ke' : 'Terima pembayaran dari'} ${u.nama}`, `<form class="form" id="dp-form" onsubmit="return false">
    <div class="field"><span>Jumlah (sisa ${rp(sisaUtang(u))})</span><div class="money"><input class="input" name="jumlah" inputmode="numeric" value="${nf.format(sisaUtang(u))}"></div></div>
    <div class="grid2" style="margin-top:12px"><label class="field"><span>${out ? 'Dibayar dari' : 'Masuk ke'} dompet</span><select class="select" name="dompet">${opts(rel('dompet'), '', '— Jangan ubah saldo —')}</select></label>
      <label class="field"><span>Tanggal</span><input class="input" type="date" name="tanggal" value="${today()}"></label></div>
    <div class="form-foot"><span class="grow"></span><button type="button" class="btn btn-pri" data-act="dp-go" data-id="${u.id}">${icon('check')}Simpan</button></div></form>`);
}

/* ================= Daftar tunggu belanja ================= */
function wishInfo(w) {
  const now = today(), wait = Number(w.tunggu) || 0, start = w.ditambahkan || now;
  const end = addDays(start, wait), left = daysBetween(now, end);
  return { end, left, ready: left <= 0, pct: wait ? Math.min(1, daysBetween(start, now) / wait) : 1 };
}
const workHours = (v) => { const h = hourlyRate(); return h > 0 ? v / h : null; };
const fmtHours = (h) => (h == null ? '' : h < 1 ? `${Math.max(1, Math.round(h * 60))} menit kerja` : h < 40 ? `${h.toFixed(h < 10 ? 1 : 0).replace('.', ',')} jam kerja` : `${Math.round(h / 8)} hari kerja`);
PAGES['finansial/tunggu'] = {
  title: 'Daftar tunggu belanja', sub: 'Tahan dulu 1–30 hari sebelum membeli. Kalau masih ingin, beli; kalau tidak, uangnya terselamatkan.',
  render() {
    const y = today().slice(0, 4);
    const wait = S.data.wish.filter((w) => w.status === 'Menunggu').map((w) => ({ w, i: wishInfo(w) })).sort(by((x) => x.i.left));
    const ready = wait.filter((x) => x.i.ready);
    const batal = S.data.wish.filter((w) => w.status === 'Batal'), beli = S.data.wish.filter((w) => w.status === 'Dibeli');
    const hist = [...batal, ...beli].sort(by((w) => w._e || '', -1)).slice(0, 12);
    const decided = batal.length + beli.length;
    const item = ({ w, i }) => `<li class="row wish ${i.ready ? 'ready' : ''}"><span class="av">${i.ready ? '✅' : '⏳'}</span>
      <div class="main-t click" data-act="edit" data-ds="wish" data-id="${w.id}" style="cursor:pointer"><div class="t">${esc(w.nama)}</div>
        <div class="s">${i.ready ? 'Waktu tunggu selesai. Masih ingin?' : `tinggal ${i.left} hari · sampai ${fmtDate(i.end)}`}${workHours(w.harga) ? ' · ≈ ' + fmtHours(workHours(w.harga)) : ''}</div>
        <div style="margin-top:6px">${bar(i.pct, i.ready ? 'ok' : 'warn')}</div>${w.alasan ? `<div class="s" style="margin-top:4px">“${esc(w.alasan)}”</div>` : ''}</div>
      <b>${rp(w.harga)}</b>
      <span class="row-btns">${w.link ? `<a class="btn btn-sm btn-ghost" href="${esc(w.link)}" target="_blank" rel="noopener">${icon('link')}</a>` : ''}<button type="button" class="btn btn-sm ${i.ready ? 'btn-soft' : 'btn-ghost'}" data-act="wish-buy" data-id="${w.id}">Beli</button><button type="button" class="btn btn-sm btn-pri" data-act="wish-skip" data-id="${w.id}">Batal beli</button></span></li>`;
    return `<div class="grid">${optErr('wish')}
      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('hourglass')}Sedang ditahan</div><div class="val">${wait.length}</div><div class="note">${rps(sum(wait, (x) => x.w.harga))} total</div></section>
        <section class="card kpi"><div class="lbl">${icon('check')}Siap diputuskan</div><div class="val">${ready.length}</div><div class="note">waktu tunggunya sudah lewat</div></section>
        <section class="card kpi"><div class="lbl">${icon('piggy')}Uang terselamatkan</div><div class="val in">${rp(sum(batal, (w) => w.harga))}</div><div class="note">${rps(sum(batal.filter((w) => (w.diubah || '').startsWith(y)), (w) => w.harga))} tahun ini</div></section>
        <section class="card kpi"><div class="lbl">${icon('pie')}Batal setelah menunggu</div><div class="val">${decided ? Math.round((batal.length / decided) * 100) + '%' : '–'}</div><div class="note">${batal.length} batal · ${beli.length} jadi dibeli</div></section>
      </div>
      ${card('s8', 'Sedang ditahan', wait.length ? `<ul class="list">${wait.map(item).join('')}</ul>` : emptyState('hourglass', 'Daftar tunggu kosong', 'Lain kali tergoda checkout, masukkan dulu ke sini. Banyak orang lupa separuh isi daftarnya setelah beberapa hari.'), `<button type="button" class="btn btn-sm btn-pri" data-act="new" data-ds="wish">${icon('plus')}Tahan barang</button>`, 'hourglass')}
      ${card('s4', 'Aturan tunda', `<ul class="steps"><li><b>&lt; Rp100 rb:</b> tunggu 1 hari.</li><li><b>Rp100 rb – 1 jt:</b> tunggu 7 hari.</li><li><b>&gt; Rp1 jt:</b> tunggu 30 hari.</li><li>Harga dikonversi ke <b>jam kerja</b> dari rata-rata pemasukanmu${hourlyRate() ? ` (±${rp(hourlyRate())}/jam)` : ''}, supaya terasa nyata.</li><li>Pilih <b>Beli</b>: transaksinya langsung siap dicatat. <b>Batal</b>: masuk hitungan uang terselamatkan.</li></ul>`, '', 'info')}
      ${hist.length ? card('s12', 'Keputusan terakhir', `<ul class="list">${hist.map((w) => `<li class="row click" data-act="edit" data-ds="wish" data-id="${w.id}"><span class="av">${w.status === 'Batal' ? '💚' : '🛍️'}</span><div class="main-t"><div class="t">${esc(w.nama)}</div><div class="s">${w.status === 'Batal' ? 'Batal beli, uang aman' : 'Dibeli setelah menunggu'}</div></div><b class="${w.status === 'Batal' ? 'in' : ''}">${rp(w.harga)}</b></li>`).join('')}</ul>`, '', 'list') : ''}
    </div>`;
  },
};

/* ================= Langganan: audit & uji coba ================= */
const _langganan = PAGES['finansial/langganan'].render;
PAGES['finansial/langganan'].render = function () {
  const html = _langganan.call(this), now = today();
  const act = calc().billsActive;
  const jarang = act.filter((b) => b.pakai === 'Jarang'), belum = act.filter((b) => !b.pakai && b.siklus !== 'Sekali');
  const trial = act.filter((b) => b.trial && daysBetween(now, b.trial) <= 7 && daysBetween(now, b.trial) >= -3);
  const hemat = sum(jarang, (b) => b.per_bulan * 12);
  const body = `${trial.length ? `<div class="brief" style="margin-bottom:8px"><ul>${trial.map((b) => `<li class="${b.trial < now ? 'bad' : 'warn'}">${icon('clock')}<span>Uji coba <b>${esc(b.nama)}</b> ${b.trial < now ? 'sudah berakhir' : 'berakhir'} ${esc(relDay(b.trial).toLowerCase())}. ${b.trial < now ? 'Cek apakah sudah tertagih.' : 'Batalkan dulu bila tidak dipakai.'}</span></li>`).join('')}</ul></div>` : ''}
    ${jarang.length ? `<p class="sub" style="margin-top:0">Jarang dipakai. Berhenti berlangganan menghemat <b class="in">${rp(hemat)}/tahun</b>:</p><ul class="list">${jarang.map((b) => `<li class="row"><span class="av">💤</span><div class="main-t"><div class="t">${esc(b.nama)}</div><div class="s">${rps(b.per_bulan)}/bln · ${rps(b.per_bulan * 12)}/thn</div></div><button type="button" class="btn btn-sm btn-soft" data-act="bill-off" data-id="${b.id}">Sudah berhenti</button></li>`).join('')}</ul>` : ''}
    ${belum.length ? `<p class="sub">Seberapa sering kamu benar-benar memakainya?</p><ul class="list">${belum.map((b) => `<li class="row"><div class="main-t"><div class="t">${esc(b.nama)}</div><div class="s">${rps(b.per_bulan * 12)}/tahun</div></div><span class="row-btns">${['Sering', 'Kadang', 'Jarang'].map((v) => `<button type="button" class="chip" data-act="pakai-set" data-id="${b.id}" data-v="${v}">${v}</button>`).join('')}</span></li>`).join('')}</ul>` : ''}
    ${!jarang.length && !belum.length && !trial.length ? emptyState('shield', 'Semua langganan sudah dinilai', 'Tidak ada yang jarang dipakai. Isi tanggal “uji coba berakhir” saat mencoba layanan gratis agar diingatkan 3 hari sebelumnya.') : ''}`;
  return html.replace(/<\/div>\s*$/, `${card('s12', 'Audit langganan', body, jarang.length ? `<span class="pill green">potensi hemat ${rps(hemat)}/thn</span>` : '', 'shield')}</div>`);
};

/* ================= Kekayaan ================= */
const ZAKAT = { nisabBulan: 7640144, nisabTahun: 91681728, sumber: 'SK Ketua BAZNAS No. 15 Tahun 2026', gramMaal: 85, kadar: 0.025 };
function nwSeries() {
  const rows = S.data.nw.filter((r) => r.tanggal).sort(by((r) => r.tanggal));
  const w = wealth();
  const out = rows.filter((r) => monthKey(r.tanggal) !== thisMonth()).map((r) => ({ d: r.tanggal, v: r.bersih }));
  out.push({ d: today(), v: w.bersih });
  return out;
}
PAGES['kekayaan/bersih'] = {
  title: 'Kekayaan bersih', sub: 'Semua yang kamu miliki dikurangi semua utang, dalam satu angka',
  render() {
    const w = wealth(), rows = S.data.nw.filter((r) => r.tanggal).sort(by((r) => r.tanggal));
    const last = [...rows].reverse().find((r) => monthKey(r.tanggal) !== thisMonth());
    const diff = last ? w.bersih - last.bersih : null;
    const parts = [['Kas di dompet', w.kas, '#2f80ed'], ['Tabungan (pos)', w.tab, '#16a37a'], ['Emas', w.emas, '#f2a43a'], ['Investasi & deposito', w.invest, '#6d5efc'], ['Properti & kendaraan', w.fisik, '#64748b'], ['Piutang', w.piutang, '#14b8a6'], ['Lainnya', w.lain, '#d946ef']].filter((p) => p[1] > 0);
    const snapNow = rows.find((r) => monthKey(r.tanggal) === thisMonth());
    return `<div class="grid">${optErr('aset', 'utang', 'nw')}
      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('gem')}Kekayaan bersih</div><div class="val ${w.bersih < 0 ? 'out' : ''}">${rp(w.bersih)}</div><div class="note">${diff == null ? 'simpan potret tiap bulan untuk melihat tren' : `${diff >= 0 ? '▲' : '▼'} ${rps(Math.abs(diff))} sejak ${monthLabel(monthKey(last.tanggal), true)}`}</div></section>
        <section class="card kpi"><div class="lbl">${icon('layers')}Total aset</div><div class="val">${rp(w.aset)}</div><div class="note">kas, tabungan, emas, investasi, piutang</div></section>
        <section class="card kpi"><div class="lbl">${icon('arrowUp')}Total utang</div><div class="val ${w.utang ? 'out' : ''}">${rp(w.utang)}</div><div class="note">${w.aset ? `rasio utang ${Math.round((w.utang / w.aset) * 100)}% dari aset` : '—'}</div></section>
        <section class="card kpi"><div class="lbl">${icon('shield')}Dana darurat</div><div class="val">${(() => { const d = darurat(); return d.avg ? d.months.toFixed(1).replace('.', ',') + ' bln' : '–'; })()}</div><div class="note"><a class="link" href="#/kekayaan/darurat">biaya hidup tertutup →</a></div></section>
      </div>
      ${card('s7', 'Tren kekayaan bersih', `<div class="chart" id="ch-nw"></div><p class="sub">${rows.length ? `${rows.length} potret tersimpan di Notion (Riwayat Kekayaan).` : 'Belum ada potret. Simpan sekarang, lalu ulangi tiap awal bulan untuk melihat perkembangannya.'}</p>`, `<button type="button" class="btn btn-sm btn-pri" data-act="nw-snap">${icon('check')}${snapNow ? 'Perbarui' : 'Simpan'} potret ${monthLabel(thisMonth())}</button>`, 'trend')}
      ${card('s5', 'Komposisi aset', parts.length ? `<div class="donut-wrap"><div class="chart" id="ch-comp"></div><ul class="legend">${parts.map(([l, v, col]) => `<li><i style="background:${col}"></i><span>${esc(l)}</span><b>${rps(v)}</b></li>`).join('')}</ul></div>` : emptyState('pie', 'Belum ada aset', 'Isi saldo awal dompet dan tambahkan aset seperti emas.'), '', 'pie')}
      ${card('s6', 'Rincian', `<ul class="list">
        <li class="row click" data-act="go" data-href="#/finansial/dompet"><span class="av">👛</span><div class="main-t"><div class="t">Kas di ${S.data.dompet.length} dompet</div><div class="s">saldo dihitung dari transaksi</div></div><b class="${w.kas < 0 ? 'out' : ''}">${rp(w.kas)}</b></li>
        <li class="row click" data-act="go" data-href="#/finansial/tabungan"><span class="av">🐷</span><div class="main-t"><div class="t">Pos tabungan</div><div class="s">${S.data.pos.length} tujuan</div></div><b>${rp(w.tab)}</b></li>
        ${S.data.aset.map((a) => `<li class="row click" data-act="edit" data-ds="aset" data-id="${a.id}"><span class="av">${a.jenis === 'Emas' ? '🪙' : a.jenis === 'Properti' ? '🏠' : a.jenis === 'Kendaraan' ? '🛵' : '📈'}</span><div class="main-t"><div class="t">${esc(a.nama)}</div><div class="s">${esc(a.jenis)}${a.gram ? ` · ${String(a.gram).replace('.', ',')} g` : ''}</div></div><b>${rp(asetVal(a))}</b></li>`).join('')}
        <li class="row click" data-act="go" data-href="#/finansial/utang"><span class="av">📥</span><div class="main-t"><div class="t">Piutang</div><div class="s">uang yang akan kembali</div></div><b>${rp(w.piutang)}</b></li>
        <li class="row click" data-act="go" data-href="#/finansial/utang"><span class="av">📤</span><div class="main-t"><div class="t">Utang</div><div class="s">dikurangkan</div></div><b class="out">−${rp(w.utang).replace('−', '')}</b></li></ul>`, `<button type="button" class="btn btn-sm btn-soft" data-act="new" data-ds="aset">${icon('plus')}Aset</button>`, 'list')}
      ${card('s6', 'Kenapa angka ini penting', `<ul class="steps"><li>Saldo rekening naik-turun tiap hari; kekayaan bersih menunjukkan apakah kamu benar-benar makin kaya dari bulan ke bulan.</li><li>Simpan <b>potret</b> sebulan sekali (otomatis tersimpan ke Notion), grafiknya terbentuk sendiri.</li><li>Dompet bertipe “Investasi & Emas” sudah terhitung di kas. Jangan catat aset yang sama dua kali.</li></ul>`, '', 'info')}
    </div>`;
  },
  after() {
    const s = nwSeries(); if (s.length === 1) s.unshift({ d: addDays(today(), -1), v: s[0].v });
    chartArea($('#ch-nw'), s, { h: 190, color: '#16a37a' });
    const w = wealth();
    const parts = [['Kas', w.kas, '#2f80ed'], ['Tabungan', w.tab, '#16a37a'], ['Emas', w.emas, '#f2a43a'], ['Investasi', w.invest, '#6d5efc'], ['Fisik', w.fisik, '#64748b'], ['Piutang', w.piutang, '#14b8a6'], ['Lainnya', w.lain, '#d946ef']].filter((p) => p[1] > 0);
    chartDonut($('#ch-comp'), parts.map(([n, v, c]) => ({ n, v, c })), sum(parts, (p) => p[1]));
  },
};
PAGES['kekayaan/aset'] = {
  title: 'Aset & emas', sub: 'Emas, investasi, deposito, properti, dan kendaraan. Emas dinilai dari gram × harga jual hari ini.',
  render() {
    const gold = S.data.aset.filter((a) => a.jenis === 'Emas'), gp = goldPrice(), ls = LSX.get('lo-emas', null);
    const gram = sum(gold, (a) => a.gram || 0);
    const groups = ['Emas', 'Investasi', 'Deposito', 'Properti', 'Kendaraan', 'Lainnya'].map((j) => [j, S.data.aset.filter((a) => a.jenis === j)]).filter(([, l]) => l.length);
    return `<div class="grid">${optErr('aset')}
      <div class="s12 kpis">
        <section class="card kpi"><div class="lbl">${icon('gem')}Total aset (di luar dompet)</div><div class="val">${rp(sum(S.data.aset, asetVal))}</div><div class="note">${S.data.aset.length} aset</div></section>
        <section class="card kpi"><div class="lbl">${icon('gem')}Emas</div><div class="val">${String(Math.round(gram * 100) / 100).replace('.', ',')} g</div><div class="note">${rps(sum(gold, asetVal))}</div></section>
        <section class="card kpi"><div class="lbl">${icon('zap')}Bisa dicairkan cepat</div><div class="val">${rp(sum(S.data.aset.filter((a) => a.likuid), asetVal))}</div><div class="note">dihitung di dana darurat</div></section>
        <section class="card kpi"><div class="lbl">${icon('scale')}Nisab zakat maal</div><div class="val">${gp ? rps(gp * ZAKAT.gramMaal) : '–'}</div><div class="note">85 g × harga emas</div></section>
      </div>
      ${card('s5', 'Harga emas hari ini', `<p class="sub" style="margin-top:0">Ketik harga <b>buyback</b> (jual kembali) per gram dari Antam, Pegadaian, atau aplikasi emasmu. Nilai semua emas dan nisab zakat ikut diperbarui, dan harganya tersimpan ke Notion.</p>
        <div class="keybox"><div class="money" style="flex:1"><input class="input" id="gold-in" inputmode="numeric" value="${gp ? nf.format(gp) : ''}" placeholder="mis. 1.950.000"></div><button type="button" class="btn btn-pri" data-act="gold-set">Perbarui</button></div>
        <p class="sub">${ls && ls.d ? `Terakhir diperbarui ${fmtDate(ls.d, true)}.` : 'Belum pernah diperbarui di perangkat ini.'}</p>`, '', 'gem')}
      ${card('s7', 'Daftar aset', groups.length ? groups.map(([j, l]) => `<div class="day-h"><span>${esc(j)}</span><span>${rps(sum(l, asetVal))}</span></div><ul class="list">${l.map((a) => `<li class="row click" data-act="edit" data-ds="aset" data-id="${a.id}"><span class="av">${j === 'Emas' ? '🪙' : j === 'Properti' ? '🏠' : j === 'Kendaraan' ? '🛵' : j === 'Deposito' ? '🏦' : '📈'}</span><div class="main-t"><div class="t">${esc(a.nama)}</div><div class="s">${a.gram ? `${String(a.gram).replace('.', ',')} g × ${rps(a.harga_gram || 0)} · ` : ''}${a.likuid ? 'likuid · ' : ''}diubah ${timeAgo(a._e || a.diubah)}</div></div><b>${rp(asetVal(a))}</b></li>`).join('')}</ul>`).join('')
        : emptyState('gem', 'Belum ada aset', 'Tambahkan emas (gram), reksa dana, deposito, atau kendaraan untuk menghitung kekayaan bersih dan zakat.'), `<button type="button" class="btn btn-sm btn-pri" data-act="new" data-ds="aset">${icon('plus')}Aset</button>`, 'list')}
    </div>`;
  },
};
function darurat() {
  const c = calc(), w = wealth();
  const avg = avgMonthly('Pengeluaran');
  const khusus = sum(c.pots.filter((p) => /darurat/i.test(p.nama)), (p) => p.terkumpul);
  const likuidAset = sum(S.data.aset.filter((a) => a.likuid), asetVal);
  const semua = Math.max(0, w.kas) + w.tab + likuidAset;
  const basis = khusus > 0 ? khusus + likuidAset : semua;
  const target = Number(LSX.get('lo-darurat', 6)) || 6;
  return { avg, khusus, likuidAset, semua, basis, target, months: avg ? basis / avg : 0, need: Math.max(0, avg * target - basis), pot: c.pots.find((p) => /darurat/i.test(p.nama)) };
}
PAGES['kekayaan/darurat'] = {
  title: 'Dana darurat', sub: 'Berapa bulan biaya hidupmu tertutup bila penghasilan berhenti tiba-tiba',
  render() {
    const d = darurat(), tab = avgMonthly('Tabungan');
    const eta = d.need && tab > 0 ? Math.ceil(d.need / tab) : null;
    if (!d.avg) return `<div class="grid">${card('s12', 'Dana darurat', emptyState('shield', 'Belum cukup data', 'Catat pengeluaran minimal beberapa minggu agar biaya hidup bulanan bisa dihitung.'), '', 'shield')}</div>`;
    const pct = Math.min(1, d.months / d.target);
    return `<div class="grid">
      <section class="card s5"><div class="card-h"><h3>${icon('shield')}Ketahanan saat ini</h3></div>
        <div style="display:flex;align-items:center;gap:18px">${ring(pct, `${d.months.toFixed(1).replace('.', ',')} bln`, pct >= 1 ? '#16a37a' : pct >= 0.5 ? '#f2a43a' : '#e5484d')}
        <div><div class="big">${rp(d.basis)}</div><p class="sub">${d.khusus > 0 ? 'pos dana darurat + aset likuid' : 'semua kas, tabungan & aset likuid'}<br>biaya hidup ±${rp(d.avg)}/bulan</p></div></div>
        <div class="chips" style="margin-top:14px">${[3, 6, 9, 12].map((m) => `<button type="button" class="chip" data-act="darurat-t" data-v="${m}" aria-pressed="${m === d.target}">Target ${m} bln</button>`).join('')}</div>
        <p class="sub">${d.need ? `Kurang <b>${rp(d.need)}</b> untuk ${d.target} bulan${eta ? `; dengan rata-rata menabung ${rps(tab)}/bln tercapai ±${eta} bulan lagi` : ''}.` : `<b class="in">Target ${d.target} bulan tercapai 🎉</b> Sisa tabungan bisa dialihkan ke tujuan lain atau investasi.`}</p>
        ${!d.pot ? `<button type="button" class="btn btn-soft btn-sm" data-act="new" data-ds="pos" data-preset='${esc(JSON.stringify({ nama: 'Dana darurat', target: Math.round(d.avg * d.target), prioritas: 'Tinggi', status: 'Berjalan' }))}'>${icon('plus')}Buat pos “Dana darurat”</button>` : ''}
      </section>
      ${card('s7', 'Berapa yang ideal?', `<ul class="steps"><li><b>3–6 bulan</b>: lajang dengan penghasilan tetap.</li><li><b>6–9 bulan</b>: sudah menikah.</li><li><b>9–12 bulan</b>: punya tanggungan atau penghasilan tidak tetap (freelance, usaha).</li><li>Simpan di tempat yang aman dan mudah dicairkan: tabungan terpisah, deposito, reksa dana pasar uang, atau emas (tandai “likuid” di Aset).</li><li>Biaya hidup diambil dari rata-rata pengeluaran 3 bulan terakhir yang tercatat.</li></ul>
        <div class="kpis2" style="margin-top:12px">${stat('Pos dana darurat', rps(d.khusus))}${stat('Aset likuid', rps(d.likuidAset))}${stat('Semua uang likuid', rps(d.semua))}</div>`, '', 'info')}
    </div>`;
  },
};
function zakatCalc() {
  const c = calc(), w = wealth(), gp = goldPrice();
  const income = c.cur.masuk;
  const paid = sum(S.data.trx.filter((t) => t.jenis === 'Pengeluaran' && /zakat/i.test(t.nama) && monthKey(t.tanggal) === c.mk), (t) => t.jumlah);
  const harta = Math.max(0, w.kas) + w.tab + w.emas + w.invest + w.piutang - w.utang;
  const nisabMaal = gp ? gp * ZAKAT.gramMaal : null;
  return {
    gp, paid,
    penghasilan: { income, wajib: income >= ZAKAT.nisabBulan, zakat: Math.round(income * ZAKAT.kadar) },
    maal: { harta, nisab: nisabMaal, wajib: nisabMaal != null && harta >= nisabMaal, zakat: Math.round(Math.max(0, harta) * ZAKAT.kadar) },
  };
}
PAGES['kekayaan/zakat'] = {
  title: 'Zakat', sub: `Perkiraan zakat penghasilan & zakat maal (nisab 2026: ${ZAKAT.sumber})`,
  render() {
    const z = zakatCalc(), c = calc();
    const kat = S.data.kategori.find((k) => /zakat|sedekah|infa|donasi|amal|sosial/i.test(k.nama));
    const pay = (nama, v) => `<button type="button" class="btn btn-pri btn-sm" data-act="new" data-ds="trx" data-preset='${esc(JSON.stringify({ jenis: 'Pengeluaran', nama, jumlah: v, kategori: kat ? kat.id : null }))}'>${icon('check')}Catat sudah ditunaikan</button>`;
    return `<div class="grid">
      <section class="card s6"><div class="card-h"><h3>${icon('scale')}Zakat penghasilan · ${monthLabel(c.mk, true)}</h3></div>
        <div class="kpis2">${stat('Penghasilan bulan ini', rps(z.penghasilan.income))}${stat('Nisab per bulan', rps(ZAKAT.nisabBulan))}${stat('Sudah ditunaikan', rps(z.paid), z.paid ? 'in' : '')}</div>
        ${z.penghasilan.wajib ? `<div class="big">${rp(z.penghasilan.zakat)}</div><p class="sub">2,5% × penghasilan bruto bulan ini. Penghasilan sudah mencapai nisab.</p>${z.paid >= z.penghasilan.zakat ? '<p class="sub in"><b>Sudah ditunaikan ✓</b></p>' : pay(`Zakat penghasilan ${monthLabel(c.mk, true)}`, Math.max(0, z.penghasilan.zakat - z.paid))}`
          : `<p class="sub">Penghasilan bulan ini belum mencapai nisab (kurang ${rp(ZAKAT.nisabBulan - z.penghasilan.income)}). Sedekah tetap dianjurkan 🤍</p>`}
        <p class="sub">Nisab setara 85 g emas: ${rp(ZAKAT.nisabTahun)} per tahun atau ${rp(ZAKAT.nisabBulan)} per bulan.</p></section>
      <section class="card s6"><div class="card-h"><h3>${icon('gem')}Zakat maal (harta simpanan)</h3></div>
        <div class="kpis2">${stat('Harta terhitung', rps(z.maal.harta))}${stat('Nisab (85 g emas)', z.maal.nisab ? rps(z.maal.nisab) : 'isi harga emas')}${stat('Harga emas/gram', z.gp ? rps(z.gp) : '–')}</div>
        ${z.maal.nisab == null ? `<p class="sub">Isi harga emas hari ini di <a class="link" href="#/kekayaan/aset">Aset & emas</a> untuk menghitung nisab.</p>`
          : z.maal.wajib ? `<div class="big">${rp(z.maal.zakat)}</div><p class="sub">2,5% × harta, <b>bila sudah dimiliki genap satu tahun hijriah (haul)</b>.</p>${pay('Zakat maal ' + today().slice(0, 4), z.maal.zakat)}`
          : `<p class="sub">Harta belum mencapai nisab (kurang ${rp(z.maal.nisab - z.maal.harta)}).</p>`}
        <p class="sub">Dihitung dari kas, tabungan, emas, investasi, dan piutang, dikurangi utang. Rumah, kendaraan, dan barang pakai tidak dihitung.</p></section>
      ${card('s12', 'Catatan', `<ul class="steps"><li>Angka ini perkiraan untuk membantu, bukan fatwa. Untuk kepastian, konsultasikan ke BAZNAS atau lembaga amil zakat resmi.</li><li>Zakat penghasilan boleh ditunaikan tiap bulan saat menerima penghasilan.</li><li>Transaksi bernama “zakat” bulan ini otomatis dihitung sebagai sudah ditunaikan.</li></ul>`, '', 'info')}
    </div>`;
  },
};

/* ================= Ekspor & cadangan ================= */
const csvCell = (v) => { const s = Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function toCsv(rows, cols) { return '﻿' + [cols.map((c) => csvCell(c[0])).join(';'), ...rows.map((r) => cols.map((c) => csvCell(c[1](r))).join(';'))].join('\r\n'); }
const relName = (ds, id) => (byId(ds, id) || {}).nama || '';
const EXPORTS = {
  trx: ['Transaksi', [['Tanggal', (t) => t.tanggal], ['Jenis', (t) => t.jenis], ['Keterangan', (t) => t.nama], ['Jumlah', (t) => t.jumlah], ['Kategori', (t) => relName('kategori', t.kategori)], ['Dompet', (t) => relName('dompet', t.dompet)], ['Ke dompet', (t) => relName('dompet', t.ke_dompet)], ['Pos tabungan', (t) => relName('pos', t.pos)], ['Proyek', (t) => relName('proyek', t.proyek)], ['Sumber', (t) => t.sumber]]],
  tugas: ['Tugas', [['Nama', (t) => t.nama], ['Status', (t) => t.status], ['Tenggat', (t) => t.tenggat], ['Prioritas', (t) => t.prioritas], ['Area', (t) => t.area], ['Proyek', (t) => relName('proyek', t.proyek)], ['Ulangi', (t) => t.ulangi], ['Fokus (menit)', (t) => t.fokus]]],
  tagihan: ['Langganan & tagihan', [['Nama', (t) => t.nama], ['Jumlah', (t) => t.jumlah], ['Siklus', (t) => t.siklus], ['Jatuh tempo', (t) => t.jatuh_tempo], ['Aktif', (t) => (t.aktif ? 'ya' : 'tidak')], ['Autodebet', (t) => (t.autodebet ? 'ya' : 'tidak')], ['Pemakaian', (t) => t.pakai], ['Uji coba berakhir', (t) => t.trial]]],
  utang: ['Utang & piutang', [['Nama', (t) => t.nama], ['Arah', (t) => t.arah], ['Jumlah', (t) => t.jumlah], ['Terbayar', (t) => t.terbayar], ['Sisa', sisaUtang], ['Keterangan', (t) => t.ket], ['Tanggal', (t) => t.tanggal], ['Jatuh tempo', (t) => t.jatuh_tempo], ['Lunas', (t) => (t.lunas ? 'ya' : 'tidak')]]],
  jurnal: ['Jurnal', [['Tanggal', (t) => t.tanggal], ['Sholat 5 waktu', (t) => t.sholat], ['Dzikir', (t) => t.dzikir], ['Sedekah', (t) => t.sedekah], ['Tilawah', (t) => t.tilawah], ['Olahraga', (t) => t.olahraga], ['Tidur', (t) => t.tidur], ['Energi', (t) => t.energi], ['Suasana', (t) => t.suasana]]],
  aset: ['Aset', [['Nama', (t) => t.nama], ['Jenis', (t) => t.jenis], ['Nilai', asetVal], ['Gram', (t) => t.gram], ['Harga per gram', (t) => t.harga_gram], ['Likuid', (t) => (t.likuid ? 'ya' : 'tidak')]]],
};
PAGES['asisten/ekspor'] = {
  title: 'Ekspor & cadangan', sub: 'Unduh datamu kapan saja: CSV untuk Excel / Google Sheets, JSON untuk cadangan lengkap',
  render() {
    const n = sum(DS, (k) => S.data[k].length);
    return `<div class="grid">
      ${card('s6', 'Unduh per data (CSV)', `<ul class="list">${Object.entries(EXPORTS).map(([k, [l]]) => `<li class="row"><span class="av">📄</span><div class="main-t"><div class="t">${esc(l)}</div><div class="s">${S.data[k].length} baris</div></div><button type="button" class="btn btn-sm btn-soft" data-act="ekspor-csv" data-v="${k}">${icon('download')}CSV</button></li>`).join('')}</ul>
        <p class="sub">Pemisah kolom titik koma (;) agar langsung rapi di Excel berbahasa Indonesia. Di Google Sheets: File › Impor › pemisah “titik koma”.</p>`, '', 'download')}
      ${card('s6', 'Cadangan lengkap (JSON)', `<div class="big">${n} <small>baris dari ${DS.length} database</small></div><p class="sub">Semua data yang sedang dimuat dari Notion dalam satu berkas. Data utama tetap di Notion; ini cadangan tambahan, berguna bila suatu saat pindah aplikasi (seperti pengguna Mint yang kehilangan riwayatnya saat aplikasi itu tutup tahun 2024).</p>
        <button type="button" class="btn btn-pri" data-act="ekspor-json">${icon('download')}Unduh cadangan</button>`, '', 'shield')}
    </div>`;
  },
};

/* ================= Aksi ================= */
async function snapNw() {
  closeCmdk();
  const w = wealth(), mk = thisMonth();
  const ex = S.data.nw.find((r) => monthKey(r.tanggal) === mk);
  const body = { nama: monthLabel(mk, true), tanggal: today(), aset: Math.round(w.aset), utang: Math.round(w.utang), bersih: Math.round(w.bersih) };
  try {
    if (ex) { const j = await api(`/api/nw/${ex.id}`, { method: 'PATCH', body }); upsert('nw', j.row); }
    else await postRow('nw', body);
    toast(`Potret ${monthLabel(mk, true)} tersimpan ke Notion ✓`);
  } catch (e) { toast(e.message, true); }
}
Object.assign(ACT, {
  patungan: () => openPatungan(),
  'nw-snap': () => snapNw(),
  'ekspor-json': () => { closeCmdk(); download(`lifeos-cadangan-${today()}.json`, JSON.stringify({ dibuat: new Date().toISOString(), sumber: 'Life OS (Notion)', data: S.data }, null, 1), 'application/json'); toast('Cadangan diunduh ✓'); },
  'tanya-cmd': (el) => { closeCmdk(); tanyaAsk(el.dataset.text); if (route().r === 'tanya') render(); else location.hash = '#/tanya'; },
  'fokus-task': (el) => { fkStart(el.dataset.id, 25); toast('Fokus 25 menit dimulai'); location.hash = '#/hariini/fokus'; },
});
Object.assign(window.PAGE_ACT, {
  'next-skip': (el) => { (VIEW_STATE.skipNext = VIEW_STATE.skipNext || new Set()).add(el.dataset.id); render(); },
  tpl: async (el) => {
    const t = byId('trx', el.dataset.id); if (!t || el.disabled) return;
    el.disabled = true;
    try {
      const row = await postRow('trx', { jenis: t.jenis, jumlah: t.jumlah, nama: t.nama, kategori: t.kategori, dompet: t.dompet, tanggal: today(), sumber: 'Website' });
      if (!$('#sheet').hidden && $('#sheet-title').textContent === 'Catat cepat') closeSheet();
      const undo = () => delRow('trx', row.id);
      setUndo(`catat ${t.nama}`, undo);
      toast(`${t.nama} ${rp(t.jumlah)} tercatat ✓`, false, { label: 'Urungkan', fn: () => { UNDO = null; undo().then(() => toast('Diurungkan')); } });
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'tanya-go': () => { const i = $('[data-tanya]'); if (i && i.value.trim()) { tanyaAsk(i.value); render(); } },
  'tanya-ex': (el) => { tanyaAsk(el.dataset.v); render(); },
  'tanya-del': (el) => { LSX.set('lo-tanya', tanyaLog().filter((x) => x !== el.dataset.v)); render(); },
  'utang-wa': async (el) => {
    const u = byId('utang', el.dataset.id); if (!u) return;
    const text = waText(u), n = waNumber(u.wa);
    if (n) window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    else { try { await navigator.clipboard.writeText(text); toast('Teks pengingat disalin. Tempel di chat, atau isi nomor WA-nya.'); } catch (e) { toast('Gagal menyalin', true); } }
  },
  'utang-bayar': (el) => { const u = byId('utang', el.dataset.id); if (u) openDebtPay(u); },
  'dp-go': async (el) => {
    const u = byId('utang', el.dataset.id), f = $('#dp-form'); if (!u || !f) return;
    const x = Number(f.elements.jumlah.value.replace(/[^\d]/g, '')) || 0;
    if (!x) { toast('Isi jumlahnya', true); return; }
    const w = f.elements.dompet.value || null, tgl = f.elements.tanggal.value || today(), out = u.arah === 'Utang';
    const prev = { terbayar: u.terbayar || 0, lunas: !!u.lunas };
    const terbayar = (u.terbayar || 0) + x, lunas = terbayar >= u.jumlah;
    el.disabled = true;
    try {
      const j = await api(`/api/utang/${u.id}`, { method: 'PATCH', body: { terbayar, lunas } }); upsert('utang', j.row);
      let trxId = null;
      if (w) trxId = (await postRow('trx', { jenis: 'Transfer', jumlah: x, tanggal: tgl, nama: out ? `Bayar utang ke ${u.nama}` : `Pelunasan dari ${u.nama}`, dompet: out ? w : null, ke_dompet: out ? null : w })).id;
      closeSheet();
      const undo = async () => { await api(`/api/utang/${u.id}`, { method: 'PATCH', body: prev }).then((r) => upsert('utang', r.row)); if (trxId) await delRow('trx', trxId); };
      setUndo('pembayaran', undo);
      toast(lunas ? `${u.nama}: lunas 🎉` : `Tercatat · sisa ${rp(u.jumlah - terbayar)}`, false, { label: 'Urungkan', fn: () => { UNDO = null; undo().then(() => toast('Diurungkan')); } });
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'pt-copy': async () => { const f = $('#pt-form'); const p = ptCalc(f); if (!p.total || !p.rows.length) { toast('Isi total dan peserta dulu', true); return; } try { await navigator.clipboard.writeText(ptText(p)); toast('Rincian disalin. Tempel di grup WhatsApp ✓'); } catch (e) { toast('Gagal menyalin', true); } },
  'pt-go': async (el) => {
    const f = $('#pt-form'); const p = ptCalc(f);
    if (!p.total || !p.rows.length) { toast('Isi total dan minimal satu peserta', true); return; }
    el.disabled = true;
    const made = [];
    try {
      for (let i = 0; i < p.rows.length; i += 3) {
        const part = await Promise.all(p.rows.slice(i, i + 3).map((r) => postRow('utang', { arah: 'Piutang', nama: r.nama, jumlah: r.jumlah, terbayar: 0, ket: `Patungan: ${p.ket}`, tanggal: today() })));
        made.push(...part.map((r) => ['utang', r.id]));
      }
      if (p.dompet) {
        if (p.mine) made.push(['trx', (await postRow('trx', { jenis: 'Pengeluaran', jumlah: p.mine, nama: `${p.ket} (bagian saya)`, dompet: p.dompet, tanggal: today() })).id]);
        const others = sum(p.rows, (r) => r.jumlah);
        if (others) made.push(['trx', (await postRow('trx', { jenis: 'Transfer', jumlah: others, nama: `Talangan patungan: ${p.ket}`, dompet: p.dompet, ke_dompet: null, tanggal: today() })).id]);
      }
      try { await navigator.clipboard.writeText(ptText(p)); } catch (e) { /* abaikan */ }
      closeSheet();
      const undo = () => Promise.all(made.map(([ds, id]) => delRow(ds, id)));
      setUndo('patungan', undo);
      toast(`${p.rows.length} piutang dibuat · rincian disalin untuk grup WA ✓`, false, { label: 'Urungkan', fn: () => { UNDO = null; undo().then(() => toast('Diurungkan')); } });
      if (route().key !== 'finansial/utang') location.hash = '#/finansial/utang';
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'wish-buy': async (el) => {
    const w = byId('wish', el.dataset.id); if (!w) return;
    await quickPatch('wish', w.id, { status: 'Dibeli' }, 'Ditandai dibeli');
    openForm('trx', {}, { jenis: 'Pengeluaran', nama: w.nama, jumlah: w.harga });
  },
  'wish-skip': (el) => { const w = byId('wish', el.dataset.id); if (w) quickPatch('wish', w.id, { status: 'Batal' }, `Batal beli · hemat ${rp(w.harga)} 💚`); },
  'pakai-set': (el) => quickPatch('tagihan', el.dataset.id, { pakai: el.dataset.v }, `Pemakaian: ${el.dataset.v}`),
  'bill-off': (el) => quickPatch('tagihan', el.dataset.id, { aktif: false }, 'Langganan dinonaktifkan'),
  'darurat-t': (el) => { LSX.set('lo-darurat', Number(el.dataset.v)); render(); },
  'gold-set': async () => {
    const p = Number(($('#gold-in') || {}).value.replace(/[^\d]/g, '')) || 0;
    if (!p) { toast('Isi harga per gram', true); return; }
    LSX.set('lo-emas', { p, d: today() });
    const gold = S.data.aset.filter((a) => a.jenis === 'Emas');
    let fail = 0;
    for (const a of gold) {
      try { const j = await api(`/api/aset/${a.id}`, { method: 'PATCH', body: { harga_gram: p, ...(a.gram ? { nilai: Math.round(a.gram * p) } : {}) } }); Object.assign(a, j.row); } catch (e) { fail++; }
    }
    S.ver++; render();
    toast(fail ? `${fail} aset gagal diperbarui` : `Harga emas ${rp(p)}/g diterapkan${gold.length ? ` ke ${gold.length} aset` : ''} ✓`, !!fail);
  },
  'ekspor-csv': (el) => { const [l, cols] = EXPORTS[el.dataset.v]; download(`lifeos-${el.dataset.v}-${today()}.csv`, toCsv(S.data[el.dataset.v], cols), 'text/csv;charset=utf-8'); toast(`${l} diunduh ✓`); },
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && !ev.isComposing && ev.target.matches && ev.target.matches('[data-tanya]') && ev.target.value.trim()) {
    ev.preventDefault(); tanyaAsk(ev.target.value); ev.target.value = ''; ev.target.blur(); render();
  }
});
// Lama tunggu otomatis menyesuaikan harga (aturan 1 / 7 / 30 hari).
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (!el || el.name !== 'harga' || !SHEET || SHEET.ds !== 'wish' || SHEET.row.id) return;
  const f = el.form, v = Number(String(el.value).replace(/[^\d]/g, '')) || 0;
  if (f && f.elements.tunggu && v) f.elements.tunggu.value = v < 100000 ? '1' : v < 1000000 ? '7' : '30';
});
