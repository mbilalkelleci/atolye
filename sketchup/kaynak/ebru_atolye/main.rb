# encoding: UTF-8
# Menü, araç çubuğu ve ortak yardımcılar
require 'sketchup.rb'
require 'json'

module EbruAtolye
  SITE = 'https://mbilalkelleci.github.io/atolye/'.freeze unless defined?(SITE)

  # Bir sonraki "boş anda" çalıştır (modal pencereler için güvenli zamanlayıcı)
  def self.sonra(saniye = 0, &blk)
    id = nil
    id = UI.start_timer(saniye, false) do
      UI.stop_timer(id) if id
      blk.call
    end
  end

  # Geri alınabilir tek işlem; hata olursa her şeyi geri sarar
  def self.islem(ad)
    model = Sketchup.active_model
    model.start_operation(ad, true)
    sonuc = yield
    model.commit_operation
    sonuc
  rescue Exception => e
    model.abort_operation
    raise e
  end

  def self.hata(e)
    puts "[Ebru Atölye] #{e.class}: #{e.message}"
    puts e.backtrace.first(8).join("\n") if e.backtrace
    UI.messagebox("Bir sorun oldu, işlem geri alındı; modelin bozulmadı.\n\n#{e.message}\n\n" \
                  'Çözüm önerileri: Extensions › Ebru Atölye › Nasıl kullanılır? › Sık karşılaşılan sorunlar')
  end

  # Ondalık virgülü de kabul eden sayı okuma
  def self.sayi(metin, varsayilan)
    s = metin.to_s.strip.tr(',', '.')
    s.empty? ? varsayilan : s.to_f
  end

  def self.komut(ad, ipucu, simge, &blk)
    c = UI::Command.new(ad) do
      begin
        blk.call
      rescue Exception => e
        hata(e)
      end
    end
    c.tooltip = ad
    c.status_bar_text = ipucu
    yol = File.join(PLUGIN_DIR, 'simgeler', simge + '.svg')
    if Sketchup.platform == :platform_win && File.exist?(yol)
      c.small_icon = yol
      c.large_icon = yol
    end
    c
  end
end

%w[temizlik duvar sahneler lazer vektor model guncelleme].each do |dosya|
  require File.join(EbruAtolye::PLUGIN_DIR, dosya)
end

module EbruAtolye
  unless file_loaded?(__FILE__)
    k = {}
    k[:temizle] = komut('Modeli temizle', 'Ters yüzleri düzeltir, gereksiz çizgileri siler, kullanılmayanları temizler', 'temizle') { Temizlik.calistir }
    k[:duvar]   = komut('Çizgilerden duvar ör', 'Seçili plan çizgilerinden kalınlık ve yükseklik vererek duvar oluşturur', 'duvar') { Duvar.calistir }
    k[:pencere] = komut('Pencere boşluğu aç', 'Duvara tıkla: verilen ölçüde pencere boşluğu açar', 'pencere') { Duvar.bosluk_araci(:pencere) }
    k[:kapi]    = komut('Kapı boşluğu aç', 'Duvara tıkla: verilen ölçüde kapı boşluğu açar', 'kapi') { Duvar.bosluk_araci(:kapi) }
    k[:sahne]   = komut('Jüri sahnelerini kur', 'Perspektif, aksonometri, plan ve dört görünüş sahnesini tek seferde kurar', 'sahne') { Sahneler.kur }
    k[:gorsel]  = komut('Sahneleri görsel olarak kaydet', 'Tüm sahneleri yüksek çözünürlüklü PNG olarak kaydeder', 'gorsel') { Sahneler.disa_aktar }
    k[:lazer]   = komut('Lazer kesim dosyası hazırla', 'Seçili grupları Lazer Kesim Hazırlayıcı\'ya gönderir: parçalara ayırır, plakaya dizer, DXF/SVG verir', 'lazer') { Lazer.ac }
    k[:foto]    = komut('Bu görünümü kaydet', 'Ekranda o an görünen görüntüyü yüksek çözünürlüklü PNG olarak kaydeder', 'foto') { Sahneler.gorunumu_kaydet }
    k[:normal]  = komut('Normal görünüme dön', 'Kesiti kapatır, perspektife döner: modellemeye kaldığın yerden devam et', 'normal') { Sahneler.normale_don }
    k[:vektor]  = komut('Vektörel çizim kaydet', 'Görünümü ya da sahneleri vektörel çizim olarak kaydeder (PDF ya da SVG + DXF), ölçekli', 'vektor') { Vektor.calistir }
    k[:model]   = komut('Model üret (yapay zekâ tarifiyle)', 'Yapıyı anlat, yapay zekâ tarifini yazsın: ölçülü model kurulur ve çizime eklenir', 'model') { ModelUretici.ac }
    k[:kaldir]  = komut('Jüri sahnelerini kaldır', 'Eklentinin kurduğu jüri sahnelerini ve plan kesitini siler (kendi sahnelerine dokunmaz)', 'sahne') { Sahneler.kaldir }

    menu = UI.menu('Plugins').add_submenu('Ebru Atölye')
    [:temizle, nil, :duvar, :pencere, :kapi, nil, :sahne, :normal, :kaldir, :gorsel, :foto, :vektor, nil, :lazer, :model].each do |key|
      key ? menu.add_item(k[key]) : menu.add_separator
    end
    menu.add_item(komut('Lazer için OBJ dosyası kaydet', 'Seçili grupları mm cinsinden OBJ dosyasına yazar', 'lazer') { Lazer.disa_aktar })
    menu.add_separator
    menu.add_item('Araç çubuğunu göster') { @toolbar.show if @toolbar }
    menu.add_item('Nasıl kullanılır? (kılavuz)') { UI.openURL(SITE + '#/kilavuz/sketchup') }
    menu.add_item('Atölye web uygulamasını aç') { UI.openURL(SITE) }
    menu.add_item('Güncellemeleri denetle') { Guncelleme.kontrol(false) }
    menu.add_item('Hakkında') do
      UI.messagebox("Ebru Atölye #{VERSION}\n\nJüri dönemi için SketchUp araçları.\nYeni sürümler kendiliğinden gelir.\n\n#{SITE}")
    end

    tb = UI::Toolbar.new('Ebru Atölye')
    [:temizle, :duvar, :pencere, :kapi, :sahne, :normal, :gorsel, :foto, :vektor, :lazer, :model].each_with_index do |key, i|
      tb.add_separator if [1, 4, 6, 9].include?(i)
      tb.add_item(k[key])
    end
    tb.get_last_state == TB_NEVER_SHOWN ? tb.show : tb.restore
    @toolbar = tb

    # açılıştan biraz sonra sessizce güncelleme denetle (günde bir kez)
    sonra(10) { Guncelleme.kontrol(true) }

    file_loaded(__FILE__)
  end
end
