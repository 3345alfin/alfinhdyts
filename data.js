/* Life OS — perhitungan. Data mentah datang dari /api/data (dibaca server dari Notion). */

dash.calc('c_ringkas', {
  title: 'Ringkasan uang',
  inputs: ['dompet', 'trx'],
  fn: (dompet, trx) => {
    const d = new Date(); const p = (n) => String(n).padStart(2, '0');
    const ini = `${d.getFullYear()}-${p(d.getMonth() + 1)}`;
    const dl = new Date(d.getFullYear(), d.getMonth() - 1, 1); const lalu = `${dl.getFullYear()}-${p(dl.getMonth() + 1)}`;
    const net = (t) => (t.jenis === 'Pemasukan' ? t.jumlah : (t.jenis === 'Pengeluaran' || t.jenis === 'Tabungan') ? -t.jumlah : 0);
    const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
    const bln = (t, k) => (t.tanggal || '').slice(0, 7) === k;
    const masuk = sum(trx.filter((t) => t.jenis === 'Pemasukan' && bln(t, ini)), (t) => t.jumlah);
    const masukLalu = sum(trx.filter((t) => t.jenis === 'Pemasukan' && bln(t, lalu)), (t) => t.jumlah);
    const keluar = sum(trx.filter((t) => t.jenis === 'Pengeluaran' && bln(t, ini)), (t) => t.jumlah);
    const keluarLalu = sum(trx.filter((t) => t.jenis === 'Pengeluaran' && bln(t, lalu)), (t) => t.jumlah);
    return [{
      total_saldo: sum(dompet, (x) => x.saldo_awal) + sum(trx, net),
      n_dompet: dompet.length,
      n_trx_bulan: trx.filter((t) => bln(t, ini)).length,
      masuk_bulan: masuk, masuk_lalu: masukLalu, selisih_masuk: masuk - masukLalu,
      keluar_bulan: keluar, keluar_lalu: keluarLalu, selisih_keluar: keluar - keluarLalu,
      ditabung_bulan: sum(trx.filter((t) => t.jenis === 'Tabungan' && bln(t, ini)), (t) => t.jumlah),
      net_bulan: masuk - keluar
    }];
  }
});

