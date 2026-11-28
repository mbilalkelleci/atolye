/* Ana menü ve araçlar arası geçiş. Yeni bir araç eklemek için:
   assets/js/tools/ altına dosya ekle, EA.tools.push({ id, title, desc, icon, status:'ready', mount(el) }) yap,
   index.html'e <script> satırını ekle. */
(function () {
  const IDEAS = [
    { title: 'Ölçek & Birim Çevirici', desc: 'Gerçek ölçüyü maket ölçüsüne, malzeme kalınlığını ölçeğe çevir.' },
    { title: 'Jüri Planlayıcı', desc: 'Teslime kalan süreyi işlere böl, günlük hedef çıkar.' },
    { title: 'Pafta Yerleşimi', desc: 'Görselleri ve çizimleri paftaya hızlıca diz.' },
    { title: 'Malzeme & Maliyet', desc: 'Kaç plaka, ne kadar tutar — kesimden önce bil.' }
  ];

  const app = document.getElementById('app');
  // SketchUp eklentisinin penceresinde açıldıysa sadeleştir
  if (window.sketchup) document.body.classList.add('in-sketchup');
  let unmount = null;

  function home() {
    document.title = 'Ebru Mimarlık Atölyesi';
    const tools = EA.tools.filter(t => t.status === 'ready');
    app.innerHTML = `
      <section class="hero">
        <p class="eyebrow">jüri dönemi asistanı</p>
        <h1>Detaylarla değil,<br>tasarımla uğraş.</h1>
        <p class="lead">Tekrarlayan, saat yiyen işleri saniyelere indiren küçük araçlar. Birini seç, işini bitir, tasarımına dön.</p>
      </section>
      <section class="tools">
        ${tools.map(t => `<a class="tool-card" href="#/${t.id}">
            <span class="ico">${t.icon}</span>
            <span class="tc-body"><b>${t.title}</b><span>${t.desc}</span></span>
            <span class="go">Aç →</span>
          </a>`).join('')}
        ${IDEAS.map(i => `<div class="tool-card idea" aria-disabled="true">
            <span class="ico"><svg viewBox="0 0 32 32"><path d="M16 9v14M9 16h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></span>
            <span class="tc-body"><b>${i.title}</b><span>${i.desc}</span></span>
            <span class="go soon">sırada</span>
          </div>`).join('')}
      </section>`;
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
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    checkUpdate();
    // uygulama açık kalırsa: her 15 dakikada ve pencereye geri dönüldüğünde yeni sürümü kontrol et
    setInterval(checkUpdate, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
  } else {
    document.getElementById('appVersion').textContent = 'yerel kopya';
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
