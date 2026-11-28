# encoding: UTF-8
# Jüri sahneleri: perspektif, aksonometri, plan (kesitli) ve dört görünüş; tüm sahneleri görsel olarak kaydetme
module EbruAtolye
  module Sahneler
    ONEK = 'Jüri - '.freeze
    SOZLUK = 'EbruAtolye'.freeze
    @ayar = { kesit: '120', hangi: 'Hepsi' }

    def self.kur
      model = Sketchup.active_model
      view = model.active_view
      bb = model.bounds
      if bb.empty?
        UI.messagebox('Model boş görünüyor.')
        return
      end
      a = @ayar
      c = UI.inputbox(['Plan kesitinin yüksekliği (cm)', 'Hangi sahneler'], [a[:kesit], a[:hangi]],
                      ['', 'Hepsi|Plan ve görünüşler|Yalnız plan'], 'Ebru Atölye · Jüri sahnelerini kur')
      return unless c
      a[:kesit], a[:hangi] = c
      kesit_z = bb.min.z + EbruAtolye.sayi(c[0], 120).cm

      hedef = bb.center
      uzak = [bb.diagonal * 3, 100.0].max
      sahneler = []
      sahneler << [:perspektif, 'Perspektif'] if c[1] == 'Hepsi'
      sahneler << [:akso, 'Aksonometri'] if c[1] == 'Hepsi'
      sahneler << [:plan, 'Plan']
      unless c[1] == 'Yalnız plan'
        sahneler += [[:on, 'Ön Görünüş'], [:arka, 'Arka Görünüş'], [:sol, 'Sol Görünüş'], [:sag, 'Sağ Görünüş']]
      end

      eski_kamera = Sketchup::Camera.new(view.camera.eye, view.camera.target, view.camera.up,
                                         view.camera.perspective?, view.camera.perspective? ? view.camera.fov : 35)
      EbruAtolye.islem('Ebru: Jüri sahneleri') do
        # önceki çalıştırmadan kalanları temizle (yeniden kurulabilsin)
        model.pages.to_a.each { |p| model.pages.erase(p) if p.name.start_with?(ONEK) }
        eskiler = model.entities.grep(Sketchup::SectionPlane).select { |s| s.get_attribute(SOZLUK, 'plan') }
        model.entities.erase_entities(eskiler) unless eskiler.empty?

        ro = model.rendering_options
        ro['DisplaySectionPlanes'] = false
        ro['DisplaySectionCuts'] = true

        kesitleri_kapat(model)
        taban = model.pages.size
        # Önce kesitsiz sahneler: kesit düzlemi henüz yokken kaydedildikleri için
        # bu sahnelere geçince model her zaman tam (kesilmemiş) görünür.
        sahneler.each_with_index do |(tur, ad), i|
          next if tur == :plan
          view.camera = kamera(tur, hedef, uzak, eski_kamera)
          view.zoom_extents unless tur == :perspektif && eski_kamera.perspective?
          model.pages.add(ONEK + ad, PAGE_USE_ALL, [taban + i, model.pages.size].min)
        end
        plan_sira = sahneler.index { |s| s[0] == :plan }
        if plan_sira
          # normal aşağı bakıyor: kesitin altında kalan kısım görünür
          kesit = model.entities.add_section_plane([hedef.x, hedef.y, kesit_z], [0, 0, -1])
          kesit.set_attribute(SOZLUK, 'plan', true)
          kesit.name = 'Plan kesiti' if kesit.respond_to?(:name=)
          kesit.activate
          ro['DisplaySectionCuts'] = true
          view.camera = kamera(:plan, hedef, uzak, eski_kamera)
          view.zoom_extents
          model.pages.add(ONEK + 'Plan', PAGE_USE_ALL, [taban + plan_sira, model.pages.size].min)
        end
        # modellemeye kesitsiz devam edilsin
        kesitleri_kapat(model)
      end
      ilk = model.pages.to_a.find { |p| p.name.start_with?(ONEK) }
      model.pages.selected_page = ilk if ilk
      UI.messagebox("#{sahneler.size} sahne kuruldu (üstteki sekmeler).\n\n" \
                    "Plan kesiti zeminden #{c[0]} cm yukarıda. Yüksekliği değiştirmek için bu komutu tekrar çalıştırman yeterli.\n\n" \
                    "Görselleri almak için: Ebru Atölye › Sahneleri görsel olarak kaydet.")
    end

    # Modeldeki etkin kesitleri kapat; kapanmazsa kesit görüntüsünü gizle
    def self.kesitleri_kapat(model)
      begin
        model.entities.active_section_plane = nil
      rescue StandardError
        nil
      end
      model.entities.grep(Sketchup::SectionPlane).each do |s|
        next unless s.respond_to?(:active?) && s.active?
        model.rendering_options['DisplaySectionCuts'] = false
      end
    end

    # ------------------------------------------------------------ normal görünüm / kaldırma
    def self.normale_don
      model = Sketchup.active_model
      view = model.active_view
      EbruAtolye.islem('Ebru: Normal görünüm') do
        model.rendering_options['DisplaySectionCuts'] = true
        kesitleri_kapat(model)
      end
      kam = view.camera
      kam.perspective = true unless kam.perspective?
      view.zoom_extents
      Sketchup.status_text = 'Normal görünüm: kesit kapalı, perspektif açık. Modellemeye devam edebilirsin.'
    end

    def self.kaldir
      model = Sketchup.active_model
      sayfalar = model.pages.to_a.select { |p| p.name.start_with?(ONEK) }
      kesitler = model.entities.grep(Sketchup::SectionPlane).select { |s| s.get_attribute(SOZLUK, 'plan') }
      if sayfalar.empty? && kesitler.empty?
        UI.messagebox('Kaldırılacak jüri sahnesi yok.')
        return
      end
      return unless UI.messagebox("#{sayfalar.size} jüri sahnesi ve plan kesiti silinsin mi?\n\nKendi kurduğun sahnelere dokunulmaz. Ctrl+Z ile geri alabilirsin.", MB_YESNO) == IDYES
      EbruAtolye.islem('Ebru: Jüri sahnelerini kaldır') do
        sayfalar.each { |p| model.pages.erase(p) }
        model.entities.erase_entities(kesitler) unless kesitler.empty?
        model.rendering_options['DisplaySectionPlanes'] = true
        model.rendering_options['DisplaySectionCuts'] = true
        kesitleri_kapat(model)
      end
      kam = model.active_view.camera
      kam.perspective = true unless kam.perspective?
      Sketchup.status_text = 'Jüri sahneleri kaldırıldı.'
    end

    # ------------------------------------------------------------ o anki görünümü kaydet
    def self.gorunumu_kaydet
      model = Sketchup.active_model
      view = model.active_view
      c = UI.inputbox(['Görsel genişliği (piksel)', 'Arka plan'], ['3000', 'Normal'],
                      ['1920|3000|4000|6000', 'Normal|Şeffaf'], 'Ebru Atölye · Bu görünümü kaydet')
      return unless c
      ad = File.basename(model.path.to_s, '.skp')
      ad = 'gorunum' if ad.empty?
      zaman = Time.now.strftime('%Y%m%d-%H%M')
      yol = UI.savepanel('Görünümü kaydet', '', "#{ad}_#{zaman}.png")
      return unless yol
      yol += '.png' unless yol =~ /\.(png|jpe?g)\z/i
      genislik = c[0].to_i
      yukseklik = (genislik * view.vpheight / view.vpwidth.to_f).round
      ok = view.write_image(filename: yol, width: genislik, height: yukseklik, antialias: true,
                            transparent: c[1] == 'Şeffaf' && yol =~ /\.png\z/i ? true : false)
      if ok
        Sketchup.status_text = "Kaydedildi: #{yol}"
        UI.messagebox("Görünüm kaydedildi:\n#{yol}")
      else
        UI.messagebox('Görsel kaydedilemedi. Başka bir klasör dene (ör. Masaüstü).')
      end
    end

    def self.kamera(tur, hedef, uzak, eski)
      yukari = Z_AXIS
      yon = case tur
            when :perspektif
              return eski if eski.perspective?
              Geom::Vector3d.new(-1, -1.3, 0.8)
            when :akso then Geom::Vector3d.new(-1, -1, 0.85)
            when :plan
              yukari = Y_AXIS
              Geom::Vector3d.new(0, 0, 1)
            when :on then Geom::Vector3d.new(0, -1, 0)
            when :arka then Geom::Vector3d.new(0, 1, 0)
            when :sol then Geom::Vector3d.new(-1, 0, 0)
            else Geom::Vector3d.new(1, 0, 0)
            end
      yon.normalize!
      goz = Geom::Point3d.new(hedef.x + yon.x * uzak, hedef.y + yon.y * uzak, hedef.z + yon.z * uzak)
      perspektif = tur == :perspektif
      Sketchup::Camera.new(goz, hedef, yukari, perspektif, 35)
    end

    # ------------------------------------------------------------ görsel olarak kaydet
    def self.disa_aktar
      model = Sketchup.active_model
      view = model.active_view
      sayfalar = model.pages.to_a
      if sayfalar.empty?
        UI.messagebox('Modelde hiç sahne yok. Önce "Jüri sahnelerini kur" komutunu çalıştır ya da kendi sahnelerini ekle.')
        return
      end
      c = UI.inputbox(['Görsel genişliği (piksel)', 'Hangi sahneler', 'Arka plan'],
                      ['3000', 'Tüm sahneler', 'Normal'],
                      ['1920|3000|4000|6000', 'Tüm sahneler|Yalnız Jüri sahneleri', 'Normal|Şeffaf'],
                      'Ebru Atölye · Sahneleri görsel olarak kaydet')
      return unless c
      sayfalar = sayfalar.select { |p| p.name.start_with?(ONEK) } if c[1] != 'Tüm sahneler'
      return UI.messagebox('Seçilen türde sahne yok.') if sayfalar.empty?
      klasor = UI.select_directory(title: 'Görsellerin kaydedileceği klasörü seç')
      return unless klasor

      genislik = c[0].to_i
      yukseklik = (genislik * view.vpheight / view.vpwidth.to_f).round
      @is = {
        kuyruk: sayfalar.each_with_index.to_a, klasor: klasor, w: genislik, h: yukseklik,
        seffaf: c[2] == 'Şeffaf', sureler: sayfalar.map { |p| [p, p.transition_time] },
        eski: model.pages.selected_page, kaydedilen: 0
      }
      sayfalar.each { |p| p.transition_time = 0 }
      Sketchup.status_text = 'Görseller kaydediliyor…'
      sonraki
    end

    def self.dosya_adi(i, ad)
      temiz = ad.sub(ONEK, '').tr('çğıöşüÇĞİÖŞÜ', 'cgiosuCGIOSU').gsub(/[^0-9A-Za-z _-]/, '_').strip
      format('%02d_%s.png', i + 1, temiz.empty? ? 'sahne' : temiz)
    end

    # Sahne geçişlerinin oturması için her görseli kısa bir aradan sonra kaydeder
    def self.sonraki
      model = Sketchup.active_model
      view = model.active_view
      is = @is
      if is[:kuyruk].empty?
        is[:sureler].each { |p, t| p.transition_time = t if p.valid? }
        model.pages.selected_page = is[:eski] if is[:eski] && is[:eski].valid?
        Sketchup.status_text = ''
        if UI.messagebox("#{is[:kaydedilen]} görsel kaydedildi:\n#{is[:klasor]}\n\nKlasör açılsın mı?", MB_YESNO) == IDYES
          UI.openURL('file:///' + is[:klasor].tr('\\', '/'))
        end
        return
      end
      sayfa, i = is[:kuyruk].shift
      model.pages.selected_page = sayfa
      EbruAtolye.sonra(0.7) do
        begin
          yol = File.join(is[:klasor], dosya_adi(i, sayfa.name))
          ok = view.write_image(filename: yol, width: is[:w], height: is[:h], antialias: true, transparent: is[:seffaf])
          is[:kaydedilen] += 1 if ok
          Sketchup.status_text = "Kaydedildi: #{File.basename(yol)}"
        rescue Exception => e
          puts "[Ebru Atölye] #{e.message}"
        end
        sonraki
      end
    end
  end
end
