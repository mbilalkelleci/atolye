/* Araç: AutoCAD eklentisi — tanıtım, indirme ve kurulum sayfası */
(function () {
  const S = d => `<svg class="ac-ico" viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const A = '#cfe02b';
  const ICON = {
    temizle: S(`<path d="M14 4l-6 9"/><path d="M5 13h7l1 7H4z" fill="${A}"/><path d="M6.5 16v4M9.5 16v4"/><path d="M18 8l.8 1.7 1.7.8-1.7.8L18 13l-.8-1.7-1.7-.8 1.7-.8z" fill="#111" stroke="none"/>`),
    katman: S(`<path d="M12 4l8 4-8 4-8-4z" fill="${A}"/><path d="M4 12l8 4 8-4"/><path d="M4 16l8 4 8-4"/>`),
    duvar: S(`<path d="M5 20V6h15v4H9v10z" fill="${A}"/><path d="M7 20V8h13" stroke-dasharray="2 2" stroke-width="1"/>`),
    kapi: S(`<path d="M7 18V8a10 10 0 0 1 10 10z" fill="${A}" stroke="none"/><path d="M3 18h4v3H3M21 18h-4v3h4"/><path d="M7 18V8"/><path d="M7 8a10 10 0 0 1 10 10" stroke-dasharray="2 2" stroke-width="1.1"/>`),
    pencere: S(`<path d="M3 9h4v6H3M21 9h-4v6h4"/><rect x="7" y="9" width="10" height="6" fill="${A}"/><path d="M7 12h10"/>`),
    alan: S(`<path d="M4 5h10v6h6v8H4z" fill="${A}"/><path d="M8.5 15.5v-4l2 2.5 2-2.5v4" stroke-width="1.3"/><path d="M15 12.2h1.6l-1.6 1.6h1.7" stroke-width="1"/>`),
    pafta: S(`<rect x="3" y="5" width="18" height="14"/><rect x="5" y="7" width="14" height="10" stroke-width="1.1"/><rect x="12.5" y="13.5" width="6.5" height="3.5" fill="${A}" stroke-width="1.1"/>`),
    pdf: S(`<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><rect x="3.5" y="11.5" width="13" height="6" fill="${A}"/><path d="M6 16v-3h1.1a1 1 0 0 1 0 2H6M10 13v3h.7a1.5 1.5 0 0 0 0-3zM14.6 13H13v3M13 14.6h1.3" stroke-width="1"/>`),
    lazer: S(`<rect x="3" y="6" width="18" height="14" fill="${A}"/><rect x="5.5" y="9" width="6" height="5" fill="#fff"/><rect x="13.5" y="9" width="5" height="8.5" fill="#fff"/><path d="M12 2v4M10.5 4.5L12 6l1.5-1.5" stroke-width="1.3"/>`),
    birim: S(`<path d="M3 15l12-12 6 6-12 12z" fill="${A}"/><path d="M6.5 11.5l2 2M9.5 8.5l2.5 2.5M12.5 5.5l2 2" stroke-width="1.2"/>`)
  };

  const FEATURES = [
    ['temizle', 'Çizimi temizle', 'EATEMIZLE', 'Üst üste çizilmiş kopya çizgileri, sıfır uzunluklu çizgileri ve boş yazıları siler; kullanılmayan katman, blok ve stilleri temizler. İstersen yanlışlıkla havada kalmış çizgileri de zemine (Z = 0) indirir.', 'Seçim yoksa tüm çizim · U ile geri alınır', 'ac-temizle'],
    ['katman', 'Katmanları kur', 'EAKATMAN', 'Mimari çizim için hazır katmanları ekler: AKS, DUVAR, KOLON, KAPI, PENCERE, MERDIVEN, MOBILYA, TARAMA, OLCU, YAZI… Her katmanın rengi ve baskı çizgi kalınlığı ayarlı gelir.', 'Var olan katmanlara dokunmaz', 'ac-katman'],
    ['duvar', 'Çizgilerden duvar çiz', 'EADUVAR', 'Aks ya da kontur çizgilerini seç, kalınlığı cm olarak yaz: çift çizgili duvarlar çizilir. Köşeler gönyeli birleşir, T ve + birleşimler kendiliğinden açılır. Çizgi duvarın ortasında, iç ya da dış yüzünde olabilir.', 'Seç → kalınlık → bitti', 'ac-duvar'],
    ['kapi', 'Kapı aç', 'EAKAPI', 'Duvarın bir yüzüne tıkla: boşluk açılır, yan çizgiler kapanır, kapı kanadı ve açılma yayı çizilir. Hangi tarafa açılacağını bir tıkla gösterirsin. Art arda kapı açabilirsin.', 'Varsayılan 90 cm', 'ac-kapi'],
    ['pencere', 'Pencere aç', 'EAPENCERE', 'Kapı gibi çalışır: duvara tıkla, boşluk açılsın ve plandaki pencere çizgileri (iki yüz + cam çizgisi) PENCERE katmanına çizilsin.', 'Varsayılan 120 cm', 'ac-kapi'],
    ['alan', 'Alanları yaz', 'EAALAN', 'Kapalı çoklu çizgileri (odaları) seç: her birinin ortasına alanını m² olarak yazar, komut satırında toplamı verir. Yaylı kenarlar da hesaba girer.', 'm² · toplam alan', 'ac-alan'],
    ['pafta', 'Pafta çerçevesi çiz', 'EAPAFTA', 'A0–A4 kâğıdı, yönü ve ölçeği seç; proje adını, adını ve dersi yaz. Çizimin üstüne o ölçekte kâğıt sınırı, çerçeve ve künye kutusu çizilir. Çizimin kâğıda sığıp sığmadığını baskıdan önce görürsün.', 'A0–A4 · 1/20–1/500', 'ac-pafta'],
    ['pdf', 'Ölçekli PDF al', 'EAPDF', 'Pafta çerçevesine tıkla: kâğıt boyutu, yön ve ölçek çerçeveden okunur, tam ölçekli PDF çizim dosyasının yanına kaydedilir. Plot penceresindeki on ayarla uğraşmazsın.', 'Siyah-beyaz ya da renkli', 'ac-pdf'],
    ['lazer', 'Lazer için DXF kaydet', 'EALAZER', 'Kesilecek çizgileri seç: çizim birimin ne olursa olsun milimetreye çevrilmiş, sade bir DXF kaydedilir ve istersen Lazer Kesim Hazırlayıcı açılır. Dosyayı oraya bırakınca parçalar plakaya dizilir.', 'Ölçüler kendiliğinden mm', 'ac-lazer'],
    ['birim', 'Çizim birimi', 'EABIRIM', 'Çiziminde 1 birimin cm mi, mm mi, m mi olduğunu bir kez söylersin; bütün komutlar ölçüleri sana hep cm olarak sorar ve çizime doğru çevirir.', 'İlk kullanımda kendisi sorar', 'autocad']
  ];

  function mount(root) {
    root.innerHTML = `
    <div class="su">
      <section class="su-hero card">
        <div>
          <p class="eyebrow">AutoCAD için</p>
          <h1>Ebru Atölye eklentisi</h1>
          <p class="lead">AutoCAD'e kısa komutlar ekler. Çizim temizliği, çizgiden duvar, kapı ve pencere, alan yazma, pafta çerçevesi, ölçekli PDF ve lazer dosyası gibi angarya işleri birkaç tıkla yapar.</p>
          <div class="row gap-s wrap">
            <a class="btn" href="autocad/ebru_atolye.lsp" download="ebru_atolye.lsp">Eklentiyi indir (.lsp)</a>
            <a class="btn ghost" href="#/kilavuz/autocad">Adım adım kılavuz</a>
            <span class="muted" id="acVer">AutoCAD 2015 ve sonrası</span>
          </div>
        </div>
        <svg class="su-hero-ico" viewBox="0 0 96 96" width="96" height="96" fill="none" stroke="#0e0e0e" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
          <path d="M12 84V12h72v72H62M38 84H12"/><path d="M24 84V24h48v48H62M38 72H24"/><path d="M38 84V72M62 84V72"/><path d="M38 72V48a24 24 0 0 1 24 24" stroke-width="2" stroke-dasharray="4 4"/><path d="M38 72V48"/>
        </svg>
      </section>

      <section class="card">
        <h3>Kurulum (bir kez)</h3>
        <ol class="su-steps">
          <li>Yukarıdaki düğmeyle <code>ebru_atolye.lsp</code> dosyasını indir ve <b>silmeyeceğin bir klasöre</b> koy (ör. Belgeler › EbruAtolye). AutoCAD dosyayı her açılışta oradan okur.</li>
          <li>AutoCAD'de komut satırına <code>APPLOAD</code> yaz, Enter'a bas. Açılan pencerede dosyayı bul, seç ve <b>Load</b> düğmesine bas. AutoCAD "dosya güvenilir bir konumda değil" diye sorarsa <b>Always Load</b> (Her zaman yükle) de. Pencerenin altında <i>ebru_atolye.lsp successfully loaded</i> yazar.</li>
          <li>Her açılışta kendiliğinden yüklensin diye, aynı pencerenin sağ altındaki <b>Startup Suite</b> bölümünde <b>Contents…</b> düğmesine, sonra <b>Add…</b> düğmesine bas ve dosyayı bir kez daha seç. <b>Close</b> ile pencereleri kapat.</li>
          <li>Komut satırında <b>Ebru Atölye … yüklendi</b> yazısını görürsün. <code>EA</code> yaz, Enter'a bas: komut satırında komut listesi çıkar. İstediğinin üstüne tıkla ya da büyük yazılmış harfini yaz.</li>
        </ol>
        <p class="hint"><b>EA yazınca "Unknown command" diyorsa</b> eklenti o an yüklü değildir: Startup Suite'e eklemek dosyayı hemen yüklemez, AutoCAD'i kapatıp açınca yükler. Beklemeden yüklemek için <code>APPLOAD</code> › dosyayı seç › <b>Load</b>. Yalnızca denemek için: dosyayı sürükleyip açık çizimin üstüne bırakman yeter; o oturum boyunca çalışır. Güncellemeler kendiliğinden gelir: yeni sürüm çıkınca AutoCAD açılışta komut satırında haber verir, <code>EAGUNCELLE</code> yazman yeterli.</p>
      </section>

      <section class="card">
        <h3>Nasıl çalışır?</h3>
        <p class="ac-p">Araç çubuğu yok; her şey komut satırından yürür. <code>EA</code> yazınca liste gelir, ya da komutun adını doğrudan yazarsın (ör. <code>EADUVAR</code>). Sorular komut satırında çıkar; köşeli parantez içindeki seçeneklere <b>tıklayabilir</b>, <code>&lt;&gt;</code> içindeki son değeri <b>Enter</b> ile kabul edebilirsin. Ölçüler hep <b>cm</b> sorulur. Her komut tek bir geri alma adımıdır: beğenmezsen <code>U</code> yaz, Enter'a bas.</p>
      </section>

      <section class="su-grid">
        ${FEATURES.map(f => `<article class="card su-feat">
          ${ICON[f[0]]}
          <div><h4>${f[1]}</h4><p>${f[3]}</p><span class="tag-s"><code>${f[2]}</code> · ${f[4]}</span><a class="guide-link" href="#/kilavuz/${f[5]}">Nasıl kullanılır →</a></div>
        </article>`).join('')}
      </section>
    </div>`;
    fetch('autocad/surum.json', { cache: 'no-store' }).then(r => r.json()).then(d => {
      const el = root.querySelector('#acVer');
      if (el && d.version) el.textContent = `Sürüm ${d.version} · AutoCAD 2015 ve sonrası (LT: 2024 ve sonrası)`;
    }).catch(() => {});
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'autocad',
    title: 'AutoCAD Eklentisi',
    kisa: 'Çizgiden duvar, kapı, alan, pafta, ölçekli PDF: kısa komutlarla.',
    desc: 'AutoCAD\'e komutlar ekler: çizim temizliği, katmanlar, çizgiden duvar, kapı/pencere, alan yazma, pafta çerçevesi, ölçekli PDF, lazer için DXF.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 27V5h22v22h-7M12 27H5M9 27V9h14v14h-3M12 23H9M12 27v-4M20 27v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 23v-8a8 8 0 0 1 8 8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 2"/></svg>',
    mount
  });
})();
