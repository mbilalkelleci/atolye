/* Araç 1: Lazer Kesim Hazırlayıcı */
(function () {
  const G = EA.geom;
  const STORE = 'ea.lazer.v1';

  const PRESETS = [
    ['600x400', 'Lazer tablası 60 × 40 cm'],
    ['900x600', 'Lazer tablası 90 × 60 cm'],
    ['1300x900', 'Büyük tabla 130 × 90 cm'],
    ['500x700', 'Maket kartonu 50 × 70 cm'],
    ['700x1000', 'Maket kartonu 70 × 100 cm'],
    ['297x420', 'A3 (29,7 × 42 cm)'],
    ['custom', 'Özel ölçü…']
  ];
  const SCALES = [1, 20, 50, 100, 200, 500, 1000];
  const UNITS = [[1, 'mm'], [10, 'cm'], [1000, 'm'], [25.4, 'inç']];
  // pafta temasına uygun koyu tonlar (üzerine beyaz yazı okunur)
  const GROUP_COLORS = ['#0e0e0e', '#6d7a00', '#4a4a48', '#2d4a63', '#6b4a2a', '#3d5a3d', '#5a3d5a', '#7a7a76'];

  const DEFAULTS = {
    scale: 100, preset: '600x400', sheetW: 600, sheetH: 400, margin: 5, spacing: 3,
    rotMode: 'free', label: true, labelH: 3, joinTol: 0.05, upAxis: 'z', groupBy: 'thickness',
    solidMode: 'auto', layerMm: 2,
    border: false, meshUnit: 1
  };

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, d = 1) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const safeName = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/İ/g, 'I').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'grup';

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || '{}');
      const set = Object.assign({}, DEFAULTS, s.set || {});
      // eski kayıtlı "dilimle" varsayılanını bir kez yeni "Otomatik"e taşı
      if (!set.solidModeV2) { set.solidMode = 'auto'; set.solidModeV2 = true; }
      return { set, layerCfg: s.layerCfg || {} };
    }
    catch (e) { return { set: Object.assign({}, DEFAULTS), layerCfg: {} }; }
  }
  function save(S) { try { localStorage.setItem(STORE, JSON.stringify({ set: S.set, layerCfg: S.layerCfg })); } catch (e) { /* önemsiz */ } }

  function guessAction(name) {
    const n = name.toLocaleLowerCase('tr-TR');
    if (/(kaz|grav|engrav|etch|scor|markal|işaret)/.test(n)) return 'engrave';
    if (/(yoksay|ignore|yardımcı|yardimci|aks|ölçü|olcu|dim|text|yazı|yazi|defpoints)/.test(n)) return 'ignore';
    if (/(kes|cut)/.test(n)) return 'cut';
    return 'auto';
  }

  function mount(root) {
    const st = load();
    const S = { files: [], set: st.set, layerCfg: st.layerCfg, groupsOff: new Set(), result: null, nextId: 1 };

    root.innerHTML = `
    <div class="lz">
      <aside class="lz-side">
        <section class="card">
          <h3><span class="num">1</span>Dosya</h3>
          <label class="drop" id="lzDrop">
            <input type="file" id="lzFile" accept=".dxf,.obj,.stl,.dae" multiple hidden>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 16V4m0 0-4 4m4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span><b>Rhino / SketchUp dosyanı sürükle</b><br><small>3B: OBJ · STL · DAE (SketchUp) · 2B: DXF</small></span>
          </label>
          <div id="lzFiles" class="files"></div>
          <div class="row gap-s wrap">
            <button class="btn ghost sm" data-sample="3d">Örnek 3B ev modeli</button>
            <button class="btn ghost sm" data-sample="2d">Örnek 2B cephe</button>
          </div>
          <button class="link" id="lzHelp">Rhino / SketchUp'tan nasıl aktarırım?</button>
          <a class="guide-link" href="#/kilavuz/lazer">Adım adım kılavuz →</a>
        </section>

        <section class="card">
          <h3><span class="num">2</span>Maket ölçeği</h3>
          <div class="row gap-s">
            <select id="lzScale">${SCALES.map(s => `<option value="${s}">1 : ${s}</option>`).join('')}<option value="custom">Özel…</option></select>
            <input id="lzScaleCustom" type="number" min="1" step="1" class="w-num" hidden>
          </div>
          <p class="hint" id="lzScaleHint"></p>
        </section>

        <section class="card">
          <h3><span class="num">3</span>Plaka</h3>
          <select id="lzPreset">${PRESETS.map(p => `<option value="${p[0]}">${p[1]}</option>`).join('')}</select>
          <div class="grid2">
            <label>En (mm)<input id="lzW" type="number" min="20" step="1"></label>
            <label>Boy (mm)<input id="lzH" type="number" min="20" step="1"></label>
            <label title="Plakanın kenarında boş bırakılan pay (mm)">Kenar boşluğu<input id="lzMargin" type="number" min="0" step="0.5"></label>
            <label title="İki parça arasındaki boşluk (mm)">Parça arası<input id="lzSpacing" type="number" min="0" step="0.5"></label>
          </div>
          <p class="hint"><b>Kenar boşluğu:</b> plaka kenarında boş kalan pay (≈5 mm). <b>Parça arası:</b> parçalar arasındaki boşluk; çok küçük olursa lazer parçaları birbirine yakabilir (2–3 mm önerilir).</p>
          <label class="lbl">Parçaları döndürme</label>
          <select id="lzRot">
            <option value="free">Serbest — en az plaka</option>
            <option value="90">Yalnızca 90°</option>
            <option value="fixed">Döndürme — yönü koru (doku / lif yönü)</option>
          </select>
          <p class="hint">Ahşap damarı ya da baskılı doku yönü önemli değilse "Serbest" en az plakayı kullanır.</p>
          <label class="lbl">Kütle blokları ve eğri formlar</label>
          <select id="lzSolid">
            <option value="auto">Otomatik (eğimli çatılı kütleler kutu gibi, diğerleri katman)</option>
            <option value="slice">Katmanlara dilimle (üst üste yapıştırılır)</option>
            <option value="faces">Yüzeylerini ayrı parça yap (kutu gibi)</option>
            <option value="largest">Yalnızca en büyük düz yüzü al</option>
          </select>
          <label class="inline">Katman (malzeme) kalınlığı <input id="lzLayerMm" type="number" min="0.2" step="0.1" class="w-num"> mm</label>
          <p class="hint">Duvar, döşeme, kot katmanı gibi ince parçalar her zaman ayrı plakalar olarak çıkar; gruplamana gerek yok. Bu ayar yalnızca dolu bloklar ve eğri formlar için.</p>
        </section>

        <section class="card">
          <h3><span class="num">4</span>Etiket</h3>
          <label class="check"><input type="checkbox" id="lzLabel"> Parça numaralarını kazı (A1, A2…)</label>
          <label class="inline">Yazı yüksekliği <input id="lzLabelH" type="number" min="1" max="20" step="0.5" class="w-num"> mm</label>
          <p class="hint">Numaralar maketi birleştirirken hangi parçanın nereye gittiğini gösterir: harf malzemeyi, sayı parçayı belirtir. Kapatırsan numaralar yalnızca parça listesinde kalır.</p>
          <details class="adv">
            <summary>Gelişmiş ayarlar</summary>
            <label class="inline">Birleştirme toleransı <input id="lzTol" type="number" min="0.001" step="0.01" class="w-num"> mm</label>
            <p class="hint">"Açık çizgi" uyarısı alırsan biraz artır (ör. 0,2). Her ayarın açıklaması <a href="#/kilavuz/lazer-ayarlar">kılavuzda</a>.</p>
            <label class="lbl">3B modelde gruplama</label>
            <select id="lzGroupBy"><option value="thickness">Kalınlığa göre (malzeme)</option><option value="layer">Rhino katmanına göre</option></select>
            <label class="lbl">Modelin yukarı ekseni</label>
            <select id="lzUp"><option value="z">Z (Rhino varsayılanı)</option><option value="y">Y</option></select>
            <label class="check"><input type="checkbox" id="lzBorder"> Plaka sınırını dosyaya ekle (yeşil, kesilmez)</label>
          </details>
        </section>

        <section class="card" id="lzLayersCard" hidden>
          <h3><span class="num">5</span>Katmanlar</h3>
          <div id="lzLayers"></div>
        </section>
      </aside>

      <main class="lz-stage" id="lzStage"></main>
    </div>
    <div class="modal" id="lzModal" hidden><div class="modal-box"><button class="modal-x" aria-label="Kapat">×</button><div class="modal-body"></div></div></div>`;

    const $ = id => root.querySelector('#' + id);

    /* ---------- Ayar kontrolleri ---------- */
    function syncInputs() {
      const s = S.set;
      if (SCALES.includes(+s.scale)) { $('lzScale').value = s.scale; $('lzScaleCustom').hidden = true; }
      else { $('lzScale').value = 'custom'; $('lzScaleCustom').hidden = false; $('lzScaleCustom').value = s.scale; }
      $('lzPreset').value = s.preset;
      $('lzW').value = s.sheetW; $('lzH').value = s.sheetH;
      $('lzMargin').value = s.margin; $('lzSpacing').value = s.spacing;
      $('lzRot').value = s.rotMode; $('lzLabel').checked = s.label; $('lzLabelH').value = s.labelH;
      $('lzTol').value = s.joinTol; $('lzGroupBy').value = s.groupBy; $('lzUp').value = s.upAxis; $('lzBorder').checked = s.border;
      $('lzSolid').value = s.solidMode; $('lzLayerMm').value = s.layerMm; $('lzLayerMm').disabled = s.solidMode !== 'slice' && s.solidMode !== 'auto';
      const mm = 1000 / s.scale;
      $('lzScaleHint').textContent = s.scale == 1 ? 'Çizim zaten maket boyutunda (1 mm = 1 mm).' : `Gerçekte 1 m → maketde ${fmt(mm, mm < 1 ? 2 : 1)} mm`;
    }
    const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };
    function onSet(e) {
      const s = S.set, t = e.target;
      switch (t.id) {
        case 'lzScale': if (t.value === 'custom') { $('lzScaleCustom').hidden = false; $('lzScaleCustom').focus(); return; } s.scale = +t.value; break;
        case 'lzScaleCustom': s.scale = Math.max(1, num(t.value, 100)); break;
        case 'lzPreset': s.preset = t.value; if (t.value !== 'custom') { const [w, h] = t.value.split('x').map(Number); s.sheetW = w; s.sheetH = h; } break;
        case 'lzW': s.sheetW = Math.max(20, num(t.value, 600)); s.preset = 'custom'; break;
        case 'lzH': s.sheetH = Math.max(20, num(t.value, 400)); s.preset = 'custom'; break;
        case 'lzMargin': s.margin = Math.max(0, num(t.value, 5)); break;
        case 'lzSpacing': s.spacing = Math.max(0, num(t.value, 3)); break;
        case 'lzRot': s.rotMode = t.value; break;
        case 'lzLabel': s.label = t.checked; break;
        case 'lzLabelH': s.labelH = Math.min(20, Math.max(1, num(t.value, 3))); break;
        case 'lzTol': s.joinTol = Math.max(0.001, num(t.value, 0.05)); break;
        case 'lzGroupBy': s.groupBy = t.value; renderLayers(); break;
        case 'lzSolid': s.solidMode = t.value; break;
        case 'lzLayerMm': s.layerMm = Math.min(50, Math.max(0.2, num(t.value, 2))); break;
        case 'lzUp': s.upAxis = t.value; break;
        case 'lzBorder': s.border = t.checked; break;
        default: return;
      }
      if (t.id !== 'lzW' && t.id !== 'lzH') syncInputs(); else $('lzPreset').value = 'custom';
      save(S); schedule();
    }
    root.querySelector('.lz-side').addEventListener('change', onSet);

    /* ---------- Dosyalar ---------- */
    async function addFiles(list, unitOverride) {
      for (const file of list) {
        try {
          const data = await EA.parsers.parseFile(file);
          const is3d = data.meshes.length > 0 && data.paths.length === 0;
          const unit = unitOverride || data.unitMm || (is3d ? S.set.meshUnit : 1);
          S.files.push({ id: S.nextId++, name: file.name, data, unitMm: unit, autoUnit: !!data.unitMm });
          for (const L of data.layers) if (!S.layerCfg[L]) S.layerCfg[L] = { action: guessAction(L), group: '' };
          if (!data.paths.length && !data.meshes.length) toast(file.name + ': içinde kullanılabilir çizgi veya model bulunamadı.', true);
        } catch (err) {
          console.error(err);
          toast(file.name + ' okunamadı: ' + err.message, true);
        }
      }
      renderFiles(); renderLayers(); save(S); schedule(0);
    }
    $('lzFile').addEventListener('change', e => { addFiles(Array.from(e.target.files)); e.target.value = ''; });
    const drop = $('lzDrop');
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => addFiles(Array.from(e.dataTransfer.files)));
    // sahneye bırakmak da çalışsın
    const stage = $('lzStage');
    stage.addEventListener('dragover', e => e.preventDefault());
    stage.addEventListener('drop', e => { e.preventDefault(); addFiles(Array.from(e.dataTransfer.files)); });

    root.addEventListener('click', e => {
      const sm = e.target.closest('[data-sample]');
      if (sm) {
        if (sm.dataset.sample === '3d') { addFiles([EA.samples.house3D()], 1000); setScale(100); }
        else { addFiles([EA.samples.facades2D()]); setScale(100); }
      }
    });
    function setScale(v) { S.set.scale = v; syncInputs(); save(S); }

    function renderFiles() {
      const el = $('lzFiles');
      el.innerHTML = S.files.map(f => {
        const d = f.data;
        const what = d.meshes.length ? `${d.meshes.length} nesne (3B)` : `${d.paths.length} çizgi (2B)`;
        return `<div class="file" data-id="${f.id}">
          <div class="file-main"><b title="${esc(f.name)}">${esc(f.name)}</b><small>${d.format} · ${what}</small></div>
          <label class="unit" title="Rhino'daki model birimi">birim
            <select data-unit="${f.id}">${UNITS.map(u => `<option value="${u[0]}" ${+f.unitMm === u[0] ? 'selected' : ''}>${u[1]}</option>`).join('')}</select>
          </label>
          <button class="icon" data-remove="${f.id}" aria-label="Kaldır" title="Kaldır">×</button>
        </div>`;
      }).join('');
    }
    $('lzFiles').addEventListener('change', e => {
      const id = +e.target.dataset.unit; if (!id) return;
      const f = S.files.find(x => x.id === id); f.unitMm = +e.target.value;
      if (f.data.meshes.length) { S.set.meshUnit = f.unitMm; save(S); }
      e.stopPropagation(); schedule(0);
    });
    $('lzFiles').addEventListener('click', e => {
      const id = +(e.target.dataset && e.target.dataset.remove); if (!id) return;
      S.files = S.files.filter(x => x.id !== id); renderFiles(); renderLayers(); schedule(0);
    });

    /* ---------- Katmanlar ---------- */
    function renderLayers() {
      const l2 = new Map(), l3 = new Map();
      for (const f of S.files) {
        for (const p of f.data.paths) l2.set(p.layer, (l2.get(p.layer) || 0) + 1);
        for (const m of f.data.meshes) l3.set(m.layer, (l3.get(m.layer) || 0) + 1);
      }
      const card = $('lzLayersCard');
      card.hidden = !(l2.size + l3.size);
      let h = '';
      if (l2.size) {
        h += `<p class="hint">2B çizim katmanları: kapalı konturlar kesilir, açık çizgiler kazınır (Otomatik).</p><div class="layers">`;
        for (const [name, n] of l2) {
          const c = S.layerCfg[name] || (S.layerCfg[name] = { action: guessAction(name), group: '' });
          h += `<div class="layer"><span class="lname" title="${esc(name)}">${esc(name)} <small>${n}</small></span>
            <select data-layer="${esc(name)}" data-k="action">
              <option value="auto" ${c.action === 'auto' ? 'selected' : ''}>Otomatik</option>
              <option value="cut" ${c.action === 'cut' ? 'selected' : ''}>Kes</option>
              <option value="engrave" ${c.action === 'engrave' ? 'selected' : ''}>Kazı</option>
              <option value="ignore" ${c.action === 'ignore' ? 'selected' : ''}>Yok say</option>
            </select>
            <input data-layer="${esc(name)}" data-k="group" placeholder="malzeme (boş = Genel)" value="${esc(c.group || '')}" title="Farklı malzeme adı yazılan katmanlar ayrı plakalara yerleşir; aynı adı taşıyanlar birlikte">
          </div>`;
        }
        h += `</div>`;
      }
      if (l3.size) {
        h += `<p class="hint">3B model katmanları${S.set.groupBy === 'layer' ? ' (malzeme adı verebilirsin)' : ''}:</p><div class="layers">`;
        for (const [name, n] of l3) {
          const c = S.layerCfg[name] || (S.layerCfg[name] = { action: 'auto', group: '' });
          h += `<div class="layer"><span class="lname" title="${esc(name)}">${esc(name)} <small>${n} nesne</small></span>
            <select data-layer="${esc(name)}" data-k="action">
              <option value="auto" ${c.action !== 'ignore' ? 'selected' : ''}>Dahil</option>
              <option value="ignore" ${c.action === 'ignore' ? 'selected' : ''}>Yok say</option>
            </select>
            ${S.set.groupBy === 'layer' ? `<input data-layer="${esc(name)}" data-k="group" placeholder="malzeme: ${esc(name)}" value="${esc(c.group || '')}">` : '<span></span>'}
          </div>`;
        }
        h += `</div>`;
      }
      $('lzLayers').innerHTML = h;
    }
    $('lzLayers').addEventListener('change', e => {
      const L = e.target.dataset.layer; if (L == null) return;
      e.stopPropagation();
      S.layerCfg[L] = S.layerCfg[L] || { action: 'auto', group: '' };
      S.layerCfg[L][e.target.dataset.k] = e.target.value.trim();
      save(S); schedule(0);
    });

    /* ---------- Hesaplama ---------- */
    let timer = null;
    function schedule(ms) { clearTimeout(timer); timer = setTimeout(compute, ms == null ? 160 : ms); }

    function compute() {
      const s = S.set;
      if (!S.files.length) { S.result = null; renderStage(); return; }
      const src2 = [], src3 = [];
      for (const f of S.files) {
        const factor = f.unitMm / s.scale;
        if (f.data.paths.length) src2.push({ paths: f.data.paths, factor, name: f.name });
        if (f.data.meshes.length) src3.push({ meshes: f.data.meshes, factor, name: f.name });
      }
      const warnings = [];
      let parts = [];
      try {
        if (src2.length) { const r = EA.parts2d.build(src2, S.layerCfg, s.joinTol); parts = parts.concat(r.parts); warnings.push(...r.warnings); }
        if (src3.length) { const r = EA.panels3d.extract(src3, { layerCfg: S.layerCfg, upAxis: s.upAxis, groupBy: s.groupBy, solidMode: s.solidMode, layerMm: s.layerMm }); parts = parts.concat(r.parts); warnings.push(...r.warnings); }
      } catch (err) { console.error(err); toast('Hesaplama hatası: ' + err.message, true); }
      for (const f of S.files) {
        const sk = Object.entries(f.data.skipped || {});
        if (sk.length) warnings.push(`${f.name}: ${sk.map(([k, v]) => v + ' ' + k).join(', ')} atlandı (lazerde kullanılmaz).`);
      }

      // gruplar
      const gm = new Map();
      for (const p of parts) { if (!gm.has(p.group)) gm.set(p.group, []); gm.get(p.group).push(p); }
      const names = Array.from(gm.keys()).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
      const letter = i => { let s2 = ''; i++; while (i > 0) { const m = (i - 1) % 26; s2 = String.fromCharCode(65 + m) + s2; i = Math.floor((i - 1) / 26); } return s2; };
      const cfg = { sheetW: s.sheetW, sheetH: s.sheetH, margin: s.margin, spacing: s.spacing, rotMode: s.rotMode };
      const labelCfg = { on: s.label, height: s.labelH, minHeight: 1 };
      const groups = names.map((name, gi) => {
        const ps = gm.get(name).sort((a, b) => b.area - a.area);
        const preps = ps.map((p, i) => { const pr = EA.nesting.prepare(p, s.rotMode); pr.labelText = letter(gi) + (i + 1); return pr; });
        const enabled = !S.groupsOff.has(name);
        const nest = enabled ? EA.nesting.nestGroup(preps, cfg) : { sheets: [], tooBig: [] };
        let noLabel = 0;
        nest.sheets.forEach((sh, si) => {
          sh.geo = { cut: [], eng: [] }; sh.items.forEach(it => {
            it.geo = EA.nesting.placedGeometry(it, labelCfg);
            if (labelCfg.on && !it.geo.labelOk) noLabel++;
            it.prep.sheetNo = si + 1;
            sh.geo.cut.push(...it.geo.cut); sh.geo.eng.push(...it.geo.eng);
          });
          const used = sh.items.reduce((a, it) => a + it.prep.src.area, 0);
          sh.fill = used / (sh.W * sh.H);
          sh.cutLen = sh.geo.cut.reduce((a, c) => a + G.perimeter(c.pts, c.closed), 0);
        });
        if (noLabel) warnings.push(`${name}: ${noLabel} parça etiket için fazla küçük; etiketsiz bırakıldı (listede numarası var).`);
        return { name, letter: letter(gi), color: GROUP_COLORS[gi % GROUP_COLORS.length], preps, enabled, ...nest };
      });

      // ölçek / birim akıl kontrolü
      if (parts.length) {
        let maxDim = 0; for (const p of parts) maxDim = Math.max(maxDim, p.bb.w, p.bb.h);
        if (maxDim > Math.max(s.sheetW, s.sheetH) * 3) warnings.unshift(`En büyük parça ${fmt(maxDim, 0)} mm — plakadan çok büyük. Dosya birimi veya ölçek yanlış olabilir.`);
        else if (maxDim < 5) warnings.unshift(`En büyük parça yalnızca ${fmt(maxDim, 2)} mm — dosya birimi veya ölçek yanlış olabilir.`);
      }
      S.result = { groups, warnings, parts };
      // Malzeme & Maliyet aracı için son işin özeti
      try {
        const ozet = {
          tarih: new Date().toISOString(), olcek: s.scale, plakaW: s.sheetW, plakaH: s.sheetH,
          dosyalar: S.files.map(f => f.name),
          gruplar: groups.filter(g => g.enabled).map(g => ({
            ad: g.name, harf: g.letter, parca: g.preps.length, plaka: g.sheets.length,
            kesimM: g.sheets.reduce((a, sh) => a + sh.cutLen, 0) / 1000,
            kazimaM: g.sheets.reduce((a, sh) => a + sh.geo.eng.reduce((b, e) => b + G.perimeter(e.pts, e.closed), 0), 0) / 1000
          }))
        };
        if (ozet.gruplar.length) localStorage.setItem('ea.lazer.son', JSON.stringify(ozet));
      } catch (e) { /* yok say */ }
      renderStage();
    }

    /* ---------- Sahne ---------- */
    function renderStage() {
      const R = S.result;
      if (!R) {
        stage.innerHTML = `<div class="empty">
          <svg viewBox="0 0 220 140" width="220" aria-hidden="true">
            <rect x="8" y="8" width="204" height="124" rx="3" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="4 4"/>
            <rect x="22" y="22" width="70" height="44" fill="none" stroke="var(--cut)" stroke-width="1.4"/><rect x="34" y="32" width="14" height="14" fill="none" stroke="var(--cut)" stroke-width="1.4"/><rect x="62" y="32" width="14" height="14" fill="none" stroke="var(--cut)" stroke-width="1.4"/>
            <rect x="100" y="22" width="98" height="30" fill="none" stroke="var(--cut)" stroke-width="1.4"/><rect x="100" y="60" width="54" height="58" fill="none" stroke="var(--cut)" stroke-width="1.4"/>
            <path d="M162 60h36v58h-36z" fill="none" stroke="var(--cut)" stroke-width="1.4"/><circle cx="180" cy="89" r="9" fill="none" stroke="var(--cut)" stroke-width="1.4"/>
            <path d="M22 76h70v42H22z" fill="none" stroke="var(--cut)" stroke-width="1.4"/><text x="57" y="101" font-size="9" text-anchor="middle" fill="var(--eng)" font-family="monospace">A1</text>
          </svg>
          <h2>Modelini parçalara ayırıp plakalara dizelim</h2>
          <p>${window.sketchup ? "SketchUp'ta kesilecek parçaları seçip Ebru Atölye araç çubuğundaki <b>Lazer</b> düğmesine bas; parçalar buraya kendiliğinden gelir." : "Rhino ya da SketchUp'taki 3B modelini (OBJ / STL / DAE) veya düz çizilmiş parçalarını (DXF) bırak."} Parçalar otomatik çıkarılır, delikler korunur, numaralanır ve seçtiğin plakaya en az fireyle yerleştirilir.</p>
          <div class="row gap-s center"><button class="btn" data-sample="3d">Örnek modelle dene</button><button class="btn ghost" id="lzPick">Dosya seç</button></div>
        </div>`;
        stage.querySelector('#lzPick').onclick = () => $('lzFile').click();
        return;
      }
      const all = R.groups.filter(g => g.enabled);
      const nSheets = all.reduce((a, g) => a + g.sheets.length, 0);
      const nParts = R.parts.length;
      const fillAvg = nSheets ? all.reduce((a, g) => a + g.sheets.reduce((b, s) => b + s.fill, 0), 0) / nSheets : 0;
      const cutLen = all.reduce((a, g) => a + g.sheets.reduce((b, s) => b + s.cutLen, 0), 0);
      const tooBig = R.groups.reduce((a, g) => a.concat(g.tooBig.map(p => ({ g, p }))), []);

      let h = `<div class="statsbar">
        <div class="stats">
          <div class="stat"><b>${nParts}</b><span>parça</span></div>
          <div class="stat"><b>${nSheets}</b><span>plaka</span></div>
          <div class="stat"><b>%${fmt(fillAvg * 100, 0)}</b><span>ort. doluluk</span></div>
          <div class="stat"><b>${fmt(cutLen / 1000, 1)} m</b><span>kesim yolu</span></div>
        </div>
        <div class="exports">
          <button class="btn" data-exp="dxfzip" ${nSheets ? '' : 'disabled'}>DXF indir (.zip)</button>
          <button class="btn ghost" data-exp="svgzip" ${nSheets ? '' : 'disabled'}>SVG (.zip)</button>
          <button class="btn ghost" data-exp="onedxf" ${nSheets ? '' : 'disabled'} title="Tüm plakalar yan yana, tek dosyada">Tek DXF</button>
          <button class="btn ghost" data-exp="csv" ${nParts ? '' : 'disabled'}>Parça listesi</button>
        </div>
      </div>
      <div class="legend"><span><i class="sw cut"></i>Kesim (kırmızı · RGB 255,0,0)</span><span><i class="sw eng"></i>Kazıma (mavi · RGB 0,0,255)</span><span class="muted">Çizgi kalınlığı 0,01 mm · ölçü birimi mm</span></div>`;

      if (R.warnings.length || tooBig.length) {
        h += `<div class="warns">`;
        for (const t of tooBig) h += `<div class="warn bad">⚠ <b>${t.p.labelText}</b> (${fmt(t.p.w, 0)} × ${fmt(t.p.h, 0)} mm) plakaya sığmıyor — ölçeği kontrol et, daha büyük plaka seç ya da parçayı modelde böl.</div>`;
        for (const w of R.warnings) h += `<div class="warn">${esc(w)}</div>`;
        h += `</div>`;
      }

      for (const g of R.groups) {
        h += `<section class="group" style="--g:${g.color}">
          <header><label class="check"><input type="checkbox" data-group="${esc(g.name)}" ${g.enabled ? 'checked' : ''}>
            <span class="gl">${g.letter}</span><b>${esc(g.name)}</b></label>
            <span class="muted">${g.preps.length} parça${g.enabled ? ` · ${g.sheets.length} plaka` : ' · dahil değil'}</span></header>`;
        if (g.enabled) {
          h += `<div class="sheets">`;
          g.sheets.forEach((sh, i) => {
            h += `<figure class="sheet" data-g="${esc(g.name)}" data-i="${i}">
              <div class="sheet-svg">${sheetSVG(sh, g)}</div>
              <figcaption><span><b>${g.letter} · Plaka ${i + 1}/${g.sheets.length}</b> <span class="muted">${sh.items.length} parça · %${fmt(sh.fill * 100, 0)} dolu</span></span>
                <span class="dl"><button class="btn xs ghost" data-one="dxf">DXF</button><button class="btn xs ghost" data-one="svg">SVG</button></span></figcaption>
            </figure>`;
          });
          h += `</div>`;
        }
        h += `</section>`;
      }

      h += `<details class="ptable"><summary>Parça listesi (${nParts})</summary><div class="tbl-wrap"><table><thead><tr><th>Etiket</th><th>Malzeme</th><th>Ölçü (mm)</th><th>Delik</th><th>Plaka</th><th>Kaynak</th></tr></thead><tbody>`;
      for (const g of R.groups) for (const p of g.preps) {
        h += `<tr><td><b>${p.labelText}</b></td><td>${esc(g.name)}</td><td>${fmt(p.w)} × ${fmt(p.h)}</td><td>${p.holes.length || ''}</td><td>${g.enabled && p.sheetNo ? g.letter + '-' + p.sheetNo : '—'}</td><td class="muted">${esc(p.src.objName || p.src.layer || '')}</td></tr>`;
      }
      h += `</tbody></table></div></details>`;
      stage.innerHTML = h;
    }

    function sheetSVG(sh, g, big) {
      const W = sh.W, H = sh.H, s = S.set;
      let body = '';
      for (const it of sh.items) {
        const geo = it.geo;
        const closed = geo.cut.filter(c => c.closed);
        const d = closed.map(c => 'M' + c.pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + 'Z').join('');
        const open = geo.cut.filter(c => !c.closed).map(c => 'M' + c.pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L')).join('');
        const eng = geo.eng.map(c => 'M' + c.pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + (c.closed ? 'Z' : '')).join('');
        body += `<g class="pt"><title>${it.prep.labelText} — ${fmt(it.prep.w)} × ${fmt(it.prep.h)} mm${it.prep.src.objName ? ' · ' + esc(it.prep.src.objName) : ''}</title>
          <path d="${d}" class="pf" fill-rule="evenodd"/>${open ? `<path d="${open}" class="pc"/>` : ''}${eng ? `<path d="${eng}" class="pe"/>` : ''}</g>`;
      }
      const m = s.margin;
      return `<svg viewBox="0 0 ${W} ${H}" class="${big ? 'big' : ''}" preserveAspectRatio="xMidYMid meet">
        <rect x="0" y="0" width="${W}" height="${H}" class="mat"/>
        <rect x="${m}" y="${m}" width="${Math.max(0, W - 2 * m)}" height="${Math.max(0, H - 2 * m)}" class="mg"/>
        <g transform="matrix(1 0 0 -1 0 ${H})">${body}</g></svg>`;
    }

    /* ---------- Sahne etkileşimleri ---------- */
    stage.addEventListener('change', e => {
      const gname = e.target.dataset.group; if (gname == null) return;
      if (e.target.checked) S.groupsOff.delete(gname); else S.groupsOff.add(gname);
      schedule(0);
    });
    stage.addEventListener('click', e => {
      const exp = e.target.closest('[data-exp]');
      if (exp) return doExport(exp.dataset.exp);
      const one = e.target.closest('[data-one]');
      const fig = e.target.closest('.sheet');
      if (!fig) return;
      const g = S.result.groups.find(x => x.name === fig.dataset.g), sh = g.sheets[+fig.dataset.i];
      if (one) return exportOne(g, sh, +fig.dataset.i, one.dataset.one);
      openSheet(g, +fig.dataset.i);
    });

    function fileBase(g, i) { return `${g.letter}_${safeName(g.name)}_plaka-${String(i + 1).padStart(2, '0')}`; }
    function exportOne(g, sh, i, kind) {
      const o = { border: S.set.border };
      if (kind === 'dxf') EA.exporter.download(fileBase(g, i) + '.dxf', EA.exporter.dxf(sh.geo, sh.W, sh.H, o), 'application/dxf');
      else EA.exporter.download(fileBase(g, i) + '.svg', EA.exporter.svg(sh.geo, sh.W, sh.H, o), 'image/svg+xml');
    }
    function csvRows() {
      const rows = [['Etiket', 'Malzeme', 'En (mm)', 'Boy (mm)', 'Delik', 'Plaka', 'Kaynak']];
      for (const g of S.result.groups) for (const p of g.preps) rows.push([p.labelText, g.name, fmt(p.w), fmt(p.h), p.holes.length, g.enabled && p.sheetNo ? g.letter + '-' + p.sheetNo : '', p.src.objName || p.src.layer || '']);
      return rows;
    }
    function stamp() { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); }
    function doExport(kind) {
      const R = S.result; if (!R) return;
      const o = { border: S.set.border };
      const groups = R.groups.filter(g => g.enabled);
      if (kind === 'csv') return EA.exporter.download('parca_listesi.csv', EA.exporter.csv(csvRows()), 'text/csv');
      if (kind === 'onedxf') {
        const gap = 20; let ox = 0; const geo = { cut: [], eng: [] }; let maxH = 0;
        const borders = [];
        for (const g of groups) g.sheets.forEach(sh => {
          const sh2 = p => p.map(q => [q[0] + ox, q[1]]);
          geo.cut.push(...sh.geo.cut.map(c => ({ pts: sh2(c.pts), closed: c.closed })));
          geo.eng.push(...sh.geo.eng.map(c => ({ pts: sh2(c.pts), closed: c.closed })));
          borders.push([[ox, 0], [ox + sh.W, 0], [ox + sh.W, sh.H], [ox, sh.H]]);
          ox += sh.W + gap; maxH = Math.max(maxH, sh.H);
        });
        // plaka sınırları ayrı, kesilmeyen yeşil katmanda
        const txt = EA.exporter.dxf(geo, ox - gap, maxH, { borders });
        return EA.exporter.download(`lazer_tum-plakalar_${stamp()}.dxf`, txt, 'application/dxf');
      }
      const files = [];
      for (const g of groups) g.sheets.forEach((sh, i) => {
        if (kind === 'dxfzip') files.push({ name: fileBase(g, i) + '.dxf', data: EA.exporter.dxf(sh.geo, sh.W, sh.H, o) });
        else files.push({ name: fileBase(g, i) + '.svg', data: EA.exporter.svg(sh.geo, sh.W, sh.H, o) });
      });
      files.push({ name: 'parca_listesi.csv', data: EA.exporter.csv(csvRows()) });
      EA.exporter.download(`lazer_${kind === 'dxfzip' ? 'dxf' : 'svg'}_${stamp()}.zip`, EA.exporter.zip(files));
    }

    /* ---------- Modal ---------- */
    const modal = $('lzModal');
    function openModal(html) { modal.querySelector('.modal-body').innerHTML = html; modal.hidden = false; }
    modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.modal-x')) modal.hidden = true; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') modal.hidden = true; });
    function openSheet(g, i) {
      const sh = g.sheets[i];
      openModal(`<h3 style="--g:${g.color}"><span class="gl">${g.letter}</span> ${esc(g.name)} · Plaka ${i + 1}/${g.sheets.length} <span class="muted">${sh.W} × ${sh.H} mm · %${fmt(sh.fill * 100, 0)} dolu</span></h3>
        <div class="sheet-big">${sheetSVG(sh, g, true)}</div>
        <p class="muted">Parçanın üzerine gelince etiketi ve ölçüsü görünür.</p>`);
    }
    $('lzHelp').addEventListener('click', () => openModal(HELP));

    function toast(msg, bad) {
      const t = document.createElement('div');
      t.className = 'toast' + (bad ? ' bad' : '');
      t.textContent = msg; document.body.appendChild(t);
      setTimeout(() => t.classList.add('show'), 10);
      setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 4200);
    }

    /* SketchUp eklentisi penceresinden gelen parçaları al (aynı ad varsa yenisiyle değiştir) */
    EA.lazerApi = {
      addText(name, text) {
        S.files = S.files.filter(f => f.name !== name);
        return addFiles([new File([text], name, { type: 'text/plain' })]);
      }
    };
    syncInputs();
    renderStage();
    if (window.sketchup && typeof window.sketchup.ebruHazir === 'function') window.sketchup.ebruHazir();
    if (EA.handoff && EA.handoff.lazer) { const h = EA.handoff.lazer; EA.handoff.lazer = null; EA.lazerApi.addText(h.name, h.text); } // Model Üretici'den
    return () => { clearTimeout(timer); delete EA.lazerApi; };
  }

  const HELP = `<h3>Rhino / SketchUp'tan dosyayı nasıl alırım?</h3>
  <div class="help">
    <div class="help-col">
      <h4>A · 3B modelden <span class="tag">önerilen</span></h4>
      <ol>
        <li>Lazerde kesilecek her parça Rhino'da <b>ayrı bir katı nesne</b> olsun (duvar, döşeme, kot katmanı…). Kalınlık = malzeme kalınlığı × ölçek.</li>
        <li>Parçaları seç → <code>Dosya › Seçileni Dışa Aktar</code> (<code>_Export</code>) → dosya türü <b>OBJ</b> (veya STL).</li>
        <li>Mesh ayarı için varsayılan değerler yeterli; düz yüzler her zaman birebir aktarılır.</li>
        <li>Dosyayı buraya bırak, <b>birim</b> (Rhino'daki model birimi) ve <b>maket ölçeği</b>ni seç.</li>
      </ol>
      <p>Uygulama her nesnenin en büyük düz yüzünü bulur, pencere/kapı boşluklarını delik olarak korur ve parçaları <b>kalınlıklarına göre</b> malzeme gruplarına ayırır (ör. 2 mm karton, 3 mm MDF).</p>
    </div>
    <div class="help-col">
      <h4>B · Düz çizilmiş parçalardan</h4>
      <ol>
        <li>Parçalar Rhino'da üstten (Top) düz çizilmiş olsun.</li>
        <li>Seç → <code>Seçileni Dışa Aktar</code> → <b>DXF</b> → şema olarak "Default" ya da "R12 Lines &amp; Arcs".</li>
        <li>Katman paneli: kapalı çizgiler <b>kesilir</b>, açık çizgiler <b>kazınır</b>. Bir katmanı tamamen kazıma yapmak için "Kazı" seç. Adında <i>kazıma</i> geçen katmanlar otomatik kazınır.</li>
      </ol>
    </div>
  </div>
  <h4>SketchUp'tan</h4>
  <div class="help">
    <div class="help-col">
      <p><b>Eklentiyle (en hızlısı):</b> Ebru Atölye eklentisi kuruluysa kesilecek grupları seç, araç çubuğundaki <b>Lazer</b> düğmesine bas. Bu araç SketchUp'ın içinde, parçalar yüklenmiş olarak açılır. İndirdiğin dosyaları nereye kaydedeceğini SketchUp sorar.</p>
    </div>
    <div class="help-col">
      <p><b>Eklentisiz:</b> Parçaları seç → <code>File › Export › 3D Model</code> → dosya türü <b>COLLADA (.dae)</b>. Options'ta "Export only selection set" işaretle → kaydet ve dosyayı buraya bırak. Birim kendiliğinden tanınır. Her grup ya da bileşen ayrı bir parça olur.</p>
    </div>
  </div>
  <h4>İpuçları</h4>
  <ul class="tips">
    <li><b>BooleanUnion</b> ile birleştirilmiş duvarlar tek parça sayılır — lazer için duvarları ayrı nesne olarak tut.</li>
    <li>Ölçek ya da birim yanlışsa uyarı çıkar; parça listesinde her parçanın mm ölçüsü yazar.</li>
    <li>Ahşap damarı veya doku yönü önemliyse "Döndürme — yönü koru" seç.</li>
    <li>Çıktıda kesim <span style="color:var(--cut)">kırmızı</span>, kazıma <span style="color:var(--eng)">mavi</span>, çizgi kalınlığı 0,01 mm'dir; çoğu lazer atölyesinin istediği standart budur.</li>
  </ul>`;

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'lazer',
    title: 'Lazer Kesim Hazırlayıcı',
    desc: 'Rhino modelini parçalara ayırır, delikleri korur, numaralar ve plakalara en az fireyle dizer. DXF / SVG verir.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="6" width="24" height="20" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="8" y="10" width="7" height="6" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="18" y="10" width="6" height="12" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 20h7" stroke="currentColor" stroke-width="1.6"/></svg>',
    mount
  });
})();
