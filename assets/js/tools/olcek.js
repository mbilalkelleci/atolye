/* Araç 3: Ölçek & Birim Çevirici */
(function () {
  const STORE = 'ea.olcek.v1';
  const SCALES = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
  const UNITS = { mm: 1, cm: 10, m: 1000 };
  const PAPERS = [['A0', 841, 1189], ['A1', 594, 841], ['A2', 420, 594], ['A3', 297, 420], ['A4', 210, 297], ['50×70', 500, 700], ['70×100', 700, 1000]];
  const MATERIALS = [
    ['Maket kartonu', [1, 1.5, 2, 3]], ['Mukavva / gri karton', [1, 2, 3]], ['MDF', [2, 3, 4, 6]],
    ['Pleksi (akrilik)', [2, 3, 5]], ['Balsa', [1, 2, 3, 5]], ['Kompozit köpük (foam board)', [3, 5, 10]]
  ];
  // gerçek ölçüler (cm)
  const REFS = [
    ['İnsan boyu', 175], ['Kapı (genişlik × yükseklik)', [90, 210]], ['Pencere (120 × 150, denizlik 90)', [120, 150]],
    ['Kat yüksekliği', 300], ['Duvar kalınlığı', 20], ['Döşeme kalınlığı', 25], ['Merdiven basamağı (rıht × basamak)', [17, 28]],
    ['Masa yüksekliği', 75], ['Otomobil (boy × en)', [450, 180]], ['Ağaç (orta boy)', 800], ['Korkuluk yüksekliği', 110]
  ];
  const STANDARD = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : NaN; };
  const f = (v, d) => {
    if (!isFinite(v)) return '—';
    if (d == null) d = Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2;
    return v.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: d });
  };
  // giriş kutuları için binlik ayırıcısız sayı (virgüllü ondalık)
  const fi = v => (Math.round(v * 1000) / 1000).toString().replace('.', ',');
  const len = mm => (mm >= 1000 ? f(mm / 1000) + ' m' : mm >= 10 ? f(mm / 10) + ' cm' : f(mm) + ' mm');

  function load() {
    const d = { scale: 100, realV: '300', realU: 'cm', w: '24', h: '16', paper: 'A1', margin: '20' };
    try { return Object.assign(d, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) { return d; }
  }
  function save(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) { /* yok say */ } }

  function mount(root) {
    const S = load();
    root.innerHTML = `
    <div class="tp">
      <aside class="tp-side">
        <section class="card">
          <h3><span class="num">1</span>Ölçek</h3>
          <div class="row gap-s">
            <select id="osScale">${SCALES.map(s => `<option value="${s}">1 : ${s}</option>`).join('')}<option value="custom">Özel…</option></select>
            <input id="osScaleC" type="number" min="1" class="w-num" hidden>
          </div>
          <p class="hint" id="osScaleHint"></p>
        </section>
        <section class="card">
          <h3><span class="num">2</span>Çevirici</h3>
          <label class="lbl">Gerçek ölçü</label>
          <div class="row gap-s"><input id="osReal" type="text" inputmode="decimal"><select id="osRealU" class="w-num">${Object.keys(UNITS).map(u => `<option>${u}</option>`).join('')}</select></div>
          <label class="lbl">Maket ölçüsü</label>
          <div class="row gap-s"><input id="osModel" type="text" inputmode="decimal"><span class="unit-tag">mm</span></div>
          <p class="hint">İkisinden birini yaz, diğeri kendiliğinden hesaplanır.</p>
        </section>
      </aside>
      <main class="tp-main">
        <section class="card">
          <h3>Bu ölçekte malzeme kalınlıkları</h3>
          <p class="hint" style="margin-top:0">Lazerde keseceğin malzemenin kalınlığı gerçekte neye karşılık gelir? Örneğin duvarı hangi malzemeden kesmelisin?</p>
          <div class="row gap-s wrap" style="margin:10px 0 14px">
            <label class="inline" style="margin:0">Gerçek kalınlık <input id="osThick" type="text" inputmode="decimal" class="w-num" value="20"> cm</label>
            <span id="osThickOut" class="pill"></span>
          </div>
          <div class="tbl-wrap"><table id="osMat"></table></div>
        </section>
        <section class="card">
          <h3>Paftaya hangi ölçekte sığar?</h3>
          <div class="grid4">
            <label>Çizimin gerçek eni (m)<input id="osW" type="text" inputmode="decimal"></label>
            <label>Gerçek boyu / yüksekliği (m)<input id="osH" type="text" inputmode="decimal"></label>
            <label>Kâğıt<select id="osPaper">${PAPERS.map(p => `<option>${p[0]}</option>`).join('')}</select></label>
            <label>Kenar boşluğu (mm)<input id="osMargin" type="text" inputmode="decimal"></label>
          </div>
          <div id="osFit" class="fit"></div>
        </section>
        <section class="card">
          <h3>Sık kullanılan ölçüler bu ölçekte</h3>
          <div class="tbl-wrap"><table id="osRefs"></table></div>
          <p class="hint">0,3 mm'nin altındaki ölçüler lazerde ya da elde pratik olarak ifade edilemez; maket ölçeğinde bu detayları sadeleştir.</p>
        </section>
      </main>
    </div>`;
    const $ = id => root.querySelector('#' + id);

    function scaleTxt() { return '1:' + S.scale; }
    function syncScale() {
      if (SCALES.includes(+S.scale)) { $('osScale').value = S.scale; $('osScaleC').hidden = true; }
      else { $('osScale').value = 'custom'; $('osScaleC').hidden = false; $('osScaleC').value = S.scale; }
      $('osScaleHint').textContent = `${scaleTxt()}: gerçekte 1 m → maketde ${f(1000 / S.scale, 2)} mm · maketde 1 mm → gerçekte ${len(S.scale)}`;
    }

    function fromReal() {
      const v = num($('osReal').value);
      $('osModel').value = isFinite(v) ? fi(v * UNITS[$('osRealU').value] / S.scale) : '';
      S.realV = $('osReal').value; S.realU = $('osRealU').value;
    }
    function fromModel() {
      const v = num($('osModel').value);
      if (!isFinite(v)) return;
      const mm = v * S.scale;
      // en okunaklı birimi seç
      const u = mm >= 1000 ? 'm' : mm >= 10 ? 'cm' : 'mm';
      $('osRealU').value = u;
      $('osReal').value = fi(mm / UNITS[u]);
      S.realV = $('osReal').value; S.realU = u;
    }

    function renderMat() {
      const t = num($('osThick').value);
      if (isFinite(t)) {
        const mm = t * 10 / S.scale;
        let best = null;
        for (const [name, list] of MATERIALS) for (const th of list) if (!best || Math.abs(th - mm) < Math.abs(best.th - mm)) best = { name, th };
        $('osThickOut').innerHTML = `maketde <b>${f(mm, 2)} mm</b>${best ? ` → en yakın: ${esc(best.name)} ${f(best.th)} mm` : ''}`;
      } else $('osThickOut').textContent = '';
      $('osMat').innerHTML = `<thead><tr><th>Malzeme</th>${[0, 1, 2, 3].map(() => '<th></th>').join('')}</tr></thead><tbody>${MATERIALS.map(([name, list]) =>
        `<tr><td>${esc(name)}</td>${list.map(th => `<td><b>${f(th)} mm</b> <span class="muted">= ${len(th * S.scale)}</span></td>`).join('')}${'<td></td>'.repeat(4 - list.length)}</tr>`).join('')}</tbody>`;
    }

    function renderFit() {
      const W = num($('osW').value) * 1000, H = num($('osH').value) * 1000, m = num($('osMargin').value) || 0;
      const p = PAPERS.find(x => x[0] === $('osPaper').value);
      if (!isFinite(W) || !isFinite(H) || W <= 0 || H <= 0) { $('osFit').innerHTML = '<p class="hint">Çizimin gerçek boyutlarını metre olarak yaz.</p>'; return; }
      const rows = STANDARD.map(sc => {
        const w = W / sc, h = H / sc;
        const pw = p[1] - 2 * m, ph = p[2] - 2 * m;
        const fitsP = w <= pw && h <= ph, fitsL = w <= ph && h <= pw;
        const fill = fitsP || fitsL ? (w * h) / (pw * ph) : 0;
        return { sc, w, h, ok: fitsP || fitsL, yon: fitsP && fitsL ? 'iki yönde' : fitsP ? 'dikey' : fitsL ? 'yatay' : '', fill };
      });
      const best = rows.find(r => r.ok);
      $('osFit').innerHTML = (best
        ? `<p class="fit-best">${p[0]} kâğıda sığan en büyük standart ölçek: <b>1:${best.sc}</b> <span class="muted">(${f(best.w, 0)} × ${f(best.h, 0)} mm, ${best.yon}, kâğıdın %${f(best.fill * 100, 0)}'i)</span></p>`
        : `<p class="fit-best bad">Bu çizim ${p[0]} kâğıda 1:5000'de bile sığmıyor.</p>`) +
        `<div class="tbl-wrap"><table><thead><tr><th>Ölçek</th><th>Kâğıtta boyut</th><th>${p[0]}'e sığar mı?</th></tr></thead><tbody>${rows.map(r =>
          `<tr class="${r === best ? 'hl' : ''}"><td><b>1:${r.sc}</b></td><td>${f(r.w, 0)} × ${f(r.h, 0)} mm</td><td>${r.ok ? '✓ ' + r.yon : '<span class="muted">sığmaz</span>'}</td></tr>`).join('')}</tbody></table></div>`;
    }

    function renderRefs() {
      $('osRefs').innerHTML = `<thead><tr><th>Öğe</th><th>Gerçekte</th><th>Maketde (${scaleTxt()})</th></tr></thead><tbody>${REFS.map(([name, v]) => {
        const vals = Array.isArray(v) ? v : [v];
        const m = vals.map(cm => cm * 10 / S.scale);
        const tiny = m.some(x => x < 0.3);
        return `<tr><td>${esc(name)}</td><td>${vals.map(cm => len(cm * 10)).join(' × ')}</td><td><b>${m.map(x => f(x, 2) + ' mm').join(' × ')}</b>${tiny ? ' <span class="muted">(çok küçük)</span>' : ''}</td></tr>`;
      }).join('')}</tbody>`;
    }

    function all() { syncScale(); fromReal(); renderMat(); renderFit(); renderRefs(); save(S); }

    $('osScale').addEventListener('change', e => {
      if (e.target.value === 'custom') { $('osScaleC').hidden = false; $('osScaleC').focus(); return; }
      S.scale = +e.target.value; all();
    });
    $('osScaleC').addEventListener('input', e => { const v = num(e.target.value); if (v >= 1) { S.scale = v; all(); } });
    $('osReal').addEventListener('input', () => { fromReal(); save(S); });
    $('osRealU').addEventListener('change', () => { fromReal(); save(S); });
    $('osModel').addEventListener('input', () => { fromModel(); save(S); });
    $('osThick').addEventListener('input', renderMat);
    ['osW', 'osH', 'osMargin'].forEach(id => $(id).addEventListener('input', () => { S.w = $('osW').value; S.h = $('osH').value; S.margin = $('osMargin').value; renderFit(); save(S); }));
    $('osPaper').addEventListener('change', () => { S.paper = $('osPaper').value; renderFit(); save(S); });

    $('osReal').value = S.realV; $('osRealU').value = S.realU;
    $('osW').value = S.w; $('osH').value = S.h; $('osPaper').value = S.paper; $('osMargin').value = S.margin;
    all();
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'olcek',
    title: 'Ölçek & Birim Çevirici',
    kisa: 'Gerçek ölçü ↔ maket ölçüsü, malzeme kalınlıkları.',
    desc: 'Gerçek ölçü ↔ maket ölçüsü, malzeme kalınlıkları, "paftaya hangi ölçekte sığar?" ve sık kullanılan ölçüler.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 21 21 5l6 6-16 16z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 17l2 2M12 14l3 3M15 11l2 2M18 8l3 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    mount
  });
})();
