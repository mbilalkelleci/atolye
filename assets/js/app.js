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
    app.innerHTML = `
      <div class="home">
        <header class="home-head">
          <div>
            <h1>Atölye</h1>
            <p>Jüri dönemi için küçük araçlar: model hazırlığı, ölçek, iş planı, pafta ve maliyet. Saat yiyen tekrar işler burada kısalır.</p>
          </div>
          <div class="home-meta">
            <span>PAFTA</span><b>Araç listesi</b>
            <span>ADET</span><b>${String(tools.length).padStart(2, '0')}</b>
            <span>TARİH</span><b>${tarih}</b>
          </div>
        </header>
        <ol class="register">
          <li class="register-h" aria-hidden="true"><span>No</span><span>Araç</span><span>Ne yapar</span><span></span></li>
          ${tools.map((t, i) => `<li><a href="#/${t.id}">
              <span class="no">${no(i)}</span>
              <span class="name">${t.title}</span>
              <span class="desc">${t.desc}</span>
              <span class="go"><span>Aç</span> →</span>
            </a></li>`).join('')}
          ${IDEAS.map((t, i) => `<li><a aria-disabled="true" style="pointer-events:none;opacity:.55">
              <span class="no">${no(tools.length + i)}</span><span class="name">${t.title}</span><span class="desc">${t.desc}</span><span class="go">sırada</span>
            </a></li>`).join('')}
        </ol>
        <div class="home-foot"><span>Dosyaların bilgisayarından çıkmaz · internet olmadan da çalışır</span><span>Ebru Mimarlık Atölyesi</span></div>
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
    setInterval(checkMessage, 2 * 60 * 1000);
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
