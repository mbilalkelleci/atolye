/* Araç 5: Pafta — görsel, DXF çizim ve 3B modelden görünüş üretir; seçilen kâğıda otomatik dizer, PNG / PDF verir */
(function () {
  const STORE = 'ea.pafta.v1';
  const PAPERS = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297], '50×70': [500, 700], '70×100': [700, 1000] };
  const FIELDS = [['proje', 'Proje adı'], ['ogrenci', 'Öğrenci'], ['ders', 'Ders / yürütücü'], ['olcek', 'Ölçek'], ['tarih', 'Tarih'], ['no', 'Pafta no']];
  const FINAL = 2600, LIVE = 820; // model / çizim görünüşlerinin uzun kenarı (piksel)
  const VIEW_LABEL = {
    'aks-os': 'Aksonometri', 'aks-ol': 'Aksonometri', 'aks-as': 'Aksonometri', 'aks-al': 'Aksonometri',
    ust: 'Vaziyet planı', on: 'Ön görünüş', arka: 'Arka görünüş', sag: 'Sağ görünüş', sol: 'Sol görünüş',
    plan: 'Plan', 'kesit-on': 'Kesit A-A', 'kesit-yan': 'Kesit B-B'
  };
  const UNITS = [['', 'Bilinmiyor (ölçek çubuğu çizilmez)'], ['1', 'Milimetre'], ['10', 'Santimetre'], ['1000', 'Metre'], ['25.4', 'İnç']];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };
  const uid = () => Math.random().toString(36).slice(2);
  const tick = () => new Promise(r => setTimeout(r, 30));

  function defaults() {
    return {
      v: 2, paper: 'A1', orient: 'yatay', margin: 15, gap: 6, mode: 'sunum', cols: 0, fit: 'cover', frame: true, labels: true,
      band: true, bandH: 28, fields: { proje: '', ogrenci: '', ders: '', olcek: '', tarih: new Date().toLocaleDateString('tr-TR'), no: '1/1' }
    };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (s) {
        if (!s.v) { s.v = 2; s.mode = 'sunum'; s.labels = true; } // eski kayıt: yeni sunum düzenine bir kez geç
        return Object.assign(defaults(), s, { fields: Object.assign(defaults().fields, s.fields || {}) });
      }
    } catch (e) { /* yok say */ }
    return defaults();
  }
  function save(S) { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* yok say */ } }

  function paperSize(S) {
    const [a, b] = PAPERS[S.paper] || PAPERS.A1;
    return S.orient === 'yatay' ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
  }

  /* ---------- yerleşim (mm cinsinden kutular) ---------- */
  function contentBox(S) {
    const [PW, PH] = paperSize(S);
    const m = S.margin;
    const bandSpace = S.band ? S.bandH + S.gap : 0;
    return { x: m, y: m, w: PW - 2 * m, h: PH - 2 * m - bandSpace, PW, PH };
  }

  // Düzgün satırlar: her satır tam genişlik, görsellerin oranları korunur
  function rowsLayout(items, box, g) {
    const ar = items.map(it => it.w / it.h);
    const build = h => {
      const rows = [];
      let row = [], sum = 0;
      items.forEach((it, i) => {
        row.push(i); sum += ar[i];
        if (sum * h + g * (row.length - 1) >= box.w) {
          rows.push({ idx: row, h: (box.w - g * (row.length - 1)) / sum, full: true });
          row = []; sum = 0;
        }
      });
      if (row.length) rows.push({ idx: row, h, full: false });
      return { rows, total: rows.reduce((s, r) => s + r.h, 0) + g * Math.max(0, rows.length - 1) };
    };
    let lo = 1, hi = box.h, best = build(lo);
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2, r = build(mid);
      if (r.total <= box.h) { best = r; lo = mid; } else hi = mid;
    }
    const out = [];
    let y = box.y + Math.max(0, (box.h - best.total) / 2);
    for (const r of best.rows) {
      const rowW = r.idx.reduce((s, i) => s + ar[i] * r.h, 0) + g * (r.idx.length - 1);
      let x = box.x + (box.w - rowW) / 2;
      for (const i of r.idx) { const w = ar[i] * r.h; out[i] = { x, y, w, h: r.h }; x += w + g; }
      y += r.h + g;
    }
    return out;
  }

  // Izgara: eşit hücreler, "geniş" görseller iki sütun kaplar
  function gridLayout(items, box, g, colsSetting) {
    const n = items.length;
    let c = colsSetting || Math.max(1, Math.round(Math.sqrt(n * box.w / box.h)));
    c = Math.min(c, Math.max(1, items.reduce((s, it) => s + Math.min(it.span || 1, c), 0)));
    const cw = (box.w - g * (c - 1)) / c;
    const pos = [];
    let col = 0, row = 0;
    items.forEach(it => {
      const s = Math.min(it.span || 1, c);
      if (col + s > c) { col = 0; row++; }
      pos.push({ col, row, s });
      col += s;
    });
    const rows = row + 1;
    const ch = (box.h - g * (rows - 1)) / rows;
    return pos.map(p => ({ x: box.x + p.col * (cw + g), y: box.y + p.row * (ch + g), w: p.s * cw + (p.s - 1) * g, h: ch }));
  }

  // Sunum: ilk görsel büyük (solda ya da üstte), kalanlar yanında / altında satırlara dizilir.
  // Birkaç aday dener, kâğıdı en iyi dolduranı seçer.
  function sunumLayout(items, box, g) {
    if (items.length < 2) return rowsLayout(items, box, g);
    const hero = items[0], rest = items.slice(1), ar0 = hero.w / hero.h;
    const area = (it, r) => { const s = Math.min(r.w / it.w, r.h / it.h); return it.w * s * it.h * s; };
    let best = null, bestScore = -1;
    for (const frac of [0.46, 0.54, 0.62, 0.7]) {
      const cands = [];
      const hw = Math.min(box.w * frac, box.h * ar0);
      if (box.w - hw - g > box.w * 0.18) cands.push([{ x: box.x, y: box.y, w: hw, h: box.h }, { x: box.x + hw + g, y: box.y, w: box.w - hw - g, h: box.h }]);
      const hh = Math.min(box.h * frac, box.w / ar0);
      if (box.h - hh - g > box.h * 0.18) cands.push([{ x: box.x, y: box.y, w: box.w, h: hh }, { x: box.x, y: box.y + hh + g, w: box.w, h: box.h - hh - g }]);
      for (const [hr, rb] of cands) {
        const rr = rowsLayout(rest, rb, g);
        const heroA = area(hero, hr);
        const restA = rest.map((it, i) => area(it, rr[i]));
        // büyük görsel öne çıksın ama kalanlar pul gibi kalmasın
        const score = heroA + restA.reduce((s, a) => s + a, 0) + 0.6 * Math.min(heroA, Math.min.apply(null, restA) * rest.length * 1.5);
        if (score > bestScore) { bestScore = score; best = [hr].concat(rr); }
      }
    }
    return best || rowsLayout(items, box, g);
  }

  function layout(S, items, box) {
    if (!items.length) return [];
    if (S.mode === 'grid') return gridLayout(items, box, S.gap, S.cols);
    if (S.mode === 'sunum') return sunumLayout(items, box, S.gap);
    return rowsLayout(items, box, S.gap);
  }

  /* ---------- çizim ---------- */
  function draw(ctx, S, items, pxPerMm) {
    const [PW, PH] = paperSize(S);
    const k = pxPerMm;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PW * k, PH * k);
    const box = contentBox(S);
    const rects = layout(S, items, box);
    const tabH = S.labels ? Math.max(4, Math.min(PW, PH) / 105) : 0; // etiket yüksekliği (mm)
    const tabGap = tabH ? tabH * 0.25 : 0;
    ctx.imageSmoothingQuality = 'high';
    items.forEach((it, i) => {
      const r = rects[i]; if (!r) return;
      const top = it.name && tabH ? tabH + tabGap : 0;
      const dx = r.x * k, dy = (r.y + top) * k, dw = r.w * k, dh = Math.max(1, (r.h - top) * k);
      let lx = dx, ly = r.y * k;
      if (S.mode === 'grid' && S.fit === 'cover') {
        const s = Math.max(dw / it.w, dh / it.h);
        const sw = dw / s, sh = dh / s;
        ctx.drawImage(it.img, (it.w - sw) / 2, (it.h - sh) / 2, sw, sh, dx, dy, dw, dh);
      } else {
        const s = Math.min(dw / it.w, dh / it.h);
        const w = it.w * s, h = it.h * s;
        lx = dx + (dw - w) / 2;
        const iy = dy + (dh - h) / 2;
        ly = iy - top * k; // etiket görselin hemen üstünde dursun
        ctx.drawImage(it.img, lx, iy, w, h);
      }
      if (top) { // siyah kutu etiket; ilk görselde vurgu rengi
        const th = tabH * k, fs = th * 0.56;
        ctx.font = `700 ${fs}px Archivo, system-ui, sans-serif`;
        const text = it.name.toLocaleUpperCase('tr-TR');
        const tw = Math.min(dw, ctx.measureText(text).width + th * 0.9);
        ctx.fillStyle = i === 0 ? '#cfe02b' : '#0e0e0e';
        ctx.fillRect(lx, ly, tw, th);
        ctx.fillStyle = i === 0 ? '#0e0e0e' : '#ffffff';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(text, lx + th * 0.45, ly + th * 0.54, tw - th * 0.9);
        ctx.textBaseline = 'alphabetic';
      }
    });
    if (!items.length) {
      ctx.fillStyle = '#9a9a9a';
      ctx.font = `${Math.max(10, 9 * k)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Model, çizim ve görselleri buraya bırak', PW * k / 2, (box.y + box.h / 2) * k);
    }
    ctx.strokeStyle = '#1f1e1c';
    if (S.frame) { ctx.lineWidth = Math.max(1, 0.5 * k); ctx.strokeRect((S.margin / 2) * k, (S.margin / 2) * k, (PW - S.margin) * k, (PH - S.margin) * k); }
    if (S.band) {
      const by = (PH - S.margin - S.bandH) * k, bx = S.margin * k, bw = (PW - 2 * S.margin) * k, bh = S.bandH * k;
      ctx.lineWidth = Math.max(1, 0.35 * k);
      ctx.strokeRect(bx, by, bw, bh);
      // sütunlar: proje adı geniş, diğerleri eşit
      const weights = [3, 1.6, 1.6, 0.8, 0.9, 0.7];
      const tot = weights.reduce((a, b) => a + b, 0);
      let x = bx;
      FIELDS.forEach(([key, label], i) => {
        const w = bw * weights[i] / tot;
        if (i) { ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, by + bh); ctx.stroke(); }
        const pad = 2.5 * k;
        ctx.fillStyle = '#7a746a';
        ctx.textAlign = 'left';
        ctx.font = `${Math.max(6, 2.6 * k)}px system-ui, sans-serif`;
        ctx.fillText(label.toLocaleUpperCase('tr-TR'), x + pad, by + pad + 2.6 * k);
        ctx.fillStyle = '#1f1e1c';
        const size = Math.min(bh * (i === 0 ? 0.36 : 0.26), (w - 2 * pad) / Math.max(4, (S.fields[key] || '').length * 0.55));
        ctx.font = `${i === 0 ? 700 : 500} ${Math.max(6, size)}px system-ui, sans-serif`;
        ctx.fillText(S.fields[key] || '', x + pad, by + bh - pad * 1.4, w - 2 * pad);
        x += w;
      });
    }
    ctx.restore();
  }

  /* ---------- PDF (tek sayfa, JPEG gömülü) ---------- */
  async function pdfFromCanvas(canvas, PWmm, PHmm) {
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92));
    const jpg = new Uint8Array(await blob.arrayBuffer());
    const pt = v => (v * 72 / 25.4).toFixed(2);
    const W = pt(PWmm), H = pt(PHmm);
    const enc = new TextEncoder();
    const parts = [], offsets = [];
    let len = 0;
    const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offsets[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
    obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
    obj(4, () => { add(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); add(jpg); add('\nendstream'); });
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(5, () => add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    const xref = len;
    let x = 'xref\n0 6\n0000000000 65535 f \n';
    for (let i = 1; i <= 5; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    add(x + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  function thumbOf(c) {
    const t = document.createElement('canvas');
    t.width = 132; t.height = 96;
    const x = t.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 132, 96);
    const s = Math.min(132 / c.width, 96 / c.height);
    x.drawImage(c, (132 - c.width * s) / 2, (96 - c.height * s) / 2, c.width * s, c.height * s);
    return t.toDataURL('image/png');
  }

  function mount(root) {
    const R = EA.render3d;
    const S = load();
    const items = [];   // { id, kind: 'image'|'model'|'dxf', name, url, img, w, h, span, srcId, o }
    const sources = {}; // model: { name, meshes, scene, unitMm, yUp } · dxf: { name, paths, layers, unitMm }
    root.innerHTML = `
    <div class="tp">
      <aside class="tp-side">
        <section class="card">
          <h3><span class="num">1</span>Malzemeler</h3>
          <label class="drop" id="pfDrop">
            <input type="file" id="pfFile" accept="image/*,.dae,.obj,.stl,.dxf" multiple hidden>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 16V4m0 0-4 4m4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span><b>Model, çizim, görsel sürükle</b><br><small>3B model: DAE · OBJ · STL — çizim: DXF — görsel: PNG · JPG · SVG</small></span>
          </label>
          <div class="pill" id="pfBusy" style="margin-top:8px"></div>
          <div id="pfList" class="thumbs"></div>
          <p class="hint"><b>3B model</b> bırakınca aksonometri, vaziyet ve cepheler kendiliğinden çizilir; <b>⚙</b> ile görünüşü, stili, kesit yerini değiştir, <b>＋</b> ile aynı modelden yeni görünüş (plan, kesit…) ekle. Yazı kutusu paftadaki etikettir.</p>
          <button class="link" id="pfSample">Örnek modelle dene</button>
        </section>
        <section class="card">
          <h3><span class="num">2</span>Kâğıt</h3>
          <div class="grid2">
            <label>Boyut<select id="pfPaper">${Object.keys(PAPERS).map(p => `<option>${p}</option>`).join('')}</select></label>
            <label>Yön<select id="pfOrient"><option value="yatay">Yatay</option><option value="dikey">Dikey</option></select></label>
            <label>Kenar boşluğu (mm)<input id="pfMargin" type="number" min="0" step="1"></label>
            <label>Görsel arası (mm)<input id="pfGap" type="number" min="0" step="1"></label>
          </div>
          <label class="check" style="margin-top:10px"><input type="checkbox" id="pfFrame"> Pafta çerçevesi</label>
        </section>
        <section class="card">
          <h3><span class="num">3</span>Dizim</h3>
          <select id="pfMode">
            <option value="sunum">Sunum (ilk görsel büyük)</option>
            <option value="rows">Otomatik satırlar (oranlar korunur)</option>
            <option value="grid">Izgara (eşit hücreler)</option>
          </select>
          <div id="pfGridOpts" class="grid2">
            <label>Sütun<select id="pfCols"><option value="0">Otomatik</option>${[1, 2, 3, 4, 5, 6].map(n => `<option>${n}</option>`).join('')}</select></label>
            <label>Hücreye yerleşim<select id="pfFit"><option value="cover">Doldur (kırp)</option><option value="contain">Sığdır</option></select></label>
          </div>
          <label class="check" style="margin-top:10px"><input type="checkbox" id="pfLabels"> Görsellerin üstüne etiket yaz</label>
        </section>
        <section class="card">
          <h3><span class="num">4</span>Başlık bandı</h3>
          <label class="check"><input type="checkbox" id="pfBand"> Alt kısma başlık bandı ekle</label>
          <div class="grid2" id="pfFields">${FIELDS.map(([k, l]) => `<label>${l}<input data-f="${k}" type="text"></label>`).join('')}</div>
        </section>
      </aside>
      <main class="tp-main">
        <div class="statsbar">
          <div class="stats"><div class="stat"><b id="pfCount">0</b><span>görsel</span></div><div class="stat"><b id="pfSize"></b><span>kâğıt</span></div></div>
          <div class="exports">
            <select id="pfDpi" class="w-auto"><option value="150">150 dpi</option><option value="200">200 dpi</option><option value="300">300 dpi</option></select>
            <button class="btn" id="pfPdf">PDF indir</button>
            <button class="btn ghost" id="pfPng">PNG indir</button>
          </div>
        </div>
        <div class="sheet-wrap" id="pfWrap"><canvas id="pfCanvas"></canvas></div>
        <p class="hint" id="pfNote"></p>
      </main>
    </div>
    <div class="modal" id="pfModal" hidden><div class="modal-box"><button class="modal-x" aria-label="Kapat">×</button><div class="modal-body"></div></div></div>`;
    const $ = id => root.querySelector('#' + id);
    const busy = t => { $('pfBusy').textContent = t || ''; };

    function sync() {
      $('pfPaper').value = S.paper; $('pfOrient').value = S.orient; $('pfMargin').value = S.margin; $('pfGap').value = S.gap;
      $('pfFrame').checked = S.frame; $('pfMode').value = S.mode; $('pfCols').value = S.cols; $('pfFit').value = S.fit; $('pfBand').checked = S.band;
      $('pfLabels').checked = S.labels;
      $('pfGridOpts').hidden = S.mode !== 'grid';
      $('pfFields').hidden = !S.band;
      root.querySelectorAll('[data-f]').forEach(i => { i.value = S.fields[i.dataset.f] || ''; });
    }

    function renderList() {
      $('pfCount').textContent = items.length;
      $('pfList').innerHTML = items.map((it, i) => `
        <div class="thumb" data-id="${it.id}">
          <img src="${it.url}" alt="">
          <input class="thumb-name" type="text" value="${esc(it.name)}" title="Paftadaki etiket" aria-label="Etiket">
          <span class="task-btns">
            ${it.kind !== 'image' ? '<button class="icon" data-ed title="Görünüş ayarları">⚙</button>' : ''}
            ${it.kind === 'model' ? '<button class="icon" data-add title="Bu modelden yeni görünüş ekle">＋</button>' : ''}
            ${S.mode === 'grid' ? `<button class="icon ${it.span > 1 ? 'on' : ''}" data-span title="Geniş (2 sütun)">⇔</button>` : ''}
            <button class="icon" data-mv="-1" ${i === 0 ? 'disabled' : ''} title="Öne al">↑</button>
            <button class="icon" data-mv="1" ${i === items.length - 1 ? 'disabled' : ''} title="Arkaya al">↓</button>
            <button class="icon" data-del title="Kaldır">×</button>
          </span>
        </div>`).join('');
    }

    function renderPreview() {
      const [PW, PH] = paperSize(S);
      $('pfSize').textContent = `${S.paper} ${S.orient}`;
      const wrap = $('pfWrap');
      const maxW = Math.max(200, wrap.clientWidth - 24);
      const maxH = Math.max(260, window.innerHeight - 220);
      const k = Math.min(maxW / PW, maxH / PH);
      const c = $('pfCanvas');
      const dpr = window.devicePixelRatio || 1;
      c.width = Math.round(PW * k * dpr); c.height = Math.round(PH * k * dpr);
      c.style.width = Math.round(PW * k) + 'px'; c.style.height = Math.round(PH * k) + 'px';
      const ctx = c.getContext('2d');
      draw(ctx, S, items, k * dpr);
    }

    function all() { save(S); sync(); renderList(); renderPreview(); }

    /* ----- model / çizim görünüşleri ----- */
    function renderItem(it, px, o, src) {
      o = o || it.o; src = src || sources[it.srcId];
      if (it.kind === 'model') return R.render(src.scene, Object.assign({}, o, { px }));
      return R.drawPaths(src.paths, { px, line: o.line, hidden: o.hidden, unitMm: src.unitMm });
    }
    function refresh(it) {
      const c = renderItem(it, FINAL);
      it.img = c; it.w = c.width; it.h = c.height; it.url = thumbOf(c);
    }
    function defaultCut(src, view) {
      return view === 'plan' ? R.suggestPlanCut(src.scene) : 0.5; // plan: duvarların en iyi kesildiği kot
    }
    function labelFor(src, view) {
      const many = Object.values(sources).filter(s => s.scene).length > 1;
      return VIEW_LABEL[view] + (many ? ' · ' + src.name : '');
    }
    function newModelItem(srcId, view) {
      const src = sources[srcId];
      return { id: uid(), kind: 'model', srcId, name: labelFor(src, view), span: 1, o: { view, style: 'maket', cut: defaultCut(src, view), line: 1 } };
    }

    // 3B model: dört görünüşü kendiliğinden çiz (dosyadan ya da Model Üretici'den gelir)
    async function addModel(base, meshes, unitMm, label) {
      const id = uid(), nTri = meshes.reduce((s, m) => s + m.tris.length, 0);
      label = label || base;
      const src = sources[id] = { name: base, meshes, unitMm: unitMm || null, yUp: false, scene: null };
      busy(`${label}: model hazırlanıyor (${nTri.toLocaleString('tr-TR')} üçgen)…`); await tick();
      src.scene = R.prepare(src.meshes, { yUp: false, unitMm: src.unitMm });
      for (const v of ['aks-os', 'ust', 'on', 'sag']) {
        busy(`${label}: ${VIEW_LABEL[v].toLocaleLowerCase('tr-TR')} çiziliyor…`); await tick();
        const it = newModelItem(id, v);
        refresh(it); items.push(it);
        renderList(); renderPreview();
      }
    }

    async function addCad(file, unitOverride) {
      busy(`${file.name} okunuyor…`); await tick();
      const res = await EA.parsers.parseFile(file);
      const nTri = res.meshes.reduce((s, m) => s + m.tris.length, 0);
      const base = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      if (!nTri && !res.paths.length) throw new Error('içinde çizgi ya da yüzey bulunamadı');
      const id = uid();
      if (nTri && nTri >= res.paths.length) await addModel(base, res.meshes, unitOverride || res.unitMm || null, file.name);
      else {
        const layers = Array.from(new Set(res.paths.map(p => p.layer || '0')));
        sources[id] = { name: base, paths: res.paths.map(p => Object.assign({}, p, { layer: p.layer || '0' })), layers, unitMm: res.unitMm || null };
        const it = { id: uid(), kind: 'dxf', srcId: id, name: base, span: 1, o: { line: 1, hidden: {} } };
        refresh(it); items.push(it);
      }
    }

    async function addImage(file) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      try { await img.decode(); } catch (e) { URL.revokeObjectURL(url); throw new Error('görsel açılamadı'); }
      items.push({ id: uid(), kind: 'image', name: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), url, img, w: img.naturalWidth || 1000, h: img.naturalHeight || 700, span: 1 });
    }

    let working = false;
    async function addFiles(files, unitOverride) {
      if (working) return;
      working = true;
      const errs = [];
      for (const file of files) {
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        try {
          if (['dxf', 'dae', 'obj', 'stl', 'skp'].includes(ext)) await addCad(file, unitOverride);
          else if (/^image\//.test(file.type) || /^(png|jpe?g|svg|webp|gif|bmp)$/.test(ext)) await addImage(file);
          else errs.push(`${file.name}: bu dosya türü desteklenmiyor`);
        } catch (e) { console.error(e); errs.push(`${file.name}: ${e.message}`); }
      }
      working = false;
      busy(''); renderList(); renderPreview();
      if (errs.length) alert(errs.join('\n'));
    }

    /* ----- görünüş ayarları penceresi ----- */
    const modal = $('pfModal');
    let closeEditor = () => { modal.hidden = true; };
    function openEditor(it) {
      const src = sources[it.srcId];
      const isModel = it.kind === 'model';
      const d = JSON.parse(JSON.stringify(it.o));
      const tmp = Object.assign({}, src); // önizleme için kopya: Uygula denene kadar asıl kaynak değişmez
      const unitOpts = UNITS.slice();
      if (tmp.unitMm && !unitOpts.some(u => +u[0] === tmp.unitMm)) unitOpts.push([String(tmp.unitMm), `Dosyadaki birim (${tmp.unitMm} mm)`]);
      const sel = (id, opts, val) => `<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
      modal.querySelector('.modal-body').innerHTML = `
        <h3>${isModel ? 'Görünüş ayarları' : 'Çizim ayarları'} <span class="tag">${esc(src.name)}</span></h3>
        <div class="pf-ed">
          <div class="pf-ed-view"><canvas id="pfeCanvas"></canvas></div>
          <div class="pf-ed-side">
            ${isModel ? `
            <label>Görünüş${sel('pfeView', R.VIEWS, d.view)}</label>
            <label>Çizim stili${sel('pfeStyle', R.STYLES, d.style)}</label>
            <label id="pfeCutRow">Kesme konumu <span class="mono" id="pfeCutVal"></span><input type="range" id="pfeCut" min="1" max="99" step="0.5" value="${Math.round(d.cut * 100)}"></label>` : ''}
            <label>Çizgi kalınlığı${sel('pfeLine', [['0.6', 'İnce'], ['1', 'Normal'], ['1.6', 'Kalın'], ['2.4', 'Çok kalın']], d.line)}</label>
            <label>${isModel ? 'Model' : 'Çizim'} birimi${sel('pfeUnit', unitOpts, tmp.unitMm || '')}</label>
            ${isModel ? `<label>Dik eksen${sel('pfeUp', [['z', 'Z yukarı (SketchUp, DAE)'], ['y', 'Y yukarı (bazı OBJ / STL dosyaları)']], tmp.yUp ? 'y' : 'z')}</label>` : `
            <div><span class="lbl" style="margin-top:0">Katmanlar</span><div class="pf-layers">${src.layers.map((l, i) => `<label class="check"><input type="checkbox" data-layer="${i}" ${d.hidden[l] ? '' : 'checked'}> ${esc(l)}</label>`).join('')}</div></div>`}
            <p class="hint" id="pfeHint"></p>
            <div class="row gap-s"><button class="btn" id="pfeOk">Uygula</button><button class="btn ghost" id="pfeCancel">Vazgeç</button></div>
          </div>
        </div>`;
      const q = id => modal.querySelector('#' + id);
      let timer = 0;
      function live() {
        if (isModel) {
          const cut = R.isCut(d.view);
          q('pfeCutRow').hidden = !cut;
          if (cut) {
            const sc = tmp.scene, ax = d.view === 'plan' ? 2 : d.view === 'kesit-on' ? 1 : 0;
            const span = sc.max[ax] - sc.min[ax];
            const dist = d.cut * span; // plan: tabandan yukarı; kesitler: bakılan yüzden içeri
            q('pfeCutVal').textContent = tmp.unitMm ? `${(dist * tmp.unitMm / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} m ${d.view === 'plan' ? 'yukarıda' : 'içeride'}` : `%${Math.round(d.cut * 100)}`;
          }
          q('pfeHint').textContent = cut ? 'Kesilen kapalı gövdeler siyah dolgu, tek yüzeyler kalın çizgi olarak çıkar. Kesit ve planlarda gölge çizilmez.'
            : R.isAxo(d.view) ? 'Aksonometride ölçek çubuğu çizilmez.' : '';
        }
        clearTimeout(timer);
        timer = setTimeout(() => {
          const c = renderItem(it, LIVE, d, tmp), cv = q('pfeCanvas');
          if (!cv) return;
          cv.width = c.width; cv.height = c.height;
          cv.getContext('2d').drawImage(c, 0, 0);
        }, 30);
      }
      const onInput = e => {
        const t = e.target;
        if (t.id === 'pfeView') {
          d.view = t.value; d.cut = defaultCut(tmp, d.view);
          q('pfeCut').value = Math.round(d.cut * 100);
          if (it.name === labelFor(src, it.o.view) || it.name === VIEW_LABEL[it.o.view]) d._name = labelFor(src, d.view); // etiketi elle değiştirmediyse
        } else if (t.id === 'pfeStyle') d.style = t.value;
        else if (t.id === 'pfeCut') d.cut = +t.value / 100;
        else if (t.id === 'pfeLine') d.line = +t.value;
        else if (t.id === 'pfeUnit') { tmp.unitMm = +t.value || null; if (tmp.scene) tmp.scene.unitMm = tmp.unitMm; }
        else if (t.id === 'pfeUp') { tmp.yUp = t.value === 'y'; tmp.scene = R.prepare(tmp.meshes, { yUp: tmp.yUp, unitMm: tmp.unitMm }); }
        else if (t.dataset.layer) d.hidden[src.layers[+t.dataset.layer]] = !t.checked;
        else return;
        live();
      };
      const body = modal.querySelector('.modal-body');
      body.oninput = onInput;
      const restoreUnit = src.unitMm;
      closeEditor = () => { clearTimeout(timer); if (src.scene) src.scene.unitMm = restoreUnit; modal.hidden = true; body.innerHTML = ''; };
      q('pfeCancel').onclick = () => closeEditor();
      q('pfeOk').onclick = async () => {
        const shared = tmp.unitMm !== src.unitMm || tmp.yUp !== src.yUp; // aynı kaynağın öteki görünüşlerini de etkiler
        Object.assign(src, tmp);
        if (src.scene) src.scene.unitMm = src.unitMm;
        if (d._name) it.name = d._name;
        delete d._name;
        it.o = d;
        clearTimeout(timer); modal.hidden = true; body.innerHTML = '';
        const todo = shared ? items.filter(x => x.srcId === it.srcId) : [it];
        for (const x of todo) { busy(`${x.name} çiziliyor…`); await tick(); refresh(x); }
        busy(''); renderList(); renderPreview();
      };
      modal.hidden = false;
      live();
    }
    modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.modal-x')) closeEditor(); });
    const onKey = e => { if (e.key === 'Escape' && !modal.hidden) closeEditor(); };
    document.addEventListener('keydown', onKey);

    async function exportAs(kind) {
      if (!items.length) { alert('Önce model, çizim ya da görsel ekle.'); return; }
      const [PW, PH] = paperSize(S);
      let dpi = +$('pfDpi').value;
      const maxPx = 60e6; // tarayıcı bellek sınırı için
      const px = (PW * PH * (dpi / 25.4) ** 2);
      if (px > maxPx) dpi = Math.floor(25.4 * Math.sqrt(maxPx / (PW * PH)));
      const k = dpi / 25.4;
      const c = document.createElement('canvas');
      c.width = Math.round(PW * k); c.height = Math.round(PH * k);
      draw(c.getContext('2d'), S, items, k);
      $('pfNote').textContent = dpi !== +$('pfDpi').value ? `Bu kâğıt boyutunda tarayıcı belleği için çözünürlük ${dpi} dpi'ye düşürüldü.` : '';
      const name = `pafta_${S.paper}_${(S.fields.no || '1').replace(/[^\w-]+/g, '-')}`;
      if (kind === 'png') {
        const blob = await new Promise(r => c.toBlob(r, 'image/png'));
        EA.exporter.download(name + '.png', blob);
      } else {
        EA.exporter.download(name + '.pdf', await pdfFromCanvas(c, PW, PH));
      }
    }

    // olaylar
    $('pfFile').addEventListener('change', e => { addFiles(Array.from(e.target.files)); e.target.value = ''; });
    const drop = $('pfDrop');
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => addFiles(Array.from(e.dataTransfer.files)));
    $('pfWrap').addEventListener('dragover', e => e.preventDefault());
    $('pfWrap').addEventListener('drop', e => { e.preventDefault(); addFiles(Array.from(e.dataTransfer.files)); });
    $('pfSample').addEventListener('click', () => addFiles([EA.samples.house3D()], 1000));
    $('pfList').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || working) return;
      const i = items.findIndex(x => x.id === b.closest('.thumb').dataset.id);
      const it = items[i];
      if (b.dataset.mv) { const j = i + +b.dataset.mv; [items[i], items[j]] = [items[j], items[i]]; }
      else if (b.hasAttribute('data-span')) it.span = it.span > 1 ? 1 : 2;
      else if (b.hasAttribute('data-ed')) { openEditor(it); return; }
      else if (b.hasAttribute('data-add')) {
        // bu modelde henüz olmayan ilk görünüş: önce plan ve kesitler
        const used = new Set(items.filter(x => x.srcId === it.srcId).map(x => x.o.view));
        const next = ['plan', 'kesit-on', 'kesit-yan', 'arka', 'sol', 'aks-ol', 'aks-as', 'aks-al', 'ust', 'on', 'sag', 'aks-os'].find(v => !used.has(v)) || 'plan';
        const n = newModelItem(it.srcId, next);
        busy(`${n.name} çiziliyor…`); await tick();
        refresh(n); busy('');
        let at = i; while (at + 1 < items.length && items[at + 1].srcId === it.srcId) at++;
        items.splice(at + 1, 0, n);
        renderList(); renderPreview();
        openEditor(n);
        return;
      }
      else if (b.hasAttribute('data-del')) {
        if (it.kind === 'image') URL.revokeObjectURL(it.url);
        items.splice(i, 1);
        if (it.srcId && !items.some(x => x.srcId === it.srcId)) delete sources[it.srcId];
      }
      renderList(); renderPreview();
    });
    $('pfList').addEventListener('input', e => {
      const t = e.target;
      if (!t.classList.contains('thumb-name')) return;
      const it = items.find(x => x.id === t.closest('.thumb').dataset.id);
      if (it) { it.name = t.value; renderPreview(); }
    });
    root.querySelector('.tp-side').addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.f) { S.fields[t.dataset.f] = t.value; save(S); renderPreview(); return; }
      const map = { pfMargin: ['margin', 15], pfGap: ['gap', 6] };
      if (map[t.id]) { S[map[t.id][0]] = Math.max(0, num(t.value, map[t.id][1])); save(S); renderPreview(); }
    });
    root.querySelector('.tp-side').addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'pfPaper') S.paper = t.value;
      else if (t.id === 'pfOrient') S.orient = t.value;
      else if (t.id === 'pfFrame') S.frame = t.checked;
      else if (t.id === 'pfMode') S.mode = t.value;
      else if (t.id === 'pfCols') S.cols = +t.value;
      else if (t.id === 'pfFit') S.fit = t.value;
      else if (t.id === 'pfBand') S.band = t.checked;
      else if (t.id === 'pfLabels') S.labels = t.checked;
      else return;
      all();
    });
    $('pfPdf').addEventListener('click', () => exportAs('pdf'));
    $('pfPng').addEventListener('click', () => exportAs('png'));
    const onResize = () => renderPreview();
    window.addEventListener('resize', onResize);
    all();
    if (EA.handoff && EA.handoff.pafta) { // Model Üretici'den gönderilen model
      const h = EA.handoff.pafta; EA.handoff.pafta = null;
      working = true;
      addModel(h.name, h.meshes, h.unitMm).catch(e => { console.error(e); alert(e.message); }).then(() => { working = false; busy(''); renderList(); renderPreview(); });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (root.isConnected) renderPreview(); });
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', onKey);
      items.forEach(it => { if (it.kind === 'image') URL.revokeObjectURL(it.url); });
    };
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'pafta',
    title: 'Pafta Yerleşimi',
    desc: 'Modelini, DXF çizimini ve görsellerini bırak: aksonometri, vaziyet, cephe, plan ve kesit kendiliğinden çizilir, A0–A4 paftaya dizilir; baskıya hazır PDF / PNG al.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="6" width="24" height="20" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="7" y="9" width="10" height="8" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="19" y="9" width="6" height="8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 22h18" stroke="currentColor" stroke-width="1.4"/></svg>',
    mount,
    _test: { rowsLayout, gridLayout, sunumLayout, pdfFromCanvas, draw, paperSize }
  });
})();
