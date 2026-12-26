/* Araç: Model Üretici — yapay zekânın (ya da senin) yazdığı kısa tariften 3B model kurar.
   Akış: yapıyı anlat → istemi kopyala → yapay zekâya yapıştır → gelen tarifi buraya yapıştır → model hazır. */
(function () {
  const STORE = 'ea.model.v1';
  const VIEWS = [['aks', 'Aksonometri'], ['ust', 'Üst'], ['on', 'Ön'], ['sag', 'Sağ'], ['plan', 'Plan'], ['kesit-on', 'Kesit']];
  const AKS = ['aks-os', 'aks-ol', 'aks-al', 'aks-as'];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = (v, d) => v.toLocaleString('tr-TR', { maximumFractionDigits: d === undefined ? 2 : d });

  function load() { try { return Object.assign({ desc: '', tarif: '', view: 'aks', aks: 0, degistir: false }, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) { return { desc: '', tarif: '', view: 'aks', aks: 0, degistir: false }; } }
  function save(S) { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* yok say */ } }

  async function kopyala(text) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* aşağıdaki yola düş */ }
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function mount(root) {
    const T = EA.tarif, R = EA.render3d;
    const S = load();
    const inSU = !!(window.sketchup && typeof window.sketchup.ebruModelEkle === 'function');
    let model = null, scene = null, timer = 0;
    root.innerHTML = `
    <div class="tp">
      <aside class="tp-side">
        <section class="card">
          <h3><span class="num">1</span>Ne üretelim?</h3>
          <textarea id="mdDesc" class="md-ta" rows="6" placeholder="Örn: 10 × 8 m, iki katlı ev. Zemin katta güneyde boydan boya salon camı, kuzeyde giriş kapısı. Üst kat 7 m derinliğinde, kalan kısım teras. Düz çatı, 50 cm saçak."></textarea>
          <label class="check" id="mdDegRow" style="margin-top:8px"><input type="checkbox" id="mdDeg"> Yeni model değil: aşağıdaki tarifi değiştir</label>
          <div class="row gap-s wrap" style="margin-top:10px">
            <button class="btn" id="mdCopy">İstemi kopyala</button>
            <a class="btn ghost" id="mdOpen" href="https://claude.ai/new" target="_blank" rel="noopener">Claude'u aç ↗</a>
          </div>
          <p class="hint">Yapıyı kendi cümlelerinle anlat, <b>İstemi kopyala</b>'ya bas, Claude'a yapıştır. Eskizin, planın ya da fotoğrafın varsa aynı mesaja ekle. Claude sana bir <b>tarif</b> verir.</p>
        </section>
        <section class="card">
          <h3><span class="num">2</span>Tarif</h3>
          <textarea id="mdTarif" class="md-ta mono" rows="11" spellcheck="false" placeholder="Claude'un yanıtını buraya yapıştır (tamamını yapıştırabilirsin; tarifi içinden bulur)"></textarea>
          <div class="row gap-s wrap" style="margin-top:8px">
            <button class="btn sm ghost" id="mdPaste">Panodan yapıştır</button>
            <select id="mdOrnek" class="w-auto"><option value="">Örnek yükle…</option>${T.ORNEKLER.map((o, i) => `<option value="${i}">${esc(o[0])}</option>`).join('')}</select>
          </div>
          <div id="mdMsg"></div>
        </section>
        <section class="card">
          <h3><span class="num">3</span>Modeli al</h3>
          <div class="md-out">
            ${inSU ? '<button class="btn" id="mdSU">SketchUp\'a ekle</button>' : ''}
            <button class="btn${inSU ? ' ghost' : ''}" id="mdDae">DAE indir · SketchUp</button>
            <button class="btn ghost" id="mdObj">OBJ indir · Rhino</button>
            <button class="btn ghost" id="mdPafta">Paftaya gönder</button>
            <button class="btn ghost" id="mdLazer">Lazer kesime gönder</button>
          </div>
          <p class="hint">${inSU ? '<b>SketchUp\'a ekle</b> modeli açık çizimine yerleştirir.' : 'SketchUp: <code>File › Import</code> → dosya türü <b>COLLADA (.dae)</b>. Rhino: <code>File › Import</code> → OBJ.'} Model ölçüleriyle gelir; her öğe ayrı gruptur, üstünde çalışmaya devam edebilirsin.</p>
        </section>
      </aside>
      <main class="tp-main">
        <div class="statsbar">
          <div class="stats">
            <div class="stat"><b id="mdN">0</b><span>öğe</span></div>
            <div class="stat"><b id="mdDim">—</b><span>en × derinlik × yükseklik</span></div>
          </div>
          <div class="exports md-views" id="mdViews">${VIEWS.map(([v, l]) => `<button class="btn sm ghost" data-v="${v}">${l}</button>`).join('')}</div>
        </div>
        <div class="sheet-wrap md-stage" id="mdStage"><canvas id="mdCanvas" hidden></canvas>
          <div class="md-empty" id="mdEmpty">
            <b>Model burada görünecek</b>
            <span>Soldan bir örnek yükle ya da yapay zekâdan aldığın tarifi yapıştır.</span>
          </div>
        </div>
        <div id="mdChips" class="md-chips"></div>
        <p class="hint" id="mdViewHint"></p>
      </main>
    </div>`;
    const $ = id => root.querySelector('#' + id);

    function toast(msg, bad) {
      const t = document.createElement('div');
      t.className = 'toast' + (bad ? ' bad' : '');
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.classList.add('show'), 10);
      setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3800);
    }

    function draw() {
      const cv = $('mdCanvas');
      $('mdViews').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === S.view));
      if (!scene) { cv.hidden = true; $('mdEmpty').hidden = false; $('mdViewHint').textContent = ''; return; }
      const view = S.view === 'aks' ? AKS[S.aks % 4] : S.view;
      const c = R.render(scene, { view, style: 'maket', px: 1500, cut: view === 'plan' ? R.suggestPlanCut(scene) : 0.5 });
      cv.width = c.width; cv.height = c.height;
      cv.getContext('2d').drawImage(c, 0, 0);
      cv.hidden = false; $('mdEmpty').hidden = true;
      $('mdViewHint').textContent = S.view === 'aks' ? 'Aksonometri düğmesine yeniden basınca model döner.'
        : R.isCut(view) ? 'Plan ve kesitin yerini Pafta aracında sürgüyle ayarlayabilirsin.' : '';
    }

    function rebuild() {
      const msg = $('mdMsg');
      const text = $('mdTarif').value;
      model = null; scene = null;
      if (!text.trim()) { msg.innerHTML = ''; }
      else {
        try {
          model = T.build(T.parse(text));
          scene = R.prepare(model.meshes, { unitMm: model.unitMm });
          const w = model.uyarilar;
          msg.innerHTML = w.length
            ? `<div class="status warn"><b>Model kuruldu, ${w.length} uyarı var:</b><ul>${w.slice(0, 12).map(u => `<li>${esc(u)}</li>`).join('')}${w.length > 12 ? `<li>… ve ${w.length - 12} uyarı daha</li>` : ''}</ul></div>`
            : '<div class="status ok">Tarif okundu, model kuruldu.</div>';
        } catch (e) {
          model = null; scene = null;
          if (!(e instanceof Error)) throw e;
          msg.innerHTML = `<div class="status bad"><b>Model kurulamadı.</b><br>${esc(e.message).replace(/\n/g, '<br>')}<br><span class="muted">Hata iletisini kopyalayıp yapay zekâya "bunu düzelt" diyebilirsin.</span></div>`;
        }
      }
      const ok = !!model;
      ['mdSU', 'mdDae', 'mdObj', 'mdPafta', 'mdLazer'].forEach(id => { const b = $(id); if (b) b.disabled = !ok; });
      $('mdDegRow').hidden = !ok;
      if (!ok) { S.degistir = false; $('mdDeg').checked = false; }
      $('mdN').textContent = ok ? model.meshes.length : 0;
      if (ok) {
        const k = model.unitMm / 1000, d = [0, 1, 2].map(i => (model.max[i] - model.min[i]) * k);
        $('mdDim').textContent = `${tr(d[0])} × ${tr(d[1])} × ${tr(d[2])} m`;
        const by = {};
        model.meshes.forEach(m => { by[m.layer] = (by[m.layer] || 0) + 1; });
        $('mdChips').innerHTML = Object.keys(by).map(l => `<span><b>${by[l]}</b> ${esc(l)}</span>`).join('') + `<span class="muted">${model.ucgen.toLocaleString('tr-TR')} üçgen</span>`;
      } else { $('mdDim').textContent = '—'; $('mdChips').innerHTML = ''; }
      draw();
    }

    const dosyaAdi = () => (model.ad || 'model').toLocaleLowerCase('tr-TR').replace(/[^a-z0-9ğüşıöç]+/gi, '_').replace(/^_+|_+$/g, '') || 'model';

    // olaylar
    $('mdDesc').value = S.desc; $('mdTarif').value = S.tarif; $('mdDeg').checked = !!S.degistir;
    $('mdDesc').addEventListener('input', e => { S.desc = e.target.value; save(S); });
    $('mdDeg').addEventListener('change', e => { S.degistir = e.target.checked; save(S); });
    $('mdTarif').addEventListener('input', e => { S.tarif = e.target.value; save(S); clearTimeout(timer); timer = setTimeout(rebuild, 350); });
    $('mdCopy').addEventListener('click', async () => {
      if (!S.desc.trim()) { toast(S.degistir ? 'Önce istediğin değişikliği yaz.' : 'Önce yapıyı birkaç cümleyle anlat.', true); $('mdDesc').focus(); return; }
      const ok = await kopyala(T.prompt(S.desc, S.degistir && model ? S.tarif : null));
      toast(ok ? 'İstem kopyalandı. Claude\'a yapıştır (Ctrl+V).' : 'Kopyalanamadı: tarayıcı panoya izin vermedi.', !ok);
    });
    $('mdOpen').addEventListener('click', e => {
      if (window.sketchup && typeof window.sketchup.ebruAc === 'function') { e.preventDefault(); window.sketchup.ebruAc('https://claude.ai/new'); }
    });
    $('mdPaste').addEventListener('click', async () => {
      try {
        const t = await navigator.clipboard.readText();
        if (!t.trim()) { toast('Pano boş.', true); return; }
        $('mdTarif').value = t; S.tarif = t; save(S); rebuild();
      } catch (e) { toast('Panoya erişilemedi. Kutuya tıklayıp Ctrl+V ile yapıştır.', true); $('mdTarif').focus(); }
    });
    $('mdOrnek').addEventListener('change', e => {
      if (e.target.value === '') return;
      const t = JSON.stringify(T.ORNEKLER[+e.target.value][1], null, 1).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)(?:,\s+(-?[\d.]+))?\s+\]/g, (m, a, b, c) => `[${a}, ${b}${c !== undefined ? ', ' + c : ''}]`);
      $('mdTarif').value = t; S.tarif = t; save(S); e.target.value = ''; rebuild();
    });
    $('mdViews').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.v === 'aks' && S.view === 'aks') S.aks = (S.aks + 1) % 4;
      S.view = b.dataset.v; save(S); draw();
    });
    $('mdDae').addEventListener('click', () => EA.exporter.download(dosyaAdi() + '.dae', T.toDAE(model), 'model/vnd.collada+xml'));
    $('mdObj').addEventListener('click', () => EA.exporter.download(dosyaAdi() + '.obj', T.toOBJ(model), 'text/plain'));
    if (inSU) $('mdSU').addEventListener('click', () => { window.sketchup.ebruModelEkle(dosyaAdi(), T.toDAE(model)); toast('Model SketchUp\'a gönderildi.'); });
    $('mdPafta').addEventListener('click', () => {
      EA.handoff = EA.handoff || {};
      EA.handoff.pafta = { name: model.ad, meshes: model.meshes, unitMm: model.unitMm };
      location.hash = '#/pafta';
    });
    $('mdLazer').addEventListener('click', () => {
      EA.handoff = EA.handoff || {};
      EA.handoff.lazer = { name: dosyaAdi() + '.obj', text: T.toOBJ(model) };
      location.hash = '#/lazer';
    });
    rebuild();
    if (window.sketchup && typeof window.sketchup.ebruHazir === 'function') window.sketchup.ebruHazir();
    return () => { clearTimeout(timer); };
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'model',
    title: 'Model Üretici',
    kisa: 'Yapıyı anlat; ölçülü 3B model kendiliğinden kurulsun.',
    desc: 'Yapıyı cümlelerle anlat; yapay zekâ tarifini yazsın, ölçülü 3B model burada kurulsun. SketchUp, Rhino, pafta ve lazer kesime hazır.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4 27 10v12L16 28 5 22V10z M5 10l11 6 11-6 M16 16v12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    mount
  });
})();