dash.calc('c_tren', {
  title: 'Tren total saldo mingguan',
  inputs: ['dompet', 'trx'],
  fn: (dompet, trx) => {
    const p = (n) => String(n).padStart(2, '0');
    const fmt = (x) => `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
    const now = new Date(); const today = fmt(now);
    const net = (t) => (t.jenis === 'Pemasukan' ? t.jumlah : (t.jenis === 'Pengeluaran' || t.jenis === 'Tabungan') ? -t.jumlah : 0);
    const awal = dompet.reduce((a, x) => a + x.saldo_awal, 0);
    const out = [];
    for (let k = 7; k >= 0; k--) {
      const e = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * k); const key = fmt(e);
      const saldo = awal + trx.filter((t) => (t.tanggal || today) <= key).reduce((a, t) => a + net(t), 0);
      out.push({tanggal: key, saldo});
    }
    return out;
  }
});

dash.calc('c_bulanan', {
  title: 'Uang masuk & keluar per bulan',
  inputs: ['trx'],
  fn: (trx) => {
    const nama = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const p = (n) => String(n).padStart(2, '0'); const d = new Date(); const out = [];
    for (let k = 0; k < 3; k++) {
      const m = new Date(d.getFullYear(), d.getMonth() - k, 1); const key = `${m.getFullYear()}-${p(m.getMonth() + 1)}`;
      const of = (j) => trx.filter((t) => t.jenis === j && (t.tanggal || '').slice(0, 7) === key).reduce((a, t) => a + t.jumlah, 0);
      out.push({bulan: nama[m.getMonth()], kunci: key, masuk: of('Pemasukan'), keluar: of('Pengeluaran')});
    }
    return out;
  }
});

dash.calc('c_kategori', {
  title: 'Pengeluaran bulan ini per kategori',
  inputs: ['kategori', 'trx'],
  fn: (kategori, trx) => {
    const d = new Date(); const ini = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const keluar = trx.filter((t) => t.jenis === 'Pengeluaran' && (t.tanggal || '').slice(0, 7) === ini);
    const total = keluar.reduce((a, t) => a + t.jumlah, 0);
    const rows = kategori.filter((k) => k.tipe === 'Pengeluaran').map((k) => {
      const terpakai = keluar.filter((t) => t.kategori === k.id).reduce((a, t) => a + t.jumlah, 0);
      return {nama: k.nama, terpakai, batas: k.batas, persen_batas: k.batas ? Math.round((terpakai / k.batas) * 100) : null, porsi: total ? Math.round((terpakai / total) * 1000) / 10 : 0};
    });
    const tanpa = keluar.filter((t) => !t.kategori).reduce((a, t) => a + t.jumlah, 0);
    if (tanpa) rows.push({nama: 'Tanpa kategori', terpakai: tanpa, batas: null, persen_batas: null, porsi: total ? Math.round((tanpa / total) * 1000) / 10 : 0});
    return rows.sort((a, b) => b.terpakai - a.terpakai || (b.batas || 0) - (a.batas || 0) || a.nama.localeCompare(b.nama));
  }
});

dash.calc('c_anggaran', {
  title: 'Total anggaran bulan ini',
  inputs: ['c_kategori'],
  fn: (kat) => {
    const batas = kat.reduce((a, k) => a + (k.batas || 0), 0);
    const terpakai = kat.reduce((a, k) => a + k.terpakai, 0);
    return [{total_batas: batas, total_terpakai: terpakai, persen: batas ? Math.round((terpakai / batas) * 100) : null, n_aktif: kat.filter((k) => k.terpakai > 0).length, n_lewat: kat.filter((k) => k.batas && k.terpakai > k.batas).length}];
  }
});

dash.calc('c_tabungan', {
  title: 'Progres pos tabungan',
  inputs: ['pos', 'trx'],
  fn: (pos, trx) => pos.map((x) => {
    const terkumpul = trx.filter((t) => t.jenis === 'Tabungan' && t.pos === x.id).reduce((a, t) => a + t.jumlah, 0);
    return {nama: x.nama, target: x.target, terkumpul, persen: x.target ? Math.min(100, Math.round((terkumpul / x.target) * 100)) : null, tenggat: x.tenggat, status: x.status};
  }).filter((x) => x.status !== 'Tercapai').sort((a, b) => (b.target || 0) - (a.target || 0))
});

dash.calc('c_fokus', {
  title: 'Fokus hari ini',
  inputs: ['tugas'],
  fn: (tugas) => {
    const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    const rank = {Tinggi: 0, Sedang: 1, Rendah: 2};
    return tugas.filter((t) => t.status !== 'Selesai' && ((t.tenggat && t.tenggat <= today) || t.status === 'Dikerjakan' || t.prioritas === 'Tinggi'))
      .map((t) => ({nama: t.nama, status: t.status, prioritas: t.prioritas, area: t.area, tenggat: t.tenggat, terlambat: t.tenggat && t.tenggat < today ? 'ya' : 'tidak'}))
      .sort((a, b) => (a.terlambat === 'ya' ? 0 : 1) - (b.terlambat === 'ya' ? 0 : 1) || (a.tenggat || '9999').localeCompare(b.tenggat || '9999') || (rank[a.prioritas] ?? 3) - (rank[b.prioritas] ?? 3));
  }
});

dash.calc('c_proyek', {
  title: 'Ringkasan proyek & tugas',
  inputs: ['proyek', 'tugas'],
  fn: (proyek, tugas) => {
    const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    const c = (s) => proyek.filter((x) => x.status === s).length;
    const aktif = tugas.filter((t) => t.status !== 'Selesai');
    return [{berjalan: c('Berjalan'), rencana: c('Rencana'), tertahan: c('Tertahan'), selesai: c('Selesai'), total: proyek.length,
      tugas_aktif: aktif.length, tugas_terlambat: aktif.filter((t) => t.tenggat && t.tenggat < today).length,
      tugas_selesai: tugas.length - aktif.length}];
  }
});

dash.calc('c_proyek_list', {
  title: 'Daftar proyek dan progres tugas',
  inputs: ['proyek', 'tugas'],
  fn: (proyek, tugas) => {
    const order = {Berjalan: 0, Tertahan: 1, Rencana: 2, Selesai: 3};
    return proyek.map((x) => {
      const t = tugas.filter((y) => y.proyek === x.id); const s = t.filter((y) => y.status === 'Selesai').length;
      return {nama: x.nama, status: x.status, area: x.area, tugas: t.length, progres: t.length ? Math.round((s / t.length) * 100) : null};
    }).sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || a.nama.localeCompare(b.nama));
  }
});

dash.calc('c_kebiasaan', {
  title: 'Skor kebiasaan per hari bulan ini',
  inputs: ['jurnal'],
  fn: (jurnal) => {
    const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const ym = `${d.getFullYear()}-${p(d.getMonth() + 1)}`;
    const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const out = [];
    for (let i = 1; i <= n; i++) {
      const key = `${ym}-${p(i)}`; const j = jurnal.find((x) => x.tanggal === key);
      const skor = j ? (j.sholat ? 1 : 0) + (j.dzikir ? 1 : 0) + (j.sedekah ? 1 : 0) + ((j.tilawah || 0) > 0 ? 1 : 0) + ((j.olahraga || 0) >= 15 ? 1 : 0) + ((j.tidur || 0) >= 7 ? 1 : 0) : null;
      out.push({hari: i, tanggal: key, skor, lewat: i <= d.getDate() ? 'ya' : 'tidak'});
    }
    return out;
  }
});

dash.calc('c_kebiasaan_ringkas', {
  title: 'Ringkasan kebiasaan bulan ini',
  inputs: ['jurnal', 'c_kebiasaan'],
  fn: (jurnal, hari) => {
    const d = new Date(); const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bln = jurnal.filter((x) => (x.tanggal || '').slice(0, 7) === ym);
    const isi = hari.filter((h) => h.skor != null); const tidur = bln.filter((x) => x.tidur != null);
    return [{rata_skor: isi.length ? Math.round((isi.reduce((a, h) => a + h.skor, 0) / isi.length) * 10) / 10 : null,
      hari_tercatat: isi.length, hari_berjalan: d.getDate(),
      tilawah: bln.reduce((a, x) => a + (x.tilawah || 0), 0), olahraga: bln.reduce((a, x) => a + (x.olahraga || 0), 0),
      tidur_rata: tidur.length ? Math.round((tidur.reduce((a, x) => a + x.tidur, 0) / tidur.length) * 10) / 10 : null,
      sholat_hari: bln.filter((x) => x.sholat).length}];
  }
});

dash.calc('c_tagihan', {
  title: 'Tagihan terdekat',
  inputs: ['tagihan'],
  fn: (tagihan) => {
    const d = new Date(); const t0 = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    return tagihan.filter((x) => x.aktif && x.jatuh_tempo).map((x) => {
      const [y, m, dd] = x.jatuh_tempo.split('-').map(Number);
      return {nama: x.nama, jumlah: x.jumlah, jatuh_tempo: x.jatuh_tempo, sisa_hari: Math.round((Date.UTC(y, m - 1, dd) - t0) / 86400000)};
    }).sort((a, b) => a.sisa_hari - b.sisa_hari);
  }
});

dash.calc('c_tagihan_ringkas', {
  title: 'Biaya rutin per bulan',
  inputs: ['tagihan'],
  fn: (tagihan) => {
    const a = tagihan.filter((x) => x.aktif);
    const per = a.reduce((s, x) => s + (x.jumlah || 0) * (x.siklus === 'Bulanan' ? 1 : x.siklus === 'Tahunan' ? 1 / 12 : x.siklus === 'Mingguan' ? 4 : 0), 0);
    return [{n_aktif: a.length, per_bulan: Math.round(per), tanpa_tanggal: a.filter((x) => !x.jatuh_tempo).length}];
  }
});

dash.calc('c_konten', {
  title: 'Konten per tahap',
  inputs: ['konten'],
  fn: (konten) => ['Ide', 'Brief masuk', 'Produksi', 'Editing', 'Review / ACC', 'Terjadwal', 'Tayang'].map((s) => ({status: s, jumlah: konten.filter((k) => k.status === s).length}))
});

dash.calc('c_konten_ringkas', {
  title: 'Ringkasan konten',
  inputs: ['konten'],
  fn: (konten) => {
    const d = new Date(); const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return [{belum_tayang: konten.filter((k) => k.status !== 'Tayang').length, tayang_bulan: konten.filter((k) => k.status === 'Tayang' && (k.tayang || '').slice(0, 7) === ym).length, total: konten.length}];
  }
});
