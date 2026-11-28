# encoding: UTF-8
# Lazer kesim: seçili parçaları Lazer Kesim Hazırlayıcı'ya gönderir.
# SketchUp 2017+: araç SketchUp içinde bir pencerede açılır, parçalar kendiliğinden yüklenir.
# Eski sürümler / yedek yol: OBJ dosyası (mm) olarak kaydeder.
module EbruAtolye
  module Lazer
    BEKLEME_SN = 20 # pencere bu sürede açılmazsa dosyaya kaydetmeyi öner

    # ------------------------------------------------------------ SketchUp içinde aç
    def self.ac
      nesneler = parcalar(true)
      return unless nesneler
      unless defined?(UI::HtmlDialog)
        dosyaya_kaydet(nesneler)
        return
      end
      @nesneler = nesneler
      @bekleyen = ["#{model_adi}_sketchup.obj", obj_metni(nesneler)]
      if @pencere && @pencere.visible? && @hazir
        gonder
        @pencere.bring_to_front
        return
      end
      @pencere.close if @pencere && @pencere.visible?
      @hazir = false
      @pencere = UI::HtmlDialog.new(
        dialog_title: 'Ebru Atölye · Lazer Kesim Hazırlayıcı',
        preferences_key: 'EbruAtolyeLazer',
        width: 1360, height: 880, min_width: 900, min_height: 600,
        style: UI::HtmlDialog::STYLE_DIALOG, scrollable: true, resizable: true
      )
      @pencere.add_action_callback('ebruHazir') { |_ctx| @hazir = true; gonder }
      @pencere.add_action_callback('ebruKaydet') { |_ctx, ad, b64| kaydet(ad.to_s, b64.to_s) }
      @pencere.set_url(EbruAtolye::SITE + '#/lazer')
      @pencere.show
      Sketchup.status_text = "#{nesneler.size} parça Lazer Kesim Hazırlayıcı'ya gönderiliyor…"
      bu_pencere = @pencere
      EbruAtolye.sonra(BEKLEME_SN) { acilmadiysa_yedek(bu_pencere) }
    end

    # Pencere sayfayı yükleyemediyse (internet yok / güvenlik duvarı SketchUp'ı engelliyor)
    # boş pencere bırakmak yerine dosya olarak kaydetmeyi öner
    def self.acilmadiysa_yedek(pencere)
      # hazırsa, yenisi açıldıysa ya da kullanıcı pencereyi kendisi kapattıysa karışma
      return if @hazir || !pencere.equal?(@pencere) || !pencere.visible?
      pencere.close
      @pencere = nil
      Sketchup.status_text = ''
      mesaj = "Lazer Kesim penceresi açılamadı.\n\n" \
              "Büyük ihtimalle SketchUp'ın internete çıkışı engelli (güvenlik duvarı) ya da bağlantı yok.\n\n" \
              "Parçaları OBJ dosyası olarak kaydedeyim mi? Sonra dosyayı tarayıcıdaki Lazer Kesim Hazırlayıcı'ya " \
              "sürüklemen yeterli; sonuç aynı."
      dosyaya_kaydet(@nesneler) if @nesneler && UI.messagebox(mesaj, MB_YESNO) == IDYES
    end

    # Sayfa hazır olunca (ve her yeniden açılışta) bekleyen parçaları gönder
    def self.gonder
      return unless @pencere && @bekleyen
      @pencere.execute_script("EA.lazerApi && EA.lazerApi.addText.apply(null, #{@bekleyen.to_json});")
    end

    # Pencereden gelen dosyayı (base64) kullanıcının seçtiği yere kaydet
    def self.kaydet(ad, b64)
      EbruAtolye.sonra do
        begin
          yol_model = Sketchup.active_model.path.to_s
          klasor = yol_model.empty? ? '' : File.dirname(yol_model)
          yol = UI.savepanel('Lazer dosyasını kaydet', klasor, ad)
          if yol
            uzanti = File.extname(ad)
            yol += uzanti if File.extname(yol).empty? && !uzanti.empty?
            File.open(yol, 'wb') { |f| f.write(b64.unpack('m').first) }
            Sketchup.status_text = "Kaydedildi: #{yol}"
            UI.messagebox("Kaydedildi:\n#{yol}")
          end
        rescue Exception => e
          EbruAtolye.hata(e)
        end
      end
    end

    # ------------------------------------------------------------ OBJ dosyası olarak kaydet (yedek yol)
    def self.disa_aktar
      nesneler = parcalar(true)
      dosyaya_kaydet(nesneler) if nesneler
    end

    def self.dosyaya_kaydet(nesneler)
      yol = UI.savepanel('Lazer için OBJ kaydet', '', "#{model_adi}_lazer.obj")
      return unless yol
      yol += '.obj' unless yol =~ /\.obj\z/i
      File.open(yol, 'w:UTF-8') { |f| f.write(obj_metni(nesneler)) }
      mesaj = "#{nesneler.size} parça kaydedildi:\n#{yol}\n\n" \
              "Lazer Kesim Hazırlayıcı tarayıcıda açılsın mı? Dosyayı pencereye sürüklemen yeterli (birim otomatik mm)."
      UI.openURL(EbruAtolye::SITE + '#/lazer') if UI.messagebox(mesaj, MB_YESNO) == IDYES
    end

    # ------------------------------------------------------------ ortak
    def self.model_adi
      ad = File.basename(Sketchup.active_model.path.to_s, '.skp')
      ad.empty? ? 'model' : ad
    end

    def self.parcalar(sor)
      model = Sketchup.active_model
      secim = model.selection.to_a
      if secim.empty?
        return nil if sor && UI.messagebox("Hiçbir şey seçili değil.\n\nModeldeki görünür tüm parçalar gönderilsin mi?\n" \
                                           '(Yalnızca bazılarını istiyorsan "Hayır" de, onları seçip tekrar bas.)', MB_YESNO) != IDYES
        secim = model.active_entities.to_a
      end
      tr0 = model.edit_transform || Geom::Transformation.new
      nesneler = []
      topla(secim, tr0, nesneler, nil)
      nesneler.reject! { |n| n[:ucgen].empty? }
      if nesneler.empty?
        UI.messagebox('Gönderilecek yüzey bulunamadı. Lazerde kesilecek parçaları (grup ya da bileşen) seç.')
        return nil
      end
      nesneler
    end

    def self.gorunur?(e)
      e.visible? && (e.layer.nil? || e.layer.visible?)
    end

    # Her grup / bileşen ayrı parça olur; iç içe olanlar da kendi başına parça sayılır
    def self.topla(liste, tr, nesneler, ust_ad)
      serbest = { ad: ust_ad ? "#{ust_ad} (serbest yüzeyler)" : 'Serbest yüzeyler', etiket: 'Serbest', ucgen: [] }
      liste.each do |e|
        next unless e.respond_to?(:visible?) && gorunur?(e)
        if e.is_a?(Sketchup::Face)
          ucgenle(e, tr, serbest[:ucgen])
        elsif e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
          tanim = e.definition
          ad = e.name.to_s.empty? ? tanim.name : e.name
          t2 = tr * e.transformation
          parca = { ad: ad, etiket: e.layer ? e.layer.name : 'Parçalar', ucgen: [] }
          tanim.entities.each do |x|
            ucgenle(x, t2, parca[:ucgen]) if x.is_a?(Sketchup::Face) && gorunur?(x)
          end
          nesneler << parca
          altlar = tanim.entities.select { |x| x.is_a?(Sketchup::Group) || x.is_a?(Sketchup::ComponentInstance) }
          topla(altlar, t2, nesneler, ad) unless altlar.empty?
        end
      end
      nesneler << serbest
    end

    def self.ucgenle(yuz, tr, hedef)
      mesh = yuz.mesh(0)
      mesh.polygons.each do |poly|
        pts = poly.map { |i| mesh.point_at(i.abs).transform(tr) }
        (1...(pts.size - 1)).each { |k| hedef << [pts[0], pts[k], pts[k + 1]] }
      end
    end

    def self.obj_metni(nesneler)
      satir = ['# Ebru Atolye SketchUp eklentisi', '# birim: mm']
      sayac = 0
      nesneler.each do |n|
        satir << "g #{n[:etiket]}"
        satir << "o #{n[:ad]}"
        n[:ucgen].each do |tri|
          tri.each { |p| satir << format('v %.4f %.4f %.4f', p.x.to_mm, p.y.to_mm, p.z.to_mm) }
          satir << "f #{sayac + 1} #{sayac + 2} #{sayac + 3}"
          sayac += 3
        end
      end
      satir.join("\n") + "\n"
    end
  end
end
