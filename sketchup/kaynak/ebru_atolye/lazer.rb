# encoding: UTF-8
# Seçili grupları / bileşenleri Lazer Kesim Hazırlayıcı'nın okuduğu OBJ dosyasına (mm) yazar
module EbruAtolye
  module Lazer
    def self.disa_aktar
      model = Sketchup.active_model
      secim = model.selection.to_a
      kaynak = secim.empty? ? model.active_entities.to_a : secim
      tr0 = model.edit_transform || Geom::Transformation.new
      nesneler = []
      topla(kaynak, tr0, nesneler, nil)
      nesneler.reject! { |n| n[:ucgen].empty? }
      if nesneler.empty?
        UI.messagebox('Dışa aktarılacak yüzey bulunamadı. Lazerde kesilecek parçaları (grup ya da bileşen) seç.')
        return
      end

      ad = File.basename(model.path.to_s, '.skp')
      ad = 'model' if ad.empty?
      yol = UI.savepanel('Lazer için OBJ kaydet', '', "#{ad}_lazer.obj")
      return unless yol
      yol += '.obj' unless yol =~ /\.obj\z/i

      yaz(yol, nesneler)
      mesaj = "#{nesneler.size} parça kaydedildi:\n#{yol}\n\n" \
              "Şimdi Lazer Kesim Hazırlayıcı açılsın mı? Açılınca bu dosyayı pencereye sürüklemen yeterli " \
              '(birim otomatik mm olarak tanınır).'
      UI.openURL(EbruAtolye::SITE + '#/lazer') if UI.messagebox(mesaj, MB_YESNO) == IDYES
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

    def self.yaz(yol, nesneler)
      sayac = 0
      File.open(yol, 'w:UTF-8') do |f|
        f.puts '# Ebru Atolye SketchUp eklentisi'
        f.puts '# birim: mm'
        nesneler.each do |n|
          f.puts "g #{n[:etiket]}"
          f.puts "o #{n[:ad]}"
          n[:ucgen].each do |tri|
            tri.each { |p| f.puts format('v %.4f %.4f %.4f', p.x.to_mm, p.y.to_mm, p.z.to_mm) }
            f.puts "f #{sayac + 1} #{sayac + 2} #{sayac + 3}"
            sayac += 3
          end
        end
      end
    end
  end
end
