/* Life OS — gambar angka & grafik. Semua tulisan yang bergantung data dibuat di sini. */
(function () {
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const nf = (n, d = 0) => Number(n || 0).toLocaleString('id-ID', {maximumFractionDigits: d, minimumFractionDigits: 0});
  const rp = (n) => (n < 0 ? '−' : '') + 'Rp' + nf(Math.abs(Math.round(n || 0)));
  const rps = (n) => {
    const a = Math.abs(n || 0), s = n < 0 ? '−' : '';
    if (a >= 1e9) return s + 'Rp' + nf(a / 1e9, a < 1e10 ? 2 : 1) + ' M';
    if (a >= 1e6) return s + 'Rp' + nf(a / 1e6, a < 1e7 ? 2 : 1) + ' jt';
    if (a >= 1e3) return s + 'Rp' + nf(a / 1e3, a < 1e4 ? 1 : 0) + ' rb';
    return s + 'Rp' + nf(a);
  };
  const tgl = (s) => { if (!s) return ''; const [, m, d] = s.split('-').map(Number); return `${d} ${BLN[m - 1]}`; };
  const tglY = (s) => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${d} ${BLN[m - 1]} ${y}`; };
  const PAL = ['var(--lo-accent)', 'var(--lo-teal)', 'var(--lo-amber)', '#f27aa8', '#7fa3ff', 'color-mix(in srgb, var(--color-fg) 22%, transparent)'];
  const STAGE = {'Ide': '#b9b4d6', 'Brief masuk': '#7fa3ff', 'Produksi': '#f4c65a', 'Editing': '#f4a63a', 'Review / ACC': '#9b8cff', 'Terjadwal': '#c49a6c', 'Tayang': '#22c3a6'};
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fail = (el, msg) => { el.replaceChildren(mk('p', 'lo-empty', msg || 'Data gagal dimuat dari Notion.')); };
  const state = (ids) => {
    const s = ids.map((i) => dash.data(i).status);
    if (s.includes('loading')) return 'loading';
    if (s.includes('error')) return 'error';
    return s.every((x) => x === 'ok') ? 'ok' : 'wait';
  };
  const skel = (el, st) => el.classList.toggle('dash-skeleton', st === 'loading');
  window.LO = {rp, rps, nf, tgl, tglY};

  /* tanggal hari ini */
  dash.draw('today', (el) => { el.textContent = new Date().toLocaleDateString('id-ID', {weekday: 'long', day: 'numeric', month: 'short', year: 'numeric'}); });
  dash.draw('today-short', (el) => { el.textContent = new Date().toLocaleDateString('id-ID', {day: 'numeric', month: 'short', year: 'numeric'}); });

  /* nilai tunggal */
  dash.draw('val', (el) => {
    const src = el.dataset.source, field = el.dataset.field, row = Number(el.dataset.row || 0);
    const d = dash.data(src); skel(el, d.status);
    if (d.status !== 'ok' || !Array.isArray(d.data) || !d.data[row]) { el.textContent = '—'; return; }
    const v = d.data[row][field], f = el.dataset.fmt;
    if (v == null) { el.textContent = '–'; return; }
    el.textContent = f === 'rp' ? rp(v) : f === 'rps' ? rps(v) : f === 'dec' ? nf(v, 1) : nf(v);
  });

  /* tren saldo mingguan */
  dash.draw('tren', (el) => {
    const d = dash.data('c_tren'); const st = state(['c_tren']); skel(el, st);
    if (st === 'error') return fail(el);
    if (st !== 'ok' || !d.data || !d.data.length) { el.replaceChildren(); return; }
    const rows = d.data, W = Math.max(260, el.clientWidth), H = 200;
    const ys = rows.map((r) => r.saldo / 1e6);
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (hi === lo) { if (lo === 0) { hi = 1; } else { hi = lo * 1.1; lo = lo * 0.9; } }
    const pad = (hi - lo) * 0.25; const y0 = lo >= 0 ? Math.max(0, lo - pad * 0.4) : lo - pad * 0.4;
    const y = d3.scaleLinear().domain([y0, hi + pad]).nice(4);
    const ticks = y.ticks(4); const fmtT = (v) => nf(v, Math.abs(hi - lo) < 3 ? 1 : 0) + ' jt';
    const ml = Math.max(...ticks.map((t) => fmtT(t).length)) * 6.6 + 12, mr = 18, mt = 26, mb = 26;
    y.range([H - mb, mt]);
    const x = d3.scalePoint().domain(rows.map((r) => r.tanggal)).range([ml + 8, W - mr]);
    const svg = d3.create('svg').attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).style('display', 'block').style('overflow', 'visible')
      .attr('role', 'img').attr('aria-label', 'Total saldo mingguan');
    const defs = svg.append('defs');
    const lg = defs.append('linearGradient').attr('id', 'lo-g-line').attr('x1', 0).attr('x2', 1);
    lg.append('stop').attr('offset', '0%').attr('stop-color', '#9b8cff'); lg.append('stop').attr('offset', '100%').attr('stop-color', '#5fe0c6');
    const ag = defs.append('linearGradient').attr('id', 'lo-g-area').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    ag.append('stop').attr('offset', '0%').attr('stop-color', '#5fe0c6').attr('stop-opacity', 0.32); ag.append('stop').attr('offset', '100%').attr('stop-color', '#5fe0c6').attr('stop-opacity', 0);
    const g = svg.append('g');
    g.selectAll('line.grid').data(ticks).join('line').attr('x1', ml).attr('x2', W - mr).attr('y1', (t) => y(t)).attr('y2', (t) => y(t))
      .attr('stroke', 'rgba(255,255,255,.14)').attr('stroke-dasharray', '3 4');
    g.selectAll('text.yt').data(ticks).join('text').attr('x', ml - 10).attr('y', (t) => y(t) + 4).attr('text-anchor', 'end')
      .attr('fill', 'rgba(255,255,255,.62)').attr('font-size', 12).attr('stroke', 'none').text(fmtT);
    const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - ml) / 64)));
    const lastX = x(rows[rows.length - 1].tanggal);
    const xLabels = rows.filter((r, i) => i === rows.length - 1 || (i % every === 0 && lastX - x(r.tanggal) >= 52));
    g.selectAll('text.xt').data(xLabels).join('text')
      .attr('x', (r) => x(r.tanggal)).attr('y', H - 4).attr('text-anchor', 'middle').attr('fill', 'rgba(255,255,255,.72)').attr('font-size', 12).attr('stroke', 'none').text((r) => tgl(r.tanggal));
    const line = d3.line().x((r) => x(r.tanggal)).y((r) => y(r.saldo / 1e6)).curve(d3.curveLinear);
    const area = d3.area().x((r) => x(r.tanggal)).y0(H - mb).y1((r) => y(r.saldo / 1e6)).curve(d3.curveLinear);
    g.append('path').datum(rows).attr('d', area).attr('fill', 'url(#lo-g-area)').attr('stroke', 'none');
    g.append('path').datum(rows).attr('d', line).attr('stroke', 'url(#lo-g-line)').attr('stroke-width', 3).attr('fill', 'none');
    const last = rows.length - 1;
    g.selectAll('circle.pt').data(rows).join('circle').attr('cx', (r) => x(r.tanggal)).attr('cy', (r) => y(r.saldo / 1e6))
      .attr('r', (r, i) => (i === last ? 7 : 5)).attr('fill', (r, i) => (i === last ? '#5fe0c6' : '#241d5c')).attr('stroke', (r, i) => (i === last ? '#e6fff9' : '#fff')).attr('stroke-width', 2.5);
    if (W / rows.length > 52) {
      g.selectAll('text.pl').data(rows).join('text').attr('x', (r) => x(r.tanggal)).attr('y', (r) => y(r.saldo / 1e6) - 13).attr('text-anchor', 'middle')
        .attr('fill', (r, i) => (i === last ? '#7ff0d8' : '#fff')).attr('font-size', 12.5).attr('font-weight', 700).attr('stroke', 'none').text((r) => nf(r.saldo / 1e6, 2));
    }
    const tip = mk('div', 'lo-tip');
    svg.append('rect').attr('x', ml).attr('y', 0).attr('width', W - ml).attr('height', H).attr('fill', 'transparent').attr('stroke', 'none')
      .on('pointermove', (ev) => {
        const [mx] = d3.pointer(ev); let bi = 0, bd = Infinity;
        rows.forEach((r, i) => { const dd = Math.abs(x(r.tanggal) - mx); if (dd < bd) { bd = dd; bi = i; } });
        const r = rows[bi]; tip.replaceChildren(mk('b', null, rp(r.saldo)), mk('span', null, 'Akhir minggu ' + tglY(r.tanggal)));
        tip.style.left = x(r.tanggal) + 'px'; tip.style.top = y(r.saldo / 1e6) + 'px'; tip.style.opacity = 1;
      })
      .on('pointerleave', () => { tip.style.opacity = 0; });
    el.replaceChildren(svg.node(), tip);
  });

  /* donat pengeluaran */
  dash.draw('donut', (el) => {
    const st = state(['c_kategori', 'c_anggaran']); skel(el, st);
    if (st === 'error') return fail(el);
    if (st !== 'ok') { el.replaceChildren(); return; }
    const kat = dash.data('c_kategori').data || [], ag = (dash.data('c_anggaran').data || [])[0] || {};
    const used = kat.filter((k) => k.terpakai > 0);
    const top = used.slice(0, 5); const rest = used.slice(5).reduce((a, k) => a + k.terpakai, 0);
    const parts = top.map((k) => ({nama: k.nama, v: k.terpakai, porsi: k.porsi}));
    if (rest) parts.push({nama: 'Lainnya', v: rest, porsi: null});
    const S = Math.max(140, Math.min(el.clientWidth || 180, 200)), R = S / 2, ir = R * 0.74;
    const svg = d3.create('svg').attr('width', S).attr('height', S).attr('viewBox', `${-R} ${-R} ${S} ${S}`).style('display', 'block').style('margin', '0 auto')
      .attr('role', 'img').attr('aria-label', 'Porsi pengeluaran per kategori');
    const arc = d3.arc().innerRadius(ir).outerRadius(R).cornerRadius(6);
    const tip = mk('div', 'lo-tip');
    if (!parts.length) {
      svg.append('path').attr('d', d3.arc().innerRadius(ir).outerRadius(R)({startAngle: 0, endAngle: Math.PI * 2})).attr('fill', 'color-mix(in srgb, var(--lo-accent) 12%, transparent)').attr('stroke', 'none');
    } else {
      const pie = d3.pie().value((p) => p.v).sort(null).padAngle(parts.length > 1 ? 0.035 : 0);
      svg.selectAll('path').data(pie(parts)).join('path').attr('d', arc).attr('stroke', 'none')
        .style('fill', (a, i) => (parts[i].nama === 'Lainnya' ? PAL[5] : PAL[i % 5]))
        .on('pointermove', (ev, a) => {
          const [mx, my] = d3.pointer(ev, el); const p = a.data;
          tip.replaceChildren(mk('b', null, p.nama), mk('span', null, rp(p.v) + (p.porsi != null ? ' · ' + nf(p.porsi, 1) + '%' : '')));
          tip.style.left = mx + 'px'; tip.style.top = my + 'px'; tip.style.opacity = 1;
        })
        .on('pointerleave', () => { tip.style.opacity = 0; });
    }
    const c = mk('div', 'lo-donut-center');
    if (ag.persen != null) c.append(mk('b', null, nf(ag.persen) + '%'), mk('span', null, 'batas terpakai'));
    else c.append(mk('b', null, nf(ag.n_aktif || 0)), mk('span', null, 'kategori terpakai'));
    el.replaceChildren(svg.node(), c, tip);
  });

  dash.draw('legend', (el) => {
    const d = dash.data('c_kategori');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const used = (d.data || []).filter((k) => k.terpakai > 0).slice(0, 3);
    el.replaceChildren(...used.map((k, i) => {
      const li = mk('li');
      const nm = mk('div', 'lo-lg-name'); const sw = mk('i', 'lo-sw'); sw.style.background = PAL[i % 5];
      nm.append(sw, mk('span', null, k.nama));
      li.append(nm, mk('div', 'lo-lg-val', rps(k.terpakai)), mk('div', 'lo-lg-pct', nf(k.porsi, 1) + '%'));
      return li;
    }));
  });

  /* arus kas bulanan */
  dash.draw('bulanan', (el) => {
    const d = dash.data('c_bulanan'); const st = state(['c_bulanan']); skel(el, st);
    if (st === 'error') return fail(el);
    if (st !== 'ok') { el.replaceChildren(); return; }
    const rows = d.data || []; const max = Math.max(1, ...rows.map((r) => Math.max(r.masuk, r.keluar)));
    el.replaceChildren(...rows.map((r, i) => {
      const row = mk('div', 'lo-bar-row');
      const tr = mk('div', 'lo-bar-track');
      const b1 = mk('div', 'lo-bar-bg'); const f1 = mk('div', 'lo-bar-fill' + (i === 0 ? ' lo-now' : '')); f1.style.width = (r.masuk / max * 100) + '%'; b1.append(f1);
      const b2 = mk('div', 'lo-bar-bg lo-thin'); const f2 = mk('div', 'lo-bar-fill lo-out'); f2.style.width = (r.keluar / max * 100) + '%'; b2.append(f2);
      tr.append(b1, b2);
      const v = mk('div', 'lo-bar-val');
      v.append(mk('span', null, rps(r.masuk)), mk('small', null, '−' + rps(r.keluar).replace('−', '')));
      row.append(mk('span', 'lo-bar-lbl', r.bulan), tr, v);
      return row;
    }));
  });

  dash.draw('delta', (el) => {
    const d = dash.data('c_ringkas'); skel(el, d.status);
    el.classList.remove('lo-neg', 'lo-zero');
    if (d.status !== 'ok' || !d.data || !d.data[0]) { el.textContent = '—'; return; }
    const v = d.data[0].selisih_masuk;
    if (!v) { el.classList.add('lo-zero'); el.textContent = 'Rp0'; return; }
    if (v < 0) el.classList.add('lo-neg');
    el.textContent = (v > 0 ? '+' : '') + rps(v);
  });

  /* kotak kebiasaan */
  dash.draw('habit', (el) => {
    const d = dash.data('c_kebiasaan'); const st = state(['c_kebiasaan']);
    if (st === 'error') return fail(el);
    if (st !== 'ok') { el.replaceChildren(); return; }
    const today = new Date().getDate();
    el.replaceChildren(...(d.data || []).map((h) => {
      const i = mk('i');
      if (h.lewat !== 'ya') i.classList.add('lo-future');
      else if (h.skor != null) i.style.background = `color-mix(in srgb, var(--lo-accent) ${Math.round(18 + (h.skor / 6) * 82)}%, transparent)`;
      if (h.hari === today) i.classList.add('lo-today');
      const label = `${h.hari}: ${h.skor == null ? 'belum diisi' : 'skor ' + h.skor + ' dari 6'}`;
      i.setAttribute('aria-label', label); i.title = label;
      return i;
    }));
  });

  /* ikon proyek */
  dash.draw('proj-icons', (el) => {
    const d = dash.data('c_proyek_list');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const ns = 'http://www.w3.org/2000/svg';
    el.replaceChildren(...(d.data || []).slice(0, 12).map((p) => {
      const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24');
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6l2 2.2h7.4A2.5 2.5 0 0 1 21 9.7v7.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z');
      path.style.fill = p.status === 'Berjalan' ? 'var(--lo-accent)' : p.status === 'Selesai' ? 'var(--lo-teal)' : 'color-mix(in srgb, var(--color-fg) 14%, transparent)';
      s.append(path); return s;
    }));
  });

  /* fokus hari ini */
  dash.draw('fokus', (el) => {
    const d = dash.data('c_fokus'); const st = state(['c_fokus']);
    if (st === 'error') return fail(el);
    if (st !== 'ok') { el.replaceChildren(); return; }
    const t0 = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${t0.getFullYear()}-${p(t0.getMonth() + 1)}-${p(t0.getDate())}`;
    el.replaceChildren(...(d.data || []).slice(0, 6).map((t) => {
      const li = mk('li');
      const main = mk('div', 'lo-li-main');
      const meta = t.terlambat === 'ya' ? `Terlambat · ${tgl(t.tenggat)}` : t.tenggat === today ? 'Hari ini' : t.tenggat ? `Tenggat ${tgl(t.tenggat)}` : t.status;
      main.append(mk('span', 'lo-li-name', t.nama), mk('span', 'lo-li-meta' + (t.terlambat === 'ya' ? ' lo-late' : ''), [t.area, meta].filter(Boolean).join(' · ')));
      li.append(mk('span', 'lo-check' + (t.status === 'Dikerjakan' ? ' lo-going' : '')), main, mk('span', 'lo-tag lo-tag-' + (t.prioritas || ''), t.prioritas || '—'));
      return li;
    }));
  });

  /* tabungan */
  dash.draw('tabungan', (el) => {
    const d = dash.data('c_tabungan'); const st = state(['c_tabungan']);
    if (st === 'error') return fail(el);
    if (st !== 'ok') { el.replaceChildren(); return; }
    const goals = (d.data || []).slice(0, 5);
    if (!goals.length) { el.replaceChildren(mk('p', 'lo-empty', 'Belum ada pos tabungan aktif.')); return; }
    el.replaceChildren(...goals.map((g) => {
      const box = mk('div', 'lo-goal');
      const top = mk('div', 'lo-goal-top');
      top.append(mk('span', 'lo-goal-name', g.nama), mk('span', 'lo-goal-pct', g.persen == null ? 'atur target' : nf(g.persen) + '%'));
      const sub = mk('div', 'lo-goal-sub');
      sub.append(mk('span', null, rps(g.terkumpul)));
      if (g.target) sub.append(document.createTextNode(' dari '), mk('span', null, rps(g.target)));
      if (g.tenggat) sub.append(document.createTextNode(' · ' + tglY(g.tenggat)));
      const bg = mk('div', 'lo-bar-bg'); const f = mk('div', 'lo-bar-fill'); f.style.width = (g.persen || 0) + '%'; bg.append(f);
      box.append(top, sub, bg); return box;
    }));
  });

  /* tagihan */
  dash.draw('tagihan', (el) => {
    const d = dash.data('c_tagihan'); const st = state(['c_tagihan']);
    if (st === 'error') return fail(el);
    if (st !== 'ok') { el.replaceChildren(); return; }
    el.replaceChildren(...(d.data || []).slice(0, 4).map((b) => {
      const li = mk('li'); const main = mk('div', 'lo-li-main');
      main.append(mk('span', 'lo-li-name', b.nama), mk('span', 'lo-li-meta', b.jumlah == null ? 'jumlah belum diisi' : rp(b.jumlah)));
      const s = b.sisa_hari;
      li.append(main, mk('span', 'lo-due' + (s < 0 ? ' lo-over' : s <= 3 ? ' lo-soon' : ''), s < 0 ? `lewat ${-s} hr` : s === 0 ? 'hari ini' : s <= 3 ? `${s} hari lagi` : tgl(b.jatuh_tempo)));
      return li;
    }));
  });

  /* pipeline konten */
  dash.draw('konten-stack', (el) => {
    const d = dash.data('c_konten');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const rows = d.data || []; const tot = rows.reduce((a, r) => a + r.jumlah, 0);
    el.replaceChildren(...rows.filter((r) => r.jumlah > 0).map((r) => { const i = mk('i'); i.style.width = (r.jumlah / tot * 100) + '%'; i.style.background = STAGE[r.status] || '#aaa'; i.title = `${r.status}: ${r.jumlah}`; return i; }));
  });
  dash.draw('konten-list', (el) => {
    const d = dash.data('c_konten'); const st = state(['c_konten']);
    if (st === 'error') return fail(el);
    if (st !== 'ok') { el.replaceChildren(); return; }
    el.replaceChildren(...(d.data || []).map((r) => {
      const li = mk('li'); const lab = mk('span'); const sw = mk('i', 'lo-sw'); sw.style.background = STAGE[r.status] || '#aaa';
      lab.append(sw, document.createTextNode(r.status));
      li.append(lab, mk('b', null, nf(r.jumlah))); return li;
    }));
  });

  /* tabel proyek */
  dash.draw('proyek-rows', (el) => {
    const d = dash.data('c_proyek_list'); const st = state(['c_proyek_list']);
    if (st !== 'ok') { el.replaceChildren(); return; }
    const rows = (d.data || []).filter((p) => p.status !== 'Selesai').slice(0, 8);
    if (!rows.length) { const tr = mk('tr'); const td = mk('td', 'lo-td-empty', 'Belum ada proyek aktif.'); td.colSpan = 3; tr.append(td); el.replaceChildren(tr); return; }
    el.replaceChildren(...rows.map((p) => {
      const tr = mk('tr');
      const td3 = mk('td'); const pr = mk('div', 'lo-prog'); const bg = mk('div', 'lo-bar-bg'); const f = mk('div', 'lo-bar-fill'); f.style.width = (p.progres || 0) + '%'; bg.append(f);
      pr.append(bg, mk('span', null, p.progres == null ? '–' : nf(p.progres) + '%')); td3.append(pr);
      const td2 = mk('td'); td2.append(mk('span', 'lo-st lo-st-' + (p.status || '').replace(/[^A-Za-z]/g, ''), p.status || '—'));
      tr.append(mk('td', null, p.nama), td2, td3); return tr;
    }));
  });

  /* pesan kosong */
  dash.onData(() => {
    const show = (id, on) => { const e = document.getElementById(id); if (e) e.hidden = !on; };
    const k = dash.data('c_kategori'); show('empty-pengeluaran', k.status === 'ok' && !(k.data || []).some((x) => x.terpakai > 0));
    const f = dash.data('c_fokus'); show('empty-fokus', f.status === 'ok' && !(f.data || []).length);
    const t = dash.data('c_tagihan'); show('empty-tagihan', t.status === 'ok' && !(t.data || []).length);
  });
})();
