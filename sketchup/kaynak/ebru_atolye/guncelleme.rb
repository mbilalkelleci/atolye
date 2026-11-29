# encoding: UTF-8
# Kendiliğinden güncelleme: sitedeki sürümü kontrol eder, yenisi varsa indirip kurar
module EbruAtolye
  module Guncelleme
    SURUM_URL = (EbruAtolye::SITE + 'sketchup/surum.json').freeze
    PAKET_URL = (EbruAtolye::SITE + 'sketchup/ebru_atolye.rbz').freeze
    GUN = 60 * 60 # sessiz denetim en fazla saatte bir (her SketchUp açılışında yakalanır)

    def self.yeni_mi?(uzak, yerel)
      (uzak.to_s.split('.').map(&:to_i) <=> yerel.to_s.split('.').map(&:to_i)) == 1
    end

    # sessiz: açılışta otomatik denetim (günde en fazla bir kez, sorun olursa ses çıkarmaz)
    def self.kontrol(sessiz)
      unless defined?(Sketchup::Http)
        UI.messagebox('Otomatik güncelleme SketchUp 2017 ve sonrasında çalışır.') unless sessiz
        return
      end
      if sessiz
        son = Sketchup.read_default('EbruAtolye', 'son_kontrol', 0).to_i
        return if Time.now.to_i - son < GUN
        Sketchup.write_default('EbruAtolye', 'son_kontrol', Time.now.to_i)
      end
      @istek = Sketchup::Http::Request.new("#{SURUM_URL}?t=#{Time.now.to_i}", Sketchup::Http::GET)
      @istek.start do |_req, res|
        EbruAtolye.sonra do
          begin
            raise "sunucu yanıtı #{res.status_code}" unless res.status_code == 200
            veri = JSON.parse(res.body)
            if yeni_mi?(veri['version'], VERSION)
              sor(veri)
            elsif !sessiz
              UI.messagebox("Ebru Atölye güncel (sürüm #{VERSION}).")
            end
          rescue Exception => e
            puts "[Ebru Atölye] güncelleme denetimi: #{e.message}"
            UI.messagebox("Güncelleme denetlenemedi (internet bağlantısını kontrol et).\n\n#{e.message}") unless sessiz
          end
        end
      end
    end

    def self.sor(veri)
      notlar = veri['notlar'].to_s.strip
      mesaj = "Ebru Atölye'nin yeni sürümü hazır: #{veri['version']} (şu an #{VERSION})"
      mesaj += "\n\nYenilikler:\n#{notlar}" unless notlar.empty?
      mesaj += "\n\nŞimdi kurulsun mu? (Birkaç saniye sürer.)"
      return unless UI.messagebox(mesaj, MB_YESNO) == IDYES
      Sketchup.status_text = 'Ebru Atölye güncelleniyor…'
      @indir = Sketchup::Http::Request.new("#{PAKET_URL}?t=#{Time.now.to_i}", Sketchup::Http::GET)
      @indir.start do |_req, res|
        EbruAtolye.sonra do
          begin
            raise "indirme başarısız (#{res.status_code})" unless res.status_code == 200
            yol = File.join(Sketchup.temp_dir, 'ebru_atolye_guncelleme.rbz')
            File.open(yol, 'wb') { |f| f.write(res.body) }
            Sketchup.install_from_archive(yol, false)
            Sketchup.status_text = ''
            UI.messagebox("Ebru Atölye #{veri['version']} kuruldu.\n\nAraç çubuğu ve menüdeki yenilikler için SketchUp'ı kapatıp açman yeterli.")
          rescue Exception => e
            EbruAtolye.hata(e)
          end
        end
      end
    end
  end
end
