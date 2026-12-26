/* Araç: Model Üretici — yapıyı anlat, Üret'e bas: istek Claude'a gider, dönen tariften 3B model kurulur.
   Claude bağlı değilse (anahtar girilmemişse) kopyala-yapıştır yolu da durur. */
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
    const C = EA.claude;
    let model = null, scene = null, timer = 0, gorseller = [], calisiyor = false, sonKullanim = '';
    root.innerHTML = `
    <div class="tp">
      <aside class="tp-side">
        <section class="card">
          <h3><span class="num">1</span>Ne üretelim?</h3>
          <textarea id="mdDesc" class="md-ta" rows="6" placeholder="Örn: 10 × 8 m, iki katlı ev. Zemin katta güneyde boydan boya salon camı, kuzeyde giriş kapısı. Üst kat 7 m derinliğinde, kalan kısım teras. Düz çatı, 50 cm saçak."></textarea>
          <label class="check" id="mdDegRow" style="margin-top:8px"><input type="checkbox" id="mdDeg"> Yeni model değil: aşağıdaki tarifi değiştir</label>
          <div class="md-imgs" id="mdImgs"></div>
          <input type="file" id="mdFile" accept="image/png,image/jpeg,image/webp" multiple hidden>
          <div class="row gap-s wrap" style="margin-top:10px">
            <button class="btn accent" id="mdGo">Üret →</button>
            <button class="btn ghost" id="mdStop" hidden>Durdur</button>
            <button class="btn ghost sm" id="mdAddImg">＋ Eskiz / plan ekle</button>
          </div>
          <div class="md-run" id="mdRun" hidden><span class="md-spin"></span><span id="mdRunTxt"></span></div>
          <p class="hint" id="mdConn"></p>
          <details class="md-manual">
            <summary>Bağlantısız kullanım (kopyala-yapıştır)</summary>
            <div class="row gap-s wrap" style="margin-top:8px">
              <button class="btn sm ghost" id="mdCopy">İstemi kopyala</button>
              <a class="btn sm ghost" id="mdOpen" href="https://claude.ai/new" target="_blank" rel="noopener">Claude'u aç ↗</a>
            </div>
            <p class="hint">İstemi kopyala, Claude sohbetine yapıştır; yanıtı aşağıdaki <b>Tarif</b> kutusuna yapıştır.</p>
          </details>
        </section>
        <section class="card">
          <h3><span class="num">2</span>Tarif</h3>
          <textarea id="mdTarif" class="md-ta mono" rows="11" spellcheck="false" placeholder="Üret'e basınca Claude'un yazdığı tarif buraya gelir. Sayıları elle değiştirebilirsin; model anında güncellenir."></textarea>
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
            <span>Solda yapıyı anlat ve <b>Üret</b>'e bas; ya da bir örnek yükle.</span>
          </div>
        </div>
        <div id="mdChips" class="md-chips"></div>
        <p class="hint" id="mdViewHint"></p>
      </main>
    </div>
    <div class="modal" id="mdModal" hidden><div class="modal-box md-key-box"><button class="modal-x" aria-label="Kapat">×</button><div class="modal-body"></div></div></div>`;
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

    let sonHata = '';
    function rebuild() {
      const msg = $('mdMsg');
      const text = $('mdTarif').value;
      model = null; scene = null; sonHata = '';
      if (!text.trim()) { msg.innerHTML = ''; }
      else {
        try {
          model = T.build(T.parse(text));
          scene = R.prepare(model.meshes, { unitMm: model.unitMm });
          const w = model.uyarilar;
          msg.innerHTML = w.length
            ? `<div class="status warn"><b>Model kuruldu, ${w.length} uyarı var:</b><ul>${w.slice(0, 12).map(u => `<li>${esc(u)}</li>`).join('')}${w.length > 12 ? `<li>… ve ${w.length - 12} uyarı daha</li>` : ''}</ul></div>`
            : `<div class="status ok">Tarif okundu, model kuruldu.${sonKullanim ? `<br><span class="muted">${esc(sonKullanim)}</span>` : ''}</div>`;
        } catch (e) {
          model = null; scene = null;
          if (!(e instanceof Error)) throw e;
          sonHata = e.message;
          msg.innerHTML = `<div class="status bad"><b>Model kurulamadı.</b><br>${esc(e.message).replace(/\n/g, '<br>')}<br>${C.bagli()
            ? '<button class="btn sm" id="mdFix" style="margin-top:8px">Claude\'a düzelttir</button>'
            : '<span class="muted">Hata iletisini kopyalayıp yapay zekâya "bunu düzelt" diyebilirsin.</span>'}</div>`;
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
    /* ---- Claude bağlantısı ve tek tıkla üretim ---- */
    function baglantiYaz() {
      $('mdConn').innerHTML = C.bagli()
        ? `Claude bağlı <span class="muted">(${esc(C.anahtarOzeti())})</span> · <a href="#" id="mdKeyBtn">bağlantıyı değiştir</a><br>Üret'e basınca anlatımın ve eklediğin görseller Claude'a gönderilir.`
        : 'Claude henüz bağlı değil · <a href="#" id="mdKeyBtn">bağla</a>';
    }
    function gorselYaz() {
      $('mdImgs').innerHTML = gorseller.map((g, i) => `<span class="md-img" title="${esc(g.ad)}"><img src="${g.onizleme}" alt=""><button data-i="${i}" aria-label="Görseli kaldır">×</button></span>`).join('');
    }
    async function gorselEkle(files) {
      for (const f of files) {
        if (gorseller.length >= C.MAX_GORSEL) { toast(`En fazla ${C.MAX_GORSEL} görsel eklenebilir.`, true); break; }
        try { gorseller.push(await C.gorselHazirla(f)); } catch (e) { if (!(e instanceof C.Hata)) throw e; toast(e.message, true); }
      }
      gorselYaz();
    }
    const modal = $('mdModal');
    function anahtarPenceresi(sonra) {
      const body = modal.querySelector('.modal-body');
      body.innerHTML = `
        <h3>Claude bağlantısı</h3>
        <p>Üret düğmesinin isteği Claude'a kendiliğinden gönderebilmesi için bu bilgisayara bir kez <b>Claude API anahtarı</b> girilir. Anahtar yalnızca bu tarayıcıda saklanır.</p>
        <label class="md-key-l">API anahtarı
          <input type="password" id="mdKey" autocomplete="off" spellcheck="false" placeholder="sk-ant-…">
        </label>
        <div id="mdKeyMsg"></div>
        <div class="row gap-s wrap" style="margin-top:12px">
          <button class="btn" id="mdKeySave">Bağla</button>
          ${C.bagli() ? '<button class="btn ghost" id="mdKeyDel">Bağlantıyı kaldır</button>' : ''}
          <button class="btn ghost" id="mdKeyNo">Vazgeç</button>
        </div>
        <details class="md-manual" style="margin-top:16px"${C.bagli() ? '' : ' open'}>
          <summary>Anahtar nereden alınır?</summary>
          <ol class="md-ol">
            <li><a href="https://platform.claude.com/" target="_blank" rel="noopener">platform.claude.com</a> adresinde Claude Console hesabına gir (claude.ai üyeliğinden ayrı bir hesaptır).</li>
            <li><b>Billing</b> bölümünden kredi yükle (Max, Ultra ve Team üyelikleri aylık API kredisi içerir; claude.ai › Ayarlar › Faturalandırma'dan talep edilir).</li>
            <li><b>API keys › Create key</b> ile anahtar oluştur, kopyala ve yukarıdaki kutuya yapıştır.</li>
          </ol>
          <p class="hint">Her model üretimi kullanılan kadar ücretlendirilir (genellikle birkaç sent). Console'da aylık harcama sınırı koymak iyi olur.</p>
        </details>`;
      const q = id => body.querySelector('#' + id);
      const kapat = () => { modal.hidden = true; body.innerHTML = ''; };
      modal.querySelector('.modal-x').onclick = kapat;
      q('mdKeyNo').onclick = kapat;
      if (q('mdKeyDel')) q('mdKeyDel').onclick = () => { C.anahtarYaz(''); baglantiYaz(); kapat(); toast('Claude bağlantısı kaldırıldı.'); };
      q('mdKeySave').onclick = async () => {
        const k = q('mdKey').value.trim();
        const m = q('mdKeyMsg');
        if (!k || /\s/.test(k)) { m.innerHTML = '<div class="status bad">Anahtarı boşluksuz, tek parça yapıştır.</div>'; return; }
        q('mdKeySave').disabled = true;
        m.innerHTML = '<div class="status">Anahtar sınanıyor…</div>';
        try {
          await C.sina(k);
          C.anahtarYaz(k); baglantiYaz(); kapat(); toast('Claude bağlandı.');
          if (sonra) sonra();
        } catch (e) {
          if (!(e instanceof C.Hata)) throw e;
          m.innerHTML = `<div class="status bad">${esc(e.message).replace(/\n/g, '<br>')}</div>`;
          if (q('mdKeySave')) q('mdKeySave').disabled = false;
        }
      };
      modal.hidden = false;
      q('mdKey').focus();
    }
    function calisma(acik, yazi) {
      calisiyor = acik;
      $('mdGo').disabled = acik; $('mdStop').hidden = !acik; $('mdRun').hidden = !acik;
      if (yazi !== undefined) $('mdRunTxt').textContent = yazi;
    }
    async function uret(aciklama, mevcut) {
      if (calisiyor) return;
      const t0 = Date.now();
      const sn = () => Math.round((Date.now() - t0) / 1000);
      let son = { asama: 'baglan', karakter: 0 };
      const yaz = () => {
        $('mdRunTxt').textContent = son.asama === 'yaz' ? `Claude tarifi yazıyor… ${son.karakter.toLocaleString('tr-TR')} karakter · ${sn()} sn`
          : son.asama === 'dusun' ? `Claude yapıyı düşünüyor… ${sn()} sn` : 'Claude\'a bağlanılıyor…';
      };
      calisma(true); yaz();
      const tik = setInterval(yaz, 1000);
      try {
        const r = await C.tarifUret({ aciklama, mevcut, gorseller, durum: d => { son = d; yaz(); } });
        const u = r.kullanim || {};
        sonKullanim = `${sn()} sn · ${(u.input_tokens || 0).toLocaleString('tr-TR')} girdi + ${(u.output_tokens || 0).toLocaleString('tr-TR')} çıktı token`;
        $('mdTarif').value = r.metin; S.tarif = r.metin; save(S);
        rebuild();
        sonKullanim = '';
        if (model) { S.degistir = false; $('mdDeg').checked = false; save(S); toast('Model hazır.'); }
      } catch (e) {
        if (!(e instanceof C.Hata)) throw e;
        if (e.tur === 'iptal') toast('Durduruldu.');
        else if (e.tur === 'anahtar') { toast(e.message.split('\n')[0], true); anahtarPenceresi(); }
        else $('mdMsg').innerHTML = `<div class="status bad"><b>Üretilemedi.</b><br>${esc(e.message).replace(/\n/g, '<br>')}</div>`;
      } finally {
        clearInterval(tik); calisma(false);
      }
    }
    $('mdGo').addEventListener('click', () => {
      if (!S.desc.trim()) { toast(S.degistir ? 'Önce istediğin değişikliği yaz.' : 'Önce yapıyı birkaç cümleyle anlat.', true); $('mdDesc').focus(); return; }
      const git = () => uret(S.desc, S.degistir && model ? S.tarif : null);
      if (!C.bagli()) { anahtarPenceresi(git); return; }
      git();
    });
    $('mdStop').addEventListener('click', () => C.durdur());
    $('mdAddImg').addEventListener('click', () => $('mdFile').click());
    $('mdFile').addEventListener('change', e => { gorselEkle([...e.target.files]); e.target.value = ''; });
    $('mdImgs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; gorseller.splice(+b.dataset.i, 1); gorselYaz(); });
    $('mdDesc').addEventListener('paste', e => { // panodan görsel (ekran görüntüsü) yapıştırma
      const fs = [...(e.clipboardData ? e.clipboardData.files : [])].filter(f => f.type.startsWith('image/'));
      if (fs.length) { e.preventDefault(); gorselEkle(fs); }
    });
    $('mdConn').addEventListener('click', e => { if (e.target.id === 'mdKeyBtn') { e.preventDefault(); anahtarPenceresi(); } });
    $('mdMsg').addEventListener('click', e => {
      if (e.target.id !== 'mdFix') return;
      uret(`Bu tarif kurulurken hata verdi; tarifi düzelt, yapının geri kalanını değiştirme.\nHata: ${sonHata}`, S.tarif);
    });
    baglantiYaz();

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
    return () => { clearTimeout(timer); C.durdur(); };
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'model',
    title: 'Model Üretici',
    kisa: 'Yapıyı anlat; ölçülü 3B model kendiliğinden kurulsun.',
    desc: 'Yapıyı cümlelerle anlat, Üret\'e bas: Claude tarifini yazar, ölçülü 3B model burada kurulur. SketchUp, Rhino, pafta ve lazer kesime hazır.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4 27 10v12L16 28 5 22V10z M5 10l11 6 11-6 M16 16v12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    mount
  });
})();
