# encoding: UTF-8
# Model Üretici: yapıyı anlat, yapay zekâ tarifini yazsın; web aracı tariften modeli kurar,
# burası da kurulan modeli açık çizime ekler.
module EbruAtolye
  module ModelUretici
    BEKLEME_SN = 20 # pencere bu sürede açılmazsa tarayıcıda açmayı öner
    IZINLI = ['https://claude.ai/'].freeze # pencereden açılmasına izin verilen adresler

    def self.ac
      unless defined?(UI::HtmlDialog)
        UI.openURL(EbruAtolye::SITE + '#/model')
        return
      end
      if @pencere && @pencere.visible?
        @pencere.bring_to_front
        return
      end
      @hazir = false
      @pencere = UI::HtmlDialog.new(
        dialog_title: 'Ebru Atölye · Model Üretici',
        preferences_key: 'EbruAtolyeModel',
        width: 1280, height: 860, min_width: 900, min_height: 600,
        style: UI::HtmlDialog::STYLE_DIALOG, scrollable: true, resizable: true
      )
      @pencere.add_action_callback('ebruHazir') { |_ctx| @hazir = true }
      @pencere.add_action_callback('ebruModelEkle') { |_ctx, ad, dae| ekle(ad.to_s, dae.to_s) }
      @pencere.add_action_callback('ebruKaydet') { |_ctx, ad, b64| Lazer.kaydet(ad.to_s, b64.to_s) }
      @pencere.add_action_callback('ebruAc') { |_ctx, adres| baglanti_ac(adres.to_s) }
      @pencere.set_url(EbruAtolye::SITE + '#/model')
      @pencere.show
      bu_pencere = @pencere
      EbruAtolye.sonra(BEKLEME_SN) { acilmadiysa(bu_pencere) }
    end

    # Pencere sayfayı yükleyemediyse (internet yok / güvenlik duvarı) tarayıcıya yönlendir
    def self.acilmadiysa(pencere)
      return if @hazir || !pencere.equal?(@pencere) || !pencere.visible?
      pencere.close
      @pencere = nil
      mesaj = "Model Üretici penceresi açılamadı.\n\n" \
              "Büyük ihtimalle SketchUp'ın internete çıkışı engelli (güvenlik duvarı) ya da bağlantı yok.\n\n" \
              "Aracı tarayıcıda açayım mı? Orada modeli DAE olarak indirip File › Import ile ekleyebilirsin; sonuç aynı."
      UI.openURL(EbruAtolye::SITE + '#/model') if UI.messagebox(mesaj, MB_YESNO) == IDYES
    end

    def self.baglanti_ac(adres)
      UI.openURL(adres) if IZINLI.any? { |on| adres.start_with?(on) }
    end

    def self.guvenli_ad(ad)
      s = ad.to_s.gsub(/[^A-Za-z0-9_\-]/, '_').gsub(/_+/, '_').sub(/\A_/, '').sub(/_\z/, '')
      s.empty? ? 'model' : s[0, 60]
    end

    # Pencereden gelen modeli (COLLADA metni) geçici dosyaya yazıp çizime aktar
    def self.ekle(ad, dae)
      EbruAtolye.sonra do
        begin
          raise 'Model verisi boş geldi. Pencerede modeli yeniden kurup tekrar dene.' if dae.strip.empty?
          klasor = File.join(Sketchup.temp_dir, 'ebru_atolye')
          Dir.mkdir(klasor) unless File.directory?(klasor)
          yol = File.join(klasor, guvenli_ad(ad) + '.dae')
          File.open(yol, 'w:UTF-8') { |f| f.write(dae) }
          model = Sketchup.active_model
          tamam = begin
            model.import(yol, { merge_coplanar_faces: true, show_summary: false })
          rescue ArgumentError, TypeError
            model.import(yol, false) # eski sürümler: seçenek tablosu yok
          end
          if tamam
            Sketchup.status_text = 'Model eklendi. İmlece takılı geldiyse yerleştirmek için çizimde bir noktaya tıkla.'
          else
            UI.messagebox("Model eklenemedi.\n\nPencerede \"DAE indir\" ile dosyayı kaydedip File › Import ile eklemeyi dene.")
          end
        rescue Exception => e
          EbruAtolye.hata(e)
        end
      end
    end
  end
end
