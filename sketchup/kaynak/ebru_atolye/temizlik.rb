# encoding: UTF-8
# Model temizliği: ters yüzler, aynı düzlemdeki gereksiz çizgiler, başıboş çizgiler, kullanılmayanlar, gruplama
module EbruAtolye
  module Temizlik
    EVET_HAYIR = 'Evet|Hayır'.freeze

    def self.calistir
      model = Sketchup.active_model
      secim_var = !model.selection.empty?
      sorular = ['Nerede?',
                 'Ters dönmüş (mavi/gri) yüzleri düzelt',
                 'Aynı düzlemdeki gereksiz çizgileri sil',
                 'Hiçbir yüze bağlı olmayan tek başına çizgileri sil',
                 'Kullanılmayan bileşen / malzeme / etiketleri sil',
                 'Gruplanmamış geometriyi parça parça grupla']
      varsayilan = [secim_var ? 'Yalnız seçili olanlar' : 'Tüm model', 'Evet', 'Evet', 'Hayır', 'Evet', 'Hayır']
      liste = ['Tüm model|Yalnız seçili olanlar', EVET_HAYIR, EVET_HAYIR, EVET_HAYIR, EVET_HAYIR, EVET_HAYIR]
      c = UI.inputbox(sorular, varsayilan, liste, 'Ebru Atölye · Modeli temizle')
      return unless c
      sadece_secim = c[0] != 'Tüm model'
      if sadece_secim && !secim_var
        UI.messagebox('Seçili bir şey yok. Önce temizlenecek kısmı seç ya da "Tüm model"i seç.')
        return
      end
      evet = ->(i) { c[i] == 'Evet' }

      rapor = Hash.new(0)
      EbruAtolye.islem('Ebru: Modeli temizle') do
        baglamlar(model, sadece_secim).each do |ents, sinir|
          rapor[:ters] += yuzleri_duzelt(ents, sinir) if evet.call(1)
          rapor[:duzlem] += duzlemsel_cizgileri_sil(ents, sinir) if evet.call(2)
          rapor[:bosta] += bosta_cizgileri_sil(ents, sinir) if evet.call(3)
        end
        rapor[:grup] = gevsekleri_grupla(model, sadece_secim) if evet.call(5)
        if evet.call(4)
          d0 = model.definitions.size
          m0 = model.materials.size
          model.definitions.purge_unused
          model.materials.purge_unused
          rapor[:etiket] = model.layers.purge_unused.to_i
          model.styles.purge_unused
          rapor[:bilesen] = d0 - model.definitions.size
          rapor[:malzeme] = m0 - model.materials.size
        end
      end

      satirlar = []
      satirlar << "#{rapor[:ters]} ters yüz düzeltildi" if evet.call(1)
      satirlar << "#{rapor[:duzlem]} gereksiz çizgi silindi" if evet.call(2)
      satirlar << "#{rapor[:bosta]} başıboş çizgi silindi" if evet.call(3)
      satirlar << "#{rapor[:grup]} yeni grup oluşturuldu" if evet.call(5)
      if evet.call(4)
        satirlar << "#{rapor[:bilesen]} kullanılmayan bileşen, #{rapor[:malzeme]} malzeme, #{rapor[:etiket]} etiket silindi"
      end
      UI.messagebox("Temizlik bitti:\n\n• " + satirlar.join("\n• ") + "\n\nBeğenmezsen Ctrl+Z ile tek seferde geri alabilirsin.")
    end

    # [entities, sınırlayıcı küme veya nil] çiftleri
    def self.baglamlar(model, sadece_secim)
      sonuc = []
      gorulen = {}
      ekle_tanim = lambda do |tanim|
        next if gorulen[tanim] || tanim.image?
        gorulen[tanim] = true
        sonuc << [tanim.entities, nil]
        tanim.entities.each { |e| ekle_tanim.call(e.definition) if ornek?(e) }
      end
      if sadece_secim
        secim = model.selection.to_a
        gevsek = secim.select { |e| e.is_a?(Sketchup::Face) || e.is_a?(Sketchup::Edge) }
        unless gevsek.empty?
          kume = {}
          gevsek.each { |e| kume[e] = true }
          sonuc << [model.active_entities, kume]
        end
        secim.each { |e| ekle_tanim.call(e.definition) if ornek?(e) }
      else
        sonuc << [model.entities, nil]
        model.definitions.each { |d| ekle_tanim.call(d) unless d.group? && d.instances.empty? }
      end
      sonuc
    end

    def self.ornek?(e)
      e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
    end

    # Yüzü çevirirken boyasını da taşı: görünüş değişmesin
    def self.cevir(f)
      on = f.material
      arka = f.back_material
      f.reverse!
      f.material = arka
      f.back_material = on
    end

    # Bağlı yüzleri tutarlı yöne çevirir, sonra hepsini dışa baktırır. Çevrilen yüz sayısını döner.
    def self.yuzleri_duzelt(ents, sinir = nil)
      yuzler = ents.grep(Sketchup::Face)
      yuzler = yuzler.select { |f| sinir[f] } if sinir
      ilk_normal = {}
      yuzler.each { |f| ilk_normal[f] = f.normal }
      gorulen = {}
      yuzler.each do |bas|
        next if gorulen[bas]
        grup = []
        kuyruk = [bas]
        gorulen[bas] = true
        until kuyruk.empty?
          f = kuyruk.shift
          grup << f
          f.edges.each do |e|
            fs = e.faces
            next unless fs.size == 2
            g = fs[0] == f ? fs[1] : fs[0]
            next if gorulen[g]
            # tutarlı komşu yüzler ortak kenarı ters yönlerde dolaşır
            cevir(g) if e.reversed_in?(f) == e.reversed_in?(g)
            gorulen[g] = true
            kuyruk << g
          end
        end
        # dışa bakıyor mu? (yüz merkezinden grup merkezine göre alan ağırlıklı ölçü)
        bb = Geom::BoundingBox.new
        grup.each { |f| bb.add(f.bounds) }
        merkez = bb.center
        olcu = 0.0
        alan = 0.0
        nz = 0.0
        grup.each do |f|
          olcu += f.area * f.normal.dot(f.bounds.center - merkez)
          alan += f.area
          nz += f.area * f.normal.z
        end
        esik = 1e-6 * alan * [bb.diagonal, 1.0].max
        # kapalı/kıvrımlı parçalar: dışa baksın. Düz parçalar (zemin, döşeme): yukarı baksın.
        if olcu < -esik || (olcu.abs <= esik && alan > 0 && nz / alan < -0.5)
          grup.each { |f| cevir(f) }
        end
      end
      ilk_normal.count { |f, n| f.valid? && f.normal.dot(n) < 0 }
    end

    # İki yanındaki yüzler aynı düzlemde ve aynı boyadaysa aradaki çizgi gereksizdir
    def self.duzlemsel_cizgileri_sil(ents, sinir = nil)
      kenarlar = ents.grep(Sketchup::Edge)
      kenarlar = kenarlar.select { |e| sinir[e] } if sinir
      sil = kenarlar.select do |e|
        fs = e.faces
        next false unless fs.size == 2
        next false if e.curve # yay / daire parçalarını koru
        a, b = fs
        next false unless a.material == b.material && a.back_material == b.back_material
        next false unless a.normal.samedirection?(b.normal)
        b.vertices.all? { |v| v.position.distance_to_plane(a.plane) < 0.001 }
      end
      ents.erase_entities(sil) unless sil.empty?
      sil.size
    end

    def self.bosta_cizgileri_sil(ents, sinir = nil)
      kenarlar = ents.grep(Sketchup::Edge)
      kenarlar = kenarlar.select { |e| sinir[e] } if sinir
      sil = kenarlar.select { |e| e.faces.empty? }
      ents.erase_entities(sil) unless sil.empty?
      sil.size
    end

    # Etkin bağlamdaki gevşek yüz ve çizgileri, birbirine bağlı parçalar halinde gruplar
    def self.gevsekleri_grupla(model, sadece_secim)
      ents = model.active_entities
      adaylar = (sadece_secim ? model.selection.to_a : ents.to_a)
                .select { |e| e.is_a?(Sketchup::Face) || e.is_a?(Sketchup::Edge) }
      gorulen = {}
      parcalar = []
      adaylar.each do |e|
        next if gorulen[e] || !e.valid?
        parca = e.all_connected.select { |x| x.is_a?(Sketchup::Face) || x.is_a?(Sketchup::Edge) }
        parca.each { |x| gorulen[x] = true }
        parcalar << parca if parca.any? { |x| x.is_a?(Sketchup::Face) }
      end
      parcalar.each_with_index do |p, i|
        g = ents.add_group(p)
        g.name = "Parça #{i + 1}" if g
      end
      parcalar.size
    end
  end
end
