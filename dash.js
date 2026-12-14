/* Life OS — pengatur data kecil: ambil data dari /api/data, hitung, lalu gambar. */
(function () {
  const calcs = [];
  const draws = {};
  const listeners = [];
  const store = {};
  const datasetIds = new Set();
  let fetchedAt = null;

  function setLoading() {
    datasetIds.forEach((id) => { store[id] = { status: 'loading', data: [] }; });
    runCalcs();
  }

  function runCalcs() {
    for (const c of calcs) {
      const ins = c.inputs.map((i) => store[i] || { status: 'missing', data: [] });
      if (ins.some((x) => x.status === 'error' || x.status === 'missing')) { store[c.id] = { status: 'error', data: null }; continue; }
      if (ins.some((x) => x.status !== 'ok')) { store[c.id] = { status: 'loading', data: null }; continue; }
      try { store[c.id] = { status: 'ok', data: c.fn(...ins.map((x) => x.data)) }; }
      catch (e) { console.error('Perhitungan gagal:', c.id, e); store[c.id] = { status: 'error', data: null, message: String(e) }; }
    }
  }

  function render() {
    document.querySelectorAll('[data-draw]').forEach((el) => {
      const f = draws[el.dataset.draw];
      if (!f) return;
      try { f(el); } catch (e) { console.error('Gambar gagal:', el.dataset.draw, e); }
    });
    listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  }

  function syncText(text, bad) {
    const t = document.getElementById('lo-sync-text');
    const dot = document.getElementById('lo-sync-dot');
    if (t) t.textContent = text;
    if (dot) dot.classList.toggle('lo-dot-bad', !!bad);
  }

  function showAlert(lines) {
    const box = document.getElementById('lo-alert');
    if (!box) return;
    if (!lines.length) { box.hidden = true; box.replaceChildren(); return; }
    const head = document.createElement('b');
    head.textContent = 'Sebagian data gagal dimuat dari Notion';
    const ul = document.createElement('ul');
    lines.forEach((l) => { const li = document.createElement('li'); li.textContent = l; ul.append(li); });
    box.replaceChildren(head, ul);
    box.hidden = false;
  }

  const NAMA = { trx: 'Transaksi', dompet: 'Dompet', kategori: 'Kategori & anggaran', pos: 'Pos tabungan', tugas: 'Tugas', proyek: 'Proyek', konten: 'Konten media', jurnal: 'Jurnal harian', tagihan: 'Tagihan & langganan' };

  async function load(fresh) {
    const btn = document.getElementById('lo-refresh');
    if (btn) btn.disabled = true;
    syncText('Memuat dari Notion…');
    try {
      const res = await fetch('/api/data' + (fresh ? '?fresh=1' : ''), { credentials: 'same-origin', cache: 'no-store' });
      if (res.status === 401) { location.href = '/login'; return; }
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.error || ('Server menjawab ' + res.status));
      const errors = [];
      datasetIds.forEach((id) => {
        const d = body.datasets && body.datasets[id];
        if (!d) { store[id] = { status: 'error', data: [], message: 'tidak ada jawaban' }; errors.push(`${NAMA[id] || id}: tidak ada jawaban`); return; }
        if (d.error) { store[id] = { status: 'error', data: [], message: d.error }; errors.push(`${NAMA[id] || id}: ${d.error}`); return; }
        store[id] = { status: 'ok', data: d.rows || [], truncated: !!d.truncated };
      });
      fetchedAt = new Date(body.fetchedAt || Date.now());
      runCalcs();
      render();
      showAlert(errors);
      syncText('Langsung dari Notion · diperbarui ' + fetchedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }), errors.length > 0);
    } catch (e) {
      datasetIds.forEach((id) => { store[id] = { status: 'error', data: [], message: String(e.message || e) }; });
      runCalcs();
      render();
      showAlert([String(e.message || e)]);
      syncText('Gagal memuat data', true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(render, 150); });

  window.dash = {
    loader() {},
    calc(id, spec) {
      calcs.push({ id, inputs: spec.inputs, fn: spec.fn });
      spec.inputs.forEach((i) => { if (!calcs.some((c) => c.id === i)) datasetIds.add(i); });
      datasetIds.delete(id);
    },
    draw(name, fn) { draws[name] = fn; },
    data(id) { return store[id] || { status: 'missing', data: [] }; },
    onData(fn) { listeners.push(fn); },
    refresh() { return load(true); },
    start() {
      setLoading();
      render();
      const btn = document.getElementById('lo-refresh');
      if (btn) btn.addEventListener('click', () => load(true));
      load(false);
    },
  };
})();
