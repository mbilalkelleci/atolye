# encoding: UTF-8
# Plan çizgilerinden duvar örme ve duvara pencere / kapı boşluğu açma
module EbruAtolye
  module Duvar
    @ayar = { kalinlik: '20', yukseklik: '300', hiza: 'Çizgi duvarın ortasında', sil: 'Hayır' }
    @bosluk = {
      pencere: { genislik: '120', yukseklik: '150', denizlik: '90' },
      kapi: { genislik: '90', yukseklik: '210', denizlik: '0' }
    }

    HIZA = ['Çizgi duvarın ortasında', 'Çizgi dış yüzde (duvar içe doğru)', 'Çizgi iç yüzde (duvar dışa doğru)'].freeze

    # ------------------------------------------------------------ duvar örme
    def self.calistir
      model = Sketchup.active_model
      secim = model.selection.to_a
      kenarlar = secim.grep(Sketchup::Edge)
      secim.grep(Sketchup::Face).each { |f| kenarlar.concat(f.outer_loop.edges) }
      kenarlar.uniq!
      if kenarlar.empty?
        UI.messagebox("Önce plandaki duvar çizgilerini seç (çizgiler ya da bir oda yüzeyi).\n\nİpucu: Tüm planı seçmek için çizgilerin üzerinden pencereyle sürükleyebilirsin.\n\n" \
                      'Adım adım anlatım: Extensions › Ebru Atölye › Nasıl kullanılır?')
        return
      end
      a = @ayar
      c = UI.inputbox(['Duvar kalınlığı (cm)', 'Duvar yüksekliği (cm)', 'Çizgi nerede?', 'Plan çizgilerini sonra sil'],
                      [a[:kalinlik], a[:yukseklik], a[:hiza], a[:sil]],
                      ['', '', HIZA.join('|'), 'Evet|Hayır'], 'Ebru Atölye · Çizgilerden duvar ör')
      return unless c
      a[:kalinlik], a[:yukseklik], a[:hiza], a[:sil] = c
      t = EbruAtolye.sayi(c[0], 20).cm
      h = EbruAtolye.sayi(c[1], 300).cm
      if t <= 0 || h <= 0
        UI.messagebox('Kalınlık ve yükseklik sıfırdan büyük olmalı.')
        return
      end

      zincirler = zincirle(kenarlar)
      tum = zincirler.map { |z| z[:pts] }.flatten
      merkez = Geom::Point3d.new(tum.map(&:x).inject(:+) / tum.size, tum.map(&:y).inject(:+) / tum.size, 0)

      # "iç" tarafı her zaman sol olacak şekilde zincirleri yönlendir
      ic, dis = case HIZA.index(c[2])
                when 1 then [t, 0.0]
                when 2 then [0.0, -t]
                else [t / 2.0, -t / 2.0]
                end
      adet = 0
      EbruAtolye.islem('Ebru: Duvar ör') do
        etiket = model.layers['Duvarlar'] || model.layers.add('Duvarlar')
        ents = model.active_entities
        sayac = ents.grep(Sketchup::Group).count { |g| g.name.to_s.start_with?('Duvar ') }
        zincirler.each do |z|
          pts = sadelestir(z[:pts], z[:closed])
          next if pts.size < 2
          pts = yonlendir(pts, z[:closed], merkez)
          g = duvar_grubu(ents, pts, z[:closed], ic, dis, h)
          next unless g
          sayac += 1
          adet += 1
          g.name = "Duvar #{sayac}"
          g.layer = etiket
        end
        if c[3] == 'Evet'
          sil = kenarlar.select { |e| e.valid? }
          ents.erase_entities(sil) unless sil.empty?
        end
      end
      Sketchup.status_text = "#{adet} duvar oluşturuldu."
      if adet.zero?
        UI.messagebox("Duvar oluşturulamadı. Çizgilerin yatay (zemin) düzlemde olduğundan emin ol.\n\n" \
                      'Adım adım anlatım: Extensions › Ebru Atölye › Nasıl kullanılır?')
      end
    end

    # Seçili kenarları uçlardan / birleşim noktalarından bölünmüş zincirlere ayırır
    def self.zincirle(kenarlar)
      kume = {}
      kenarlar.each { |e| kume[e] = true }
      derece = Hash.new(0)
      kenarlar.each { |e| derece[e.start] += 1; derece[e.end] += 1 }
      kullanildi = {}
      yuru = lambda do |v0, e0|
        noktalar = [v0]
        e = e0
        v = v0
        loop do
          kullanildi[e] = true
          v = e.other_vertex(v)
          noktalar << v
          break if derece[v] != 2 || v == v0
          sonraki = v.edges.find { |x| kume[x] && !kullanildi[x] }
          break unless sonraki
          e = sonraki
        end
        noktalar
      end
      zincirler = []
      baslar = kenarlar.map { |e| [e.start, e.end] }.flatten.uniq.select { |v| derece[v] != 2 }
      baslar.each do |v|
        v.edges.each { |e| zincirler << yuru.call(v, e) if kume[e] && !kullanildi[e] }
      end
      kenarlar.each { |e| zincirler << yuru.call(e.start, e) unless kullanildi[e] }
      zincirler.map do |vs|
        kapali = vs.size > 3 && vs.first == vs.last
        vs.pop if kapali
        { pts: vs.map(&:position), closed: kapali }
      end
    end

    # Aynı doğrultudaki ara noktaları ve çakışan noktaları at
    def self.sadelestir(pts, kapali)
      p = []
      pts.each { |q| p << q if p.empty? || p.last.distance(q) > 0.01 }
      p.pop if kapali && p.size > 2 && p.first.distance(p.last) <= 0.01
      degisti = true
      while degisti && p.size > (kapali ? 3 : 2)
        degisti = false
        n = p.size
        (kapali ? 0...n : 1...(n - 1)).each do |i|
          a = p[(i - 1) % n]
          b = p[i]
          cc = p[(i + 1) % n]
          v1 = Geom::Vector3d.new(b.x - a.x, b.y - a.y, 0)
          v2 = Geom::Vector3d.new(cc.x - b.x, cc.y - b.y, 0)
          next if v1.length < 1e-6 || v2.length < 1e-6
          if v1.parallel?(v2) && v1.samedirection?(v2)
            p.delete_at(i)
            degisti = true
            break
          end
        end
      end
      p
    end

    # Zincir yönünü, "iç" (yapı merkezi) sol tarafta kalacak şekilde ayarla
    def self.yonlendir(pts, kapali, merkez)
      if kapali
        alan = 0.0
        pts.each_with_index { |a, i| b = pts[(i + 1) % pts.size]; alan += a.x * b.y - b.x * a.y }
        return alan < 0 ? pts.reverse : pts
      end
      s = 0.0
      (0...(pts.size - 1)).each do |i|
        a = pts[i]
        b = pts[i + 1]
        s += (b.x - a.x) * (merkez.y - a.y) - (b.y - a.y) * (merkez.x - a.x)
      end
      s < 0 ? pts.reverse : pts
    end

    # Noktayı v yönünde s kadar taşı (s negatif olabilir)
    def self.tasi(p, v, s)
      Geom::Point3d.new(p.x + v.x * s, p.y + v.y * s, p.z + v.z * s)
    end

    # Çoklu çizgiyi d kadar sola kaydırır (negatif: sağa); köşeleri gönye ile birleştirir
    def self.kaydir(pts, kapali, d)
      return pts.map { |q| q.clone } if d.abs < 1e-9
      n = pts.size
      parca = (kapali ? n : n - 1).times.map do |i|
        a = pts[i]
        b = pts[(i + 1) % n]
        yon = Geom::Vector3d.new(b.x - a.x, b.y - a.y, 0)
        yon.normalize!
        [yon, Geom::Vector3d.new(-yon.y, yon.x, 0)]
      end
      sonuc = []
      n.times do |i|
        if !kapali && i.zero?
          sonuc << tasi(pts[0], parca[0][1], d)
        elsif !kapali && i == n - 1
          sonuc << tasi(pts[i], parca[-1][1], d)
        else
          s1 = parca[(i - 1) % parca.size]
          s2 = parca[i % parca.size]
          p1 = tasi(pts[i], s1[1], d)
          p2 = tasi(pts[i], s2[1], d)
          if s1[0].parallel?(s2[0])
            sonuc << p1
          else
            ip = Geom.intersect_line_line([p1, s1[0]], [p2, s2[0]])
            ip = p1 if ip.nil? || ip.distance(pts[i]) > d.abs * 6
            sonuc << ip
          end
        end
      end
      sonuc
    end

    def self.duvar_grubu(ents, pts, kapali, ic, dis, h)
      g = ents.add_group
      ge = g.entities
      if kapali
        dis_halka = kaydir(pts, true, dis)
        ic_halka = kaydir(pts, true, ic)
        yuz = ge.add_face(dis_halka)
        delik = ge.add_face(ic_halka)
        delik.erase! if delik && delik.valid? && delik != yuz
      else
        a = kaydir(pts, false, ic)
        b = kaydir(pts, false, dis)
        ge.add_face(a + b.reverse)
      end
      yuz = ge.grep(Sketchup::Face).max_by(&:area)
      unless yuz
        g.erase!
        return nil
      end
      yuz.reverse! if yuz.normal.z < 0
      yuz.pushpull(h)
      g
    rescue ArgumentError
      g.erase! if g && g.valid?
      nil
    end

    # ------------------------------------------------------------ boşluk aracı
    def self.bosluk_araci(tur)
      b = @bosluk[tur]
      baslik = tur == :kapi ? 'Kapı boşluğu' : 'Pencere boşluğu'
      c = UI.inputbox(['Genişlik (cm)', 'Yükseklik (cm)', tur == :kapi ? 'Yerden yükseklik (cm)' : 'Denizlik / parapet yüksekliği (cm)'],
                      [b[:genislik], b[:yukseklik], b[:denizlik]], "Ebru Atölye · #{baslik}")
      return unless c
      b[:genislik], b[:yukseklik], b[:denizlik] = c
      Sketchup.active_model.select_tool(BoslukAraci.new(
        EbruAtolye.sayi(c[0], 100).cm, EbruAtolye.sayi(c[1], 150).cm, EbruAtolye.sayi(c[2], 0).cm, baslik
      ))
    end

    class BoslukAraci
      ICERDE = [Sketchup::Face::PointInside, Sketchup::Face::PointOnEdge, Sketchup::Face::PointOnVertex].freeze

      def initialize(genislik, yukseklik, denizlik, baslik)
        @g = genislik
        @y = yukseklik
        @d = denizlik
        @baslik = baslik
        @hedef = nil
      end

      def activate
        durum
      end

      def deactivate(view)
        view.invalidate
      end

      def durum
        Sketchup.status_text = "#{@baslik}: duvarın yüzüne tıkla (boşluğun ortası tıkladığın yere gelir). Çıkmak için Esc."
      end

      def onMouseMove(_flags, x, y, view)
        @hedef = hesapla(view, x, y)
        view.invalidate
      end

      def onLButtonDown(_flags, x, y, view)
        h = hesapla(view, x, y)
        if h.nil?
          UI.beep
        elsif !h[:ok]
          UI.messagebox(h[:mesaj])
        else
          begin
            uygula(h)
          rescue Exception => e
            EbruAtolye.hata(e)
          end
        end
        @hedef = nil
        view.invalidate
        durum
      end

      def onCancel(_reason, _view)
        Sketchup.active_model.select_tool(nil)
      end

      def draw(view)
        return unless @hedef && @hedef[:dunya]
        view.line_width = 3
        view.drawing_color = @hedef[:ok] ? Sketchup::Color.new(30, 144, 255) : Sketchup::Color.new(220, 40, 40)
        view.draw(GL_LINE_LOOP, @hedef[:dunya])
      end

      def getExtents
        bb = Sketchup.active_model.bounds
        @hedef[:dunya].each { |p| bb.add(p) } if @hedef && @hedef[:dunya]
        bb
      end

      def hesapla(view, x, y)
        ph = view.pick_helper
        ph.do_pick(x, y)
        idx = (0...ph.count).find { |i| ph.leaf_at(i).is_a?(Sketchup::Face) }
        return nil unless idx
        yuz = ph.leaf_at(idx)
        yol = ph.path_at(idx) || []
        tr = ph.transformation_at(idx)
        ornek = yol.reverse.find { |e| e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance) }
        n = yuz.normal
        return nil if n.z.abs > 0.1 # yalnızca dik (duvar) yüzleri

        isin = view.pickray(x, y)
        ters = tr.inverse
        o = isin[0].transform(ters)
        v = isin[1].transform(ters)
        nokta = Geom.intersect_line_plane([o, v], yuz.plane)
        return nil unless nokta

        u = Z_AXIS * n
        u.normalize!
        bb = yuz.bounds
        z0 = bb.min.z + @d
        z1 = z0 + @y
        kose = lambda do |s, z|
          q = Geom::Point3d.new(nokta.x, nokta.y, z)
          Duvar.tasi(q, u, s)
        end
        on = [kose.call(-@g / 2.0, z0), kose.call(@g / 2.0, z0), kose.call(@g / 2.0, z1), kose.call(-@g / 2.0, z1)]
        dunya = on.map { |q| q.transform(tr) }
        sonuc = { yuz: yuz, ornek: ornek, on: on, n: n, dunya: dunya, ok: false, kapi: @d < 0.01, zmin: bb.min.z }

        unless ornek
          sonuc[:mesaj] = 'Boşluk açmak için duvarın bir grup olması gerekiyor. "Çizgilerden duvar ör" ile oluşturduğun duvarlar zaten grup.'
          return sonuc
        end
        unless on.all? { |q| ICERDE.include?(yuz.classify_point(q)) }
          sonuc[:mesaj] = 'Boşluk duvar yüzeyinin dışına taşıyor. Ölçüleri küçült ya da duvarın ortasına daha yakın tıkla.'
          return sonuc
        end
        kal = kalinlik(yuz, nokta)
        unless kal
          sonuc[:mesaj] = 'Duvarın karşı yüzü bulunamadı (duvar kalınlıklı olmalı).'
          return sonuc
        end
        sonuc[:arka] = on.map { |q| q.offset(n.reverse, kal) }
        sonuc[:ok] = true
        sonuc
      end

      def kalinlik(yuz, nokta)
        n = yuz.normal
        en_iyi = nil
        yuz.parent.entities.grep(Sketchup::Face).each do |f|
          next if f == yuz
          next unless f.normal.parallel?(n) && !f.normal.samedirection?(n)
          d = nokta.distance_to_plane(f.plane)
          next if d < 0.01
          karsi = nokta.offset(n.reverse, d)
          next unless ICERDE.include?(f.classify_point(karsi))
          en_iyi = d if en_iyi.nil? || d < en_iyi
        end
        en_iyi
      end

      def uygula(h)
        model = Sketchup.active_model
        ornek = h[:ornek]
        if ornek.is_a?(Sketchup::Group) && ornek.definition.instances.size > 1
          EbruAtolye.islem('Ebru: Duvarı ayır') { ornek.make_unique }
          UI.messagebox('Bu duvar kopyalanmış bir gruptu; diğer kopyalar etkilenmesin diye ayırdım. Lütfen aynı yere tekrar tıkla.')
          return
        end
        EbruAtolye.islem("Ebru: #{@baslik} aç") do
          ents = h[:yuz].parent.entities
          on = h[:on]
          arka = h[:arka]
          [on, arka].each do |dortgen|
            f = ents.add_face(dortgen)
            f.erase! if f && f.valid?
          end
          4.times do |i|
            a = on[i]
            b = on[(i + 1) % 4]
            cc = arka[(i + 1) % 4]
            d = arka[i]
            f = ents.add_face(a, b, cc, d)
            # kapıda alt pervaz yok: zemin yüzünden o parçayı da çıkar
            f.erase! if i.zero? && h[:kapi] && f && f.valid?
          end
          EbruAtolye::Temizlik.yuzleri_duzelt(ents)
        end
        model.active_view.invalidate
      end
    end
  end
end
