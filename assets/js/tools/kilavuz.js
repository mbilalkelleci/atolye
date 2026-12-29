/* Kılavuz: tüm araçların adım adım, çizimli kullanım anlatımı.
   Bölümlere doğrudan bağlantı: #/kilavuz/<bolum-id>  (ör. #/kilavuz/su-duvar) */
(function () {
  /* ---------- çizimler (tema renkleriyle) ---------- */
  const D = {
    lazerAkis: `<svg viewBox="0 0 640 170" class="k-fig" role="img" aria-label="3B modelden plakaya akış">
      <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">
        <path d="M40 120 L40 70 L110 50 L170 65 L170 115 L100 135 Z"/><path d="M40 70 L100 85 L170 65 M100 85 L100 135"/>
        <path d="M58 104 l0 -14 l16 -4 l0 14 z M120 112 l0 -16 l16 4 l0 16 z" stroke="var(--accent)"/>
      </g>
      <text x="105" y="160" text-anchor="middle" class="k-t">3B model</text>
      <path d="M190 90 h40" stroke="var(--ink-2)" stroke-width="1.5" marker-end="url(#ok)"/>
      <g fill="var(--part)" stroke="var(--cut)" stroke-width="1.5">
        <rect x="250" y="40" width="80" height="40"/><rect x="262" y="50" width="14" height="14" fill="var(--surface)"/><rect x="296" y="50" width="14" height="14" fill="var(--surface)"/>
        <rect x="250" y="92" width="60" height="40"/><rect x="320" y="92" width="34" height="40"/><rect x="340" y="40" width="30" height="40"/>
      </g>
      <text x="310" y="160" text-anchor="middle" class="k-t">düz parçalar</text>
      <path d="M385 90 h40" stroke="var(--ink-2)" stroke-width="1.5" marker-end="url(#ok)"/>
      <rect x="440" y="30" width="170" height="115" fill="var(--mat)" stroke="var(--mat-line)"/>
      <g fill="var(--part)" stroke="var(--cut)" stroke-width="1.3">
        <rect x="448" y="38" width="80" height="40"/><rect x="460" y="48" width="14" height="14" fill="var(--mat)"/><rect x="494" y="48" width="14" height="14" fill="var(--mat)"/>
        <rect x="534" y="38" width="60" height="40"/><rect x="448" y="84" width="34" height="40"/><rect x="488" y="84" width="40" height="30"/>
      </g>
      <g font-family="monospace" font-size="9" fill="var(--eng)"><text x="500" y="74">A1</text><text x="556" y="62">A2</text><text x="458" y="108">A3</text><text x="500" y="103">A4</text></g>
      <text x="525" y="160" text-anchor="middle" class="k-t">plaka (DXF)</text>
      <defs><marker id="ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--ink-2)"/></marker></defs>
    </svg>`,

    plaka: `<svg viewBox="0 0 520 220" class="k-fig" role="img" aria-label="Kenar boşluğu ve parça arası">
      <rect x="20" y="20" width="330" height="180" fill="var(--mat)" stroke="var(--mat-line)" stroke-width="1.5"/>
      <rect x="40" y="40" width="290" height="140" fill="none" stroke="var(--mat-line)" stroke-dasharray="5 4"/>
      <g fill="var(--part)" stroke="var(--cut)" stroke-width="1.5"><rect x="40" y="40" width="130" height="70"/><rect x="190" y="40" width="90" height="70"/><rect x="40" y="130" width="100" height="50"/></g>
      <g stroke="var(--accent)" stroke-width="1.5"><path d="M20 70 h20 M170 75 h20"/></g>
      <g fill="var(--accent)"><circle cx="20" cy="70" r="2"/><circle cx="40" cy="70" r="2"/><circle cx="170" cy="75" r="2"/><circle cx="190" cy="75" r="2"/></g>
      <path d="M30 70 Q 60 10 380 55" fill="none" stroke="var(--ink-2)" stroke-dasharray="3 3"/>
      <path d="M180 75 Q 260 150 380 120" fill="none" stroke="var(--ink-2)" stroke-dasharray="3 3"/>
      <text x="385" y="52" class="k-t"><tspan font-weight="700">Kenar boşluğu</tspan></text><text x="385" y="68" class="k-t2">plaka kenarında boş kalan pay</text>
      <text x="385" y="118" class="k-t"><tspan font-weight="700">Parça arası</tspan></text><text x="385" y="134" class="k-t2">iki parça arasındaki boşluk</text>
    </svg>`,

    kalinlik: `<svg viewBox="0 0 520 130" class="k-fig" role="img" aria-label="Kalınlık örneği">
      <rect x="30" y="30" width="20" height="80" fill="var(--part)" stroke="currentColor" stroke-width="1.5"/>
      <path d="M30 120 h20" stroke="var(--accent)" stroke-width="1.5"/><text x="40" y="20" text-anchor="middle" class="k-t2">modelde</text>
      <text x="62" y="124" class="k-t">20 cm</text>
      <text x="150" y="75" class="k-t" font-size="20">÷ 100 =</text>
      <rect x="260" y="30" width="6" height="80" fill="var(--part)" stroke="var(--cut)" stroke-width="1.5"/>
      <text x="263" y="20" text-anchor="middle" class="k-t2">makette</text><text x="276" y="124" class="k-t">2 mm karton</text>
      <text x="360" y="60" class="k-t2">1:100 maket + 2 mm malzeme</text><text x="360" y="78" class="k-t2">→ duvarı modelde 20 cm çiz</text>
    </svg>`,

    temizlik: `<svg viewBox="0 0 520 160" class="k-fig" role="img" aria-label="Temizlikten önce ve sonra">
      <g stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">
        <path d="M40 120 L40 60 L110 40 L170 55 L170 115 L100 135 Z" fill="var(--surface)"/>
        <path d="M100 75 L170 55 L170 115 L100 135 Z" fill="#8fa9d9"/><path d="M40 60 L100 75 L100 135" fill="none"/>
        <path d="M60 95 L80 88" stroke-dasharray="0"/><path d="M120 100 L150 92" stroke="var(--cut)"/><path d="M185 40 l25 -10" stroke="var(--cut)"/>
      </g>
      <text x="105" y="155" text-anchor="middle" class="k-t">önce: ters (mavi) yüz, gereksiz çizgiler</text>
      <path d="M235 85 h40" stroke="var(--ink-2)" stroke-width="1.5" marker-end="url(#ok2)"/>
      <g stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">
        <path d="M310 120 L310 60 L380 40 L440 55 L440 115 L370 135 Z" fill="var(--surface)"/>
        <path d="M370 75 L440 55 L440 115 L370 135 Z" fill="var(--part)"/><path d="M310 60 L370 75 L370 135" fill="none"/>
      </g>
      <text x="375" y="155" text-anchor="middle" class="k-t">sonra: hepsi doğru yönde, temiz</text>
      <defs><marker id="ok2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--ink-2)"/></marker></defs>
    </svg>`,

    hiza: `<svg viewBox="0 0 600 170" class="k-fig" role="img" aria-label="Çizginin duvardaki yeri">
      ${[['Çizgi duvarın ortasında', 30, 0], ['Çizgi dış yüzde (duvar içe)', 230, -1], ['Çizgi iç yüzde (duvar dışa)', 430, 1]].map(([t, x, k]) => `
        <rect x="${x}" y="40" width="140" height="80" fill="none" stroke="var(--line-2)" stroke-dasharray="3 3"/>
        <text x="${x + 70}" y="85" text-anchor="middle" class="k-t2">oda</text>
        <rect x="${x + (k === 0 ? -6 : k === -1 ? 0 : -12)}" y="${40 + (k === 0 ? -6 : k === -1 ? 0 : -12)}" width="${k === 0 ? 152 : k === -1 ? 140 : 164}" height="12" fill="var(--part)" stroke="currentColor"/>
        <path d="M${x - 10} 40 h160" stroke="var(--cut)" stroke-width="2" stroke-dasharray="6 4"/>
        <text x="${x + 70}" y="150" text-anchor="middle" class="k-t">${t}</text>`).join('')}
      <text x="300" y="20" text-anchor="middle" class="k-t2">kırmızı kesikli = senin çizdiğin plan çizgisi · bej = oluşan duvar</text>
    </svg>`,

    bosluk: `<svg viewBox="0 0 560 220" class="k-fig" role="img" aria-label="Pencere ölçüleri">
      <rect x="30" y="20" width="300" height="180" fill="var(--part)" stroke="currentColor" stroke-width="1.5"/>
      <rect x="130" y="50" width="100" height="80" fill="var(--surface)" stroke="#1e90ff" stroke-width="2.5"/>
      <path d="M180 82 v16 M172 90 h16" stroke="var(--accent)" stroke-width="2"/>
      <g stroke="var(--accent)" stroke-width="1.2"><path d="M130 40 h100 M130 36 v8 M230 36 v8"/><path d="M245 50 v80 M241 50 h8 M241 130 h8"/><path d="M265 130 v70 M261 130 h8 M261 200 h8"/></g>
      <text x="180" y="34" text-anchor="middle" class="k-t">genişlik</text>
      <text x="252" y="94" class="k-t">yükseklik</text>
      <text x="272" y="170" class="k-t">denizlik</text>
      <text x="345" y="80" class="k-t"><tspan font-weight="700">+</tspan> = tıkladığın nokta</text><text x="345" y="98" class="k-t2">boşluğun yatay ortası olur</text>
      <text x="345" y="130" class="k-t2">mavi çerçeve: sığıyor, tıkla</text><text x="345" y="148" class="k-t2">kırmızı çerçeve: duvardan taşıyor</text>
      <text x="345" y="178" class="k-t2">denizlik: duvarın altından ölçülür</text><text x="345" y="196" class="k-t2">(kapıda 0 = yerden başlar)</text>
    </svg>`,

    acKapi: `<svg viewBox="0 0 600 215" class="k-fig" role="img" aria-label="Kapı açma: iki tıklama">
      <g stroke="currentColor" stroke-width="1.6" fill="none">
        <path d="M30 50 h240 M30 70 h240"/>
        <path d="M330 50 h80 M490 50 h80 M330 70 h80 M490 70 h80 M410 50 v20 M490 50 v20"/>
      </g>
      <g stroke="var(--cut)" stroke-width="1.6" fill="none"><path d="M410 70 v80"/><path d="M410 150 A80 80 0 0 0 490 70" stroke-dasharray="5 4"/></g>
      <g font-family="monospace" font-size="11" font-weight="700" text-anchor="middle">
        <circle cx="150" cy="70" r="9" fill="var(--accent)"/><text x="150" y="74" fill="#0e0e0e">1</text>
        <circle cx="436" cy="102" r="9" fill="var(--accent)"/><text x="436" y="106" fill="#0e0e0e">2</text>
      </g>
      <path d="M285 60 h30" stroke="var(--ink-2)" stroke-width="1.5" marker-end="url(#ok3)"/>
      <text x="150" y="110" text-anchor="middle" class="k-t"><tspan font-weight="700">1</tspan> · duvarın bir yüz çizgisine tıkla</text>
      <text x="150" y="126" text-anchor="middle" class="k-t2">tıkladığın yer kapının ortası olur</text>
      <text x="450" y="182" text-anchor="middle" class="k-t"><tspan font-weight="700">2</tspan> · kapının açılacağı tarafta,</text>
      <text x="450" y="198" text-anchor="middle" class="k-t2">menteşenin olacağı köşeye yakın tıkla</text>
      <defs><marker id="ok3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--ink-2)"/></marker></defs>
    </svg>`,

    acPafta: `<svg viewBox="0 0 600 240" class="k-fig" role="img" aria-label="Pafta çerçevesi">
      <rect x="30" y="20" width="300" height="200" fill="var(--surface)" stroke="var(--ink-3)" stroke-dasharray="5 4"/>
      <rect x="40" y="30" width="280" height="180" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <g fill="none" stroke="currentColor" stroke-width="1.2"><rect x="200" y="178" width="120" height="32"/><path d="M200 192 h120 M200 201 h120 M260 192 v18"/></g>
      <g fill="var(--part)" stroke="currentColor" stroke-width="1.3"><path d="M70 60 h130 v90 h-130 z M80 70 v70 h110 v-70 z" fill-rule="evenodd"/></g>
      <path d="M135 70 v70" stroke="currentColor" stroke-width="1.3"/>
      <g stroke="var(--ink-2)" stroke-dasharray="3 3" fill="none"><path d="M30 40 Q 200 -10 360 44"/><path d="M320 100 Q 340 96 360 94"/><path d="M320 194 Q 340 160 360 146"/></g>
      <text x="366" y="42" class="k-t"><tspan font-weight="700">Kâğıt kenarı</tspan> (ince, gri)</text><text x="366" y="58" class="k-t2">kâğıdın bittiği yer; PDF alırken buna tıklarsın</text>
      <text x="366" y="92" class="k-t"><tspan font-weight="700">Çerçeve</tspan></text><text x="366" y="108" class="k-t2">kâğıt kenarından 1 cm içeride</text>
      <text x="366" y="144" class="k-t"><tspan font-weight="700">Künye</tspan></text><text x="366" y="160" class="k-t2">proje adı · adın · ders · ölçek · tarih</text>
      <text x="366" y="200" class="k-t2">Çizimini çerçevenin içine taşı (MOVE).</text><text x="366" y="216" class="k-t2">Sığmıyorsa ölçeği ya da kâğıdı büyüt.</text>
    </svg>`,

    sahneler: `<svg viewBox="0 0 640 70" class="k-fig" role="img" aria-label="Sahne sekmeleri">
      ${['Perspektif', 'Aksonometri', 'Plan', 'Ön Görünüş', 'Arka Görünüş', 'Sol Görünüş', 'Sağ Görünüş'].map((t, i) => `
        <rect x="${8 + i * 90}" y="20" width="84" height="28" rx="4" fill="${i === 2 ? 'var(--accent)' : 'var(--surface)'}" stroke="var(--line-2)"/>
        <text x="${50 + i * 90}" y="38" text-anchor="middle" font-size="10.5" fill="${i === 2 ? '#fff' : 'currentColor'}">Jüri - ${t.split(' ')[0]}</text>`).join('')}
    </svg>`
  };

  /* ---------- yardımcılar ---------- */
  const steps = arr => `<ol class="k-steps">${arr.map(s => `<li>${s}</li>`).join('')}</ol>`;
  const tip = s => `<div class="k-note tip"><b>İpucu</b>${s}</div>`;
  const warn = s => `<div class="k-note warn"><b>Dikkat</b>${s}</div>`;
  const dl = arr => `<dl class="k-dl">${arr.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`;
  const faq = arr => `<div class="k-faq">${arr.map(([q, a]) => `<details><summary>${q}</summary><div>${a}</div></details>`).join('')}</div>`;
  const kbd = s => `<kbd>${s}</kbd>`;

  /* ---------- içerik ---------- */
  const SECTIONS = [
    { id: 'baslarken', group: 'Genel', title: 'Başlarken', html: `
      <p>Bu uygulama jüri dönemindeki tekrar eden, saat yiyen işleri kısaltmak için var. Ana sayfadan aracı seç, işini bitir. Bilmen gereken üç şey:</p>
      ${dl([
        ['Masaüstüne yükle', 'Chrome ya da Edge\'de sağ üstteki <b>Uygulamayı yükle</b> düğmesine bir kez bas. Uygulama masaüstüne ve başlat menüsüne kendi simgesiyle gelir.'],
        ['Güncellemeler kendiliğinden gelir', 'Uygulama her açılışta en yeni sürümü yükler. Açıkken yeni sürüm çıkarsa üstte <b>Yeni sürüm hazır</b> yazar; <b>Şimdi yenile</b>\'ye basman yeterli. İnternet yokken de son sürüm açılır.'],
        ['Dosyaların sende kalır', 'Yüklediğin Rhino / SketchUp dosyaları hiçbir yere gönderilmez; her şey senin bilgisayarında hesaplanır.']
      ])}` },

    /* ---------------- LAZER ---------------- */
    { id: 'lazer', group: 'Lazer Kesim Hazırlayıcı', title: 'Ne işe yarar?', html: `
      <p>Maketin için lazerde keseceğin parçaları hazırlar. 3B modelindeki her duvarı, döşemeyi, kot katmanını <b>düzleme yatırır</b>, pencere ve kapı boşluklarını <b>delik olarak korur</b>, parçalara <b>numara kazır</b> ve seçtiğin plakaya <b>en az fireyle dizer</b>. Sonunda lazer atölyesine götüreceğin DXF dosyalarını verir.</p>
      ${D.lazerAkis}
      <p>Elle saatler süren "parçaları tek tek yatır, plakaya diz, numarala, renkleri ayarla" işi birkaç saniyeye iner.</p>` },

    { id: 'lazer-hazirlik', group: 'Lazer Kesim Hazırlayıcı', title: '1 · Modelini hazırla', html: `
      <p>Modeli lazer için özel olarak hazırlaman gerekmiyor; <b>gruplamana ya da parçalara ayırmana gerek yok</b>. Uygulama modele bakıp neyin ne olduğunu kendisi anlar:</p>
      ${dl([
        ['Duvar, döşeme, kot katmanı', 'İnce plakalar birbirine yapışık olsa da (tek grup, BooleanUnion) <b>her biri ayrı parça</b> olarak çıkar. Birleşik duvarlarda bir yöndeki duvarlar tam boy, diğer yöndekiler aralarına oturacak boyda kesilir; maket birleşince köşeler tam kapanır.'],
        ['Eğimli parçalar', 'Eğimli çatı plakaları, rampalar, kalkan duvarları <b>gerçek şekilleriyle</b> çıkar: eğim düzleme yatırılır, ölçüler gerçek eğim boyudur. Kalınlıksız çizilmiş çatı yüzeyleri de (SketchUp\'ta tek yüz) ayrı parça olur ("Yüzeyler" grubu).'],
        ['Dolu kütle blokları, eğri formlar', 'Düz çatılı kalın bloklar ve eğri formlar <b>katman katman dilimlenir</b>: her katman malzeme kalınlığındadır, üst üste yapıştırılır; her katmanın üstüne bir üstteki katmanın yeri mavi çizgiyle kazınır. <b>Eğimli çatılı</b> dolu kütleler ise kutu gibi açılır: her cephe, çatı yüzü ve kalkan üçgeni ayrı parça olur.']
      ])}
      <p>Plakaların doğru gruplanması için tek kural: <b>modeldeki kalınlık = malzeme kalınlığı × ölçek</b>. Uygulama parçaları kalınlıklarına göre malzemelere ayırır (2 mm karton, 3 mm MDF gibi).</p>
      ${D.kalinlik}
      ${tip('Pencere ve kapı boşluklarını modelde gerçekten aç (Rhino\'da BooleanDifference, SketchUp\'ta eklentinin <b>Pencere / Kapı boşluğu</b> aracı). Açılmış boşluklar parçada delik olarak çıkar.')}
      ${tip('Parçaları ayrı ayrı gruplarsan (her duvar ayrı grup) yine çalışır; o zaman köşe birleşimlerini de sen belirlemiş olursun.')}` },

    { id: 'lazer-dosya', group: 'Lazer Kesim Hazırlayıcı', title: '2 · Dosyayı al ve uygulamaya bırak', html: `
      ${dl([
        ['Rhino (3B model)', 'Parçaları seç → <code>Dosya › Seçileni Dışa Aktar</code> → dosya türü <b>OBJ</b> → Kaydet. Mesh ayarlarını değiştirmene gerek yok.'],
        ['SketchUp (eklentiyle)', 'Parçaları seç → araç çubuğundaki <b>Lazer</b> düğmesi. Uygulama SketchUp\'ın içinde, parçalar yüklenmiş olarak açılır; 3. adıma geç.'],
        ['SketchUp (eklentisiz)', 'Parçaları seç → <code>File › Export › 3D Model</code> → <b>COLLADA (.dae)</b> → Options\'ta "Export only selection set" işaretle → Kaydet.'],
        ['Düz çizilmiş parçalar', 'Parçaları Rhino\'da üstten düz çizdiysen: Seç → <code>Seçileni Dışa Aktar</code> → <b>DXF</b>.']
      ])}
      <p>Dosyayı <b>Lazer Kesim Hazırlayıcı</b>'daki "Dosya" kutusuna sürükle ya da kutuya tıklayıp seç. Birden fazla dosya da bırakabilirsin.</p>
      <p>Dosya kartındaki <b>birim</b> kutusu, modelini hangi birimle çizdiğini gösterir (Rhino'da <code>Dosya › Özellikler › Birimler</code>). DXF, SketchUp ve eklentiden gelen dosyalarda birim kendiliğinden tanınır. OBJ/STL'de kontrol et.</p>` },

    { id: 'lazer-ayarlar', group: 'Lazer Kesim Hazırlayıcı', title: '3 · Ayarları seç', html: `
      ${D.plaka}
      ${dl([
        ['Maket ölçeği', 'Modelin gerçek boyutta çizildiyse maketin ölçeğini seç (1:100, 1:200…). Çizimin zaten maket boyutundaysa 1:1 seç. Altında "1 m → 10 mm" gibi bir hatırlatma çıkar.'],
        ['Plaka', 'Lazer tablasının ya da aldığın malzemenin ölçüsü. Atölyenin tablası farklıysa <b>Özel ölçü</b> seçip en ve boyu mm olarak yaz.'],
        ['Kenar boşluğu', 'Plakanın kenarında boş bırakılan pay (genelde 5 mm). Malzeme kenarları çoğu zaman düzgün değildir; makine de kenarı tutar.'],
        ['Parça arası', 'İki parça arasındaki boşluk (2–3 mm önerilir). Çok küçük olursa lazer iki parçayı birbirine yakabilir, parçalar ayrılırken kırılabilir.'],
        ['Parçaları döndürme', '<b>Serbest</b>: en az plaka için parçaları istediği gibi çevirir (çoğu durumda bunu kullan). <b>Yalnızca 90°</b>: yalnızca dik açılarla çevirir. <b>Yönü koru</b>: ahşap damarı ya da baskılı doku yönü önemliyse parçalar modeldeki yönünde kalır.'],
        ['Kütle blokları ve eğri formlar', '<b>Otomatik</b> (önerilen): eğimli çatılı kütleler kutu gibi açılır, diğerleri katmanlara dilimlenir. <b>Katmanlara dilimle</b>: dolu bloklar ve eğri formlar malzeme kalınlığında yatay katmanlara bölünür, üst üste yapıştırılır. <b>Yüzeylerini ayrı parça yap</b>: blokların cephe ve çatıları kutu gibi ayrı parçalar olur. <b>Yalnızca en büyük düz yüz</b>: eski davranış.'],
        ['Katman (malzeme) kalınlığı', 'Dilimlerken her katmanın kalınlığı: kullanacağın kartonun / MDF\'nin kalınlığını yaz. Model yüksekliği buna göre katmanlara bölünür; parça listesinde her katmanın sırası "kat 1/10, kat 2/10…" diye yazar.'],
        ['Parça numaraları', 'Her parçaya A1, A2… gibi küçük bir numara kazınır; maketi birleştirirken hangi parçanın nereye gittiğini bulursun. Harf malzeme grubunu, sayı parçayı gösterir. Görünen yüzde numara istemiyorsan kutuyu kapat; numaralar yine parça listesinde olur.'],
        ['Yazı yüksekliği', 'Kazınan numaranın boyu (3 mm iyi bir başlangıç). Parçaya sığmazsa uygulama küçültür; çok küçük parçalara numara koymaz.']
      ])}
      <details class="k-more"><summary>Gelişmiş ayarlar ne işe yarar?</summary>
      ${dl([
        ['Birleştirme toleransı', 'DXF\'te birbirine tam değmeyen çizgilerin kaç mm aralığa kadar birleştirileceği. "Açık çizgi" uyarısı alırsan biraz artır (ör. 0,2).'],
        ['3B modelde gruplama', '<b>Kalınlığa göre</b>: aynı kalınlıktaki parçalar aynı plakalara (önerilen). <b>Rhino katmanına göre</b>: katman adına göre ayırır; katman tablosundan malzeme adı verebilirsin.'],
        ['Modelin yukarı ekseni', 'Duvarların plakada "dik" durması için. Rhino ve SketchUp\'ta Z\'dir; değiştirmen gerekmez.'],
        ['Plaka sınırını dosyaya ekle', 'Plakanın dış çerçevesini yeşil (kesilmeyen) bir çizgi olarak ekler. Atölye isterse aç.']
      ])}</details>
      <h4>Katmanlar tablosu (DXF'te)</h4>
      ${dl([
        ['Otomatik', 'Kapalı çizgiler kesilir, açık çizgiler kazınır (pencere doğraması, derz çizgisi gibi).'],
        ['Kes / Kazı', 'O katmandaki her şey kesilir ya da kazınır. Adında "kazıma" geçen katmanlar kendiliğinden kazınır.'],
        ['Yok say', 'O katman dosyaya hiç girmez (aks, ölçü, yardımcı çizgi).'],
        ['Malzeme adı', 'Farklı malzemeden kesilecek katmanlara ad ver (ör. "3 mm MDF"); aynı adı taşıyanlar aynı plakalara dizilir.']
      ])}` },

    { id: 'lazer-kontrol', group: 'Lazer Kesim Hazırlayıcı', title: '4 · Kontrol et', html: `
      ${steps([
        'Üstteki özet çubuğuna bak: kaç <b>parça</b>, kaç <b>plaka</b>, plakalar ne kadar dolu, toplam <b>kesim yolu</b> (atölye süreye göre ücret alıyorsa işine yarar).',
        'Sarı / kırmızı <b>uyarı</b> kutularını oku. Ölçek yanlışsa, bir parça plakaya sığmıyorsa ya da bir çizgi kapanmıyorsa burada yazar.',
        'Her malzeme grubu (A, B…) ayrı başlık altında. Bir plakaya <b>tıkla</b>: büyük görünür, parçaların üzerine gelince numarası ve ölçüsü çıkar.',
        'En alttaki <b>Parça listesi</b>\'ni aç: her parçanın ölçüsü mm olarak yazar. Ölçüler mantıklı mı, bir bak.',
        'Bir malzemeyi bu sefer kesmeyeceksen grup başlığındaki kutunun işaretini kaldır.'
      ])}
      <p>Renkler: <b style="color:var(--cut)">kırmızı</b> = kesilecek çizgi, <b style="color:var(--eng)">mavi</b> = kazınacak çizgi.</p>` },

    { id: 'lazer-indir', group: 'Lazer Kesim Hazırlayıcı', title: '5 · İndir ve atölyeye götür', html: `
      ${dl([
        ['DXF indir (.zip)', 'En çok kullanacağın düğme. ZIP\'in içinde <b>her plaka ayrı bir DXF</b> (ör. <code>A_2.0-mm_plaka-01.dxf</code>) ve parça listesi vardır. ZIP\'e sağ tıkla → "Tümünü ayıkla".'],
        ['SVG (.zip)', 'Illustrator, CorelDRAW, Inkscape ya da LightBurn kullanılıyorsa.'],
        ['Tek DXF', 'Atölye tüm plakaları tek dosyada istiyorsa: plakalar yan yana dizilir, sınırları yeşil çizgiyle gösterilir.'],
        ['Parça listesi', 'Excel\'de açılır: numara, malzeme, ölçü ve hangi plakada olduğu. Maketi birleştirirken yanında olsun.']
      ])}
      ${tip('Her plakanın altındaki küçük <b>DXF / SVG</b> düğmeleriyle yalnızca o plakayı da indirebilirsin. SketchUp içinden kullanıyorsan dosyayı nereye kaydedeceğini SketchUp sorar.')}
      ${tip('Atölyeye giderken: dosyalar mm birimindedir, kesim kırmızı (255,0,0), kazıma mavi (0,0,255), çizgi kalınlığı 0,01 mm\'dir. Çoğu atölye tam olarak bunu ister; farklı bir renk isterlerse bunu söylemen yeterli, dosyada değiştirmek kolaydır.')}` },

    { id: 'lazer-sorunlar', group: 'Lazer Kesim Hazırlayıcı', title: 'Sık karşılaşılan sorunlar', html: faq([
      ['Parçalar çok küçük ya da çok büyük çıktı', 'Neredeyse her zaman <b>birim</b> ya da <b>ölçek</b> yanlıştır. Dosya kartındaki birimi Rhino/SketchUp\'taki birimle aynı yap, sonra maket ölçeğini kontrol et. Uygulama da bunu fark edip uyarır.'],
      ['"Plakaya sığmıyor" uyarısı', 'Parça seçtiğin plakadan büyük. Daha büyük bir plaka seç ya da parçayı modelde ikiye böl (birleşim yerini maketin arka yüzüne denk getir).'],
      ['Pencereler delik olarak çıkmadı', '3B modelde boşluk gerçekten açılmamış olabilir (yalnızca çizgi çizilmiş). Rhino\'da BooleanDifference, SketchUp\'ta Pencere boşluğu aracıyla aç. DXF\'te pencere çizgisinin kapalı bir şekil olduğundan emin ol.'],
      ['Modelim katmanlara dilimlendi ama ben duvarları ayrı ayrı istiyordum', 'Duvarlar ince plaka sayılmak için çıktıda en fazla 8 mm kalınlıkta ve en/boylarının beşte birinden ince olmalı. Ölçeği kontrol et (ör. 1:20\'de 40 cm duvar = 20 mm, plaka sayılmaz). Ya da Plaka bölümündeki "Kütle blokları" ayarını <b>Yüzeylerini ayrı parça yap</b> olarak değiştir.'],
      ['Cam / kristal gibi köşeli bir formda yalnızca tek yüz çıktı', 'Bu eski bir sürümdeki hataydı; artık köşeli (fasetli) formlarda her düz yüz, eğimi yatırılarak gerçek şekliyle ayrı parça olur (zemine oturan taban hariç). Uygulamayı yenile; hâlâ öyleyse "Kütle blokları" ayarını <b>Otomatik</b> ya da <b>Yüzeylerini ayrı parça yap</b> seç.'],
      ['Katmanları nasıl birleştiririm?', 'Parça listesinde her katmanın sırası yazar ("kat 1/10" en alttaki). Her katmanın üzerine, bir üstteki katmanın oturacağı yer mavi çizgiyle kazınmıştır: üstteki katmanı o çizgiye hizalayıp yapıştır.'],
      ['Aynı malzeme iki ayrı grupta (ör. 2.0 mm ve 2.1 mm)', 'Modeldeki kalınlıklar birbirinden biraz farklı. Kalınlıkları eşitle; ya da Gelişmiş ayarlarda "katmana göre" gruplamayı seç.'],
      ['"Açık çizgi" ya da "kapanmayan kontur" uyarısı', 'Bir şeklin çizgileri birbirine tam değmiyor. Rhino\'da <code>Join</code> ile birleştir ya da Gelişmiş ayarlarda birleştirme toleransını biraz artır.'],
      ['"Eğri yüzeyli" uyarısı', 'Nesne düz bir plaka değil (kubbe, silindir gibi). Uygulama yalnızca en büyük düz yüzünü alır. Eğri parçaları lazerde kesmek için önce Rhino\'da <code>Unroll</code> ile açmak gerekir.'],
      ['"Üst üste binen çizgiler temizlendi" mesajı', 'Sorun değil, iyi haber: aynı yere iki kez çizilmiş çizgiler silindi, lazer aynı yeri iki kez yakmayacak.'],
      ['Bazı parçalarda numara yok', 'Parça numara için çok küçük. Numarası yine parça listesinde yazıyor.']
    ]) },

    /* ---------------- DİĞER ARAÇLAR ---------------- */
    { id: 'olcek', group: 'Diğer araçlar', title: 'Ölçek & Birim Çevirici', html: `
      ${steps([
        'Soldan <b>ölçeği</b> seç (1:100, 1:200…). Bütün sayfa bu ölçeğe göre hesaplanır.',
        '<b>Çevirici</b>: gerçek ölçüyü yaz → maket ölçüsü (mm) çıkar; ya da maket ölçüsünü yaz → gerçek ölçü çıkar.',
        '<b>Malzeme kalınlıkları</b>: duvarın gerçek kalınlığını yaz (ör. 20 cm); maketde kaç mm olduğunu ve en yakın malzemeyi söyler. Tablo, her malzemenin bu ölçekte gerçekte neye denk geldiğini gösterir.',
        '<b>Paftaya hangi ölçekte sığar?</b>: çizimin gerçek en ve boyunu (m) ve kâğıdı seç; sığan en büyük standart ölçeği işaretler.'
      ])}
      ${tip('Sık kullanılan ölçüler tablosu, kapı, insan, kat yüksekliği gibi öğelerin maketde kaç mm olduğunu gösterir; 0,3 mm altını sadeleştirmen gerektiğini de söyler.')}` },
    { id: 'planlayici', group: 'Diğer araçlar', title: 'Jüri Planlayıcı', html: `
      ${steps([
        '<b>Jüri tarihini ve saatini</b> seç. Üstte geri sayım başlar.',
        'Hafta içi ve hafta sonu <b>günde kaç saat</b> çalışabileceğini yaz. <b>Yedek pay</b> beklenmedik işler için her günden ayrılır (%15 iyi bir başlangıç).',
        '<b>İşler</b> listesindeki saatleri kendi tahminine göre düzelt; iş ekle, sil, sırasını değiştir. Saat = o işin kalan süresi.',
        'Sağda: toplam kalan iş, çalışılabilir süre, <b>"yetişiyor mu?"</b> durumu, <b>bugün yapman gerekenler</b> ve gün gün plan.',
        'Bir işi bitirince kutusunu işaretle; plan kendini günceller. Kısmen bitirdiysen saatini kalan süreyle değiştir.'
      ])}
      ${tip('Kırmızı uyarı çıkarsa günde kaç saat çalışman gerektiğini ve en uzun işleri söyler: o işleri sadeleştirmek ya da yardım almak için iyi bir yer.')}
      ${warn('Plan bu bilgisayarın tarayıcısında saklanır; başka bir cihazda ayrı plan olur.')}` },
    { id: 'model', group: 'Diğer araçlar', title: 'Model Üretici', html: `
      <p>Yapıyı cümlelerle anlatırsın, <b>Üret</b>'e basarsın; isteğin Claude'a gider. Claude geometriyi değil, kısa bir <b>tarif</b> yazar: hangi duvar nerede, kaç metre, pencere nerede. Modeli o tariften uygulama kurar. Böylece ölçüler tam, duvarlar kapalı gövde, her öğe ayrı grup olur.</p>
      ${steps([
        '<b>Ne üretelim?</b> kutusuna yapıyı anlat: dış ölçüler, kat sayısı ve yüksekliği, odalar, kapı ve pencerelerin hangi cephede olduğu, çatı biçimi. Ne kadar ölçü verirsen o kadar isabetli olur; vermediklerini makul seçer.',
        'Eskizin, plan çizimin ya da fotoğrafın varsa <b>＋ Eskiz / plan ekle</b> ile ekle (en fazla 4 görsel; ekran görüntüsünü kutuya Ctrl+V ile de yapıştırabilirsin).',
        '<b>Üret →</b> düğmesine bas. Claude önce düşünür, sonra tarifi yazar; genellikle yarım dakika ile iki dakika arası sürer. Bitince model sağda görünür. Vazgeçersen <b>Durdur</b>.',
        'Üstteki düğmelerle <b>aksonometri, üst, ön, sağ, plan, kesit</b> görünüşlerine bak. Aksonometri düğmesine yeniden basınca model döner.',
        'Bir şeyi değiştirmek istersen: kutuya değişikliği yaz ("üst kata balkon ekle", "pencereleri 1,6 m yap"), <b>Yeni model değil: aşağıdaki tarifi değiştir</b> kutusunu işaretle ve yeniden <b>Üret</b>. Küçük ölçü değişikliklerini <b>Tarif</b> kutusundaki sayıyı elle değiştirerek de yapabilirsin; model anında güncellenir.',
        '<b>Modeli al</b>: SketchUp için DAE, Rhino için OBJ indir; ya da doğrudan <b>Paftaya</b> ve <b>Lazer kesime</b> gönder.'
      ])}
      ${tip('<b>İlk kullanım:</b> Üret düğmesi bir kez <b>Claude bağlantısı</b> ister (API anahtarı). Anahtar bu bilgisayardaki tarayıcıda saklanır, bir daha sorulmaz. Anahtarı Bilal verir; nasıl alındığı bağlantı penceresinde yazıyor.')}
      ${dl([
        ['SketchUp\'a almak', '<code>File › Import</code> → dosya türü <b>COLLADA (.dae)</b> → dosyayı seç. Model imlece takılı gelir; yerleştirmek için tıkla. Eklenti kuruluysa araç çubuğundaki <b>Model üret</b> düğmesi bu aracı SketchUp\'ın içinde açar ve <b>SketchUp\'a ekle</b> ile dosya indirmeden yerleştirir.'],
        ['Rhino\'ya almak', '<code>File › Import</code> → OBJ dosyasını seç; birim sorulursa <b>metre</b>.'],
        ['Neler üretebilir', 'Kalınlıklı duvarlar (kapı ve pencere boşluklarıyla), döşemeler (merdiven boşluğu gibi deliklerle), serbest planlı kütleler, kutu, silindir, kolon aksları, beşik / kırma / tek eğimli / düz çatı, düz kollu merdiven, basamaklı arazi maketi, kat ve aks çoğaltma.'],
        ['Uyarılar', 'Tarifte sığmayan bir pencere ya da tanınmayan bir öğe varsa model yine kurulur, sorunlu kısım atlanır ve sarı kutuda yazılır. Kırmızı kutu çıkarsa içindeki <b>Claude\'a düzelttir</b> düğmesine bas.'],
        ['Bağlantısız kullanım', 'Anahtar yoksa <b>Bağlantısız kullanım</b> başlığını aç: <b>İstemi kopyala</b>, Claude sohbetine yapıştır, yanıtı <b>Tarif</b> kutusuna yapıştır. Sonuç aynıdır, yalnızca iki yapıştırma adımı eklenir.'],
        ['Gizlilik ve ücret', 'Üret\'e bastığında anlatımın ve eklediğin görseller Claude\'a (Anthropic) gönderilir; başka hiçbir dosyan gönderilmez. Her üretim, anahtarın bağlı olduğu hesaptan kullanıldığı kadar ücretlendirilir.']
      ])}
      ${tip('İlk denemede <b>Örnek yükle</b> ile hazır tariflerden birine bak: tarifin nasıl göründüğünü ve sayıları değiştirince modelin nasıl değiştiğini görürsün.')}
      ${warn('Bu araç ortogonal ve ölçülü yapılarda güçlüdür: plan, kütle, kat çoğaltma. Serbest eğrisel yüzeyler (kabuk, organik form) tarif biçiminde yoktur; onları Rhino ya da SketchUp\'ta elle modellemen gerekir. Yapay zekâ ölçüleri yanlış okuyabilir; modeli kullanmadan önce plan ve kesit görünüşünden kontrol et.')}` },
    { id: 'pafta', group: 'Diğer araçlar', title: 'Pafta Yerleşimi', html: `
      <p>Elindekileri bırak, pafta çıksın: 3B modelinden aksonometri, vaziyet, cephe, plan ve kesit kendiliğinden çizilir; DXF çizimlerin ve ekran görüntülerin yanlarına dizilir.</p>
      ${steps([
        '<b>Modelini dışa aktar.</b> SketchUp: <code>File › Export › 3D Model</code> → tür <b>COLLADA (.dae)</b>. Rhino: <code>File › Export Selected</code> → <b>OBJ</b>. Arazili modelin ayrı dosyaysa onu da aynı şekilde kaydet.',
        'Dosyaları <b>Malzemeler</b> kutusuna sürükle: 3B model (DAE · OBJ · STL), çizim (DXF: vaziyet planı, plan…), görsel (PNG · JPG · SVG: render, ekran görüntüsü, eskiz). Hepsini birlikte seçebilirsin.',
        'Her 3B modelden dört görünüş kendiliğinden gelir: <b>aksonometri, vaziyet planı, ön ve sağ görünüş</b>. İstemediğini × ile kaldır.',
        'Görünüşün yanındaki <b>⚙</b> ile ayar penceresini aç: görünüşü (dört köşeden aksonometri, üst, dört cephe, plan, iki yönde kesit), çizim stilini ve çizgi kalınlığını seç. Soldaki önizleme anında değişir; beğenince <b>Uygula</b>.',
        '<b>＋</b> ile aynı modelden yeni görünüş ekle: önce <b>plan</b>, sonra <b>kesitler</b> gelir. Plan ve kesitte <b>Kesme konumu</b> sürgüsüyle kesilen yeri kaydır.',
        'Listedeki yazı kutusu o görselin <b>paftadaki etiketi</b>dir; üzerine tıklayıp değiştir. ↑ ↓ ile sırayı değiştir: en üstteki görsel paftada büyük yer alır.',
        '<b>Kâğıt</b> boyutunu ve yönünü, <b>Dizim</b>i seç, <b>başlık bandı</b>nı doldur.',
        '<b>PDF indir</b> (baskı için) ya da <b>PNG indir</b>. A1 ve üstü için 150–200 dpi yeterlidir.'
      ])}
      <h4>Claude ile dizmek</h4>
      <p>Paftayı elle ayarlamak yerine nasıl olmasını istediğini yazabilirsin; Claude görsellere bakar ve paftayı kendisi kurar.</p>
      ${steps([
        'Önce malzemeleri ekle (model, çizim, görsel). Claude yalnızca paftadaki görselleri ve modelleri kullanır.',
        '<b>Claude ile diz</b> kutusuna isteğini yaz. Örnek: <i>"Dikey A1 olsun. Aksonometri üstte büyük, altında plan ve iki kesit çizgi stilinde, cepheler en altta yan yana. Başlık: Yamaç Ev."</i>',
        '<b>Diz →</b> düğmesine bas (Ctrl+Enter de olur). Yarım dakika ile bir dakika arasında pafta yeniden kurulur; Claude ne yaptığını kutunun üstüne yazar.',
        'Beğenmediğin yeri söyle, yeniden düzenlesin: <i>"kesitleri büyüt"</i>, <i>"başlığı sağ üste al"</i>, <i>"render\'ı çıkar"</i>, <i>"konsept metni ekle: ..."</i>. Önceki konuşmayı hatırlar.',
        'Sonuç kötüleştiyse <b>Geri al</b> bir önceki dizime döner. İnce ayarı her zaman elle yapabilirsin (⚙, etiketler, kâğıt).'
      ])}
      ${dl([
        ['Neler yapabilir', 'Kâğıt boyutu ve yönünü seçer, görselleri istediğin yere ve büyüklüğe yerleştirir, modelden <b>yeni görünüş</b> ekler (plan, kesit, cephe, başka köşeden aksonometri), stili ve etiketleri değiştirir, <b>başlık ve kısa metin kutusu</b> yazar, başlık bandını doldurur.'],
        ['Metin kutusu', 'Claude\'un yazdığı başlık ve metinler listede <b>T</b> simgesiyle görünür; ⚙ ile düzeltebilirsin. <b>＋ Metin kutusu ekle</b> ile kendin de ekleyebilirsin (yeri için Claude\'a "metni sol alta koy" de).'],
        ['Sonradan görsel eklersen', 'Claude diziminden sonra eklenen görselin yeri belli olmadığı için pafta geçici olarak Sunum dizimine döner. Claude\'a "yeni görseli de yerleştir" yazman yeter.'],
        ['Gizlilik ve ücret', 'Diz\'e bastığında isteğin, paftadaki görsellerin <b>küçültülmüş birer kopyası</b> ve etiketler Claude\'a (Anthropic) gönderilir; model ve çizim dosyalarının kendisi gönderilmez. Bağlantı Model Üretici ile ortaktır (aynı anahtar); her istek kullanıldığı kadar ücretlendirilir.']
      ])}
      ${dl([
        ['Maket stili', 'Beyaz maket görünümü: gri tonlar, yere ve yüzeylere düşen gölge, görünen kenar çizgileri.'],
        ['Çizgi + gölge', 'Beyaz yüzeyler, yalnız gölgeler gri. Sade teknik anlatım için.'],
        ['Yalnız çizgi', 'Gizli çizgileri ayıklanmış çizgi çizim. Üzerine elle ya da Photoshop\'ta işlemek için uygun.'],
        ['Plan ve kesit', 'Kesilen duvar ve döşemeler <b>siyah dolgu</b> olur; kalınlığı olmayan tek yüzeyler kalın çizgi olarak çıkar. Plan ilk açıldığında kesme yüksekliği pencerelerden geçecek şekilde seçilir; sürgüyle değiştirebilirsin.'],
        ['Ölçek çubuğu', 'Üst görünüş, cephe, plan ve kesitlerin altına kendiliğinden gelir (DAE dosyası birimini taşır). Yanlışsa ya da çıkmıyorsa ⚙ penceresinde <b>Model birimi</b>ni seç.'],
        ['Dizim', '"Claude dizimi" Claude\'un kurduğu yerleşimdir (yalnız Claude ile dizdikten sonra görünür). "Sunum" ilk görseli büyük, kalanları yanına ya da altına dizer. "Otomatik satırlar" hepsini oranını koruyarak satırlara dizer. "Izgara" eşit hücreler yapar (⇔ ile bir görseli iki sütun genişliğinde yap).']
      ])}
      ${tip('Model yan yatmış çıkarsa (bazı OBJ ve STL dosyalarında olur) ⚙ penceresinde <b>Dik eksen</b>i "Y yukarı" yap. DXF çizimde istemediğin katmanları ⚙ penceresinden kapatabilirsin.')}
      ${warn('Görünüşler modelin biçiminden çizilir: malzeme renkleri ve dokular gelmez, her şey beyaz maket gibidir. DXF içindeki yazılar ve taramalar da çizilmez. Dosyalar kaydedilmez; sayfayı kapatırsan yeniden eklemen gerekir (ayarlar ve başlık bandı hatırlanır).')}` },
    { id: 'maliyet', group: 'Diğer araçlar', title: 'Malzeme & Maliyet', html: `
      ${steps([
        'Önce Lazer Kesim Hazırlayıcı\'da modelini hazırla.',
        'Burada <b>Son lazer işini içe aktar</b>\'a bas: malzeme grupları, plaka sayıları, kesim ve kazıma uzunlukları gelir.',
        'Malzemelerin <b>birim fiyatlarını</b> yaz (bir kere yazdığın fiyatı aynı malzeme için hatırlar).',
        '<b>Lazer ücreti</b>: atölyen dakika başı mı plaka başı mı ücret alıyor, seç. Dakika başıysa kesim hızı ve ücret ile süre tahmin edilir.',
        'Yapıştırıcı, baskı gibi <b>diğer giderleri</b> ekle. Üstte toplam ve dağılım görünür; <b>Özeti kopyala</b> ile mesaj olarak paylaş.'
      ])}
      ${tip('Kesim hızını atölyene sor: aynı makinede kartonla MDF arasında hız 2 katı değişebilir.')}` },

    /* ---------------- SKETCHUP ---------------- */
    { id: 'sketchup', group: 'SketchUp Eklentisi', title: 'Kurulum (bir kez)', html: `
      ${steps([
        'Ana sayfadan <b>SketchUp Eklentisi</b>\'ni aç, <b>Eklentiyi indir (.rbz)</b> düğmesine bas.',
        'SketchUp\'ta <code>Window › Extension Manager</code> → alttaki <b>Install Extension</b> → indirdiğin <code>ebru_atolye.rbz</code> dosyasını seç → <b>Yes</b>. (SketchUp 2017\'de: <code>Window › Preferences › Extensions › Install Extension</code>.)',
        'Ekranda <b>Ebru Atölye</b> araç çubuğu belirir. Görünmezse <code>View › Toolbars › Ebru Atölye</code>\'yi işaretle. Aynı komutlar <code>Extensions › Ebru Atölye</code> menüsünde de var.'
      ])}
      ${tip('Her komut tek bir geri alma adımıdır: sonucu beğenmezsen ' + kbd('Ctrl') + '+' + kbd('Z') + ' ile tek seferde geri alırsın.')}
      ${tip('Yeni sürüm çıktığında SketchUp açılışta haber verir; <b>Evet</b> demen yeterli.')}` },

    { id: 'su-temizle', group: 'SketchUp Eklentisi', title: 'Modeli temizle', html: `
      <p><b>Ne zaman?</b> Jüriden önce, render ya da lazerden önce, model "mavi" yüzlerle dolduğunda, dosya gereksiz yere ağırlaştığında.</p>
      ${D.temizlik}
      ${steps([
        'Tüm modeli temizlemek için hiçbir şey seçme. Yalnızca bir kısmı temizlemek için o kısmı seç.',
        'Araç çubuğunda <b>Modeli temizle</b> (süpürge simgesi).',
        'Açılan pencerede yapılacakları <b>Evet / Hayır</b> olarak seç → <b>OK</b>.',
        'Bitince ne yapıldığını gösteren bir özet çıkar.'
      ])}
      ${dl([
        ['Ters dönmüş yüzleri düzelt', 'İçi dışına dönmüş (mavi / gri görünen) yüzleri doğru yöne çevirir. Boyadığın renk aynen kalır.'],
        ['Aynı düzlemdeki gereksiz çizgileri sil', 'Aynı düzlemde, aynı renkteki iki yüzü bölen gereksiz çizgileri siler (kesişim işlemlerinden kalanlar gibi). Daire ve yaylar korunur.'],
        ['Tek başına kalan çizgileri sil', 'Hiçbir yüze bağlı olmayan, havada kalmış çizgileri siler. 2B çizimlerin de modeldeyse <b>Hayır</b> bırak.'],
        ['Kullanılmayanları sil', 'Modelde artık kullanılmayan bileşenleri, malzemeleri ve etiketleri siler; dosya küçülür.'],
        ['Gruplanmamış geometriyi grupla', 'Birbirine bağlı her gevşek parçayı ayrı bir grup yapar ("Parça 1, 2…"). Lazer için çok işe yarar.']
      ])}
      ${warn('Bir cepheyi ileride farklı renge boyamak için üzerine bilerek çizgi çizdiysen, "aynı düzlemdeki gereksiz çizgiler" seçeneğini <b>Hayır</b> yap; yoksa o çizgiler de silinir.')}` },

    { id: 'su-duvar', group: 'SketchUp Eklentisi', title: 'Çizgilerden duvar ör', html: `
      <p>Plan çizgilerinden, verdiğin kalınlık ve yükseklikte duvarları tek seferde oluşturur. Köşeler düzgün birleşir, kapalı bir oda tek parça olur.</p>
      ${steps([
        'Planı <b>zemine</b> çiz: üstten görünüşte (<code>Camera › Standard Views › Top</code>) <b>Line</b> aracıyla duvar çizgilerini çiz. İstersen bir odayı dikdörtgen olarak çizip yüzeyini kullanabilirsin.',
        'Duvar olacak çizgileri <b>seç</b> (soldan sağa pencereyle sürükleyerek hepsini birden seçebilirsin).',
        'Araç çubuğunda <b>Çizgilerden duvar ör</b> (tuğla simgesi).',
        'Kalınlığı ve yüksekliği <b>cm</b> olarak yaz, çizginin duvarın neresinde olduğunu seç → <b>OK</b>.'
      ])}
      ${D.hiza}
      ${dl([
        ['Çizgi duvarın ortasında', 'Aks çizgisi üzerinden çizdiysen.'],
        ['Çizgi dış yüzde (duvar içe doğru)', 'Binanın dış hattını çizdiysen: duvar içeri doğru kalınlaşır, dış ölçü korunur.'],
        ['Çizgi iç yüzde (duvar dışa doğru)', 'Odanın iç ölçüsünü çizdiysen: oda ölçüsü korunur, duvar dışarı doğru kalınlaşır.'],
        ['Plan çizgilerini sonra sil', 'Duvarlar oluşunca altta kalan plan çizgilerini siler.']
      ])}
      ${tip('Her duvar ayrı bir grup olur ("Duvar 1, 2…") ve <b>Duvarlar</b> etiketine konur. Böylece hem pencere açmak hem lazere göndermek kolaylaşır.')}
      ${tip('"İç" taraf, seçtiğin çizgilerin ortasına (binanın merkezine) bakan taraf kabul edilir. Tek bir duvar çizgisi seçtiysen sonuç beklediğin taraftaysa sorun yok; değilse ' + kbd('Ctrl') + '+' + kbd('Z') + ' yapıp diğer seçeneği dene.')}
      ${warn('T şeklinde birleşen duvarlar birbirinin içine biraz girer. Görünüşte sorun olmaz; lazer için her duvar zaten ayrı parça olarak çıkar.')}` },

    { id: 'su-bosluk', group: 'SketchUp Eklentisi', title: 'Pencere ve kapı boşluğu aç', html: `
      ${D.bosluk}
      ${steps([
        'Araç çubuğunda <b>Pencere boşluğu aç</b> (ya da <b>Kapı boşluğu aç</b>).',
        '<b>Genişlik</b>, <b>yükseklik</b> ve <b>denizlik</b> (pencerenin duvarın altından ne kadar yukarıda başlayacağı) değerlerini cm olarak yaz → <b>OK</b>. Kapıda denizlik 0\'dır.',
        'Fareyi bir duvarın yüzeyinde gezdir: boşluğun <b>mavi önizlemesi</b> görünür. Kırmızıysa duvardan taşıyor demektir.',
        'Boşluğun ortası olmasını istediğin yere <b>tıkla</b>. Boşluk duvarın içinden geçerek açılır.',
        'Aynı ölçüde başka boşluklar için başka yerlere tıklamaya devam et. Bitince ' + kbd('Esc') + '.'
      ])}
      ${tip('SketchUp açık kaldığı sürece girdiğin ölçüleri eklenti hatırlar; bir sonraki boşlukta aynı değerlerle başlar.')}
      ${warn('Boşluk yalnızca <b>grup</b> olan duvarlarda açılır. "Çizgilerden duvar ör" ile yaptığın duvarlar zaten grup. Kendi çizdiğin bir duvara sağ tıklayıp <b>Make Group</b> diyebilirsin.')}
      ${warn('Kopyaladığın bir duvara ilk tıklamada eklenti onu diğer kopyalardan ayırır (yoksa açtığın pencere tüm kopyalarda açılırdı). Aynı yere bir kez daha tıklaman yeterli.')}` },

    { id: 'su-sahneler', group: 'SketchUp Eklentisi', title: 'Jüri sahnelerini kur', html: `
      <p>Jüri için gereken standart görünüşleri tek seferde sahne (Scene) olarak kurar:</p>
      ${D.sahneler}
      ${steps([
        'Önce modeli beğendiğin bir <b>perspektiften</b> görecek şekilde çevir. Bu görünüş "Jüri - Perspektif" olarak kaydedilir.',
        'Araç çubuğunda <b>Jüri sahnelerini kur</b> (kamera simgesi).',
        '<b>Plan kesitinin yüksekliğini</b> cm olarak yaz. 120 cm, pencere hizasından kesen klasik plan görünüşünü verir. Hangi sahnelerin kurulacağını seç → <b>OK</b>.',
        'SketchUp\'ın üstünde sahne sekmeleri belirir. Bir sekmeye tıklayınca o görünüşe geçersin.'
      ])}
      ${dl([
        ['Aksonometri ve görünüşler', 'Perspektifsiz (paralel) kurulur; ölçülü çizim gibi durur.'],
        ['Plan', 'Model, verdiğin yükseklikten yatay kesilir ve üstten görülür.'],
        ['Tekrar çalıştırmak', 'Model değişince ya da kesit yüksekliğini değiştirmek istersen komutu tekrar çalıştır: eski jüri sahnelerinin yerine yenileri kurulur. Kendi sahnelerine dokunmaz.']
      ])}
      <h4>Modellemeye geri dönmek</h4>
      ${dl([
        ['Normal görünüme dön', 'Araç çubuğundaki küp simgesi: plan kesitini kapatır ve perspektife döner. Ya da üstteki <b>Jüri - Perspektif</b> sekmesine tıkla. Sahneler hiçbir şeyi kilitlemez.'],
        ['Jüri sahnelerini kaldır', '<code>Extensions › Ebru Atölye › Jüri sahnelerini kaldır</code>: eklentinin kurduğu sahneleri ve plan kesitini siler; kendi sahnelerine dokunmaz.']
      ])}
      ${tip('Gölge, stil, kenar çizgisi gibi ayarları sahneleri kurmadan önce yap; sahneler o anki görünümü kaydeder.')}` },

    { id: 'su-gorsel', group: 'SketchUp Eklentisi', title: 'Görsel kaydet (tek görünüm ya da tüm sahneler)', html: `
      <h4>Ekranda gördüğünü kaydet</h4>
      ${steps([
        'Modeli kaydetmek istediğin açıya getir (perspektif, aksonometri… ne istersen).',
        'Araç çubuğunda <b>Bu görünümü kaydet</b> (fotoğraf makinesi simgesi).',
        'Genişliği ve arka planı seç, dosyanın kaydedileceği yeri seç. Bitti.'
      ])}
      <h4>Tüm sahneleri sırayla kaydet</h4>
      ${steps([
        'Araç çubuğunda <b>Sahneleri görsel olarak kaydet</b>.',
        '<b>Genişliği</b> seç: ekran için 1920, A3 pafta için 3000–4000, büyük baskı için 6000 piksel.',
        '<b>Hangi sahneler</b>: hepsi ya da yalnızca jüri sahneleri. <b>Arka plan</b>: Photoshop\'ta kolaj yapacaksan <b>Şeffaf</b> seç.',
        'Görsellerin kaydedileceği <b>klasörü</b> seç.',
        'SketchUp sahneleri sırayla kendisi açıp kaydeder; bitene kadar fareye dokunma. Bitince klasörü açmak isteyip istemediğini sorar.'
      ])}
      <p>Dosyalar sırayla adlandırılır: <code>01_Perspektif.png</code>, <code>02_Aksonometri.png</code>, <code>03_Plan.png</code>…</p>` },

    { id: 'su-vektor', group: 'SketchUp Eklentisi', title: 'Vektörel çizim kaydet', html: `
      <p>Pafta için çizgi çizim: plan, kesit, görünüş ya da herhangi bir açı. Görsel (PNG) yerine çizgilerden oluşan, büyütünce bozulmayan, Illustrator / AutoCAD / Pafta aracında düzenlenebilen dosya.</p>
      ${steps([
        'İstediğin görünümü ayarla. Ölçekli çizim için kamera düz (paralel) olmalı: <code>Camera › Parallel Projection</code> ya da jüri sahnelerinden Plan / Görünüş sekmesi.',
        'Araç çubuğunda <b>Vektörel çizim kaydet</b>.',
        '<b>Ne kaydedilsin?</b>: bu görünüm, tüm sahneler ya da yalnız jüri sahneleri. <b>Biçim</b> ve <b>ölçeği</b> seç → OK.',
        'Tek görünümde dosya adını, sahnelerde klasörü seç. Sahneler sırayla açılıp kaydedilir; bitene kadar dokunma.'
      ])}
      ${dl([
        ['PDF (SketchUp Pro)', 'SketchUp\'ın kendi vektör çıktısı: gizli çizgiler, kesitler ve çizgi stilleri ekranda nasılsa öyle. Baskıya ya da Illustrator\'a doğrudan uygun.'],
        ['SVG + DXF (her sürümde)', 'Eklentinin kendi çizicisi: görünen kenarları çıkarır, arkada kalanları ayıklar; etkin kesit varsa kesit çizgilerini kalın, ayrı <b>KESIT</b> katmanına koyar. DXF AutoCAD\'de, SVG Illustrator / Inkscape\'te ve Pafta aracında açılır.'],
        ['Ölçek', 'Düz görünüşte çizim gerçek ölçekte (ör. 1:100) milimetre olarak çıkar; paftaya doğrudan yerleştirilebilir. Perspektifte ölçek uygulanmaz.']
      ])}
      ${warn('SVG + DXF çizicisi yalnızca çizgileri (kenarları) alır: yumuşatılmış eğri yüzeylerin dış hatları (silindir kenarı gibi) çıkmayabilir. Büyük modellerde birkaç saniye ile birkaç dakika sürebilir; SketchUp\'ın altındaki durum çubuğunda ilerleme yazar.')}` },
    { id: 'su-lazer', group: 'SketchUp Eklentisi', title: 'Lazer kesim dosyası hazırla', html: `
      ${steps([
        'Lazerde kesilecek grupları <b>seç</b> (hiçbir şey seçmezsen modeldeki tüm görünür parçaları göndermeyi önerir).',
        'Araç çubuğunda <b>Lazer kesim dosyası hazırla</b>.',
        'Lazer Kesim Hazırlayıcı SketchUp\'ın içinde açılır ve parçalar yüklenir. Buradan sonrası <a href="#/kilavuz/lazer-ayarlar" data-k="lazer-ayarlar">Lazer kılavuzundaki 3. adım</a> ile aynı.',
        'İndir düğmelerine basınca dosyayı nereye kaydedeceğini SketchUp sorar.'
      ])}
      ${tip('Gruplamana gerek yok: birbirine yapışık duvar ve döşemeler otomatik ayrılır, dolu kütleler katmanlara dilimlenir.')}
      ${tip('Pencere açılamazsa (internet yoksa) eklenti parçaları <b>OBJ dosyası</b> olarak kaydetmeyi önerir. O dosyayı uygulamadaki Lazer aracına sürüklemen yeterli. Aynı şeyi her zaman <code>Extensions › Ebru Atölye › Lazer için OBJ dosyası kaydet</code> ile de yapabilirsin.')}` },

    { id: 'su-model', group: 'SketchUp Eklentisi', title: 'Model üret (yapay zekâ tarifiyle)', html: `
      ${steps([
        'Araç çubuğunda <b>Model üret</b> (küp ve artı simgesi). Model Üretici SketchUp\'ın içinde açılır.',
        'Yapıyı anlat ve <b>Üret →</b> düğmesine bas; model önizlemede görünür. (SketchUp penceresi Claude bağlantısını ilk seferde ayrıca sorar.)',
        '<b>SketchUp\'a ekle</b>: model çizimine gelir. İmlece takılı geldiyse yerleştirmek istediğin noktaya tıkla (orijine tıklarsan tarifteki koordinatlarla oturur).'
      ])}
      ${tip('Gelen model bir bileşendir; içinde her öğe (duvarlar, döşeme, çatı…) ayrı gruptur. Üzerinde çalışmak için çift tıkla ya da sağ tık › <b>Explode</b>. Ayrıntılar: <a href="#/kilavuz/model" data-k="model">Model Üretici kılavuzu</a>.')}
      ${warn('Düğme araç çubuğunda yoksa eklenti eski sürümdedir: <b>Extensions › Ebru Atölye › Güncellemeleri denetle</b> de, sonra SketchUp\'ı kapatıp aç. Pencere açılamazsa (internet engeli) aracı tarayıcıda açmayı önerir; oradan DAE indirip <code>File › Import</code> ile ekleyebilirsin.')}` },
    { id: 'su-sorunlar', group: 'SketchUp Eklentisi', title: 'Sık karşılaşılan sorunlar', html: faq([
      ['Sahnelere baktıktan sonra model kesik kaldı (duvarlar kısa)', 'Araç çubuğunda <b>Normal görünüme dön</b>\'e bas ya da <b>Jüri - Perspektif</b> sekmesine tıkla. Eklentinin eski bir sürümünde kurulmuş sahnelerse: <b>Jüri sahnelerini kaldır</b>, sonra <b>Jüri sahnelerini kur</b> ile yeniden kur.'],
      ['Araç çubuğu görünmüyor', '<code>Extensions › Ebru Atölye › Araç çubuğunu göster</code> ya da <code>View › Toolbars</code> menüsünden <b>Ebru Atölye</b>\'yi işaretle. Orada da yoksa <code>Window › Extension Manager</code>\'da eklentinin açık olduğunu kontrol et.'],
      ['"Tanımlanmamış eklenti" uyarısı çıkıyor', '<code>Window › Extension Manager</code> → sağ üstteki ⚙ → <b>Loading Policy</b>: <b>Approve Unidentified Extensions</b> seç ve Ebru Atölye\'ye izin ver.'],
      ['"Duvar oluşturulamadı"', 'Seçimde çizgi olduğundan ve çizgilerin <b>zeminde, yatay</b> olduğundan emin ol. Eğik ya da dikey çizgilerden duvar örülemez.'],
      ['Duvar beklediğim tarafa kalınlaştı', ' ' + kbd('Ctrl') + '+' + kbd('Z') + ' ile geri al ve "çizgi nerede?" sorusunda diğer seçeneği dene.'],
      ['Pencere önizlemesi kırmızı', 'Boşluk duvardan taşıyor: ölçüleri küçült, duvarın ortasına daha yakın tıkla ya da denizliği azalt.'],
      ['"Boşluk açmak için duvarın grup olması gerekiyor"', 'Duvara sağ tıkla → <b>Make Group</b>, sonra tekrar dene.'],
      ['Plan sahnesinde kesit görünmüyor', 'Kesit yüksekliği bina yüksekliğinden fazla ya da zeminin altında olabilir. Komutu tekrar çalıştırıp yüksekliği (modelin en alt noktasından itibaren cm) düzelt.'],
      ['Görseller kaydedilmedi', 'Kaydederken SketchUp\'a dokunmamak önemli. Klasör adında özel karakterler varsa başka bir klasör dene (ör. Masaüstü).'],
      ['Bir hata mesajı çıktı', 'Yaptığın işlem kendiliğinden geri alınır, modelin bozulmaz. <code>Window › Ruby Console</code>\'u aç; "[Ebru Atölye]" ile başlayan satırların ekran görüntüsünü uygulamayı sana kuran kişiye gönder.']
    ]) },

    /* ---------------- AUTOCAD ---------------- */
    { id: 'autocad', group: 'AutoCAD Eklentisi', title: 'Kurulum ve ilk kullanım', html: `
      <p>AutoCAD'e kısa komutlar ekleyen tek bir dosyadır. Araç çubuğu yoktur; komut satırına <code>EA</code> yazarsın, liste çıkar.</p>
      ${steps([
        'Ana sayfadan <b>AutoCAD Eklentisi</b>\'ni aç, <b>Eklentiyi indir (.lsp)</b> düğmesine bas. İnen <code>ebru_atolye.lsp</code> dosyasını <b>silmeyeceğin bir klasöre</b> taşı (ör. Belgeler içinde <b>EbruAtolye</b> diye bir klasör).',
        'AutoCAD\'de komut satırına <code>APPLOAD</code> yaz, ' + kbd('Enter') + '. Açılan pencerede dosyayı bul, seç ve <b>Load</b> düğmesine bas. AutoCAD "dosya güvenilir bir konumda değil" diye sorarsa <b>Always Load</b> de. Pencerenin altında <i>ebru_atolye.lsp successfully loaded</i> yazar: eklenti şu an yüklendi.',
        'Her açılışta kendiliğinden yüklensin diye, aynı pencerenin sağ altındaki <b>Startup Suite</b> bölümünde <b>Contents…</b> → <b>Add…</b> → dosyayı bir kez daha seç → <b>Close</b>. (Yalnızca bunu yaparsan eklenti o an değil, AutoCAD\'i kapatıp açınca yüklenir.)',
        'Pencereleri kapat. Komut satırında <b>Ebru Atölye … yüklendi</b> yazısını görürsün. <code>EA</code> yaz, ' + kbd('Enter') + ': komut satırında komut listesi çıkar.',
        'İlk komutta <b>"Çizimde 1 birim neye eşit?"</b> diye sorar. 5 metrelik bir duvarın çiziminde uzunluğu 500 ise <b>Santimetre</b>, 5000 ise <b>MIlimetre</b>, 5 ise <b>MEtre</b>. Emin değilsen <code>DI</code> (DIST) komutuyla bildiğin bir ölçüyü ölç.'
      ])}
      ${dl([
        ['<code>EA</code>', 'Komut listesi. Aşağıdakilerin hepsine buradan da ulaşırsın.'],
        ['<code>EATEMIZLE</code>', 'Çizimi temizle'],
        ['<code>EAKATMAN</code>', 'Hazır mimari katmanları kur'],
        ['<code>EADUVAR</code>', 'Çizgilerden çift çizgili duvar çiz'],
        ['<code>EAKAPI</code> · <code>EAPENCERE</code>', 'Duvarda kapı / pencere aç'],
        ['<code>EAALAN</code>', 'Odaların alanını m² olarak yaz'],
        ['<code>EAPAFTA</code> · <code>EAPDF</code>', 'Pafta çerçevesi çiz · ölçekli PDF al'],
        ['<code>EALAZER</code>', 'Lazer kesim için mm ölçülü DXF kaydet'],
        ['<code>EABIRIM</code>', 'Çizim birimini değiştir (cm / mm / m)'],
        ['<code>EAGUNCELLE</code> · <code>EAYARDIM</code>', 'Yeni sürümü kur · bu kılavuzu aç']
      ])}
      ${tip('Sorular komut satırında çıkar. Köşeli parantez içindeki seçeneklere <b>fareyle tıklayabilir</b> ya da büyük yazılmış harfini yazabilirsin (ör. <code>[Ortada/Ic/Dis]</code> için <code>I</code>). <code>&lt;20&gt;</code> gibi sivri parantez içindeki değer son kullandığındır; ' + kbd('Enter') + ' ile aynen kabul edilir.')}
      ${tip('Ölçüler hep <b>cm</b> sorulur, çizimin mm ya da m olsa bile. Her komut tek bir geri alma adımıdır: beğenmezsen <code>U</code> yaz, ' + kbd('Enter') + '. Yarıda bırakmak için ' + kbd('Esc') + '.')}
      ${tip('Yalnızca denemek istersen kurulum yapmadan da olur: dosyayı sürükleyip açık çizimin üstüne bırak; AutoCAD\'i kapatana kadar çalışır.')}
      ${warn('Eklenti AutoLISP ile yazıldı: <b>AutoCAD 2015 ve sonrasında</b> çalışır. <b>AutoCAD LT</b>\'de yalnızca 2024 ve sonraki sürümler LISP çalıştırır; daha eski LT sürümlerinde yüklenmez.')}` },

    { id: 'ac-temizle', group: 'AutoCAD Eklentisi', title: 'Çizimi temizle', html: `
      <p><b>Ne zaman?</b> Başkasından gelen ya da uzun süredir üstünde çalıştığın bir çizimde; tarama (hatch) tutmuyorsa, çizgiler baskıda kalın çıkıyorsa, dosya ağırlaştıysa, lazere göndermeden önce.</p>
      ${steps([
        '<code>EATEMIZLE</code> yaz, ' + kbd('Enter') + '.',
        'Yalnızca bir kısmı temizlemek için o kısmı seç, ' + kbd('Enter') + '. <b>Tüm çizim</b> için hiçbir şey seçmeden ' + kbd('Enter') + '.',
        'Üç soruya <b>Evet / Hayir</b> de (' + kbd('Enter') + ' = sivri parantezdeki cevap).',
        'Bitince ne yapıldığını gösteren bir özet çıkar.'
      ])}
      ${dl([
        ['Kopyalar ve sıfır uzunluklu çizgiler', 'Aynı katmanda tam üst üste çizilmiş çizgi, çoklu çizgi, çember, yay, yazı ve blokların fazlasını siler (ters yönde çizilmiş aynı çizgi de kopya sayılır). Uzunluğu sıfır olan çizgileri ve boş yazıları da siler. Farklı katmandaki üst üste çizgilere dokunmaz.'],
        ['Yükseklikleri sıfırla (Z = 0)', 'Yanlışlıkla havada kalmış çizgileri zemine indirir. Çizgiler uç uca görünüp de birleşmiyorsa, tarama "kapalı alan bulunamadı" diyorsa çoğu zaman nedeni budur. Çizimde 3B model varsa <b>Hayir</b> bırak.'],
        ['Kullanılmayanları sil', 'Çizimde artık kullanılmayan katman, blok, çizgi tipi ve stilleri siler (PURGE). Dosya küçülür.']
      ])}
      ${tip('Z sorusuna Hayir desen bile özet, yüksekliği sıfır olmayan nesne varsa sayısını söyler.')}` },

    { id: 'ac-katman', group: 'AutoCAD Eklentisi', title: 'Katmanları kur', html: `
      <p>Boş bir çizime başlarken mimari katmanları tek komutla ekler. Var olan katmanlarına dokunmaz; aynı adda katman varsa onu olduğu gibi bırakır.</p>
      ${steps(['<code>EAKATMAN</code> yaz, ' + kbd('Enter') + '. Katmanlar eklenir, özet çıkar.'])}
      ${dl([
        ['DUVAR · KOLON', 'Kesilen yapı elemanları: en kalın çizgi (0,50 mm).'],
        ['GORUNUS · PAFTA', 'Kesilmeyen ama görünen kenarlar (0,25 mm) · pafta çerçevesi (0,35 mm).'],
        ['KAPI · PENCERE · MERDIVEN · YAZI', 'İnce çizgi (0,18 mm).'],
        ['OLCU · MOBILYA · AKS · TARAMA', 'En ince çizgiler (0,13 – 0,05 mm).'],
        ['LAZER-KESIM · LAZER-KAZIMA', 'Lazer dosyası hazırlarken kesilecek ve kazınacak çizgileri ayırmak için. Lazer Kesim Hazırlayıcı bu adları tanır.']
      ])}
      ${tip('Çizgi kalınlıkları katmana bağlıdır ve baskıda (PDF) görünür. Ekranda da görmek için AutoCAD penceresinin altındaki <b>LWT</b> (Lineweight) düğmesini aç.')}` },

    { id: 'ac-duvar', group: 'AutoCAD Eklentisi', title: 'Çizgilerden duvar çiz', html: `
      <p>Tek çizgiyle çizdiğin planı, verdiğin kalınlıkta çift çizgili duvarlara çevirir. Köşeler gönyeli birleşir; bir duvarın ötekine dayandığı (T) ve kesiştiği (+) yerler kendiliğinden açılır.</p>
      ${steps([
        'Planı tek çizgiyle çiz: <b>Line</b> ya da <b>Polyline</b>. Ara duvarların uçları dayandıkları duvarın çizgisine <b>değsin</b> (Osnap açık olsun).',
        '<code>EADUVAR</code> yaz, ' + kbd('Enter') + '. Duvar olacak çizgileri seç, ' + kbd('Enter') + '.',
        '<b>Duvar kalınlığı</b>nı cm olarak yaz (ör. <code>20</code>).',
        '<b>Seçtiğin çizgi duvarın neresinde?</b> sorusuna <b>Ortada / Ic / Dis</b> de.',
        '<b>Duvar yüksekliği</b>: yalnızca plan çiziyorsan <code>0</code>. Bir değer yazarsan çizgiler o kadar yükseltilir (3B görünümde duvar gibi durur).',
        '<b>Seçtiğin çizgiler silinsin mi?</b> Aks çizgilerin kalsın istiyorsan Hayir.'
      ])}
      ${D.hiza}
      ${dl([
        ['Ortada', 'Aks çizgisi üzerinden çizdiysen. Duvar çizginin iki yanına eşit kalınlaşır.'],
        ['Dis (çizgi dış yüzde)', 'Binanın dış hattını çizdiysen: duvar içeri doğru kalınlaşır, dış ölçü korunur.'],
        ['Ic (çizgi iç yüzde)', 'Odanın iç ölçüsünü çizdiysen: oda ölçüsü korunur, duvar dışarı doğru kalınlaşır.']
      ])}
      ${tip('Ic / Dis seçeneğinde iki oda arasında kalan <b>ara duvarlar</b> çizginin iki yanına eşit kalınlaşır; yalnızca dışarıya bakan duvarlar tek yana kayar.')}
      ${tip('Farklı kalınlıklar için komutu iki kez çalıştır: önce dış duvarları seç (20 cm), sonra bölme duvarları (10 cm).')}
      ${warn('Duvarlar <b>DUVAR</b> katmanına ayrı ayrı düz çizgiler olarak çizilir (kapı ve pencere açabilmek için). Yaylı polyline parçaları düz çizgi sayılır; kavisli duvarı elle <code>OFFSET</code> ile çiz.')}` },

    { id: 'ac-kapi', group: 'AutoCAD Eklentisi', title: 'Kapı ve pencere aç', html: `
      <p>Çift çizgili bir duvara tıklayarak boşluk açar; duvarın iki yüzünü keser, yan çizgileri kapatır. Kapıda kanat ve açılma yayını, pencerede plan çizgilerini de çizer.</p>
      ${D.acKapi}
      ${steps([
        '<code>EAKAPI</code> (ya da <code>EAPENCERE</code>) yaz, ' + kbd('Enter') + '.',
        '<b>Genişliği</b> cm olarak yaz (kapı için 90, pencere için 120 hazır gelir).',
        'Duvarın <b>bir yüz çizgisine</b>, kapının / pencerenin ortası olacak yere tıkla.',
        'Yalnızca kapıda: kapının <b>açılacağı tarafta, menteşenin olacağı köşeye yakın</b> bir yere tıkla. Sembol istemiyorsan (yalnızca boşluk) ' + kbd('Enter') + '.',
        'Sıradaki kapı için başka bir duvara tıkla. Bitince ' + kbd('Enter') + '.'
      ])}
      ${dl([
        ['Kapı', 'Kanat çizgisi ve 90° açılma yayı <b>KAPI</b> katmanına çizilir.'],
        ['Pencere', 'Duvarın iki yüzü boyunca iki çizgi ve ortada cam çizgisi <b>PENCERE</b> katmanına çizilir.'],
        ['Hangi duvarlarda çalışır?', 'İki yüzü de düz <b>çizgi</b> (Line) olan, kalınlığı 3–100 cm arası duvarlarda. <code>EADUVAR</code> ile çizilenler böyledir. Polyline ile çizilmiş duvarı önce <code>X</code> (EXPLODE) ile patlat.']
      ])}
      ${tip('Tam yerine oturtmak için: tıklamadan önce Osnap\'i kullan (ör. <b>Midpoint</b> ile duvarın ortası) ya da önce bir yardımcı çizgi çizip kesişimine tıkla.')}
      ${tip('Her kapı / pencere ayrı bir geri alma adımıdır: <code>U</code> yalnızca son açtığını geri alır.')}` },

    { id: 'ac-alan', group: 'AutoCAD Eklentisi', title: 'Alanları yaz', html: `
      <p>Odaların alanını hesaplayıp ortalarına <b>m²</b> olarak yazar; toplamı komut satırında verir.</p>
      ${steps([
        'Her oda için kapalı bir çoklu çizgi gerekir. En kolayı: <code>BO</code> (BOUNDARY) yaz, ' + kbd('Enter') + ' → <b>Pick Points</b> → odaların içine birer kez tıkla → ' + kbd('Enter') + '. AutoCAD her odanın sınırını kendisi çizer.',
        '<code>EAALAN</code> yaz, ' + kbd('Enter') + '. Oda sınırlarını seç, ' + kbd('Enter') + '.',
        '<b>Yazı yüksekliği</b>ni cm olarak yaz: 1/100 pafta için 20–25, 1/50 için 10–12, 1/200 için 40–50.'
      ])}
      ${tip('Yazılar <b>YAZI</b> katmanına gelir; yerini beğenmediğini tutup taşıyabilirsin. <code>BO</code> ile oluşan sınır çizgilerini işin bitince silebilir ya da ayrı bir katmana alıp kapatabilirsin.')}
      ${warn('Kapı boşluğu açık olan odada <code>BO</code> sınır bulamaz ("Valid hatch boundary not found"). Kapı eşiğine geçici bir çizgi çiz ya da alanları kapıları açmadan önce yazdır.')}` },

    { id: 'ac-pafta', group: 'AutoCAD Eklentisi', title: 'Pafta çerçevesi çiz', html: `
      <p>Model sekmesinde, çiziminin üstüne <b>seçtiğin ölçekteki kâğıdı</b> çizer: kâğıt kenarı, çerçeve ve künye. Çizimin o kâğıda o ölçekte sığıyor mu, baskıdan önce görürsün. Layout / viewport ayarlarıyla uğraşmazsın.</p>
      ${D.acPafta}
      ${steps([
        '<code>EAPAFTA</code> yaz, ' + kbd('Enter') + '.',
        '<b>Kâğıt</b> (A0–A4), <b>Yön</b> (Yatay / Dikey) ve <b>Ölçek</b>i seç. Ölçek için yalnızca paydayı yaz: 1/100 için <code>100</code>.',
        '<b>Proje adı</b>, <b>adın soyadın</b> ve <b>ders / stüdyo</b>yu yaz. Boş bırakmak için ' + kbd('Enter') + '.',
        'Paftanın <b>sol alt köşesi</b> için boş bir yere tıkla.',
        'Çizimini (<code>M</code> · MOVE ile) çerçevenin içine taşı ve yerleştir.'
      ])}
      ${tip('Aynı çizimde birden çok pafta kurabilirsin: plan için bir A1, kesitler için yanına bir A1 daha. Her biri kendi ölçeğini hatırlar.')}
      ${tip('Künyedeki yazılar normal yazıdır; çift tıklayıp düzeltebilirsin. Yazı tipi Arial\'dir, Türkçe harfler sorunsuz çıkar.')}
      ${warn('Farklı ölçekte iki çizim (ör. 1/100 plan ve 1/20 detay) aynı paftada olacaksa detayı <code>SC</code> (SCALE) ile 5 kat büyütüp koyman gerekir; ya da paftayı Atölye\'deki <b>Pafta Yerleşimi</b> aracında birleştir.')}` },

    { id: 'ac-pdf', group: 'AutoCAD Eklentisi', title: 'Ölçekli PDF al', html: `
      <p>Kurduğun paftayı tam ölçeğinde PDF yapar. Kâğıt boyutu, yön ve ölçek çerçeveden okunur.</p>
      ${steps([
        '<code>EAPDF</code> yaz, ' + kbd('Enter') + '.',
        'Pafta çerçevesinin <b>dış kenarına</b> (en dıştaki ince gri kâğıt kenarına) tıkla.',
        '<b>Çizgiler</b>: <b>Siyah</b> (her renk siyah basılır; teslim paftası için) ya da <b>Renkli</b>.',
        'PDF, çizim dosyanın <b>yanına</b> kaydedilir; adı ve yeri bir pencerede gösterilir (ör. <code>proje-A1-20270114-153000.pdf</code>).'
      ])}
      ${dl([
        ['Çerçevesiz PDF', 'İlk soruda ' + kbd('Enter') + '\'a bas, basılacak alanın iki köşesini göster, kâğıdı ve ölçeği seç.'],
        ['Çizgi kalınlıkları', 'Katmanların çizgi kalınlığıyla basılır (bkz. Katmanları kur). Siyah seçeneği AutoCAD\'in <code>monochrome.ctb</code> stilini kullanır.']
      ])}
      ${warn('Komut <b>Model</b> sekmesinde çalışır ve çizimin önce <b>kaydedilmiş</b> olması iyi olur (PDF, çizimin klasörüne yazılır).')}
      ${tip('"PDF kaydedilemedi" derse pencerede elle alma yolu yazar: <code>PLOT</code> → Printer: <b>DWG To PDF.pc3</b> → Plot area: <b>Window</b> → Scale: yazan değer. Bunu bana da haber ver.')}` },

    { id: 'ac-lazer', group: 'AutoCAD Eklentisi', title: 'Lazer için DXF kaydet', html: `
      <p>AutoCAD'de çizdiğin maket parçalarını (cephe açılımları, döşemeler, kot katmanları) Lazer Kesim Hazırlayıcı'ya göndermek için sade, <b>milimetre ölçülü</b> bir DXF kaydeder. Çizimin cm ya da m olsa da ölçü karışmaz.</p>
      ${steps([
        '<code>EALAZER</code> yaz, ' + kbd('Enter') + '. Kesilecek / kazınacak çizgileri seç, ' + kbd('Enter') + '.',
        'Dosyanın adını ve yerini seç → <b>Save</b>.',
        '<b>Lazer Kesim Hazırlayıcı açılsın mı?</b> sorusuna Evet de: araç tarayıcıda açılır.',
        'Kaydettiğin DXF\'i araca <b>sürükleyip bırak</b>. <b>Maket ölçeği</b>ni seç (ör. 1/100): parçalar küçültülür, plakaya dizilir, numaralanır.'
      ])}
      ${dl([
        ['Neler yazılır?', 'Çizgi, çoklu çizgi, çember, yay, elips ve eğriler (spline). Kapalı şekiller <b>kesilir</b>, açık çizgiler <b>kazınır</b>.'],
        ['Neler yazılmaz?', 'Bloklar, taramalar, yazılar ve ölçüler. Blok içindeki çizgiler lazım ise bloğu önce <code>X</code> (EXPLODE) ile patlat. Kaç nesnenin atlandığı özet penceresinde yazar.'],
        ['Kes / kazı ayrımı', 'Çizgileri <b>LAZER-KESIM</b> ve <b>LAZER-KAZIMA</b> katmanlarına koyarsan araç hangisinin kesilip hangisinin kazınacağını katman adından anlar.']
      ])}
      ${tip('Parçaları gerçek ölçüsünde (1/1) çiz; küçültmeyi Lazer Kesim Hazırlayıcı\'daki <b>maket ölçeği</b> yapar. Sonrası için: <a href="#/kilavuz/lazer-ayarlar">Lazer Kesim Hazırlayıcı › Ayarları seç</a>.')}` },

    { id: 'ac-sorunlar', group: 'AutoCAD Eklentisi', title: 'Sık karşılaşılan sorunlar', html: faq([
      ['<code>EA</code> yazınca hiçbir şey olmuyor ya da "Unknown command" diyor', 'Eklenti o an yüklü değil. Dosyayı yalnızca Startup Suite\'e eklediysen AutoCAD\'i kapatıp aç; ya da beklemeden <code>APPLOAD</code> yaz, dosyayı seç, <b>Load</b>\'a bas. Yüklendiğini anlamak için komut satırına <code>(princ ea:surum)</code> yazıp ' + kbd('Enter') + '\'a bas: sürüm numarası çıkıyorsa yüklüdür, <code>nil</code> çıkıyorsa değildir. Dosyayı taşıdıysan ya da sildiysen yeniden eklemen gerekir.'],
      ['Eklenti yüklü ama <code>EA</code> yazınca liste göremiyorum', 'Liste bir pencere olarak değil, ekranın altındaki <b>komut satırında</b> çıkar: <code>Hangisi? [Temizle/Katman/Duvar/…]</code>. Komut satırı kapalıysa ' + kbd('Ctrl') + '+' + kbd('9') + ' ile aç.'],
      ['Yüklerken güvenlik uyarısı çıkıyor', '<b>Always Load</b> de. Hiç sormasın istersen: <code>OPTIONS</code> → <b>Files</b> → <b>Trusted Locations</b> → dosyanın durduğu klasörü ekle.'],
      ['AutoCAD LT kullanıyorum, yüklenmiyor', 'AutoCAD LT\'de LISP desteği 2024 sürümüyle geldi. Daha eski LT sürümlerinde eklenti çalışmaz.'],
      ['Duvar çok kalın / çok ince çıktı', 'Çizim birimi yanlış seçilmiş. <code>U</code> ile geri al, <code>EABIRIM</code> yaz ve doğru birimi seç (5 m\'lik duvar çizimde 500 ise cm, 5000 ise mm, 5 ise m).'],
      ['Duvar beklediğim tarafa kalınlaştı', '<code>U</code> ile geri al, komutu yeniden çalıştır ve "çizgi duvarın neresinde?" sorusunda diğer seçeneği dene.'],
      ['Köşe ya da T birleşim açılmadı', 'Çizgilerin uçları birbirine tam değmiyor olabilir. Osnap açıkken uçları birleştir; çizgiler farklı yükseklikteyse önce <code>EATEMIZLE</code> ile yükseklikleri sıfırla, sonra yeniden dene.'],
      ['"Duvarın karşı yüzü bulunamadı"', 'Tıkladığın çizginin karşısında, ona paralel ve boşluğu karşılayacak uzunlukta ikinci bir duvar çizgisi yok. Duvarın iki yüzü de düz çizgi (Line) olmalı, kalınlığı 3–100 cm arasında olmalı.'],
      ['"Bu düz bir çizgi değil" diyor', 'Duvar polyline ile çizilmiş ya da bir yaya tıkladın. Seçip <code>X</code> (EXPLODE) ile patlat, sonra yeniden dene.'],
      ['Yazılarda Türkçe harfler bozuk', 'Komut satırındaki sorular bozuk görünüyorsa bana haber ver (AutoCAD sürümünü de yaz). Çizimdeki yazılar Arial ile yazılır; bozuksa yazıyı seçip stilini <b>EA</b> yap.'],
      ['"Boşluk bu çizgiye sığmıyor"', 'Duvarın ucuna çok yakın tıkladın ya da genişlik o duvar parçasından uzun. Daha ortaya tıkla ya da genişliği küçült.'],
      ['PDF boş ya da yanlış ölçekte çıktı', 'Çerçevenin <b>dış</b> (kâğıt) kenarına tıkladığından emin ol. Çizim birimi yanlışsa ölçek de yanlış çıkar: <code>EABIRIM</code> ile düzeltip paftayı yeniden kur.'],
      ['Lazer aracında parçalar çok büyük / çok küçük', 'Araçta <b>maket ölçeği</b>ni kontrol et. Ölçü yine tutmuyorsa çizim birimi yanlıştır: <code>EABIRIM</code> ile düzelt, DXF\'i yeniden kaydet.'],
      ['"Bir sorun oldu" yazıp durdu', 'Yaptığı işlem kendiliğinden kapatılır; <code>U</code> ile geri alabilirsin, çizimin bozulmaz. ' + kbd('F2') + ' ile komut geçmişini aç, <b>[Ebru Atölye] Bir sorun oldu</b> satırının ekran görüntüsünü uygulamayı sana kuran kişiye gönder.']
    ]) }
  ];

  function mount(root) {
    const groups = [];
    for (const s of SECTIONS) { let g = groups.find(x => x.name === s.group); if (!g) groups.push(g = { name: s.group, items: [] }); g.items.push(s); }
    root.innerHTML = `
    <div class="k">
      <nav class="k-toc" aria-label="İçindekiler">
        <p class="eyebrow">Kılavuz</p>
        ${groups.map(g => `<div class="k-toc-g"><b>${g.name}</b>${g.items.map(s => `<a href="#/kilavuz/${s.id}" data-k="${s.id}">${s.title}</a>`).join('')}</div>`).join('')}
      </nav>
      <article class="k-body">
        <header class="k-head"><h1>Nasıl kullanılır?</h1><p class="lead">Her araç adım adım. Bir yerde takılırsan o aracın "Sık karşılaşılan sorunlar" bölümüne bak.</p></header>
        ${groups.map(g => `<h2 class="k-gh">${g.name}</h2>${g.items.map(s => `<section class="k-sec card" id="k-${s.id}"><h3>${s.title}</h3>${s.html}</section>`).join('')}`).join('')}
      </article>
    </div>`;
    const go = id => {
      const el = root.querySelector('#k-' + id);
      if (!el) return;
      el.scrollIntoView({ block: 'start' });
      root.querySelectorAll('.k-toc a').forEach(a => a.classList.toggle('on', a.dataset.k === id));
    };
    root.addEventListener('click', e => {
      const a = e.target.closest('a[data-k]');
      if (!a) return;
      e.preventDefault();
      history.replaceState(null, '', '#/kilavuz/' + a.dataset.k);
      go(a.dataset.k);
    });
    const first = (location.hash.split('/')[2] || '').trim();
    if (first) setTimeout(() => go(first), 30);
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'kilavuz',
    title: 'Kılavuz',
    kisa: 'Tüm araçlar adım adım, çizimlerle; sık karşılaşılan sorunlar.',
    desc: 'Tüm araçlar adım adım, çizimlerle: Lazer Kesim Hazırlayıcı, SketchUp ve AutoCAD eklentileri nasıl kullanılır, sık sorunlar.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 7h8a3 3 0 0 1 3 3v15a2.5 2.5 0 0 0-2.5-2.5H6zM26 7h-8a3 3 0 0 0-3 3v15a2.5 2.5 0 0 1 2.5-2.5H26z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    mount
  });
})();
