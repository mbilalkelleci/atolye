# encoding: UTF-8
# Vektörel çizim kaydetme: o anki görünümü ya da sahneleri vektör olarak kaydeder.
#  - PDF: SketchUp'ın kendi 2B vektör çıktısı (SketchUp Pro). Gizli çizgi, kesit ve stil SketchUp'tan gelir.
#  - SVG + DXF: eklentinin kendi çizicisi (her sürümde). Görünen kenarları çıkarır, arkada kalanları ayıklar,
#    etkin kesit düzleminin kestiği yerleri ayrı "KESIT" katmanına kalın çizer.
module EbruAtolye
  module Vektor
    OLCEKLER = ['Ekrana göre', '1:20', '1:50', '1:100', '1:200', '1:500', '1:1000'].freeze
    BICIM_SVG = 'SVG + DXF (her sürümde)'.freeze
    BICIM_PDF = 'PDF (SketchUp Pro)'.freeze
    KAPSAM = ['Bu görünüm', 'Tüm sahneler', 'Yalnız Jüri sahneleri'].freeze
    @ayar = { kapsam: KAPSAM[0], bicim: nil, olcek: '1:100' }

    def self.pro?
      Sketchup.respond_to?(:is_pro?) && Sketchup.is_pro?
    end

    # ------------------------------------------------------------ komut
    def self.calistir
      model = Sketchup.active_model
      a = @ayar
      a[:bicim] ||= pro? ? BICIM_PDF : BICIM_SVG
      c = UI.inputbox(['Ne kaydedilsin?', 'Biçim', 'Ölçek (düz görünüş / planda)'],
                      [a[:kapsam], a[:bicim], a[:olcek]],
                      [KAPSAM.join('|'), [BICIM_PDF, BICIM_SVG].join('|'), OLCEKLER.join('|')],
                      'Ebru Atölye · Vektörel çizim kaydet')
      return unless c
      a[:kapsam], a[:bicim], a[:olcek] = c
      pdf = c[1] == BICIM_PDF
      olcek = c[2] =~ /1:(\d+)/ ? Regexp.last_match(1).to_i : nil

      if c[0] == KAPSAM[0]
        ad = File.basename(model.path.to_s, '.skp')
        ad = 'cizim' if ad.empty?
        yol = UI.savepanel('Vektörel çizimi kaydet', '', "#{ad}.#{pdf ? 'pdf' : 'svg'}")
        return unless yol
        taban = yol.sub(/\.(svg|dxf|pdf)\z/i, '')
        dosyalar = kaydet(taban, pdf, olcek)
        UI.messagebox("Kaydedildi:\n#{dosyalar.join("\n")}#{olcek_notu(olcek)}")
      else
        sayfalar = model.pages.to_a
        sayfalar = sayfalar.select { |p| p.name.start_with?(Sahneler::ONEK) } if c[0] == KAPSAM[2]
        if sayfalar.empty?
          UI.messagebox('Kaydedilecek sahne yok. Önce sahne kur ya da "Bu görünüm"ü seç.')
          return
        end
        klasor = UI.select_directory(title: 'Çizimlerin kaydedileceği klasörü seç')
        return unless klasor
        @is = { kuyruk: sayfalar.each_with_index.to_a, klasor: klasor, pdf: pdf, olcek: olcek,
                sureler: sayfalar.map { |p| [p, p.transition_time] }, eski: model.pages.selected_page, dosyalar: [], hatalar: [] }
        sayfalar.each { |p| p.transition_time = 0 }
        sonraki
      end
    rescue Exception => e
      EbruAtolye.hata(e)
    end

    def self.olcek_notu(olcek)
      kam = Sketchup.active_model.active_view.camera
      return '' unless olcek
      kam.perspective? ? "\n\nNot: Görünüm perspektif olduğu için ölçek uygulanmadı (ölçek yalnızca düz görünüş ve planda anlamlıdır)." : "\n\nÖlçek: 1:#{olcek} (milimetre)."
    end

    def self.sonraki
      model = Sketchup.active_model
      is = @is
      if is[:kuyruk].empty?
        is[:sureler].each { |p, t| p.transition_time = t if p.valid? }
        model.pages.selected_page = is[:eski] if is[:eski] && is[:eski].valid?
        Sketchup.status_text = ''
        mesaj = "#{is[:dosyalar].size} dosya kaydedildi:\n#{is[:klasor]}"
        mesaj += "\n\nSorun olan sahneler:\n#{is[:hatalar].join("\n")}" unless is[:hatalar].empty?
        UI.openURL('file:///' + is[:klasor].tr('\\', '/')) if UI.messagebox(mesaj + "\n\nKlasör açılsın mı?", MB_YESNO) == IDYES
        return
      end
      sayfa, i = is[:kuyruk].shift
      model.pages.selected_page = sayfa
      EbruAtolye.sonra(0.7) do
        begin
          taban = File.join(is[:klasor], Sahneler.dosya_adi(i, sayfa.name).sub(/\.png\z/, ''))
          is[:dosyalar].concat(kaydet(taban, is[:pdf], is[:olcek]))
        rescue Exception => e
          is[:hatalar] << "#{sayfa.name}: #{e.message}"
        end
        sonraki
      end
    end

    # taban: uzantısız dosya yolu. Döner: kaydedilen dosyalar
    def self.kaydet(taban, pdf, olcek)
      pdf ? [pdf_kaydet(taban + '.pdf', olcek)] : ciz(taban, olcek)
    end

    # ------------------------------------------------------------ PDF (SketchUp Pro)
    def self.pdf_kaydet(yol, olcek)
      model = Sketchup.active_model
      kam = model.active_view.camera
      secenek = {
        show_summary: false, output_profile_lines: true, output_section_lines: true,
        match_screen_profiles: true, match_screen_section: true, map_fonts: true
      }
      if olcek && !kam.perspective?
        secenek.merge!(full_scale: false, drawing_units: Length::Millimeter, model_units: Length::Millimeter,
                       length_in_drawing: 1.0, length_in_model: olcek.to_f)
      end
      ok = begin
        model.export(yol, secenek)
      rescue ArgumentError
        false
      end
      unless ok
        raise 'PDF kaydedilemedi. Bu biçim SketchUp Pro gerektirir; "SVG + DXF" seçeneğini kullan.'
      end
      yol
    end

    # ------------------------------------------------------------ SVG + DXF (eklentinin çizicisi)
    def self.ciz(taban, olcek)
      model = Sketchup.active_model
      view = model.active_view
      kam = view.camera
      kesit = aktif_kesit(model)
      kenarlar = []
      yuzler = []
      topla(model.entities, Geom::Transformation.new, kenarlar, yuzler)
      raise 'Görünür çizgi bulunamadı.' if kenarlar.empty?

      @geri = [model.bounds.diagonal * 2, 1000.0].max
      w = view.vpwidth
      h = view.vpheight
      gorunur = []
      toplam = kenarlar.size
      kenarlar.each_with_index do |(a, b), i|
        Sketchup.status_text = "Vektörel çizim: #{i + 1}/#{toplam} çizgi inceleniyor…" if (i % 200).zero?
        # perspektifte kameranın arkasında kalan çizgileri atla
        next if kam.perspective? && (kam.eye.vector_to(a) % kam.direction <= 0 || kam.eye.vector_to(b) % kam.direction <= 0)
        sa = view.screen_coords(a)
        sb = view.screen_coords(b)
        next if ekran_disi?(sa, sb, w, h)
        gorunur.concat(gorunur_parcalar(model, view, a, b, sa, sb, kesit))
      end
      kesitler = kesit ? kesit_cizgileri(model, view, yuzler, kesit) : []
      Sketchup.status_text = ''

      mm_px = if olcek && !kam.perspective?
                view.pixels_to_model(1, kam.target).to_mm / olcek
              else
                25.4 / 96.0
              end
      dosyalar = [taban + '.svg', taban + '.dxf']
      yaz_svg(dosyalar[0], gorunur, kesitler, mm_px)
      yaz_dxf(dosyalar[1], gorunur, kesitler, mm_px)
      dosyalar
    end

    def self.gorunur?(e)
      e.visible? && (e.layer.nil? || e.layer.visible?)
    end

    # Tüm görünür kenarları (yumuşatılmışlar hariç) ve yüzleri dünya koordinatlarında topla
    def self.topla(ents, tr, kenarlar, yuzler)
      ents.each do |e|
        next unless e.respond_to?(:visible?) && gorunur?(e)
        if e.is_a?(Sketchup::Edge)
          next if e.soft? || e.smooth?
          kenarlar << [e.start.position.transform(tr), e.end.position.transform(tr)]
        elsif e.is_a?(Sketchup::Face)
          yuzler << [e, tr]
        elsif e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
          topla(e.definition.entities, tr * e.transformation, kenarlar, yuzler)
        end
      end
    end

    def self.ekran_disi?(sa, sb, w, h)
      m = 50
      (sa.x < -m && sb.x < -m) || (sa.y < -m && sb.y < -m) || (sa.x > w + m && sb.x > w + m) || (sa.y > h + m && sb.y > h + m)
    end

    # ---- etkin kesit düzlemi: [a, b, c, d]; a*x+b*y+c*z+d >= 0 olan taraf görünür (oklar o yönü gösterir)
    def self.aktif_kesit(model)
      sp = model.entities.respond_to?(:active_section_plane) ? model.entities.active_section_plane : nil
      return nil unless sp
      pl = sp.get_plane
      n = Math.sqrt(pl[0]**2 + pl[1]**2 + pl[2]**2)
      pl.map { |v| v / n }
    end

    def self.taraf(p, k)
      k[0] * p.x + k[1] * p.y + k[2] * p.z + k[3]
    end

    def self.kesilmis?(p, k)
      k && taraf(p, k) < -0.01
    end

    # Bir noktayı kameradan görebiliyor muyuz? (önünde başka yüzey var mı)
    def self.nokta_gorunur?(model, view, p, kesit)
      return false if kesilmis?(p, kesit)
      kam = view.camera
      if kam.perspective?
        o = kam.eye
        d = o.vector_to(p)
      else
        d = kam.direction
        o = p.offset(d.reverse, @geri)
      end
      return true if d.length < 1e-9
      d.normalize!
      hedef = o.distance(p)
      tol = [hedef * 0.002, 0.02].max
      bas = o
      25.times do
        hit = model.raytest([bas, d], true)
        return true unless hit
        hp = hit[0]
        uzak = o.distance(hp)
        return true if uzak >= hedef - tol
        # kesitin kaldırdığı taraftaki yüzeyler görüşü engellemez: arkasından devam et
        return false unless kesilmis?(hp, kesit)
        bas = hp.offset(d, 0.01)
      end
      false
    end

    # Kenarı örnek noktalarla tara, görünen aralıkları ekran koordinatı çizgisi olarak döndür
    def self.gorunur_parcalar(model, view, a, b, sa, sb, kesit)
      boy = Math.hypot(sb.x - sa.x, sb.y - sa.y)
      return [] if boy < 0.3
      n = [[(boy / 10.0).ceil, 1].max, 24].min
      gorur = ->(t) { nokta_gorunur?(model, view, Geom.linear_combination(1 - t, a, t, b), kesit) }
      ts = (0..n).map { |i| i.to_f / n }
      gor = ts.map { |t| gorur.call(t) }
      # görünür / gizli geçiş noktasını ikiye bölerek hassaslaştır
      sinir = lambda do |t0, t1, v0|
        7.times do
          tm = (t0 + t1) / 2
          if gorur.call(tm) == v0 then t0 = tm else t1 = tm end
        end
        (t0 + t1) / 2
      end
      araliklar = []
      bas = gor[0] ? 0.0 : nil
      (0...n).each do |i|
        next if gor[i] == gor[i + 1]
        tb = sinir.call(ts[i], ts[i + 1], gor[i])
        if gor[i]
          araliklar << [bas, tb] if bas
          bas = nil
        else
          bas = tb
        end
      end
      araliklar << [bas, 1.0] if bas
      ekran = ->(t) { [sa.x + (sb.x - sa.x) * t, sa.y + (sb.y - sa.y) * t] }
      araliklar.select { |t0, t1| (t1 - t0) * boy >= 0.3 }.map { |t0, t1| [ekran.call(t0), ekran.call(t1)] }
    end

    # Kesit düzleminin yüzleri kestiği çizgiler (kesit çizgisi), görünenler
    def self.kesit_cizgileri(model, view, yuzler, k)
      out = []
      n = Geom::Vector3d.new(k[0], k[1], k[2])
      yuzler.each do |f, tr|
        noktalar = []
        f.loops.each do |lp|
          vs = lp.vertices.map { |v| v.position.transform(tr) }
          vs.each_with_index do |p, i|
            q = vs[(i + 1) % vs.size]
            s1 = taraf(p, k)
            s2 = taraf(q, k)
            next unless (s1 < 0 && s2 > 0) || (s1 > 0 && s2 < 0)
            t = s1 / (s1 - s2)
            noktalar << Geom.linear_combination(1 - t, p, t, q)
          end
        end
        next if noktalar.size < 2
        yon = f.normal.transform(tr) * n
        next if yon.length < 1e-9
        noktalar.sort_by! { |p| p.x * yon.x + p.y * yon.y + p.z * yon.z }
        noktalar.each_slice(2) do |p, q|
          next unless q
          orta = Geom.linear_combination(0.5, p, 0.5, q)
          # kesit çizgisi düzlemin üzerinde; kesilmiş tarafta sayılmasın diye hafifçe görünür tarafa al
          deneme = orta.offset(n, 0.02)
          next unless nokta_gorunur?(model, view, deneme, nil) || kam_ust?(view)
          sp = view.screen_coords(p)
          sq = view.screen_coords(q)
          out << [[sp.x, sp.y], [sq.x, sq.y]]
        end
      end
      out
    end

    # Planda (yukarıdan dik bakış) kesit çizgileri her zaman görünür kabul edilir
    def self.kam_ust?(view)
      d = view.camera.direction
      d.z < -0.99
    end

    # ------------------------------------------------------------ yazıcılar
    def self.sinirlar(gruplar)
      xs = []
      ys = []
      gruplar.each { |g| g.each { |s| s.each { |p| xs << p[0]; ys << p[1] } } }
      [xs.min || 0, ys.min || 0, xs.max || 1, ys.max || 1]
    end

    def self.yaz_svg(yol, gorunur, kesitler, mm_px)
      x0, y0, x1, y1 = sinirlar([gorunur, kesitler])
      pay = 5.0
      w = (x1 - x0) * mm_px + 2 * pay
      h = (y1 - y0) * mm_px + 2 * pay
      fmt = ->(v) { format('%.3f', v) }
      cizgi = lambda do |s|
        a, b = s
        "<line x1=\"#{fmt.call((a[0] - x0) * mm_px + pay)}\" y1=\"#{fmt.call((a[1] - y0) * mm_px + pay)}\" " \
          "x2=\"#{fmt.call((b[0] - x0) * mm_px + pay)}\" y2=\"#{fmt.call((b[1] - y0) * mm_px + pay)}\"/>"
      end
      File.open(yol, 'w:UTF-8') do |f|
        f.puts '<?xml version="1.0" encoding="UTF-8"?>'
        f.puts "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"#{fmt.call(w)}mm\" height=\"#{fmt.call(h)}mm\" viewBox=\"0 0 #{fmt.call(w)} #{fmt.call(h)}\">"
        f.puts '<g id="CIZGI" fill="none" stroke="#000000" stroke-width="0.18" stroke-linecap="round">'
        gorunur.each { |s| f.puts cizgi.call(s) }
        f.puts '</g>'
        f.puts '<g id="KESIT" fill="none" stroke="#000000" stroke-width="0.5" stroke-linecap="round">'
        kesitler.each { |s| f.puts cizgi.call(s) }
        f.puts '</g>'
        f.puts '</svg>'
      end
    end

    def self.yaz_dxf(yol, gorunur, kesitler, mm_px)
      x0, _y0, _x1, y1 = sinirlar([gorunur, kesitler])
      satir = []
      w = ->(c, v) { satir << c.to_s << v.to_s }
      w.call(0, 'SECTION'); w.call(2, 'HEADER'); w.call(9, '$ACADVER'); w.call(1, 'AC1009'); w.call(0, 'ENDSEC')
      w.call(0, 'SECTION'); w.call(2, 'TABLES')
      w.call(0, 'TABLE'); w.call(2, 'LTYPE'); w.call(70, 1)
      w.call(0, 'LTYPE'); w.call(2, 'CONTINUOUS'); w.call(70, 0); w.call(3, 'Solid line'); w.call(72, 65); w.call(73, 0); w.call(40, 0)
      w.call(0, 'ENDTAB')
      w.call(0, 'TABLE'); w.call(2, 'LAYER'); w.call(70, 2)
      [['CIZGI', 7], ['KESIT', 1]].each { |n, c| w.call(0, 'LAYER'); w.call(2, n); w.call(70, 0); w.call(62, c); w.call(6, 'CONTINUOUS') }
      w.call(0, 'ENDTAB'); w.call(0, 'ENDSEC')
      w.call(0, 'SECTION'); w.call(2, 'ENTITIES')
      [['CIZGI', gorunur], ['KESIT', kesitler]].each do |katman, liste|
        liste.each do |a, b|
          w.call(0, 'LINE'); w.call(8, katman)
          w.call(10, format('%.4f', (a[0] - x0) * mm_px)); w.call(20, format('%.4f', (y1 - a[1]) * mm_px)); w.call(30, 0)
          w.call(11, format('%.4f', (b[0] - x0) * mm_px)); w.call(21, format('%.4f', (y1 - b[1]) * mm_px)); w.call(31, 0)
        end
      end
      w.call(0, 'ENDSEC'); w.call(0, 'EOF')
      File.open(yol, 'w') { |f| f.write(satir.join("\r\n") + "\r\n") }
    end
  end
end
