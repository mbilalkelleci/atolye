# Ebru Mimarlık Atölyesi

Jüri dönemi için küçük araçlardan oluşan bir uygulama. İnternet gerekmez, kurulum yok. Dosyalar bilgisayardan dışarı çıkmaz.

**Adres:** https://mbilalkelleci.github.io/atolye/
Chrome veya Edge'de açınca sağ üstteki **"Uygulamayı yükle"** düğmesine bas. Uygulama masaüstüne kendi simgesiyle kurulur. Yeni sürümler her açılışta kendiliğinden gelir; internet yokken de son sürüm açılır.

## Güncelleme yayınlamak (Bilal için)

Değişiklikten sonra klasördeki **`yayinla.cmd`** dosyasına çift tıkla. Site 1–2 dakika içinde güncellenir. Ebru uygulamayı açtığında yeni sürüm gelir; uygulama zaten açıksa üstte "Yeni sürüm hazır" yazısı çıkar.

### Ebru'ya sürpriz mesaj göndermek
Klasördeki **`mesaj.cmd`** dosyasına (ya da masaüstündeki **Ebru'ya Mesaj** kısayoluna) çift tıkla. Açılan pencereye mesajı yaz, istersen alt satır ve görsel ekle, **Gönder**'e bas (Ctrl+Enter de olur). Yayınlamak gerekmez; pencere mesajı kendisi gönderir.

- Ebru'nun uygulaması açıksa mesaj 1–2 dakika içinde ekranında belirir; kapalıysa bir sonraki açılışta gösterilir. Her mesaj bir kez gösterilir, görmedikleri sırayla çıkar.
- **Gönderilenler** listesinden bir mesajı seçip silebilirsin. Ebru henüz görmediyse artık görmez.
- Pencere açmadan: `.\mesaj.ps1 -Metin "Seni seviyorum" -Alt "ikinci satır" -Gorsel "C:\foto.jpg"`
- Not: Depo herkese açık olduğu için mesaj ve görsel GitHub'da da görünür.

### SketchUp eklentisi güncellemesi
Eklentinin kaynak kodu `sketchup/kaynak/` klasöründe. Eklentide değişiklik yaptıysan:
1. `sketchup/kaynak/ebru_atolye.rb` içindeki `VERSION` numarasını artır (ör. `1.0.0` → `1.0.1`).
2. `sketchup/surum-notlari.txt` dosyasına yenilikleri yaz.
3. `yayinla.cmd` dosyasına çift tıkla. Paket kendiliğinden hazırlanır. SketchUp açılışta Ebru'ya yeni sürümü haber verir ve "Evet" deyince kurar.

## Araç 1 · Lazer Kesim Hazırlayıcı

1. Rhino'da parçaları seç, **Dosya › Seçileni Dışa Aktar**
   - 3B modelden: **OBJ** (önerilen; her parça ayrı bir katı nesne olmalı)
   - Düz çizilmiş parçalardan: **DXF**
2. Dosyayı uygulamaya sürükle, **birimi** (Rhino model birimi) ve **maket ölçeğini** seç.
3. Plaka ölçüsünü seç (60×40, 90×60, maket kartonu 50×70…).
4. **DXF indir (.zip)**: her plaka için ayrı bir dosya ve bir parça listesi iner.

Uygulamanın yaptıkları:
- 3B modeldeki her nesnenin düz yüzünü bulur ve parçayı düzleme yatırır. Pencere/kapı boşlukları delik olarak kalır.
- Parçaları kalınlıklarına göre malzeme gruplarına ayırır (2 mm, 3 mm…).
- Kopuk çizgileri birleştirir, üst üste binen çift çizgileri siler (lazer aynı yeri iki kez yakmaz).
- Parçaları en az plaka kullanacak şekilde dizer ve A1, A2… diye numara kazır.
- Kesim çizgileri kırmızı (255,0,0), kazıma çizgileri mavi (0,0,255) olur. Çizgi kalınlığı 0,01 mm, birim mm'dir.

## Yeni araç eklemek (geliştirici notu)

`assets/js/tools/` altına yeni bir dosya ekle. Dosyada `EA.tools.push({ id, title, desc, icon, status: 'ready', mount(el) })` çağrılsın. Sonra `index.html`'e o dosyanın `<script>` satırını ekle. Yeni araç ana menüde kendiliğinden görünür.
