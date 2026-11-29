/* Araç 5: Pafta Yerleşimi — görselleri seçilen kâğıda otomatik dizer, başlık bandı ekler, PNG / PDF verir */
(function () {
  const STORE = 'ea.pafta.v1';
  const PAPERS = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297], '50×70': [500, 700], '70×100': [700, 1000] };
  const FIELDS = [['proje', 'Proje adı'], ['ogrenci', 'Öğrenci'], ['ders', 'Ders / yürütücü'], ['olcek', 'Ölçek'], ['tarih', 'Tarih'], ['no', 'Pafta no']];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };

  function defaults() {
    return {
      paper: 'A1', orient: 'yatay', margin: 15, gap: 6, mode: 'rows', cols: 0, fit: 'cover', frame: true,
      band: true, bandH: 28, fields: { proje: '', ogrenci: '', ders: '', olcek: '', tarih: new Date().toLocaleDateString('tr-TR'), no: '1/1' }
    };
  }
  function load() { try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s) return Object.assign(defaults(), s, { fields: Object.assign(defaults().fields, s.fields || {}) }); } catch (e) { /* yok say */ } return defaults(); }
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

  /* ---------- çizim ---------- */
  function draw(ctx, S, items, pxPerMm) {
    const [PW, PH] = paperSize(S);
    const k = pxPerMm;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PW * k, PH * k);
    const box = contentBox(S);
    const rects = !items.length ? [] : S.mode === 'grid' ? gridLayout(items, box, S.gap, S.cols) : rowsLayout(items, box, S.gap);
    items.forEach((it, i) => {
      const r = rects[i]; if (!r) return;
      const dx = r.x * k, dy = r.y * k, dw = r.w * k, dh = r.h * k;
      if (S.mode === 'grid' && S.fit === 'cover') {
        const s = Math.max(dw / it.w, dh / it.h);
        const sw = dw / s, sh = dh / s;
        ctx.drawImage(it.img, (it.w - sw) / 2, (it.h - sh) / 2, sw, sh, dx, dy, dw, dh);
      } else {
        const s = Math.min(dw / it.w, dh / it.h);
        const w = it.w * s, h = it.h * s;
        ctx.drawImage(it.img, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
      }
    });
    if (!items.length) {
      ctx.fillStyle = '#b9b2a6';
      ctx.font = `${Math.max(10, 9 * k)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Görselleri buraya bırak', PW * k / 2, (box.y + box.h / 2) * k);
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

  function mount(root) {
    const S = load();
    const items = []; // { id, name, url, img, w, h, span }
    root.innerHTML = `
    <div class="tp">
      <aside class="tp-side">
        <section class="card">
          <h3><span class="num">1</span>Görseller</h3>
          <label class="drop" id="pfDrop">
            <input type="file" id="pfFile" accept="image/*" multiple hidden>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 16V4m0 0-4 4m4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span><b>Render, çizim, eskiz sürükle</b><br><small>PNG · JPG · SVG — birden fazla seçebilirsin</small></span>
          </label>
          <div id="pfList" class="thumbs"></div>
          <p class="hint">Sıra = paftadaki sıra (soldan sağa, yukarıdan aşağı). Görseller kaydedilmez; sayfayı kapatınca yeniden eklemen gerekir.</p>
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
            <option value="rows">Otomatik satırlar (oranlar korunur)</option>
            <option value="grid">Izgara (eşit hücreler)</option>
          </select>
          <div id="pfGridOpts" class="grid2">
            <label>Sütun<select id="pfCols"><option value="0">Otomatik</option>${[1, 2, 3, 4, 5, 6].map(n => `<option>${n}</option>`).join('')}</select></label>
            <label>Hücreye yerleşim<select id="pfFit"><option value="cover">Doldur (kırp)</option><option value="contain">Sığdır</option></select></label>
          </div>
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
    </div>`;
    const $ = id => root.querySelector('#' + id);

    function sync() {
      $('pfPaper').value = S.paper; $('pfOrient').value = S.orient; $('pfMargin').value = S.margin; $('pfGap').value = S.gap;
      $('pfFrame').checked = S.frame; $('pfMode').value = S.mode; $('pfCols').value = S.cols; $('pfFit').value = S.fit; $('pfBand').checked = S.band;
      $('pfGridOpts').hidden = S.mode !== 'grid';
      $('pfFields').hidden = !S.band;
      root.querySelectorAll('[data-f]').forEach(i => { i.value = S.fields[i.dataset.f] || ''; });
    }

    function renderList() {
      $('pfCount').textContent = items.length;
      $('pfList').innerHTML = items.map((it, i) => `
        <div class="thumb" data-id="${it.id}">
          <img src="${it.url}" alt="">
          <span class="thumb-name" title="${esc(it.name)}">${esc(it.name)}</span>
          <span class="task-btns">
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

    async function addFiles(files) {
      for (const file of files) {
        if (!/^image\//.test(file.type)) continue;
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.src = url;
        try { await img.decode(); } catch (e) { URL.revokeObjectURL(url); continue; }
        items.push({ id: Math.random().toString(36).slice(2), name: file.name, url, img, w: img.naturalWidth || 1000, h: img.naturalHeight || 700, span: 1 });
      }
      renderList(); renderPreview();
    }

    async function exportAs(kind) {
      if (!items.length) { alert('Önce görsel ekle.'); return; }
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
    $('pfList').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const i = items.findIndex(x => x.id === b.closest('.thumb').dataset.id);
      if (b.dataset.mv) { const j = i + +b.dataset.mv; [items[i], items[j]] = [items[j], items[i]]; }
      else if (b.hasAttribute('data-span')) items[i].span = items[i].span > 1 ? 1 : 2;
      else if (b.hasAttribute('data-del')) { URL.revokeObjectURL(items[i].url); items.splice(i, 1); }
      renderList(); renderPreview();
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
      else return;
      all();
    });
    $('pfPdf').addEventListener('click', () => exportAs('pdf'));
    $('pfPng').addEventListener('click', () => exportAs('png'));
    const onResize = () => renderPreview();
    window.addEventListener('resize', onResize);
    all();
    return () => { window.removeEventListener('resize', onResize); items.forEach(it => URL.revokeObjectURL(it.url)); };
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'pafta',
    title: 'Pafta Yerleşimi',
    desc: 'Render ve çizimlerini sürükle, A0–A4 paftaya otomatik diz, başlık bandı ekle; baskıya hazır PDF / PNG al.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="6" width="24" height="20" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="7" y="9" width="10" height="8" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="19" y="9" width="6" height="8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 22h18" stroke="currentColor" stroke-width="1.4"/></svg>',
    mount,
    _test: { rowsLayout, gridLayout, pdfFromCanvas, draw, paperSize }
  });
})();
