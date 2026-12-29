/* Ana menü ve araçlar arası geçiş. Yeni bir araç eklemek için:
   assets/js/tools/ altına dosya ekle, EA.tools.push({ id, title, desc, icon, status:'ready', mount(el) }) yap,
   index.html'e <script> satırını ekle. */
(function () {
  const IDEAS = []; // yeni araç fikirleri buraya ("sırada" olarak görünür)

  const app = document.getElementById('app');
  // SketchUp eklentisinin penceresinde açıldıysa sadeleştir
  if (window.sketchup) document.body.classList.add('in-sketchup');
  let unmount = null;

  function home() {
    document.title = 'Ebru Mimarlık Atölyesi';
    const tools = EA.tools.filter(t => t.status === 'ready');
    const no = i => String(i + 1).padStart(2, '0');
    const tarih = new Date().toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    // pafta etiketleri (siyah kutular)
    const ETIKET = { lazer: 'Maket', sketchup: 'Model', autocad: 'Çizim', model: 'Üretim', olcek: 'Ölçek', planlayici: 'Plan', pafta: 'Sunum', maliyet: 'Bütçe', kilavuz: 'Yardım' };
    const iso = id => (EA.iso ? EA.iso.preset(id) : '');
    app.innerHTML = `
      <div class="home">
        <div class="board">
          <header class="b-title">
            <h1>Atölye</h1>
            <p class="sub">Jüri dönemi için araçlar <span class="muted">/ maket · model · çizim · üretim · ölçek · plan · sunum · bütçe</span></p>
            <p class="sub2">Saat yiyen tekrar işler burada kısalır: Rhino ve SketchUp modelinden lazer dosyası, jüriye kalan sürenin planı, baskıya hazır pafta.</p>
          </header>
          <aside class="b-info">
            <span class="tabl"><i>00</i> Künye</span>
            <dl>
              <dt>Kullanıcı</dt><dd>Ebru</dd>
              <dt>İçerik</dt><dd>${String(tools.length).padStart(2, '0')} araç</dd>
              <dt>Tarih</dt><dd class="mono">${tarih}</dd>
              <dt>Çalışma</dt><dd>İnternetsiz de çalışır. Dosyalar bilgisayardan çıkmaz; yalnızca Claude'dan istediğinde anlatımın ve küçük önizlemeler gönderilir.</dd>
            </dl>
            <span class="tabl">Lejant</span>
            <div class="legend-mini">
              <span><i style="background:var(--iso-top)"></i>Yapı</span>
              <span><i style="background:var(--iso-g-top)"></i>Zemin / taşıyıcı</span>
              <span><i style="background:var(--accent)"></i>Vurgu</span>
              <span><i style="background:none;border-style:dashed"></i>Ayrışma izi</span>
            </div>
            <p>Bir aracı seç; işini bitir, tasarımına dön.</p>
          </aside>
          <figure class="b-hero" aria-hidden="true">
            <span class="tabl"><i>A</i> Aksonometri</span>
            ${iso('hero')}
            <span class="scale"><i></i>0 · 5 · 10 m</span>
          </figure>
          ${tools.map((t, i) => `
            <a class="tile t-${t.id}" href="#/${t.id}">
              <span class="tabl"><i>${no(i)}</i> ${ETIKET[t.id] || 'Araç'}</span>
              <h2>${t.title}</h2>
              <p>${t.kisa || t.desc}</p>
              ${iso(t.id)}
              <span class="go"><b>Aç →</b></span>
            </a>`).join('')}
        </div>
        <div class="home-foot"><span>Ebru Mimarlık Atölyesi</span><span>Jüri dönemi araçları · ${tarih}</span></div>
      </div>`;
  }

  function route() {
    if (unmount) { try { unmount(); } catch (e) { /* yok say */ } unmount = null; }
    const id = (location.hash.match(/^#\/([\w-]+)/) || [])[1];
    const tool = id && EA.tools.find(t => t.id === id && t.status === 'ready');
    document.querySelectorAll('[data-crumb]').forEach(el => { el.hidden = !tool; if (tool) el.textContent = tool.title; });
    if (!tool) return home();
    document.title = tool.title + ' · Ebru Mimarlık Atölyesi';
    app.innerHTML = '';
    unmount = tool.mount(app) || null;
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', route);
  route();

  /* ---- Otomatik güncelleme ve kurulum ---- */
  const online = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  let loadedVersion = null;

  async function readVersion() {
    try { const r = await fetch('version.json', { cache: 'no-store' }); return (await r.json()).version; }
    catch (e) { return null; }
  }
  async function checkUpdate() {
    const v = await readVersion();
    if (!v) return;
    if (!loadedVersion) { loadedVersion = v; document.getElementById('appVersion').textContent = 'sürüm ' + v; return; }
    if (v !== loadedVersion) document.getElementById('updateBar').hidden = false;
  }
  document.getElementById('updateBtn').addEventListener('click', () => location.reload());

  if (online) {
    // çevrimdışı kopya yalnızca gerçek sitede; yerel geliştirmede eski dosyaları sunup kafa karıştırmasın
    if ('serviceWorker' in navigator) {
      if (location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
      else navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    }
    checkUpdate();
    // uygulama açık kalırsa: her 15 dakikada ve pencereye geri dönüldüğünde yeni sürümü kontrol et
    setInterval(checkUpdate, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
  } else {
    document.getElementById('appVersion').textContent = 'yerel kopya';
  }

  /* ---- Sürpriz mesajlar: mesaj.json'daki görülmemiş mesajlar sırayla, birer kez gösterilir.
     Biçim: { id, metin, alt, onceki: [{id, metin, alt}, ...] }  (en yeni mesaj üstte) ---- */
  const MSG_KEY = 'ea.mesaj.son', SEEN_KEY = 'ea.mesaj.goruldu';
  const seenMem = new Set();
  function seenSet() {
    const s = new Set(seenMem);
    try {
      JSON.parse(localStorage.getItem(SEEN_KEY) || '[]').forEach(x => s.add(x));
      const last = localStorage.getItem(MSG_KEY); if (last) s.add(last);
    } catch (e) { /* yok say */ }
    return s;
  }
  function markMsg(id) {
    seenMem.add(id);
    try {
      const arr = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
      if (!arr.includes(id)) arr.push(id);
      localStorage.setItem(SEEN_KEY, JSON.stringify(arr.slice(-100)));
      localStorage.setItem(MSG_KEY, id);
    } catch (e) { /* yok say */ }
  }
  let msgQueue = [];
  async function checkMessage() {
    let all = null;
    // mesajlar.json: { mesajlar: [{id, metin, alt, gorsel}, ...] } (eskiden yeniye). Yoksa eski mesaj.json'a bak.
    try {
      const r = await fetch('mesajlar.json', { cache: 'no-store' });
      if (r.ok) { const d = await r.json(); if (Array.isArray(d.mesajlar)) all = d.mesajlar; }
    } catch (e) { /* yok say */ }
    if (!all) {
      let m;
      try { m = await (await fetch('mesaj.json', { cache: 'no-store' })).json(); } catch (e) { return; }
      if (!m) return;
      all = (Array.isArray(m.onceki) ? m.onceki : []).concat(m.id ? [{ id: m.id, metin: m.metin, alt: m.alt }] : []);
    }
    if (document.querySelector('.love')) return;
    const seen = seenSet();
    msgQueue = all.filter(x => x && x.id && x.metin && !seen.has(x.id));
    nextMessage();
  }
  function nextMessage() {
    const m = msgQueue.shift();
    if (m) showMessage(m);
  }
  function showMessage(m) {
    seenMem.add(m.id);
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const hearts = Array.from({ length: 28 }, (_, i) => {
      const left = (i * 37) % 100, delay = (i * 0.37) % 6, size = 14 + (i * 7) % 26, dur = 6 + (i * 3) % 5;
      return `<span class="love-h" style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s;font-size:${size}px">❤</span>`;
    }).join('');
    const el = document.createElement('div');
    el.className = 'love';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', m.metin);
    el.innerHTML = `<div class="love-bg">${hearts}</div>
      <div class="love-card">
        <div class="love-big" aria-hidden="true">❤</div>
        <p class="love-text">${esc(m.metin)}</p>
        ${m.alt ? `<p class="love-sub">${esc(m.alt)}</p>` : ''}
        ${m.gorsel ? `<img class="love-img" src="${esc(m.gorsel)}" alt="">` : ''}
        <button class="love-btn" aria-label="Kapat">❤ Ben de</button>
      </div>`;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      markMsg(m.id);
      el.classList.add('out');
      setTimeout(() => { el.remove(); setTimeout(nextMessage, 500); }, 400);
    };
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('.love-btn')) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { document.removeEventListener('keydown', k); close(); } });
    document.body.appendChild(el);
  }
  if (online) {
    setTimeout(checkMessage, 800);
    setInterval(checkMessage, 30 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkMessage(); });
  }

  let installEvt = null;
  const installBtn = document.getElementById('installBtn');
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; installBtn.hidden = false; });
  installBtn.addEventListener('click', async () => {
    if (!installEvt) return;
    installEvt.prompt();
    await installEvt.userChoice.catch(() => {});
    installEvt = null; installBtn.hidden = true;
  });
  window.addEventListener('appinstalled', () => { installBtn.hidden = true; });
})();
