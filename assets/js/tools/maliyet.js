/* Araç 6: Malzeme & Maliyet — lazer işinden plaka ve kesim süresini alır, toplam maliyeti hesaplar */
(function () {
  const STORE = 'ea.maliyet.v1';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };
  const tl = v => (isFinite(v) ? v : 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 });
  const f1 = v => (Math.round(v * 10) / 10).toLocaleString('tr-TR');
  const uid = () => Math.random().toString(36).slice(2, 9);

  function defaults() {
    return {
      malzeme: [{ id: uid(), ad: 'Maket kartonu 2 mm', olcu: '600 × 400 mm', adet: 2, fiyat: 60 }],
      lazer: { mod: 'dakika', ucretDk: 20, ucretPlaka: 150, hizKesim: 20, hizKazima: 80, degisimDk: 2, kesimM: 0, kazimaM: 0, plaka: 0 },
      diger: [{ id: uid(), ad: 'Yapıştırıcı, maket bıçağı ucu', tutar: 120 }, { id: uid(), ad: 'Pafta baskısı', tutar: 0 }],
      fiyatlar: {}
    };
  }
  function load() { try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s) { const d = defaults(); return Object.assign(d, s, { lazer: Object.assign(d.lazer, s.lazer || {}) }); } } catch (e) { /* yok say */ } return defaults(); }
  function save(S) { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* yok say */ } }
  function sonLazer() { try { return JSON.parse(localStorage.getItem('ea.lazer.son') || 'null'); } catch (e) { return null; } }

  function hesap(S) {
    const malzeme = S.malzeme.reduce((s, r) => s + (+r.adet || 0) * (+r.fiyat || 0), 0);
    const L = S.lazer;
    const dk = (L.kesimM * 1000 / Math.max(1, L.hizKesim) + L.kazimaM * 1000 / Math.max(1, L.hizKazima)) / 60 + L.plaka * L.degisimDk;
    const lazer = L.mod === 'dakika' ? dk * L.ucretDk : L.plaka * L.ucretPlaka;
    const diger = S.diger.reduce((s, r) => s + (+r.tutar || 0), 0);
    return { malzeme, lazer, diger, toplam: malzeme + lazer + diger, dk };
  }

  function mount(root) {
    const S = load();
    root.innerHTML = `
    <div class="tp">
      <aside class="tp-side">
        <section class="card">
          <h3><span class="num">1</span>Lazer işinden al</h3>
          <div id="mlSon" class="hint" style="margin-top:0"></div>
          <button class="btn sm" id="mlImport" style="margin-top:10px">Son lazer işini içe aktar</button>
          <p class="hint">Lazer Kesim Hazırlayıcı'da hazırladığın son işin plaka sayıları ve kesim uzunlukları buraya gelir.</p>
        </section>
        <section class="card">
          <h3><span class="num">2</span>Lazer ücreti</h3>
          <select id="mlMod"><option value="dakika">Dakika başı ücret</option><option value="plaka">Plaka başı ücret</option></select>
          <div class="grid2" id="mlDk">
            <label>Ücret (₺/dk)<input data-l="ucretDk" type="number" min="0" step="1"></label>
            <label>Plaka değişimi (dk)<input data-l="degisimDk" type="number" min="0" step="0.5"></label>
            <label>Kesim hızı (mm/sn)<input data-l="hizKesim" type="number" min="1" step="1"></label>
            <label>Kazıma hızı (mm/sn)<input data-l="hizKazima" type="number" min="1" step="1"></label>
          </div>
          <div class="grid2" id="mlPl"><label>Ücret (₺/plaka)<input data-l="ucretPlaka" type="number" min="0" step="5"></label></div>
          <div class="grid2">
            <label>Kesim yolu (m)<input data-l="kesimM" type="number" min="0" step="0.1"></label>
            <label>Kazıma yolu (m)<input data-l="kazimaM" type="number" min="0" step="0.1"></label>
            <label>Plaka sayısı<input data-l="plaka" type="number" min="0" step="1"></label>
          </div>
          <p class="hint">Hızlar malzemeye ve makineye göre değişir: 2 mm karton için kesim ~15–25 mm/sn, 3 mm MDF için ~8–12 mm/sn yaygındır. Atölyenden öğrenip düzelt.</p>
        </section>
      </aside>
      <main class="tp-main">
        <section class="card total-card" id="mlTotal"></section>
        <section class="card">
          <h3>Malzemeler</h3>
          <div class="tbl-wrap"><table class="edit-tbl"><thead><tr><th>Malzeme</th><th>Plaka ölçüsü</th><th>Adet</th><th>Birim fiyat (₺)</th><th>Tutar</th><th></th></tr></thead><tbody id="mlRows"></tbody></table></div>
          <button class="btn ghost sm" id="mlAddRow" style="margin-top:10px">+ Malzeme ekle</button>
        </section>
        <section class="card">
          <h3>Diğer giderler</h3>
          <div class="tbl-wrap"><table class="edit-tbl"><thead><tr><th>Gider</th><th>Tutar (₺)</th><th></th></tr></thead><tbody id="mlOther"></tbody></table></div>
          <button class="btn ghost sm" id="mlAddOther" style="margin-top:10px">+ Gider ekle</button>
        </section>
      </main>
    </div>`;
    const $ = id => root.querySelector('#' + id);

    function renderSon() {
      const o = sonLazer();
      $('mlImport').disabled = !o;
      $('mlSon').innerHTML = o
        ? `Son iş: <b>${esc((o.dosyalar || []).join(', ') || 'model')}</b> · 1:${o.olcek} · ${o.gruplar.reduce((a, g) => a + g.plaka, 0)} plaka · ${f1(o.gruplar.reduce((a, g) => a + g.kesimM, 0))} m kesim <span class="muted">(${new Date(o.tarih).toLocaleString('tr-TR')})</span>`
        : 'Henüz bir lazer işi yok. Önce Lazer Kesim Hazırlayıcı\'da bir model hazırla.';
    }

    function renderRows() {
      $('mlRows').innerHTML = S.malzeme.map(r => `
        <tr data-id="${r.id}">
          <td><input data-k="ad" value="${esc(r.ad)}"></td>
          <td><input data-k="olcu" value="${esc(r.olcu)}"></td>
          <td><input data-k="adet" type="number" min="0" step="1" value="${r.adet}" class="w-num"></td>
          <td><input data-k="fiyat" type="number" min="0" step="1" value="${r.fiyat}" class="w-num"></td>
          <td class="mono">${tl((+r.adet || 0) * (+r.fiyat || 0))}</td>
          <td><button class="icon" data-del title="Sil">×</button></td>
        </tr>`).join('');
      $('mlOther').innerHTML = S.diger.map(r => `
        <tr data-id="${r.id}">
          <td><input data-k="ad" value="${esc(r.ad)}"></td>
          <td><input data-k="tutar" type="number" min="0" step="1" value="${r.tutar}" class="w-num"></td>
          <td><button class="icon" data-del title="Sil">×</button></td>
        </tr>`).join('');
    }

    function renderLazer() {
      const L = S.lazer;
      $('mlMod').value = L.mod;
      $('mlDk').hidden = L.mod !== 'dakika';
      $('mlPl').hidden = L.mod !== 'plaka';
      root.querySelectorAll('[data-l]').forEach(i => { if (document.activeElement !== i) i.value = L[i.dataset.l]; });
    }

    function renderTotal() {
      const H = hesap(S);
      root.querySelectorAll('#mlRows tr').forEach(tr => {
        const r = S.malzeme.find(x => x.id === tr.dataset.id);
        tr.querySelector('.mono').textContent = tl((+r.adet || 0) * (+r.fiyat || 0));
      });
      $('mlTotal').innerHTML = `
        <div class="total-row">
          <div><span class="muted">Tahmini toplam</span><b class="big">${tl(H.toplam)}</b></div>
          <button class="btn ghost sm" id="mlCopy">Özeti kopyala</button>
        </div>
        <div class="bars">
          ${[['Malzeme', H.malzeme], ['Lazer kesim', H.lazer], ['Diğer', H.diger]].map(([l, v]) => `
            <div class="bar"><span>${l}</span><i style="width:${H.toplam ? (v / H.toplam * 100) : 0}%"></i><b>${tl(v)}</b></div>`).join('')}
        </div>
        <p class="hint">Lazer süresi tahmini: <b>${f1(H.dk)} dk</b>${S.lazer.mod === 'dakika' ? ` × ${tl(S.lazer.ucretDk)}/dk` : ` · ${S.lazer.plaka} plaka × ${tl(S.lazer.ucretPlaka)}`}</p>`;
      $('mlCopy').onclick = () => {
        const satir = [
          'Maket maliyeti',
          ...S.malzeme.map(r => `• ${r.ad} (${r.olcu}) ${r.adet} × ${tl(+r.fiyat)} = ${tl((+r.adet || 0) * (+r.fiyat || 0))}`),
          `• Lazer kesim (~${f1(H.dk)} dk) = ${tl(H.lazer)}`,
          ...S.diger.filter(r => +r.tutar).map(r => `• ${r.ad} = ${tl(+r.tutar)}`),
          `Toplam: ${tl(H.toplam)}`
        ].join('\n');
        (navigator.clipboard ? navigator.clipboard.writeText(satir) : Promise.reject()).then(
          () => { $('mlCopy').textContent = 'Kopyalandı ✓'; setTimeout(() => { const b = $('mlCopy'); if (b) b.textContent = 'Özeti kopyala'; }, 1500); },
          () => prompt('Özeti kopyala:', satir));
      };
    }

    function all() { save(S); renderSon(); renderRows(); renderLazer(); renderTotal(); }

    $('mlImport').addEventListener('click', () => {
      const o = sonLazer(); if (!o) return;
      // önceki fiyatları malzeme adına göre hatırla
      S.malzeme.forEach(r => { if (r.ad) S.fiyatlar[r.ad] = r.fiyat; });
      S.malzeme = o.gruplar.map(g => {
        const ad = /^\d/.test(g.ad) ? `Plaka ${g.ad}` : g.ad;
        return { id: uid(), ad, olcu: `${o.plakaW} × ${o.plakaH} mm`, adet: g.plaka, fiyat: S.fiyatlar[ad] != null ? S.fiyatlar[ad] : 0 };
      });
      S.lazer.kesimM = Math.round(o.gruplar.reduce((a, g) => a + g.kesimM, 0) * 10) / 10;
      S.lazer.kazimaM = Math.round(o.gruplar.reduce((a, g) => a + g.kazimaM, 0) * 10) / 10;
      S.lazer.plaka = o.gruplar.reduce((a, g) => a + g.plaka, 0);
      all();
    });
    $('mlMod').addEventListener('change', e => { S.lazer.mod = e.target.value; all(); });
    root.querySelector('.tp-side').addEventListener('input', e => {
      const k = e.target.dataset.l; if (!k) return;
      S.lazer[k] = Math.max(0, num(e.target.value, 0)); save(S); renderTotal();
    });
    const tableInput = (list, tbody) => e => {
      const tr = e.target.closest('tr'); if (!tr) return;
      const r = list().find(x => x.id === tr.dataset.id); const k = e.target.dataset.k; if (!k) return;
      r[k] = e.target.type === 'number' ? Math.max(0, num(e.target.value, 0)) : e.target.value;
      save(S); renderTotal();
    };
    $('mlRows').addEventListener('input', tableInput(() => S.malzeme));
    $('mlOther').addEventListener('input', tableInput(() => S.diger));
    $('mlRows').addEventListener('click', e => { if (!e.target.closest('[data-del]')) return; S.malzeme = S.malzeme.filter(r => r.id !== e.target.closest('tr').dataset.id); all(); });
    $('mlOther').addEventListener('click', e => { if (!e.target.closest('[data-del]')) return; S.diger = S.diger.filter(r => r.id !== e.target.closest('tr').dataset.id); all(); });
    $('mlAddRow').addEventListener('click', () => { S.malzeme.push({ id: uid(), ad: 'Yeni malzeme', olcu: '', adet: 1, fiyat: 0 }); all(); });
    $('mlAddOther').addEventListener('click', () => { S.diger.push({ id: uid(), ad: 'Yeni gider', tutar: 0 }); all(); });
    all();
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'maliyet',
    title: 'Malzeme & Maliyet',
    kisa: 'Malzeme, lazer ve diğer giderler: toplamı kesimden önce bil.',
    desc: 'Lazer işinden plaka sayısı ve kesim süresini al; malzeme, lazer ve diğer giderlerle toplamı kesimden önce bil.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="4" width="20" height="24" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="9" y="7" width="14" height="5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 16h2M15 16h2M20 16h2M10 20h2M15 20h2M20 20h2M10 24h2M15 24h7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    mount
  });
})();
