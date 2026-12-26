/* Araç 2: SketchUp eklentisi — tanıtım, indirme ve kurulum sayfası */
(function () {
  const FEATURES = [
    ['temizle', 'Modeli temizle', 'Ters dönmüş (mavi) yüzleri boyasını koruyarak düzeltir, aynı düzlemdeki gereksiz çizgileri ve başıboş çizgileri siler, kullanılmayan bileşen/malzeme/etiketleri temizler, istersen gruplanmamış geometriyi parça parça gruplar.', 'Tek tık · Ctrl+Z ile tek seferde geri alınır'],
    ['duvar', 'Çizgilerden duvar ör', 'Plandaki çizgileri (ya da oda yüzeyini) seç; kalınlık ve yükseklik ver. Köşeler gönyeli birleşir, kapalı odalar tek parça olur. Çizgi duvarın ortasında, iç ya da dış yüzünde olabilir.', 'Seç → komut → ölçü gir'],
    ['pencere', 'Pencere boşluğu aç', 'Genişlik, yükseklik ve denizlik yüksekliğini bir kez gir, sonra duvarlara tıklayarak art arda pencere aç. Tıklamadan önce mavi önizleme görünür.', 'Esc ile çık'],
    ['kapi', 'Kapı boşluğu aç', 'Pencere gibi ama yerden başlar; alttaki duvar parçasını da temizler.', 'Varsayılan 90 × 210 cm'],
    ['sahne', 'Jüri sahnelerini kur', 'Perspektif, aksonometri, kesitli plan ve dört görünüşü tek seferde sahne olarak kurar. Plan kesit yüksekliği ayarlanabilir; tekrar çalıştırınca eskilerin yerine geçer.', 'Sahne sekmeleri üstte'],
    ['normal', 'Normal görünüme dön', 'Plan kesitini kapatır, perspektife döner. Jüri sahnelerine baktıktan sonra modellemeye kaldığın yerden devam et. Sahneleri tamamen silmek için menüde "Jüri sahnelerini kaldır" var.', 'Tek tık'],
    ['foto', 'Bu görünümü kaydet', 'Ekranda o an ne görüyorsan (sahne kurmana gerek yok) 1920–6000 piksel, istersen şeffaf arka planlı PNG olarak kaydeder.', 'Perspektif → görsel'],
    ['vektor', 'Vektörel çizim kaydet', 'Plan, kesit, görünüş ya da o anki açıyı 1:50, 1:100… ölçekli vektör çizim olarak kaydeder: PDF (SketchUp Pro) ya da Illustrator / AutoCAD\'de açılan SVG + DXF. Kesit çizgileri kalın ayrı katmanda.', 'Pafta için çizgi çizim'],
    ['gorsel', 'Sahneleri görsel olarak kaydet', 'Tüm sahneleri (ya da yalnızca jüri sahnelerini) 1920–6000 piksel genişlikte, istersen şeffaf arka planla PNG olarak sırayla kaydeder.', 'Pafta için hazır görseller'],
    ['lazer', 'Lazer kesim dosyası hazırla', 'Kesilecek grupları seç ve bas: Lazer Kesim Hazırlayıcı SketchUp\'ın içinde açılır, parçalar kendiliğinden yüklenir, ayrılır, plakaya dizilir. DXF/SVG dosyalarını SketchUp kaydeder.', 'Her grup = bir parça'],
    ['model', 'Model üret', 'Yapıyı cümlelerle anlat ve Üret\'e bas: Claude kısa bir tarif yazar, ölçülü model kurulup çizimine eklenir. Duvarlar, boşluklar, döşemeler, çatı, merdiven ve arazi ayrı gruplar olarak gelir.', 'Anlat → tarif → model']
  ];

  const GUIDE = { temizle: 'su-temizle', duvar: 'su-duvar', pencere: 'su-bosluk', kapi: 'su-bosluk', sahne: 'su-sahneler', normal: 'su-sahneler', foto: 'su-gorsel', vektor: 'su-vektor', gorsel: 'su-gorsel', lazer: 'su-lazer', model: 'su-model' };

  function mount(root) {
    root.innerHTML = `
    <div class="su">
      <section class="su-hero card">
        <div>
          <p class="eyebrow">SketchUp için</p>
          <h1>Ebru Atölye eklentisi</h1>
          <p class="lead">SketchUp'ın içine bir araç çubuğu ekler. Temizlik, duvar örme, boşluk açma, jüri sahneleri ve lazer aktarımı gibi angarya işleri tek tıkla yapar.</p>
          <div class="row gap-s wrap">
            <a class="btn" href="sketchup/ebru_atolye.rbz" download="ebru_atolye.rbz">Eklentiyi indir (.rbz)</a>
            <a class="btn ghost" href="#/kilavuz/sketchup">Adım adım kılavuz</a>
            <span class="muted" id="suVer">SketchUp 2017 ve sonrası</span>
          </div>
        </div>
        <img src="sketchup/kaynak/ebru_atolye/simgeler/duvar.svg" alt="" class="su-hero-ico" width="96" height="96">
      </section>

      <section class="card">
        <h3>Kurulum (bir kez)</h3>
        <ol class="su-steps">
          <li>Yukarıdaki düğmeyle <code>ebru_atolye.rbz</code> dosyasını indir.</li>
          <li>SketchUp'ta <b>Window › Extension Manager</b> menüsünü aç, alttaki <b>Install Extension</b> düğmesine bas ve indirdiğin dosyayı seç. Gelen soruya <b>Yes</b> de.<br>
            <span class="muted">SketchUp 2017'de bu yol: Window › Preferences › Extensions › Install Extension.</span></li>
          <li>Ekranda <b>Ebru Atölye</b> araç çubuğu belirir. Görünmezse <b>View › Toolbars › Ebru Atölye</b> işaretle. Tüm komutlar <b>Extensions › Ebru Atölye</b> menüsünde de var.</li>
          <li>SketchUp "tanımlanmamış eklenti" uyarısı verirse: Extension Manager'da sağ üstteki ⚙ simgesine bas, <b>Loading Policy</b> olarak <b>Approve Unidentified Extensions</b> seç ve eklentiye izin ver.</li>
        </ol>
        <p class="hint">Güncellemeler kendiliğinden gelir: yeni sürüm yayınlandığında SketchUp açılışta haber verir. "Evet" demen yeterli.</p>
      </section>

      <section class="su-grid">
        ${FEATURES.map(f => `<article class="card su-feat">
          <img src="sketchup/kaynak/ebru_atolye/simgeler/${f[0]}.svg" alt="" width="36" height="36">
          <div><h4>${f[1]}</h4><p>${f[2]}</p><span class="tag-s">${f[3]}</span><a class="guide-link" href="#/kilavuz/${GUIDE[f[0]]}">Nasıl kullanılır →</a></div>
        </article>`).join('')}
      </section>
    </div>`;
    fetch('sketchup/surum.json', { cache: 'no-store' }).then(r => r.json()).then(d => {
      const el = root.querySelector('#suVer');
      if (el && d.version) el.textContent = `Sürüm ${d.version} · SketchUp 2017 ve sonrası`;
    }).catch(() => {});
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'sketchup',
    title: 'SketchUp Eklentisi',
    kisa: 'Temizlik, duvar örme, jüri sahneleri, vektör çizim: tek tıkla.',
    desc: 'SketchUp\'a araç çubuğu ekler: model temizliği, çizgiden duvar, pencere/kapı boşluğu, jüri sahneleri, lazer aktarımı.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="9" width="22" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 14.3h22M5 19.6h22M12 9v5.3M20 9v5.3M8.5 14.3v5.3M16 14.3v5.3M23.5 14.3v5.3M12 19.6V25M20 19.6V25" stroke="currentColor" stroke-width="1.3"/></svg>',
    mount
  });
})();
