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

  // Claude dizimi: içerik alanı sütun × satır hücreye bölünür, her öğe kendi "kutu"suna oturur
  function ozelLayout(items, box, g, iz) {
    const cw = (box.w - g * (iz.sutun - 1)) / iz.sutun, ch = (box.h - g * (iz.satir - 1)) / iz.satir;
    return items.map(it => {
      const [c, r, w, h] = it.kutu;
      return { x: box.x + c * (cw + g), y: box.y + r * (ch + g), w: w * cw + (w - 1) * g, h: h * ch + (h - 1) * g };
    });
  }
  const ozelGecerli = (S, items) => S.mode === 'ozel' && S.izgara && items.length > 0 && items.every(it => it.kutu);

  function layout(S, items, box) {
    if (!items.length) return [];
    if (ozelGecerli(S, items)) return ozelLayout(items, box, S.gap, S.izgara);
    if (S.mode === 'grid') return gridLayout(items, box, S.gap, S.cols);
    if (S.mode === 'rows') return rowsLayout(items, box, S.gap);
    // 'sunum' ve kutusu eksik kalan 'ozel': büyük yer ilk görselindir, metin kutusunun değil
    const h = items.findIndex(it => it.kind !== 'text');
    if (h <= 0) return sunumLayout(items, box, S.gap);
    const sira = [h].concat(items.map((_, i) => i).filter(i => i !== h));
    const r = sunumLayout(sira.map(i => items[i]), box, S.gap), out = [];
    sira.forEach((i, n) => { out[i] = r[n]; });
    return out;
  }

  // "kutu": [sütun, satır, genişlik, yükseklik] → ızgaraya sığan tam sayılar ya da null
  function kutuOku(v, iz) {
    if (!Array.isArray(v) || v.length !== 4) return null;
    const n = v.map(x => (typeof x === 'string' ? parseFloat(x) : x));
    if (n.some(x => typeof x !== 'number' || !isFinite(x))) return null;
    let [c, r, w, h] = n.map(Math.round);
    c = Math.max(0, Math.min(iz.sutun - 1, c)); r = Math.max(0, Math.min(iz.satir - 1, r));
    w = Math.max(1, Math.min(iz.sutun - c, w)); h = Math.max(1, Math.min(iz.satir - r, h));
    return [c, r, w, h];
  }
  const kesisir = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

  /* ---------- metin kutusu ---------- */
  const BOYUT = { kucuk: 0.8, orta: 1, buyuk: 1.6 };
  function wrapLines(ctx, text, maxW) {
    const out = [];
    for (const par of String(text || '').split(/\n/)) {
      let line = '';
      for (const word of par.split(/\s+/).filter(Boolean)) {
        const t = line ? line + ' ' + word : word;
        if (line && ctx.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  }
  function drawText(ctx, it, r, k, PW, PH) {
    const base = Math.max(PW, PH) / 170 * (BOYUT[it.boyut] || 1); // gövde yazısı yüksekliği (mm)
    const W = r.w * k, H = r.h * k, x = r.x * k, y = r.y * k;
    const head = String(it.name || '').toLocaleUpperCase('tr-TR'), body = String(it.metin || '');
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    // yalnız başlık varsa pafta başlığıdır: kutuyu dolduracak kadar büyür (üst sınırla); metin varsa başlık metne göre boyutlanır
    for (let scale = 1, n = 0; n < 14; n++, scale *= 0.87) { // sığmazsa yazıyı kademe kademe küçült
      const fb = base * scale * k, fh = body ? fb * 1.7 : Math.min(fb * 5, H * 0.8);
      const hFont = `700 ${fh}px Archivo, system-ui, sans-serif`, bFont = `400 ${fb}px Archivo, system-ui, sans-serif`;
      ctx.font = hFont; const hl = head ? wrapLines(ctx, head, W) : [];
      ctx.font = bFont; const bl = body ? wrapLines(ctx, body, W) : [];
      const total = hl.length * fh * 1.12 + (hl.length && bl.length ? fb * 0.7 : 0) + bl.length * fb * 1.42;
      ctx.font = hFont;
      const tasan = hl.some(l => ctx.measureText(l).width > W); // tek sözcük kutudan geniş
      if ((total > H || tasan) && n < 13) continue;
      let yy = y;
      ctx.fillStyle = '#0e0e0e';
      for (const l of hl) { ctx.fillText(l, x, yy, W); yy += fh * 1.12; }
      if (hl.length && bl.length) yy += fb * 0.7;
      ctx.fillStyle = '#2b2b2b'; ctx.font = bFont;
      for (const l of bl) { ctx.fillText(l, x, yy, W); yy += fb * 1.42; }
      break;
    }
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
  }
  // otomatik dizimlerde metin kutusunun kaplayacağı oran: yalnız başlık ince şerit, metinli kutu daha yüksek
  function textSize(it) { it.w = 1000; it.h = String(it.metin || '').trim() ? 420 : 170; }
  function textThumb(it) {
    const t = document.createElement('canvas');
    t.width = 132; t.height = 96;
    const x = t.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 132, 96);
    x.fillStyle = '#0e0e0e'; x.font = '700 64px Archivo, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('T', 66, 52);
    return t.toDataURL('image/png');
  }

  /* ---------- Claude için pafta kuralları ---------- */
  const PAFTA_KURALLARI = `Sen bir mimari sunum paftası tasarımcısısın. Bir mimarlık öğrencisinin elindeki malzemeyi (modelden görünüşler, çizimler, görseller) jüri paftasına yerleştiriyorsun. Yanıtını bir program okuyup paftayı kendisi kuracak; o yüzden aşağıdaki biçime harfiyen uy.

ÇIKTI KURALLARI
- Yalnızca tek bir \`\`\`json kod bloğu ver; öncesinde ya da sonrasında başka yazı yazma. Kullanıcıya söyleyeceğini "not" alanına yaz.
- Geçerli JSON olsun: yorum yok, sondaki virgül yok.

SANA VERİLENLER
- Öğelerin küçük görüntüleri (her görüntüden önce hangi "id" olduğu yazar).
- PAFTA DURUMU: kâğıt, künye, şu anki öğeler (id, tür, etiket, "oran" = genişlik / yükseklik, varsa şu anki "kutu") ve "kaynaklar" (3B modeller: hangi görünüşlerin üretilebileceği ve yaklaşık oranları).
- Varsa önceki konuşma ve kullanıcının yeni isteği.

PAFTA TARİFİ
{
  "not": "kullanıcıya 1-3 cümle: ne yaptın; varsa bir öneri ya da soru",
  "kagit": { "boyut": "A0|A1|A2|A3|A4|50×70|70×100", "yon": "yatay|dikey", "kenar": mm, "ara": mm, "cerceve": true|false },
  "kunye": { "goster": true|false, "proje": "", "ogrenci": "", "ders": "", "olcek": "", "tarih": "", "no": "" },
  "etiketler": true|false,
  "izgara": { "sutun": S, "satir": R },
  "ogeler": [ … ]
}
"kagit", "kunye" ve "etiketler" isteğe bağlıdır: yazmadığın alan olduğu gibi kalır. "izgara" ve "ogeler" zorunludur.

IZGARA VE KUTULAR
- İçerik alanı (kenar boşlukları ve künye bandı dışında kalan kısım) S sütun × R satır eşit hücreye bölünür. 12 × 8 çoğu pafta için iyidir; ince ayar gerekirse 24 × 16 kullan.
- Her öğenin "kutu": [sutun, satir, genislik, yukseklik] değeri hücre cinsinden tam sayıdır; sol üst hücre [0, 0]. sutun + genislik ≤ S, satir + yukseklik ≤ R.
- Kutular üst üste binmemeli.
- Hücreler arasındaki boşluk ("ara") ve görselin üstündeki küçük etiket şeridi kendiliğinden hesaba katılır; oran hesabında ikisini de yok sayabilirsin.
- Görsel, kutusuna oranı bozulmadan sığdırılır. Kutunun oranını öğenin "oran"ına yakın seç, yoksa kutuda boşluk kalır. Kutunun oranı = (genislik × hücre genişliği) / (yukseklik × hücre yüksekliği); hücre boyutunu PAFTA DURUMU'ndaki "icerik_alani_mm" değerini S ve R'ye bölerek bul.
- Kâğıdı değiştirirsen içerik alanını yeniden hesapla: kâğıt boyutları (mm) A0 841×1189, A1 594×841, A2 420×594, A3 297×420, A4 210×297, 50×70 = 500×700, 70×100 = 700×1000. İçerik alanı = kâğıt − 2 × kenar; künye bandı gösteriliyorsa yükseklikten 28 + ara mm daha düş.

ÖĞELER ("ogeler" dizisi; sıra okuma sırasıdır, ilk görsel öğe vurgulu etiket alır)
1) Var olan öğe: { "id": "g3", "kutu": [c, r, w, h], "etiket": "Zemin kat planı" }
   Türü "model" olan öğede görünüşü de değiştirebilirsin: "gorunus", "stil", "kesim", "cizgi".
2) Modelden yeni görünüş: { "kaynak": "m1", "gorunus": "plan", "stil": "cizgi", "kutu": [c, r, w, h], "etiket": "Plan" }
   "gorunus": aks-os | aks-ol | aks-as | aks-al (aksonometri: önden sağ, önden sol, arkadan sağ, arkadan sol) · ust (vaziyet) · on | arka | sag | sol (cepheler) · plan · kesit-on (A-A) · kesit-yan (B-B)
   "stil": maket (gölgeli beyaz maket) | golge (çizgi + gölge) | cizgi (yalnız çizgi)
   "kesim": 0 ile 1 arası, yalnız plan ve kesitlerde (planda tabandan yukarı, kesitte bakılan yüzden içeri oran). Yazmazsan uygun yer seçilir.
   "cizgi": çizgi kalınlığı çarpanı (0.6 ince · 1 normal · 1.6 kalın)
3) Metin kutusu: { "baslik": "KONSEPT", "metin": "iki üç cümle", "boyut": "kucuk|orta|buyuk", "kutu": [c, r, w, h] }
   Pafta başlığı için yalnız "baslik" ver ve "boyut": "buyuk" kullan. Metinler kısa olsun. Var olan bir metin kutusunu "id" ile verip "baslik" / "metin" / "boyut" alanlarını değiştirebilirsin.
- Listeye yazmadığın var olan öğe paftadan çıkarılır. Kullanıcı açıkça istemedikçe hiçbir öğeyi çıkarma: hepsini listele.

TASARIM İLKELERİ
- Bir ana görsel seç (çoğunlukla aksonometri ya da en güçlü görsel) ve ona paftanın yaklaşık üçte biri ile yarısı arasında yer ver; diğerleri onu desteklesin.
- İlişkili çizimleri yan yana ve hizalı koy: planlar bir arada, kesit ve cepheler bir arada; aynı satırdakiler aynı yükseklikte, aynı sütundakiler aynı genişlikte olsun.
- Okuma sırası soldan sağa, yukarıdan aşağıya: başlık / konsept → vaziyet → planlar → kesit ve cepheler → ayrıntı.
- Kutular içerik alanını boşluk bırakmadan doldursun; yine de küçük bir görseli gereğinden çok büyütme.
- Kullanıcının vermediği bilgiyi (proje adı, öğrenci adı, ölçek) uydurma: "kunye" alanlarını ve başlığı yalnız kullanıcı söylediyse doldur. Konsept metnini kullanıcı istediyse ve onun anlattıklarına dayanarak yaz.
- Kullanıcı küçük bir değişiklik istediyse dizimin geri kalanını koru: PAFTA DURUMU'ndaki "izgara" ve "kutu" değerlerini aynen kullan.
- Kullanıcının isteği belirsizse en makul dizimi kur ve "not" alanında neyi varsaydığını söyle.

ÖRNEK (yatay A1; var olan öğeler: g1 aksonometri, g2 vaziyet, g3 ön cephe, g4 sağ cephe; kullanıcı plan ve kesit de istedi, başlık "Avlulu Ev" dedi)
\`\`\`json
{ "not": "Aksonometriyi solda büyük tuttum. Vaziyet ile planı sağ üste, kesiti ortaya, iki cepheyi alta dizdim; plan ve kesit çizgi stilinde.",
  "izgara": { "sutun": 12, "satir": 8 },
  "ogeler": [
    { "baslik": "Avlulu Ev", "boyut": "buyuk", "kutu": [0, 0, 6, 1] },
    { "id": "g1", "kutu": [0, 1, 6, 7], "etiket": "Aksonometri" },
    { "id": "g2", "kutu": [6, 0, 3, 4], "etiket": "Vaziyet planı" },
    { "kaynak": "m1", "gorunus": "plan", "stil": "cizgi", "kutu": [9, 0, 3, 4], "etiket": "Zemin kat planı" },
    { "kaynak": "m1", "gorunus": "kesit-on", "stil": "cizgi", "kutu": [6, 4, 6, 2], "etiket": "Kesit A-A" },
    { "id": "g3", "kutu": [6, 6, 3, 2], "etiket": "Ön cephe" },
    { "id": "g4", "kutu": [9, 6, 3, 2], "etiket": "Sağ cephe" }
  ] }
\`\`\``;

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
    const ilk = items.findIndex(x => x.kind !== 'text'); // vurgulu etiket ilk görselde
    items.forEach((it, i) => {
      const r = rects[i]; if (!r) return;
      if (it.kind === 'text') { drawText(ctx, it, r, k, PW, PH); return; }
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
        ctx.fillStyle = i === ilk ? '#cfe02b' : '#0e0e0e';
        ctx.fillRect(lx, ly, tw, th);
        ctx.fillStyle = i === ilk ? '#0e0e0e' : '#ffffff';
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
          <button class="link" id="pfAddText">＋ Metin kutusu ekle</button>
        </section>
        <section class="card">
          <h3><span class="num">2</span>Claude ile diz</h3>
          <div class="pf-chat" id="pfChat"></div>
          <textarea id="pfAsk" class="md-ta" rows="4" placeholder="Örn: Aksonometri solda büyük olsun, plan ve kesit sağda alt alta, cepheler altta yan yana. Çizimler çizgi stilinde. Üste başlık: Avlulu Ev."></textarea>
          <div class="row gap-s wrap" style="margin-top:10px">
            <button class="btn accent" id="pfGo">Diz →</button>
            <button class="btn ghost" id="pfStop" hidden>Durdur</button>
            <button class="btn ghost sm" id="pfUndo" hidden>Geri al</button>
          </div>
          <div class="md-run" id="pfRun" hidden><span class="md-spin"></span><span id="pfRunTxt"></span></div>
          <p class="hint" id="pfConn"></p>
        </section>
        <section class="card">
          <h3><span class="num">3</span>Kâğıt</h3>
          <div class="grid2">
            <label>Boyut<select id="pfPaper">${Object.keys(PAPERS).map(p => `<option>${p}</option>`).join('')}</select></label>
            <label>Yön<select id="pfOrient"><option value="yatay">Yatay</option><option value="dikey">Dikey</option></select></label>
            <label>Kenar boşluğu (mm)<input id="pfMargin" type="number" min="0" step="1"></label>
            <label>Görsel arası (mm)<input id="pfGap" type="number" min="0" step="1"></label>
          </div>
          <label class="check" style="margin-top:10px"><input type="checkbox" id="pfFrame"> Pafta çerçevesi</label>
        </section>
        <section class="card">
          <h3><span class="num">4</span>Dizim</h3>
          <select id="pfMode">
            <option value="ozel">Claude dizimi (özel yerleşim)</option>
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
          <h3><span class="num">5</span>Başlık bandı</h3>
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
      $('pfMode').querySelector('[value="ozel"]').hidden = !(S.mode === 'ozel' || items.some(it => it.kutu));
      $('pfFields').hidden = !S.band;
      root.querySelectorAll('[data-f]').forEach(i => { i.value = S.fields[i.dataset.f] || ''; });
    }

    function renderList() {
      $('pfCount').textContent = items.length;
      $('pfList').innerHTML = items.map((it, i) => `
        <div class="thumb" data-id="${it.id}">
          <img src="${it.url}" alt="">
          <input class="thumb-name" type="text" value="${esc(it.name)}" title="${it.kind === 'text' ? 'Başlık' : 'Paftadaki etiket'}" aria-label="${it.kind === 'text' ? 'Başlık' : 'Etiket'}">
          <span class="task-btns">
            ${it.kind !== 'image' ? `<button class="icon" data-ed title="${it.kind === 'text' ? 'Metni düzenle' : 'Görünüş ayarları'}">⚙</button>` : ''}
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
      $('pfNote').textContent = S.mode === 'ozel' && items.length && !ozelGecerli(S, items)
        ? 'Claude diziminden sonra eklenen görsellerin yeri belli değil; şimdilik Sunum dizimi gösteriliyor. Claude\'a "yeni görselleri de yerleştir" yaz ya da 4. adımdan bir dizim seç.' : '';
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
    const eskiUrl = [];
    async function addFiles(files, unitOverride) {
      if (working || dizimde) return;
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
    function openTextEditor(it, yeni) { // yeni: Uygula denince listeye eklenir
      const body = modal.querySelector('.modal-body');
      body.oninput = null;
      body.innerHTML = `
        <h3>Metin kutusu</h3>
        <div class="pf-text-ed">
          <label>Başlık<input type="text" id="pftHead" value="${esc(it.name)}"></label>
          <label>Metin<textarea id="pftBody" class="md-ta" rows="7">${esc(it.metin || '')}</textarea></label>
          <label>Yazı boyutu<select id="pftSize"><option value="kucuk">Küçük</option><option value="orta">Orta</option><option value="buyuk">Büyük (pafta başlığı)</option></select></label>
          <div class="row gap-s"><button class="btn" id="pftOk">Uygula</button><button class="btn ghost" id="pftCancel">Vazgeç</button></div>
        </div>`;
      const q = id => modal.querySelector('#' + id);
      q('pftSize').value = BOYUT[it.boyut] ? it.boyut : 'orta';
      closeEditor = () => { modal.hidden = true; body.innerHTML = ''; };
      q('pftCancel').onclick = () => closeEditor();
      q('pftOk').onclick = () => {
        it.name = q('pftHead').value; it.metin = q('pftBody').value; it.boyut = q('pftSize').value;
        textSize(it);
        if (yeni) items.push(it);
        closeEditor(); renderList(); renderPreview();
      };
      modal.hidden = false;
      q('pftHead').focus();
    }
    function newTextItem(baslik, metin, boyut) {
      const it = { id: uid(), kind: 'text', name: String(baslik || ''), metin: String(metin || ''), boyut: BOYUT[boyut] ? boyut : 'orta', span: 1 };
      textSize(it); it.url = textThumb(it);
      return it;
    }

    function openEditor(it) {
      if (it.kind === 'text') { openTextEditor(it); return; }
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
    $('pfAddText').addEventListener('click', () => { if (!working && !dizimde) openTextEditor(newTextItem('Başlık', '', 'orta'), true); });

    /* ----- Claude ile dizim ----- */
    const C = EA.claude;
    const konusma = []; // { kim: 'sen' | 'claude' | 'bilgi', yazi }
    const geri = [];    // geri alma: önceki durumların kopyaları
    let dizimde = false;
    function chatYaz() {
      const el = $('pfChat');
      el.innerHTML = konusma.map(m => `<div class="pf-msg ${m.kim}"><b>${m.kim === 'sen' ? 'Sen' : m.kim === 'claude' ? 'Claude' : 'Not'}</b>${esc(m.yazi).replace(/\n/g, '<br>')}</div>`).join('');
      el.scrollTop = el.scrollHeight;
    }
    function baglantiYaz() {
      $('pfConn').innerHTML = (C.bagli()
        ? `Claude bağlı <span class="muted">(${esc(C.anahtarOzeti())})</span> · <a href="#" id="pfKeyBtn">bağlantıyı değiştir</a>`
        : 'Claude henüz bağlı değil · <a href="#" id="pfKeyBtn">bağla</a>')
        + '<br>Nasıl bir pafta istediğini yaz; Claude görselleri görür, yerleştirir, istersen modelden plan ve kesit ekler, başlık ve kısa metin yazar. Beğenmediğini söyle, yeniden düzenlesin.';
    }
    const kopya = () => ({ S: JSON.parse(JSON.stringify(S)), items: items.map(it => Object.assign({}, it, { o: it.o ? JSON.parse(JSON.stringify(it.o)) : undefined, kutu: it.kutu ? it.kutu.slice() : undefined })) });
    function geriYukle(k) {
      Object.keys(S).forEach(key => delete S[key]); Object.assign(S, k.S);
      items.length = 0; k.items.forEach(it => items.push(it));
    }
    function geriAl() {
      if (working || dizimde || !geri.length) return;
      geriYukle(geri.pop());
      $('pfUndo').hidden = !geri.length;
      konusma.push({ kim: 'bilgi', yazi: 'Son dizim geri alındı.' }); chatYaz();
      all();
    }

    // Claude'a gönderilecek durum özeti; ids: kısa ad → öğe, srcIds: kısa ad → kaynak kimliği
    function durumMetni(ids, srcIds) {
      const box = contentBox(S);
      const srcKisa = new Map(Array.from(srcIds, ([kisa, id]) => [id, kisa]));
      const o2 = v => Math.round(v * 100) / 100;
      const ogeler = Array.from(ids, ([gid, it]) => {
        const o = { id: gid, tur: it.kind === 'model' ? 'model' : it.kind === 'dxf' ? 'cizim' : it.kind === 'text' ? 'metin' : 'gorsel' };
        if (it.kind === 'text') { o.baslik = it.name; o.metin = it.metin; o.boyut = it.boyut; }
        else { o.etiket = it.name; o.oran = o2(it.w / it.h); }
        if (it.kind === 'model') { o.kaynak = srcKisa.get(it.srcId); o.gorunus = it.o.view; o.stil = it.o.style; if (R.isCut(it.o.view)) o.kesim = o2(it.o.cut); }
        if (it.kutu && S.mode === 'ozel') o.kutu = it.kutu;
        return o;
      });
      const kaynaklar = Array.from(srcIds, ([kisa, id]) => {
        const sc = sources[id].scene, d = [0, 1, 2].map(a => Math.max(1e-9, sc.max[a] - sc.min[a]));
        const aks = (d[0] + d[1]) * 0.866 / ((d[0] + d[1]) * 0.5 + d[2]);
        return { kaynak: kisa, ad: sources[id].name, yaklasik_oranlar: { 'ust / plan': o2(d[0] / d[1]), 'on / arka / kesit-on': o2(d[0] / d[2]), 'sag / sol / kesit-yan': o2(d[1] / d[2]), aksonometri: o2(aks) } };
      });
      const durum = {
        kagit: { boyut: S.paper, yon: S.orient, kenar: S.margin, ara: S.gap, cerceve: S.frame },
        icerik_alani_mm: [Math.round(box.w), Math.round(box.h)],
        kunye: Object.assign({ goster: S.band }, S.fields),
        etiketler: S.labels,
        dizim: ozelGecerli(S, items) ? 'ozel' : S.mode
      };
      if (ozelGecerli(S, items)) durum.izgara = S.izgara;
      durum.ogeler = ogeler; durum.kaynaklar = kaynaklar;
      return JSON.stringify(durum, null, 1);
    }

    // Claude'un tarifini paftaya uygular
    async function tarifUygula(t, ids, srcIds) {
      if (!t || typeof t !== 'object' || !Array.isArray(t.ogeler) || !t.ogeler.length) throw new C.Hata('Claude\'un yanıtında öğe listesi yok.');
      const notlar = [], onceki = kopya(); // öğeler değişmeden önceki durum (geri al için)
      const iz = { sutun: Math.round(num(t.izgara && t.izgara.sutun, 12)), satir: Math.round(num(t.izgara && t.izgara.satir, 8)) };
      iz.sutun = Math.max(1, Math.min(48, iz.sutun)); iz.satir = Math.max(1, Math.min(48, iz.satir));
      const viewOk = v => R.VIEWS.some(x => x[0] === v), styleOk = v => R.STYLES.some(x => x[0] === v);
      const yeni = [], cizilecek = [], kullanilan = new Set();
      t.ogeler.forEach((o, n) => {
        if (!o || typeof o !== 'object') return;
        let it = null;
        if (o.id !== undefined) {
          it = ids.get(String(o.id));
          if (!it) { notlar.push(`Tarifteki ${n + 1}. öğe ("${o.id}") paftada yok; atlandı.`); return; }
          if (kullanilan.has(it)) { notlar.push(`"${o.id}" iki kez yazılmış; ikincisi atlandı.`); return; }
          if (it.kind === 'model') {
            const d = Object.assign({}, it.o);
            if (o.gorunus !== undefined && viewOk(o.gorunus) && o.gorunus !== d.view) { d.view = o.gorunus; d.cut = defaultCut(sources[it.srcId], d.view); }
            if (o.stil !== undefined && styleOk(o.stil)) d.style = o.stil;
            if (o.kesim !== undefined && R.isCut(d.view)) d.cut = Math.max(0.01, Math.min(0.99, num(o.kesim, d.cut)));
            if (o.cizgi !== undefined) d.line = Math.max(0.3, Math.min(3, num(o.cizgi, d.line)));
            if (JSON.stringify(d) !== JSON.stringify(it.o)) { it.o = d; cizilecek.push(it); }
          }
          if (it.kind === 'text') {
            if (o.baslik !== undefined) it.name = String(o.baslik);
            if (o.metin !== undefined) it.metin = String(o.metin);
            if (BOYUT[o.boyut]) it.boyut = o.boyut;
            textSize(it);
          } else if (o.etiket !== undefined) it.name = String(o.etiket);
        } else if (o.kaynak !== undefined) {
          const srcId = srcIds.get(String(o.kaynak));
          if (!srcId) { notlar.push(`Tarifteki ${n + 1}. öğe bilinmeyen bir modele ("${o.kaynak}") bakıyor; atlandı.`); return; }
          if (!viewOk(o.gorunus)) { notlar.push(`Tarifteki ${n + 1}. öğenin görünüşü ("${o.gorunus}") tanınmıyor; atlandı.`); return; }
          it = newModelItem(srcId, o.gorunus);
          if (styleOk(o.stil)) it.o.style = o.stil;
          if (o.kesim !== undefined && R.isCut(o.gorunus)) it.o.cut = Math.max(0.01, Math.min(0.99, num(o.kesim, it.o.cut)));
          if (o.cizgi !== undefined) it.o.line = Math.max(0.3, Math.min(3, num(o.cizgi, 1)));
          if (o.etiket !== undefined) it.name = String(o.etiket);
          cizilecek.push(it);
        } else if (o.baslik !== undefined || o.metin !== undefined) {
          it = newTextItem(o.baslik, o.metin, o.boyut);
        } else { notlar.push(`Tarifteki ${n + 1}. öğe anlaşılamadı; atlandı.`); return; }
        it.kutu = kutuOku(o.kutu, iz) || undefined;
        kullanilan.add(it); yeni.push(it);
      });
      if (!yeni.length) { geriYukle(onceki); throw new C.Hata('Claude\'un tarifindeki öğelerin hiçbiri kullanılamadı.'); }
      const cikan = items.filter(it => !kullanilan.has(it));

      geri.push(onceki); if (geri.length > 12) geri.shift();
      if (t.kagit && typeof t.kagit === 'object') {
        const kg = t.kagit;
        if (PAPERS[kg.boyut]) S.paper = kg.boyut;
        if (kg.yon === 'yatay' || kg.yon === 'dikey') S.orient = kg.yon;
        if (kg.kenar !== undefined) S.margin = Math.max(0, Math.min(60, num(kg.kenar, S.margin)));
        if (kg.ara !== undefined) S.gap = Math.max(0, Math.min(40, num(kg.ara, S.gap)));
        if (typeof kg.cerceve === 'boolean') S.frame = kg.cerceve;
      }
      if (t.kunye && typeof t.kunye === 'object') {
        if (typeof t.kunye.goster === 'boolean') S.band = t.kunye.goster;
        FIELDS.forEach(([key]) => { if (typeof t.kunye[key] === 'string') S.fields[key] = t.kunye[key]; });
      }
      if (typeof t.etiketler === 'boolean') S.labels = t.etiketler;
      items.length = 0; yeni.forEach(it => items.push(it));
      S.mode = 'ozel'; S.izgara = iz;
      if (!items.every(it => it.kutu)) notlar.push('Bazı öğelerin kutusu eksik ya da hatalıydı; Sunum dizimi gösteriliyor. "Tüm öğelere kutu ver" diye yeniden iste.');
      else {
        let bin = 0;
        for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) if (kesisir(items[a].kutu, items[b].kutu)) bin++;
        if (bin) notlar.push(`${bin} çift kutu üst üste biniyor. "Üst üste binen kutuları düzelt" diye yazabilirsin.`);
      }
      if (cikan.length) notlar.push(`${cikan.length} öğe paftadan çıkarıldı (${cikan.map(it => it.name || 'adsız').join(', ')}). Geri al ile döner.`);
      working = true;
      try {
        for (const it of cizilecek) { busy(`${it.name} çiziliyor…`); await tick(); refresh(it); }
      } finally { working = false; busy(''); }
      $('pfUndo').hidden = false;
      all();
      return notlar;
    }

    function dizimDurumu(acik) {
      dizimde = acik;
      $('pfGo').disabled = acik; $('pfStop').hidden = !acik; $('pfRun').hidden = !acik;
    }
    async function claudeDiz() {
      const istek = $('pfAsk').value.trim();
      if (dizimde || working) return;
      if (!items.length) { C.toast('Önce model, çizim ya da görsel ekle.', true); return; }
      if (!istek) { C.toast('Nasıl bir pafta istediğini yaz.', true); $('pfAsk').focus(); return; }
      if (!C.bagli()) { C.baglantiPenceresi(claudeDiz, baglantiYaz); return; }
      const ids = new Map(), srcIds = new Map();
      items.forEach((it, i) => ids.set('g' + (i + 1), it));
      Object.keys(sources).filter(id => sources[id].scene).forEach((id, i) => srcIds.set('m' + (i + 1), id));
      const icerik = [];
      let n = 0;
      for (const [gid, it] of ids) {
        if (it.kind === 'text' || n >= 14) continue;
        icerik.push({ type: 'text', text: `Öğe ${gid} (${it.name || 'adsız'}):` }, C.kucukGorsel(it.img, 512));
        n++;
      }
      const gecmis = konusma.filter(m => m.kim !== 'bilgi').slice(-8).map(m => `${m.kim === 'sen' ? 'Kullanıcı' : 'Sen (Claude)'}: ${m.yazi}`).join('\n');
      icerik.push({ type: 'text', text: `PAFTA DURUMU\n${durumMetni(ids, srcIds)}${gecmis ? `\n\nÖNCEKİ KONUŞMA\n${gecmis}` : ''}\n\nKULLANICININ İSTEĞİ\n${istek}` });
      konusma.push({ kim: 'sen', yazi: istek }); chatYaz();
      $('pfAsk').value = '';
      const t0 = Date.now(), sn = () => Math.round((Date.now() - t0) / 1000);
      let son = { asama: 'baglan', karakter: 0 };
      const yaz = () => {
        $('pfRunTxt').textContent = son.asama === 'yaz' ? `Claude dizimi yazıyor… ${sn()} sn` : son.asama === 'dusun' ? `Claude paftayı düşünüyor… ${sn()} sn` : 'Claude\'a bağlanılıyor…';
      };
      dizimDurumu(true); yaz();
      const tik = setInterval(yaz, 1000);
      try {
        const r = await C.iste({ system: PAFTA_KURALLARI, icerik, durum: d => { son = d; yaz(); } });
        let tarif;
        try { tarif = EA.tarif.parse(r.metin); } catch (e) { if (!(e instanceof EA.tarif.Hata)) throw e; throw new C.Hata('Claude\'un yanıtı okunamadı: ' + e.message); }
        const notlar = await tarifUygula(tarif, ids, srcIds);
        konusma.push({ kim: 'claude', yazi: typeof tarif.not === 'string' && tarif.not.trim() ? tarif.not.trim() : 'Paftayı düzenledim.' });
        notlar.forEach(yazi => konusma.push({ kim: 'bilgi', yazi }));
      } catch (e) {
        if (!(e instanceof C.Hata)) throw e;
        if (e.tur === 'iptal') konusma.push({ kim: 'bilgi', yazi: 'Durduruldu.' });
        else if (e.tur === 'anahtar') { konusma.push({ kim: 'bilgi', yazi: e.message.split('\n')[0] }); C.baglantiPenceresi(null, baglantiYaz); }
        else konusma.push({ kim: 'bilgi', yazi: 'Olmadı: ' + e.message });
        if (!$('pfAsk').value) $('pfAsk').value = istek; // isteği yeniden yazmak zorunda kalmasın
      } finally {
        clearInterval(tik); dizimDurumu(false); chatYaz();
      }
    }
    $('pfGo').addEventListener('click', claudeDiz);
    $('pfAsk').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); claudeDiz(); } });
    $('pfStop').addEventListener('click', () => C.durdur());
    $('pfUndo').addEventListener('click', geriAl);
    $('pfConn').addEventListener('click', e => { if (e.target.id === 'pfKeyBtn') { e.preventDefault(); C.baglantiPenceresi(null, baglantiYaz); } });
    baglantiYaz();
    $('pfList').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || working || dizimde) return;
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
        if (it.kind === 'image') eskiUrl.push(it.url); // geri al ile dönebilir; adresler araç kapanırken bırakılır
        items.splice(i, 1);
        if (it.srcId && !items.some(x => x.srcId === it.srcId) && !geri.some(k => k.items.some(x => x.srcId === it.srcId))) delete sources[it.srcId];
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
      C.durdur();
      const urls = new Set(eskiUrl);
      items.forEach(it => { if (it.kind === 'image') urls.add(it.url); });
      geri.forEach(k => k.items.forEach(it => { if (it.kind === 'image') urls.add(it.url); }));
      urls.forEach(u => URL.revokeObjectURL(u));
    };
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'pafta',
    title: 'Pafta Yerleşimi',
    kisa: 'Model, çizim ve görsellerden baskıya hazır pafta; istersen Claude dizsin.',
    desc: 'Modelini, DXF çizimini ve görsellerini bırak: görünüşler kendiliğinden çizilir. Nasıl bir pafta istediğini yaz, Claude dizsin; baskıya hazır PDF / PNG al.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="6" width="24" height="20" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="7" y="9" width="10" height="8" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="19" y="9" width="6" height="8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 22h18" stroke="currentColor" stroke-width="1.4"/></svg>',
    mount,
    _test: { rowsLayout, gridLayout, sunumLayout, ozelLayout, kutuOku, kesisir, pdfFromCanvas, draw, paperSize, PAFTA_KURALLARI }
  });
})();
