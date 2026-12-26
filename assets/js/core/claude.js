/* Claude bağlantısı: Model Üretici'nin "Üret" düğmesi isteği doğrudan Claude API'sine gönderir.
   - Anahtar yalnızca bu tarayıcıda (localStorage) durur; koda, depoya ya da başka bir sunucuya gitmez.
   - Resmî Anthropic SDK'sı (assets/js/vendor/anthropic-sdk.js) ilk kullanımda yüklenir.
   - Yanıt akış hâlinde okunur; tarif metni tamamlanınca döner. */
(function () {
  const EA = window.EA = window.EA || {};
  const KEY = 'ea.claude.key';
  const MODEL = 'claude-opus-5-6';
  const SDK = 'assets/js/vendor/anthropic-sdk.js';
  const MAX_GORSEL = 4, MAX_KENAR = 1568; // görseller gönderilmeden önce bu kenara küçültülür
  let yukleme = null, akis = null;

  class Hata extends Error {
    constructor(mesaj, tur) { super(mesaj); this.tur = tur || 'genel'; }
  }

  function anahtar() { try { return (localStorage.getItem(KEY) || '').trim(); } catch (e) { return ''; } }
  function anahtarYaz(k) {
    k = String(k || '').trim();
    try { if (k) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); } catch (e) { throw new Hata('Anahtar bu tarayıcıya kaydedilemedi (depolama kapalı).'); }
  }
  // Ekranda göstermek için: sk-ant-…a1b2
  function anahtarOzeti() { const k = anahtar(); return k ? k.slice(0, 7) + '…' + k.slice(-4) : ''; }

  function sdk() {
    if (EA.Anthropic) return Promise.resolve(EA.Anthropic);
    if (!yukleme) {
      yukleme = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = SDK;
        s.onload = () => (EA.Anthropic ? res(EA.Anthropic) : rej(new Hata('Bağlantı kitaplığı yüklenemedi.', 'ag')));
        s.onerror = () => { yukleme = null; rej(new Hata('Bağlantı kitaplığı yüklenemedi. İnternet bağlantını kontrol edip yeniden dene.', 'ag')); };
        document.head.appendChild(s);
      });
    }
    return yukleme;
  }

  // Görseli (eskiz, plan, fotoğraf) küçültüp base64 JPEG'e çevirir
  function gorselHazirla(file) {
    return new Promise((res, rej) => {
      if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) return rej(new Hata(`${file.name}: yalnızca PNG, JPG ya da WEBP görsel eklenebilir.`));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, MAX_KENAR / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); // şeffaf PNG'lerde siyah zemin olmasın
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        const veri = c.toDataURL('image/jpeg', 0.88);
        res({ ad: file.name, onizleme: veri, media_type: 'image/jpeg', data: veri.slice(veri.indexOf(',') + 1) });
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Hata(`${file.name}: görsel okunamadı.`)); };
      img.src = url;
    });
  }

  // API hatasını Ebru'nun anlayacağı bir cümleye çevirir (hata sınıfına göre; ileti metnine bakmadan)
  function cevir(e, A) {
    if (e instanceof Hata) return e;
    if (e instanceof A.APIUserAbortError) return new Hata('Durduruldu.', 'iptal');
    if (e instanceof A.AuthenticationError) return new Hata('Claude anahtarı kabul edilmedi. Anahtarı yeniden girmen gerekiyor.', 'anahtar');
    if (e instanceof A.PermissionDeniedError) return new Hata('Bu anahtarın bu modeli kullanma izni yok. Bilal\'e haber ver.\n' + e.message, 'anahtar');
    if (e instanceof A.PaymentRequiredError) return new Hata('Claude hesabında ödeme sorunu var. Bilal\'e haber ver.\n' + e.message, 'kredi');
    if (e instanceof A.ContentTooLargeError) return new Hata('Gönderilen görseller çok büyük. Daha az ya da daha küçük görsel ekleyip yeniden dene.');
    if (e instanceof A.RateLimitError) return new Hata('Çok sık istek gönderildi. Bir dakika bekleyip yeniden dene.', 'bekle');
    if (e instanceof A.BadRequestError) return new Hata('Claude isteği kabul etmedi:\n' + e.message + '\n\nİletide kredi (credit) geçiyorsa hesapta bakiye kalmamıştır; Bilal\'e haber ver.', 'istek');
    if (e instanceof A.APIConnectionError) return new Hata('Claude\'a ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene.', 'ag');
    if (e instanceof A.APIError) return new Hata(`Claude tarafında geçici bir sorun var (${e.status || '?'}). Biraz sonra yeniden dene.`, 'bekle');
    return e;
  }

  // Anahtarı ücretsiz bir çağrıyla sınar (model bilgisi okunur; üretim yapılmaz)
  async function sina(k) {
    const A = await sdk();
    try {
      await new A({ apiKey: k, dangerouslyAllowBrowser: true }).models.retrieve(MODEL);
    } catch (e) {
      if (e instanceof A.AuthenticationError) throw new Hata('Bu anahtar kabul edilmedi. Console\'dan kopyaladığın anahtarın tamamını yapıştırdığından emin ol.', 'anahtar');
      throw cevir(e, A);
    }
  }

  /* Tarif üretir. secenek: { aciklama, mevcut (değiştirilecek tarif metni), gorseller [{media_type, data}], durum(fn) }
     durum({ asama: 'baglan' | 'dusun' | 'yaz', karakter }) çağrılır. Dönen: { metin, model, kullanim } */
  async function tarifUret(secenek) {
    const k = anahtar();
    if (!k) throw new Hata('Claude bağlı değil.', 'anahtar');
    const durum = secenek.durum || (() => {});
    durum({ asama: 'baglan', karakter: 0 });
    const A = await sdk();
    const T = EA.tarif;
    const gorseller = (secenek.gorseller || []).slice(0, MAX_GORSEL);
    const icerik = gorseller.map(g => ({ type: 'image', source: { type: 'base64', media_type: g.media_type, data: g.data } }));
    icerik.push({ type: 'text', text: T.istek(secenek.aciklama, secenek.mevcut, gorseller.length) });
    const client = new A({ apiKey: k, dangerouslyAllowBrowser: true }); // anahtar kullanıcının kendi tarayıcısında durur
    try {
      akis = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 64000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default', // model bir isteği geri çevirirse API aynı isteği yedek modelde yeniden dener
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium' },
        system: T.KURALLAR,
        messages: [{ role: 'user', content: icerik }]
      });
      durum({ asama: 'dusun', karakter: 0 });
      akis.on('text', (parca, tumu) => durum({ asama: 'yaz', karakter: tumu.length }));
      const mesaj = await akis.finalMessage();
      const metin = mesaj.content.filter(b => b.type === 'text').map(b => b.text).join('');
      if (mesaj.stop_reason === 'refusal') throw new Hata('Claude bu isteği yanıtlamadı. Anlatımı yalnızca yapının kendisini tarif edecek şekilde yeniden yaz.', 'ret');
      if (mesaj.stop_reason === 'max_tokens') throw new Hata('Tarif tamamlanmadan kesildi: yapı tek seferde yazılamayacak kadar ayrıntılı. Daha sade anlat ya da parça parça üret.', 'uzun');
      if (!metin.trim()) throw new Hata('Claude boş yanıt döndürdü. Yeniden dene.', 'bos');
      return { metin, model: mesaj.model, kullanim: mesaj.usage };
    } catch (e) {
      throw cevir(e, A);
    } finally {
      akis = null;
    }
  }

  function durdur() { if (akis) akis.abort(); }

  EA.claude = { MODEL, MAX_GORSEL, Hata, anahtar, anahtarYaz, anahtarOzeti, bagli: () => !!anahtar(), gorselHazirla, sina, tarifUret, durdur, calisiyor: () => !!akis };
})();
