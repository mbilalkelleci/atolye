# Eklentiyi sahte bir AutoCAD (alisp.py: küçük AutoLISP yorumlayıcısı + sahte çizim) üzerinde çalıştıran sınamalar.
# AutoCAD kurulu olmayan bilgisayarda eklentiyi değiştirdikten sonra çalıştır:
#   powershell -File autocad\paketle.ps1
#   python autocad\sinama\test_acad.py autocad\ebru_atolye.lsp <boş bir geçici klasör>
# Gerçek AutoCAD'in yerini tutmaz: komut satırı görünümü, PLOT / PURGE soru sırası ve internet erişimi burada denenemez.
import sys, os, io, json, math, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from alisp import World, Dot, Sym, LispError, car, cdr, read_all, SPECIAL

LSP = sys.argv[1]
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
KOD = io.open(LSP, encoding='ascii').read()
hatalar = []
gecen = 0


def ok(kosul, ad, ek=''):
    global gecen
    if kosul:
        gecen += 1
    else:
        hatalar.append(ad + (' :: ' + str(ek) if ek != '' else ''))
        print('  HATA:', ad, ek)


def yakin(a, b, tol=1e-6):
    return abs(a - b) <= tol


CAGRILAR = {}


def dunya(birim='cm', dimzin=8, yukle=True):
    w = World()
    w.calls = CAGRILAR
    w.sysvar['DIMZIN'] = dimzin
    w.sysvar['DWGPREFIX'] = OUT + os.sep
    app = os.path.join(OUT, 'appdata_%d' % id(w))
    w.env['APPDATA'] = app
    if birim:
        w.env['EbruAtolye_birim'] = birim
    if yukle:
        w.load_text(KOD)
    return w


def cizgi(w, p, q, katman='0', z=0.0):
    return w.add([Dot(0, 'LINE'), Dot(5, 'AB'), Dot(330, 'owner'), Dot(100, 'AcDbEntity'), Dot(8, katman), Dot(100, 'AcDbLine'),
                  [10, float(p[0]), float(p[1]), float(z)], [11, float(q[0]), float(q[1]), float(z)], [210, 0.0, 0.0, 1.0]])


def cok(w, pts, kapali=True, katman='0', bombe=None, yuk=0.0):
    d = [Dot(0, 'LWPOLYLINE'), Dot(5, 'AC'), Dot(100, 'AcDbEntity'), Dot(8, katman), Dot(100, 'AcDbPolyline'),
         Dot(90, len(pts)), Dot(70, 1 if kapali else 0), Dot(43, 0.0), Dot(38, float(yuk)), Dot(39, 0.0)]
    for i, p in enumerate(pts):
        d += [[10, float(p[0]), float(p[1])], Dot(40, 0.0), Dot(41, 0.0), Dot(42, float(bombe[i]) if bombe else 0.0)]
    d.append([210, 0.0, 0.0, 1.0])
    return w.add(d)


def nesneler(w, tur=None, katman=None):
    r = []
    for e, d, sil in w.ents:
        if sil: continue
        dd = {}
        for g in d:
            dd.setdefault(car(g), cdr(g))
        if tur and dd[0] != tur: continue
        if katman and dd.get(8) != katman: continue
        r.append((e, dd, d))
    return r


def cizgiler(w, katman=None):
    return [(tuple(dd[10][:2]), tuple(dd[11][:2])) for e, dd, d in nesneler(w, 'LINE', katman)]


def var_mi(liste, p, q, tol=1e-6):
    for a, b in liste:
        if (math.dist(a, p) < tol and math.dist(b, q) < tol) or (math.dist(a, q) < tol and math.dist(b, p) < tol):
            return True
    return False


def resim(w, ad):
    """Çizimi JSON olarak yazar (sonra PNG'ye çevrilir)."""
    cz, yay, yz = [], [], []
    for e, dd, d in nesneler(w):
        if dd[0] == 'LINE':
            cz.append([dd[10][0], dd[10][1], dd[11][0], dd[11][1], dd.get(8)])
        elif dd[0] == 'ARC':
            yay.append([dd[10][0], dd[10][1], dd[40], dd[50], dd[51], dd.get(8)])
        elif dd[0] == 'LWPOLYLINE':
            ps = [cdr(g) for g in d if car(g) == 10]
            n = len(ps)
            for i in range(n if dd[70] & 1 else n - 1):
                cz.append([ps[i][0], ps[i][1], ps[(i + 1) % n][0], ps[(i + 1) % n][1], dd.get(8)])
        elif dd[0] == 'TEXT':
            yz.append([dd[10][0], dd[10][1], dd[40], dd[1], dd.get(8)])
    json.dump({'cizgi': cz, 'yay': yay, 'yazi': yz}, io.open(os.path.join(OUT, ad + '.json'), 'w', encoding='utf-8'))


# ======================================================================= 0) statik denetim
print('0) statik denetim')
w0 = World()
formlar = read_all(KOD)
tanimli = set()
for f in formlar:
    if isinstance(f, list) and f[0] is Sym('DEFUN'):
        tanimli.add(f[1].name)
bilinen = set(w0.g.keys()) | set(SPECIAL.keys()) | tanimli | {'COMMAND-S', 'VLAX-CREATE-OBJECT', 'VLAX-INVOKE-METHOD', 'VLAX-GET-PROPERTY',
                                                               'VLAX-RELEASE-OBJECT', 'VLAX-CURVE-GETSTARTPARAM', 'VLAX-CURVE-GETENDPARAM',
                                                               'VLAX-CURVE-GETPOINTATPARAM'}
bilinmeyen = set()


def tara(x, alinti=False):
    if not isinstance(x, list): return
    h = x[0]
    if isinstance(h, Sym):
        if h.name in ('QUOTE', 'FUNCTION'):
            y = x[1]
            if isinstance(y, list) and y and y[0] is Sym('LAMBDA'):
                for b in y[2:]: tara(b)
            return
        if h.name == 'DEFUN':
            for b in x[3:]: tara(b)
            return
        if h.name == 'LAMBDA':
            for b in x[2:]: tara(b)
            return
        if h.name == 'COND':
            for cl in x[1:]:
                for b in cl: tara(b)
            return
        if h.name == 'FOREACH':
            for b in x[2:]: tara(b)
            return
        if h.name == 'SETQ':
            for b in x[2::2]: tara(b)
            return
        if h.name not in bilinen: bilinmeyen.add(h.name)
        for b in x[1:]: tara(b)
    else:
        for b in x: tara(b)


for f in formlar: tara(f)

# if her zaman 2 ya da 3 parçalı; kullanıcı işlevleri doğru sayıda argümanla çağrılıyor; yerel adlar yerleşiklerle çakışmıyor
from alisp import make_lambda
imza = {}
for f in formlar:
    if isinstance(f, list) and f[0] is Sym('DEFUN'):
        u = make_lambda([Sym('LAMBDA')] + f[2:], f[1].name)
        imza[f[1].name] = len(u.params)
        for s in u.params + u.locs:
            ok(s.name not in w0.g and s.name not in tanimli and s.name not in SPECIAL, 'yerel ad çakışması yok: %s içinde %s' % (f[1].name, s.name))
sorun = []


def tara2(x):
    if not isinstance(x, list): return
    h = x[0]
    if isinstance(h, Sym):
        if h.name == 'QUOTE':
            y = x[1]
            if isinstance(y, list) and y and y[0] is Sym('LAMBDA'):
                for s in make_lambda(y).params + make_lambda(y).locs:
                    if s.name in w0.g or s.name in tanimli: sorun.append('lambda yerel adı: ' + s.name)
                for b in y[2:]: tara2(b)
            return
        if h.name == 'IF' and len(x) not in (3, 4): sorun.append('if %d parçalı: %r' % (len(x) - 1, x[1]))
        if h.name in imza and len(x) - 1 != imza[h.name]: sorun.append('%s: %d argüman bekler, %d verilmiş' % (h.name, imza[h.name], len(x) - 1))
        if h.name == 'SETQ' and len(x) % 2 == 0: sorun.append('setq eksik: %r' % x[1])
        if h.name == 'SETQ':
            for s in x[1::2]:
                if isinstance(s, Sym) and (s.name in w0.g or s.name in tanimli) and s.name != '*ERROR*': sorun.append('setq yerleşik adı eziyor: ' + s.name)
        if h.name == 'FOREACH' and (x[1].name in w0.g or x[1].name in tanimli): sorun.append('foreach adı çakışıyor: ' + x[1].name)
    for b in x[1:] if isinstance(h, Sym) else x:
        tara2(b)


for f in formlar: tara2(f)
ok(not sorun, 'statik: if / argüman sayısı / ad çakışması', sorun)
ok(not bilinmeyen, 'tanımsız işlev çağrısı yok', sorted(bilinmeyen))
ok(KOD.rstrip().endswith(';;; EA-SON'), 'dosya EA-SON ile bitiyor')
ok(all(ord(c) < 127 for c in KOD), 'paket yalnızca ASCII')
print('   ', len(tanimli), 'işlev tanımlı')

# ======================================================================= 1) yükleme, birim, ayarlar
print('1) yükleme ve birim')
w = dunya(birim=None)
ok(any('yüklendi' in s for s in w.out), 'yükleme iletisi', w.out)
ok('Ebru Atölye 1.0.0 yüklendi. Komutları görmek için EA yazıp Enter\'a bas.' in ''.join(w.out), 'Türkçe harfler doğru çözülüyor', w.out)
ok(w.env.get('EbruAtolye_son-denetim') == '20261229', 'günlük denetim işaretlendi')
w.out.clear()
w.load_text(KOD)   # aynı gün ikinci yükleme: yeniden denetlemez
w.sysvar['INSUNITS'] = 4
w.inputs = [None]
w.run('C:EABIRIM')
ok(w.env['EbruAtolye_birim'] == 'mm', 'Enter: INSUNITS tahmini (mm) kaydedilir', w.env)
w.inputs = ['ME']; w.run('C:EABIRIM'); ok(w.env['EbruAtolye_birim'] == 'm', 'MEtre')
w.inputs = ['s']; w.run('C:EABIRIM'); ok(w.env['EbruAtolye_birim'] == 'cm', 'Santimetre')
ok(w.apply(Sym('ea:sayi-yaz'), [20.0]) == '20' and w.apply(Sym('ea:sayi-yaz'), [12.5]) == '12.5', 'sayı yazımı')
for dz in (0, 8, 12):
    w.sysvar['DIMZIN'] = dz
    ok(w.apply(Sym('ea:sayi-yaz'), [0.5]) in ('0.5', '.5') and w.apply(Sym('ea:sayi-yaz'), [0.0]) == '0' and w.apply(Sym('ea:sayi-yaz'), [100.0]) == '100', 'sayı yazımı DIMZIN %d' % dz)
w.sysvar['DIMZIN'] = 8
w.inputs = ['abc', '-5', '12,5']
v = w.apply(Sym('ea:sor-sayi'), ['Deneme', 'deneme', 20.0, None])
ok(v == 12.5 and len([s for s in w.out if 'Bir sayı yaz' in s]) == 2, 'sayı sorusu: geçersizleri reddeder, virgülü kabul eder', v)
w.inputs = ['']
ok(w.apply(Sym('ea:sor-sayi'), ['Deneme', 'deneme', 20.0, None]) == 12.5, 'sayı sorusu: Enter son değeri korur')
ok(w.apply(Sym('ea:degistir'), ['a,b,,c', ',', '.']) == 'a.b..c', 'metin değiştir')
ok(w.apply(Sym('ea:surum-sayi'), ['1.2.10']) == 10210 and w.apply(Sym('ea:surum-sayi'), ['1.10.0']) > w.apply(Sym('ea:surum-sayi'), ['1.9.9']), 'sürüm karşılaştırma')
ok(w.apply(Sym('ea:json-deger'), ['{"notlar":"x","version":"1.4.2"}', 'version']) == '1.4.2', 'json sürüm okuma')

# ======================================================================= 2) duvar
print('2) çizgilerden duvar')


def duvar(w, secim, kal='20', konum='', yuk='0', sil='h'):
    w.selections = [secim]
    w.inputs = [kal, konum, yuk, sil]
    once = len(w.ents)
    w.run('C:EADUVAR')
    ok(not w.inputs, 'duvar: tüm yanıtlar kullanıldı', w.inputs)
    ok(not getattr(w, 'undo_open', False), 'duvar: geri alma grubu kapandı')
    ok(w.g.get('*ERROR*') is None, 'duvar: hata işleyici geri yüklendi')
    return cizgiler(w, 'DUVAR')


# 2a) kapalı dikdörtgen oda, çizgi ortada
w = dunya()
e = cok(w, [(0, 0), (500, 0), (500, 400), (0, 400)])
L = duvar(w, [e], konum='O')
ok(len(L) == 8, 'oda: 8 çizgi', len(L))
for p, q in [((-10, -10), (510, -10)), ((510, -10), (510, 410)), ((510, 410), (-10, 410)), ((-10, 410), (-10, -10)),
             ((10, 10), (490, 10)), ((490, 10), (490, 390)), ((490, 390), (10, 390)), ((10, 390), (10, 10))]:
    ok(var_mi(L, p, q), 'oda ortada: %s-%s' % (p, q))
ok(w.tables['LAYER']['DUVAR'].get(62) == 7 and w.tables['LAYER']['DUVAR'].get(370) == 50, 'DUVAR katmanı renk/kalınlık')
resim(w, 'duvar-oda')

# 2b) çizgi iç yüzde (duvar dışa), dış yüzde (duvar içe)
w = dunya(); e = cok(w, [(0, 0), (500, 0), (500, 400), (0, 400)])
L = duvar(w, [e], konum='I')
ok(len(L) == 8 and var_mi(L, (0, 0), (500, 0)) and var_mi(L, (-20, -20), (520, -20)) and var_mi(L, (520, -20), (520, 420)), 'Ic: oda ölçüsü korunur, duvar dışa', L)
w = dunya(); e = cok(w, [(0, 0), (500, 0), (500, 400), (0, 400)])
L = duvar(w, [e], konum='D')
ok(len(L) == 8 and var_mi(L, (0, 0), (500, 0)) and var_mi(L, (20, 20), (480, 20)) and var_mi(L, (480, 20), (480, 380)), 'Dis: dış ölçü korunur, duvar içe', L)
# saat yönünde çizilmiş oda da aynı sonucu vermeli
w = dunya(); e = cok(w, [(0, 0), (0, 400), (500, 400), (500, 0)])
L = duvar(w, [e], konum='D')
ok(len(L) == 8 and var_mi(L, (20, 20), (480, 20)), 'Dis: çizim yönünden bağımsız', L)

# 2c) tek çizgi: iki yüz + iki kapak
w = dunya(); e = cizgi(w, (0, 0), (300, 0))
L = duvar(w, [e], konum='O')
ok(len(L) == 4 and var_mi(L, (0, 10), (300, 10)) and var_mi(L, (0, -10), (300, -10)) and var_mi(L, (0, -10), (0, 10)) and var_mi(L, (300, -10), (300, 10)), 'tek duvar', L)

# 2d) ayrı çizgilerden L köşe (uçları değen iki LINE)
w = dunya(); a = cizgi(w, (0, 0), (300, 0)); b = cizgi(w, (300, 0), (300, 200))
L = duvar(w, [a, b], konum='O')
ok(len(L) == 6 and var_mi(L, (0, -10), (310, -10)) and var_mi(L, (310, -10), (310, 200)) and var_mi(L, (0, 10), (290, 10)) and var_mi(L, (290, 10), (290, 200)), 'L köşe gönyeli', L)

# 2e) T birleşim: gövde, geçen duvarın ortasına dayanıyor
w = dunya(); a = cizgi(w, (0, 0), (600, 0)); b = cizgi(w, (300, 0), (300, 250))
L = duvar(w, [a, b], konum='O')
ok(var_mi(L, (0, -10), (300, -10)) and var_mi(L, (300, -10), (600, -10)), 'T: alt yüz kesintisiz (iki parça)', L)
ok(var_mi(L, (0, 10), (290, 10)) and var_mi(L, (310, 10), (600, 10)), 'T: üst yüz gövdede açılıyor', L)
ok(var_mi(L, (290, 10), (290, 250)) and var_mi(L, (310, 10), (310, 250)) and var_mi(L, (290, 250), (310, 250)), 'T: gövde yüzleri ve kapağı', L)
ok(not var_mi(L, (290, 10), (310, 10)), 'T: gövdenin dibinde çizgi yok')
ok(len(L) == 9, 'T: çizgi sayısı (2 alt + 2 üst + 2 gövde + 3 kapak)', len(L))
resim(w, 'duvar-T')

# 2f) + kesişim (ortadan kesişen iki çizgi, ortak ucu yok)
w = dunya(); a = cizgi(w, (0, 0), (400, 0)); b = cizgi(w, (200, -150), (200, 150))
L = duvar(w, [a, b], konum='O')
ok(len(L) == 12 and var_mi(L, (0, 10), (190, 10)) and var_mi(L, (190, 10), (190, 150)) and var_mi(L, (210, -10), (400, -10)) and var_mi(L, (210, -10), (210, -150)), '+ kesişim temiz', L)
resim(w, 'duvar-arti')

# 2g) iki odalı plan: dış dikdörtgen + ara duvar (uçları dış çizgilerin ortasına değiyor), mm biriminde
w = dunya(birim='mm'); e = cok(w, [(0, 0), (8000, 0), (8000, 5000), (0, 5000)]); a = cizgi(w, (5000, 0), (5000, 5000))
L = duvar(w, [e, a], kal='20', konum='D')
ok(var_mi(L, (0, 0), (8000, 0)) or (var_mi(L, (0, 0), (5000, 0)) and var_mi(L, (5000, 0), (8000, 0))), 'iki oda: dış yüz yerinde', L)
ok(var_mi(L, (200, 200), (4900, 200)) and var_mi(L, (5100, 200), (7800, 200)), 'iki oda: iç yüzler ara duvarda açılıyor (mm: 20 cm = 200)', L)
ok(var_mi(L, (4900, 200), (4900, 4800)) and var_mi(L, (5100, 200), (5100, 4800)), 'iki oda: ara duvar yüzleri', L)
resim(w, 'duvar-iki-oda')

# 2g2) L biçimli yapı, çizgi dış yüzde: girinti köşesindeki duvarlar da içe doğru kalınlaşmalı
w = dunya(); e = cok(w, [(0, 0), (600, 0), (600, 300), (300, 300), (300, 500), (0, 500)])
L = duvar(w, [e], konum='D')
for p, q in [((0, 0), (600, 0)), ((600, 0), (600, 300)), ((600, 300), (300, 300)), ((300, 300), (300, 500)), ((300, 500), (0, 500)), ((0, 500), (0, 0)),
             ((20, 20), (580, 20)), ((580, 20), (580, 280)), ((580, 280), (280, 280)), ((280, 280), (280, 480)), ((280, 480), (20, 480)), ((20, 480), (20, 20))]:
    ok(var_mi(L, p, q), 'L yapı, Dis: %s-%s' % (p, q), L)
ok(len(L) == 12, 'L yapı: 12 çizgi', len(L))
resim(w, 'duvar-L-yapi')
# U biçimli yapı (avlu açık), çizgi iç yüzde: tüm duvarlar dışa doğru
w = dunya(); e = cok(w, [(0, 0), (900, 0), (900, 600), (600, 600), (600, 200), (300, 200), (300, 600), (0, 600)])
L = duvar(w, [e], konum='I')
ok(var_mi(L, (-20, -20), (920, -20)) and var_mi(L, (580, 620), (580, 220)) and var_mi(L, (580, 220), (320, 220)) and var_mi(L, (320, 220), (320, 620)), 'U yapı, Ic: avlu duvarları avluya doğru kalınlaşır', L)
resim(w, 'duvar-U-yapi')
ok(len(L) == 16, 'U yapı: 16 çizgi', len(L))
# açık zincir (kapanmamış L), Dis: duvar seçimin ortasına bakan yana
w = dunya(); a = cizgi(w, (0, 0), (400, 0)); b = cizgi(w, (400, 0), (400, 300))
L = duvar(w, [a, b], konum='D')
ok(var_mi(L, (0, 0), (400, 0)) and var_mi(L, (400, 0), (400, 300)) and var_mi(L, (0, 20), (380, 20)) and var_mi(L, (380, 20), (380, 300)), 'açık L, Dis: duvar içe', L)

# 2h) eğik duvarlar: üçgen oda; her köşe iki yüzün kesişimi olmalı (kalınlık her yerde 20)
w = dunya(); e = cok(w, [(0, 0), (600, 0), (200, 500)])
L = duvar(w, [e], konum='O')
ok(len(L) == 6, 'üçgen: 6 çizgi', len(L))


def dik_uzaklik(p, a, b):
    return abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / math.dist(a, b)


eks = [((0, 0), (600, 0)), ((600, 0), (200, 500)), ((200, 500), (0, 0))]
for p, q in L:
    d = min(max(dik_uzaklik(p, a, b), dik_uzaklik(q, a, b)) for a, b in eks)
    ok(yakin(d, 10, 1e-6), 'üçgen: yüz aksa 10 uzaklıkta', d)
resim(w, 'duvar-ucgen')

# 2i) yükseklik, silme, yay uyarısı, üst üste çizilmiş çizgiler
w = dunya(); a = cizgi(w, (0, 0), (300, 0)); b = cizgi(w, (0, 0), (300, 0)); c = cizgi(w, (100, 0), (200, 0))
L = duvar(w, [a, b, c], konum='O', yuk='280', sil='e')
ok(len(L) == 2 * 3 + 2, 'çakışan çizgiler tek duvar olur (3 parça)', len(L))
ok(all(dd.get(39) == 280.0 for e2, dd, d in nesneler(w, 'LINE', 'DUVAR')), 'yükseklik (39) yazıldı')
ok(len(nesneler(w, 'LINE', '0')) == 0, 'seçilen çizgiler silindi')
w = dunya(); e = cok(w, [(0, 0), (300, 0), (300, 200)], kapali=False, bombe=[0.5, 0, 0])
w.out.clear(); L = duvar(w, [e], konum='O')
ok(any('yay parçası' in s for s in w.out), 'yay uyarısı', w.out)
w = dunya(); w.selections = [None]; w.run('C:EADUVAR'); ok(any('seçilmedi' in s for s in w.out), 'seçimsiz duvar')
# çok dar açı: sivri uç sınırlanır
w = dunya(); a = cizgi(w, (0, 0), (500, 0)); b = cizgi(w, (0, 0), (500, 20))
L = duvar(w, [a, b], konum='O')
ok(all(math.hypot(*p) < 600 and math.hypot(*q) < 600 for p, q in L), 'dar açıda sivri uç taşmıyor', L)

# ======================================================================= 3) kapı ve pencere
print('3) kapı ve pencere')
w = dunya(); e = cok(w, [(0, 0), (500, 0), (500, 400), (0, 400)])
duvar(w, [e], konum='O')


def bul(w, p, q):
    for e2, dd, d in nesneler(w, 'LINE'):
        a, b = tuple(dd[10][:2]), tuple(dd[11][:2])
        if (math.dist(a, p) < 1e-6 and math.dist(b, q) < 1e-6) or (math.dist(a, q) < 1e-6 and math.dist(b, p) < 1e-6):
            return e2
    return None


ic_alt = bul(w, (10, 10), (490, 10))
ok(ic_alt is not None, 'iç alt yüz bulundu')
w.out.clear()
# kapı: alt duvarda x=150 ortalı, 90 cm; odanın içine (yukarı), menteşe solda
w.inputs = ['90', (ic_alt, (150, 10, 0)), (120, 60, 0), 'miss', None]
w.run('C:EAKAPI')
L = cizgiler(w, 'DUVAR')
ok(var_mi(L, (10, 10), (105, 10)) and var_mi(L, (195, 10), (490, 10)), 'kapı: iç yüz bölündü', L)
ok(var_mi(L, (-10, -10), (105, -10)) and var_mi(L, (195, -10), (510, -10)), 'kapı: dış yüz bölündü', L)
ok(var_mi(L, (105, 10), (105, -10)) and var_mi(L, (195, 10), (195, -10)), 'kapı: iki yan çizgi', L)
K = cizgiler(w, 'KAPI')
ok(len(K) == 1 and var_mi(K, (105, 10), (105, 100)), 'kapı kanadı menteşeden içeri 90', K)
yaylar = nesneler(w, 'ARC', 'KAPI')
ok(len(yaylar) == 1, 'kapı yayı var')
if yaylar:
    dd = yaylar[0][1]
    ok(yakin(dd[10][0], 105) and yakin(dd[10][1], 10) and yakin(dd[40], 90), 'yay merkezi menteşe, yarıçap 90', dd)
    acik = (dd[51] - dd[50]) % (2 * math.pi)
    ok(yakin(acik, math.pi / 2, 1e-6), 'yay 90 derece', math.degrees(acik))
    uclar = [(105 + 90 * math.cos(a), 10 + 90 * math.sin(a)) for a in (dd[50], dd[51])]
    ok(any(math.dist(u, (195, 10)) < 1e-6 for u in uclar) and any(math.dist(u, (105, 100)) < 1e-6 for u in uclar), 'yay kanat ucundan karşı kasaya', uclar)
ok(any('Boşluğa tıkladın' in s for s in w.out) and any('1 kapı açıldı' in s for s in w.out), 'kapı iletileri', w.out)
ok(w.undo_groups >= 3 and not w.undo_open, 'her kapı ayrı geri alma adımı')
# kapı: sağ duvarda, dışarı açılan, menteşe üstte
sag_dis = bul(w, (510, -10), (510, 410))
w.inputs = ['', (sag_dis, (510, 200, 0)), (560, 230, 0), None]
w.run('C:EAKAPI')
K = cizgiler(w, 'KAPI')
ok(var_mi(K, (510, 245), (600, 245)), 'dışarı açılan kapı: kanat dış yüzden dışarı', K)
dd = nesneler(w, 'ARC', 'KAPI')[-1][1]
uclar = [(dd[10][0] + dd[40] * math.cos(a), dd[10][1] + dd[40] * math.sin(a)) for a in (dd[50], dd[51])]
ok(yakin((dd[51] - dd[50]) % (2 * math.pi), math.pi / 2) and any(math.dist(u, (510, 155)) < 1e-6 for u in uclar), 'dışarı açılan kapı yayı', (dd, uclar))
# pencere: üst duvarda 120 cm
ust_ic = bul(w, (10, 390), (490, 390))
w.inputs = ['120', (ust_ic, (250, 390, 0)), None]
w.run('C:EAPENCERE')
P = cizgiler(w, 'PENCERE')
ok(len(P) == 3 and var_mi(P, (190, 390), (310, 390)) and var_mi(P, (190, 410), (310, 410)) and var_mi(P, (190, 400), (310, 400)), 'pencere: iki yüz + orta çizgi', P)
L = cizgiler(w, 'DUVAR')
ok(var_mi(L, (10, 390), (190, 390)) and var_mi(L, (310, 390), (490, 390)) and var_mi(L, (190, 390), (190, 410)), 'pencere: duvar bölündü ve yan çizgiler', L)
resim(w, 'kapi-pencere')
# hatalı tıklamalar
w.out.clear()
w.inputs = ['90', (bul(w, (10, 10), (105, 10)), (20, 10, 0)), (e, (0, 0, 0)), None]
w.run('C:EAKAPI')
ok(any('sığmıyor' in s for s in w.out), 'uca yakın tıklama reddedilir', w.out)
tek = cizgi(w, (2000, 0), (2300, 0))
w.out.clear(); w.inputs = ['', (tek, (2150, 0, 0)), None]; w.run('C:EAKAPI')
ok(any('karşı yüzü bulunamadı' in s for s in w.out), 'tek çizgide karşı yüz yok', w.out)
pl = cok(w, [(3000, 0), (3300, 0), (3300, 20), (3000, 20)])
w.out.clear(); w.inputs = ['', (pl, (3100, 0, 0)), None]; w.run('C:EAKAPI')
ok(any('EXPLODE' in s for s in w.out), 'çoklu çizgide patlat uyarısı', w.out)
# sembolsüz kapı (yön sorusuna Enter) ve 5/330 gibi grupların kopyalanmaması
w2 = dunya(); a = cizgi(w2, (0, 0), (400, 0), 'DUVAR'); b = cizgi(w2, (0, 25), (400, 25), 'DUVAR')
w2.inputs = ['100', (a, (200, 0, 0)), None, None]; w2.run('C:EAKAPI')
ok(len(cizgiler(w2, 'DUVAR')) == 6 and not nesneler(w2, 'ARC'), 'sembolsüz kapı: yalnız boşluk', cizgiler(w2))

# ======================================================================= 4) temizlik
print('4) çizimi temizle')
w = dunya()
a = cizgi(w, (0, 0), (100, 0)); b = cizgi(w, (100, 0), (0, 0)); c = cizgi(w, (0, 0), (100, 0), 'BASKA')
z = cizgi(w, (5, 5), (5, 5)); y = cizgi(w, (0, 50), (100, 50), z=12.0)
p1 = cok(w, [(0, 0), (10, 0), (10, 10)]); p2 = cok(w, [(0, 0), (10, 0), (10, 10)]); p3 = cok(w, [(0, 0), (10, 0), (10, 11)])
ci1 = w.add([Dot(0, 'CIRCLE'), Dot(8, '0'), [10, 1.0, 2.0, 0.0], Dot(40, 5.0)]); ci2 = w.add([Dot(0, 'CIRCLE'), Dot(8, '0'), [10, 1.0, 2.0, 0.0], Dot(40, 5.0)])
bos = w.add([Dot(0, 'TEXT'), Dot(8, '0'), [10, 0.0, 0.0, 0.0], Dot(40, 2.5), Dot(1, '   ')])
ha = w.add([Dot(0, 'HATCH'), Dot(8, '0')])
w.selections = [None]; w.inputs = ['', '', '']
w.run('C:EATEMIZLE')
canli = [r[0] for r in w.live()]
ok((a in canli) != (b in canli), 'ters yönlü kopya çizgi: biri silindi')
ok(c in canli, 'başka katmandaki kopya korunur')
ok(z not in canli and bos not in canli, 'sıfır uzunluklu çizgi ve boş yazı silindi')
ok((p1 in canli) != (p2 in canli) and p3 in canli, 'kopya çoklu çizgi silindi, farklı olan kaldı')
ok((ci1 in canli) != (ci2 in canli), 'kopya çember silindi')
ok(ha in canli and y in canli, 'tanınmayan tür ve yükseltilmiş çizgi korunur')
ok(w.dxf(y, 10)[2] == 12.0, 'Z varsayılan olarak değişmez')
ok(len([c2 for c2 in w.commands if c2[0] == '_.-PURGE']) == 3, 'PURGE 3 kez')
ok('3 kopya nesne silindi' in w.alerts[-1] and '2 sıfır uzunluklu' in w.alerts[-1] and '1 nesnenin yüksekliği sıfır değil' in w.alerts[-1], 'temizlik özeti', w.alerts[-1])
# Z sıfırlama + sıfırlanınca ortaya çıkan kopya
w = dunya(); a = cizgi(w, (0, 0), (100, 0)); y = cizgi(w, (0, 0), (100, 0), z=7.0); pz = cok(w, [(0, 0), (5, 0), (5, 5)], yuk=3.0)
w.selections = [[a, y, pz]]; w.inputs = ['e', 'e', 'h']
w.run('C:EATEMIZLE')
canli = [r[0] for r in w.live()]
ok(len([e2 for e2 in (a, y) if e2 in canli]) == 1 and w.dxf(pz, 38) == 0.0, 'Z sıfırlandı, sonra kopya yakalandı', w.alerts[-1])
ok(not [c2 for c2 in w.commands if c2[0] == '_.-PURGE'], 'PURGE istenmedi')
w = dunya(); w.selections = [None]; w.run('C:EATEMIZLE'); ok('boş' in w.alerts[-1], 'boş çizim')

# ======================================================================= 5) katman, alan
print('5) katmanlar ve alan')
w = dunya(); w.tables['LAYER']['Duvar'] = {}
w.run('C:EAKATMAN')
ok('13 katman eklendi, 1 katman zaten vardı' in w.alerts[-1], 'katman özeti', w.alerts[-1])
ok(w.tables['LAYER']['AKS'][62] == 1 and w.tables['LAYER']['MOBILYA'][370] == 9, 'katman özellikleri')
w = dunya(); r1 = cok(w, [(0, 0), (500, 0), (500, 400), (0, 400)]); r2 = cok(w, [(1000, 0), (1000, 300), (1200, 300), (1200, 0)])
yc = cok(w, [(2000, 0), (2200, 0)], bombe=[1.0, 1.0])      # iki yarım yaydan tam daire, r = 100
acik = cok(w, [(0, 0), (5, 5)], kapali=False)
w.selections = [[r1, r2, yc, acik]]; w.inputs = ['']
w.run('C:EAALAN')
yz = [dd for e2, dd, d in nesneler(w, 'TEXT')]
ok([t[1] for t in yz] == ['20 m²', '6 m²', '3,14 m²'], 'alan yazıları', [t[1] for t in yz])
ok(yz[0][10][:2] == [250.0, 200.0] and yz[0][40] == 20.0 and yz[0][7] == 'EA' and yz[0][72] == 1, 'alan yazısı ortada, EA stiliyle', yz[0])
ok('arial.ttf' == w.tables['STYLE']['EA'][3], 'EA yazı stili Arial')
ok(any('Toplam: 29,14 m²' in s for s in w.out), 'toplam alan', w.out[-3:])
w = dunya(birim='m'); r1 = cok(w, [(0, 0), (5, 0), (5, 4), (0, 4)]); w.selections = [[r1]]; w.inputs = ['']; w.run('C:EAALAN')
ok(nesneler(w, 'TEXT')[0][1][1] == '20 m²' and yakin(nesneler(w, 'TEXT')[0][1][40], 0.2), 'metre biriminde alan', nesneler(w, 'TEXT')[0][1])

# ======================================================================= 6) pafta ve PDF
print('6) pafta ve PDF')
w = dunya()
w.inputs = ['A1', 'Y', '100', 'Konut Projesi', 'Ebru', 'Stüdyo 5', (1000, 2000, 0)]
w.run('C:EAPAFTA')
kg = nesneler(w, 'LWPOLYLINE', 'PAFTA-KAGIT')
ok(len(kg) == 1, 'kâğıt kenarı')
ps = [cdr(g) for g in kg[0][2] if car(g) == 10]
ok(ps[0] == [1000.0, 2000.0] and ps[2] == [1000.0 + 8410, 2000.0 + 5940], 'A1 yatay 1/100 cm: 8410 x 5940', ps)
xd = [g for g in kg[0][2] if car(g) == -3]
ok(len(xd) == 1, 'çerçevede pafta bilgisi (xdata)')
ic = nesneler(w, 'LWPOLYLINE', 'PAFTA')
ok(len(ic) == 2, 'iç çerçeve + künye kutusu')
T2 = {dd[1]: dd for e2, dd, d in nesneler(w, 'TEXT', 'PAFTA')}
ok(set(T2) == {'Konut Projesi', 'Ebru', 'Stüdyo 5', 'ÖLÇEK 1/100', '29.12.2026'}, 'künye yazıları', list(T2))
ok(T2['Konut Projesi'][40] == 50.0 and T2['Ebru'][40] == 30.0, 'yazı yükseklikleri 5 mm / 3 mm (ölçekli)')
kx0 = 1000 + 8410 - 100 - 1800
ok(all(kx0 <= dd[10][0] <= kx0 + 1800 and 2100 <= dd[10][1] <= 2100 + 320 for dd in T2.values()), 'künye yazıları kutunun içinde')
resim(w, 'pafta')
# PDF: çerçeveye tıkla
w.inputs = [(kg[0][0], (1000, 2500, 0)), '']
w.sysvar['OSMODE'] = 191
w.run('C:EAPDF')
plot = [c2 for c2 in w.commands if c2[0] == '_.-PLOT']
ok(len(plot) == 1, 'PLOT çağrıldı')
if plot:
    c2 = plot[0]
    ok(c2[1:8] == ['_Yes', 'Model', 'DWG To PDF.pc3', 'ISO full bleed A1 (841.00 x 594.00 MM)', '_Millimeters', '_Landscape', '_No'], 'plot başı', c2[1:8])
    ok(c2[8] == '_Window' and c2[9] == [1000.0, 2000.0, 0.0] and c2[10] == [9410.0, 7940.0, 0.0], 'plot penceresi', c2[8:11])
    ok(c2[11] == '1=10' and c2[12:17] == ['_Center', '_Yes', 'monochrome.ctb', '_Yes', '_A'], 'plot ölçeği 1 mm = 10 birim ve stil', c2[11:17])
    ok(c2[17].endswith('proje-A1-20261229-153045.pdf') and c2[18:] == ['_No', '_Yes'], 'plot dosyası', c2[17:])
    ok(len(c2) == 20, 'plot argüman sayısı 19 + komut', len(c2))
ok('PDF kaydedildi' in w.alerts[-1], 'PDF başarı iletisi', w.alerts[-1])
ok(w.sysvar['OSMODE'] == 191 and w.sysvar['BACKGROUNDPLOT'] == 2 and w.sysvar['CMDECHO'] == 1, 'sistem değişkenleri geri yüklendi', w.sysvar)
# PDF: pencereyle, dikey A3, renkli, mm, STB çizim; dosya oluşmazsa uyarı
w = dunya(birim='mm'); w.sysvar['PSTYLEMODE'] = 0; w.plot_creates_file = False; w.sysvar['CDATE'] = 20270101.0905
w.inputs = [None, (0, 0, 0), (14850, 21000, 0), 'A3', 'D', '50', 'R']
w.run('C:EAPDF')
c2 = [c3 for c3 in w.commands if c3[0] == '_.-PLOT'][0]
ok(c2[4] == 'ISO full bleed A3 (297.00 x 420.00 MM)' and c2[6] == '_Portrait' and c2[11] == '1=50' and c2[14] == 'acad.stb', 'dikey A3 1/50 mm renkli STB', c2)
ok(c2[17].endswith('proje-A3-20270101-090500.pdf'), 'zaman damgası sıfır dolgulu', c2[17])
ok('PDF kaydedilemedi' in w.alerts[-1] and '1 mm = 50 units' in w.alerts[-1], 'PDF başarısızlık iletisi', w.alerts[-1])
w = dunya(); w.sysvar['CTAB'] = 'Layout1'; w.run('C:EAPDF'); ok('Model sekmesi' in w.alerts[-1], 'layout sekmesinde uyarı')
w = dunya(); w.inputs = [None, None]; w.run('C:EAPDF'); ok(not w.commands or all(c3[0] != '_.-PLOT' for c3 in w.commands), 'vazgeçince plot yok')

# ======================================================================= 7) lazer DXF
print('7) lazer DXF')
w = dunya(); w.activex = True
a = cizgi(w, (0, 0), (100, 0), 'KESIM')
p = cok(w, [(0, 0), (50, 0), (50, 30), (0, 30)], katman='KESIM')
yv = cok(w, [(200, 0), (300, 0)], bombe=[1.0, 1.0], katman='KESIM')
ci = w.add([Dot(0, 'CIRCLE'), Dot(8, 'KAZIMA'), [10, 10.0, 10.0, 0.0], Dot(40, 5.0)])
ar = w.add([Dot(0, 'ARC'), Dot(8, 'KESIM'), [10, 0.0, 0.0, 0.0], Dot(40, 10.0), Dot(50, 0.0), Dot(51, math.pi / 2)])
el = w.add([Dot(0, 'ELLIPSE'), Dot(8, 'KESIM'), [10, 500.0, 0.0, 0.0], [11, 40.0, 0.0, 0.0], Dot(40, 0.5), Dot(41, 0.0), Dot(42, 2 * math.pi)])
sp = w.add([Dot(0, 'SPLINE'), Dot(8, 'KESIM'), Dot(70, 0), [11, 0.0, 100.0, 0.0], [11, 50.0, 120.0, 0.0], [11, 100.0, 100.0, 0.0]])
op = w.add([Dot(0, 'POLYLINE'), Dot(8, 'KESIM'), Dot(70, 1), [10, 0.0, 0.0, 0.0]])
for q in [(600, 0), (650, 0), (650, 50)]:
    w.add([Dot(0, 'VERTEX'), Dot(8, 'KESIM'), [10, float(q[0]), float(q[1]), 0.0], Dot(42, 0.0)])
w.add([Dot(0, 'SEQEND'), Dot(8, 'KESIM')])
blk = w.add([Dot(0, 'INSERT'), Dot(8, '0'), Dot(2, 'KAPI'), [10, 0.0, 0.0, 0.0]])
blk2 = w.add([Dot(0, 'INSERT'), Dot(8, '0'), Dot(2, 'KAPI'), [10, 9.0, 0.0, 0.0]])
ht = w.add([Dot(0, 'HATCH'), Dot(8, '0')])
yol = os.path.join(OUT, 'deneme-lazer.dxf')
w.selections = [[a, p, yv, ci, ar, el, sp, op, blk, blk2, ht]]; w.inputs = [yol, 'e']
w.run('C:EALAZER')
ok(os.path.isfile(yol), 'DXF dosyası yazıldı')
ok('8 nesne yazıldı' in w.alerts[-1] and '2 INSERT' in w.alerts[-1] and '1 HATCH' in w.alerts[-1], 'lazer özeti', w.alerts[-1])
ok(w.started and w.started[-1] == ['explorer', 'https://mbilalkelleci.github.io/atolye/#/lazer'], 'lazer aracı açılır', w.started)
dx = io.open(yol, encoding='utf-8').read().split('\n')
ok(dx[:4] == ['0', 'SECTION', '2', 'HEADER'] and dx[-3:] == ['0', 'EOF', ''], 'DXF başı ve sonu', (dx[:4], dx[-3:]))
ok(len([i for i in range(0, len(dx) - 1, 2) if not dx[i].lstrip('-').isdigit()]) == 0, 'DXF: her çift kod + değer')
w = dunya(); w.selections = [[cizgi(w, (0, 0), (1, 1))]]; w.inputs = [None]; w.run('C:EALAZER'); ok(any('Vazgeçildi' in s for s in w.out), 'kaydetme penceresi iptal')
w = dunya(); a = cizgi(w, (0, 0), (1, 1)); w.selections = [[a]]; w.inputs = [os.path.join(OUT, 'yok-klasor', 'x.dxf')]; w.run('C:EALAZER'); ok('yazılamadı' in w.alerts[-1], 'yazılamayan klasör')
# ActiveX yokken eğri atlanır
w = dunya(); sp = w.add([Dot(0, 'SPLINE'), Dot(8, 'K'), Dot(70, 0), [11, 0.0, 0.0, 0.0], [11, 5.0, 5.0, 0.0]])
w.selections = [[sp]]; w.inputs = [os.path.join(OUT, 'egri.dxf'), 'h']; w.run('C:EALAZER')
ok('0 nesne yazıldı' in w.alerts[-1] and '1 SPLINE' in w.alerts[-1] and not w.started, 'ActiveX yokken eğri atlanır', w.alerts[-1])

# ======================================================================= 8) menü, yardım, güncelleme, hata
print('8) menü, güncelleme, hata yakalama')
w = dunya()
w.inputs = ['K']; w.run('C:EA'); ok('katman eklendi' in w.alerts[-1], 'EA > Katman')
w.inputs = ['y']; w.run('C:EA'); ok(w.started[-1][1].endswith('#/kilavuz/autocad'), 'EA > Yardim', w.started)
w.inputs = [None]; w.run('C:EA')
w.inputs = ['B', 'MI']; w.run('C:EA'); ok(w.env['EbruAtolye_birim'] == 'mm', 'EA > Birim')
w.out.clear(); w.inputs = ['G']; w.run('C:EA'); ok(any('denetlenemedi' in s for s in w.out), 'güncelleme: ActiveX yok', w.out)
# yeni sürüm var: açılışta haber, EAGUNCELLE ile kur
yeni_kod = KOD.replace('(setq ea:surum "1.0.0")', '(setq ea:surum "1.0.1")')
w = dunya(yukle=False)
w.http = {'https://mbilalkelleci.github.io/atolye/autocad/surum.json': '{"version":"1.0.1","notlar":"x"}',
          'https://mbilalkelleci.github.io/atolye/autocad/ebru_atolye.lsp': yeni_kod}
w.load_text(KOD)
ok(any('yeni sürüm 1.0.1 hazır' in s for s in w.out), 'açılışta yeni sürüm haberi', w.out)
w.out.clear(); w.run('C:EAGUNCELLE')
ok(w.g['EA:SURUM'] == '1.0.1' and any('1.0.1 kuruldu' in s for s in w.out), 'EAGUNCELLE yeni sürümü kurar', w.out)
onb = os.path.join(w.env['APPDATA'], 'EbruAtolye', 'ebru_atolye.lsp')
ok(os.path.isfile(onb) and w.env['EbruAtolye_onbellek-surum'] == '1.0.1', 'yeni sürüm önbelleğe yazıldı')
# sonraki açılış: eski dosya yüklenir, önbellekteki yeni sürüm devralır
w.g['EA:SURUM'] = None; w.out.clear(); w.http = None
w.load_text(KOD)
ok(w.g['EA:SURUM'] == '1.0.1' and any('1.0.1 yüklendi' in s for s in w.out) and len([s for s in w.out if 'yüklendi' in s]) == 1, 'açılışta önbellekteki sürüm devralır', w.out)
# bozuk indirme reddedilir
w = dunya(yukle=False)
w.http = {'https://mbilalkelleci.github.io/atolye/autocad/surum.json': '{"version":"2.0.0"}',
          'https://mbilalkelleci.github.io/atolye/autocad/ebru_atolye.lsp': '<html>404</html>'}
w.load_text(KOD); w.out.clear(); w.run('C:EAGUNCELLE')
ok(w.g['EA:SURUM'] == '1.0.0' and any('indirilemedi' in s for s in w.out), 'bozuk indirme kurulmaz', w.out)
# güncel
w = dunya(yukle=False); w.http = {'https://mbilalkelleci.github.io/atolye/autocad/surum.json': '{"version":"1.0.0"}'}
w.load_text(KOD); w.out.clear(); w.run('C:EAGUNCELLE'); ok(any('güncel' in s for s in w.out), 'güncel iletisi', w.out)
# hata yakalama: işlem ortasında hata -> geri alma grubu kapanır, ayarlar döner
for cs in (False, True):
    w = dunya(); e = cok(w, [(0, 0), (500, 0), (500, 400), (0, 400)])
    if cs:
        w.g['COMMAND-S'] = w.g['COMMAND']
    w.g['EA:DUVAR-CIZ'] = None   # işlevi boz: "no function definition" hatası üretir
    w.selections = [[e]]; w.inputs = ['20', 'O', '0', 'h']
    w.sysvar['CMDECHO'] = 1
    w.run('C:EADUVAR')
    ok(not w.undo_open and w.sysvar['CMDECHO'] == 1 and w.g.get('*ERROR*') is None, 'hata sonrası toparlanma (command-s=%s)' % cs)
    ok(any('Bir sorun oldu' in s for s in w.out), 'hata iletisi', w.out[-2:])
# Esc (iptal) sessiz geçer
def iptal(*a): raise LispError('Function cancelled')
w = dunya(); w.g['EA:DUVAR-CIZ'] = iptal
e = cizgi(w, (0, 0), (1, 0)); w.selections = [[e]]; w.inputs = ['20', 'O', '0', 'h']; w.out.clear(); w.run('C:EADUVAR')
ok(not any('sorun' in s for s in w.out) and not w.undo_open and w.g.get('*ERROR*') is None, 'Esc sessizce toparlanır', w.out)
# geri alma kapalıyken (UNDOCTL 0) UNDO komutu hiç çağrılmaz
w = dunya(); w.sysvar['UNDOCTL'] = 0; e = cizgi(w, (0, 0), (300, 0)); w.selections = [[e]]; w.inputs = ['20', 'O', '0', 'h']; w.run('C:EADUVAR')
ok(not [c2 for c2 in w.commands if c2[0] == '_.UNDO'] and len(cizgiler(w, 'DUVAR')) == 4, 'UNDO kapalıyken de çalışır')
# ilk kullanımda birim sorulur
w = dunya(birim=None); e = cizgi(w, (0, 0), (3, 0)); w.selections = [[e]]; w.inputs = ['ME', '20', 'O', '0', 'h']; w.run('C:EADUVAR')
L = cizgiler(w, 'DUVAR'); ok(var_mi(L, (0, 0.1), (3, 0.1)), 'ilk kullanımda birim sorulur; metre: 20 cm = 0.2', L)

# uçtan uca: duvar + kapı çiz, DUVAR katmanını lazer DXF'ine yaz (uygulamanın okuyucusuyla ayrıca denenir)
w = dunya(); e = cok(w, [(0, 0), (500, 0), (500, 400), (0, 400)]); duvar(w, [e], konum='O')
w.selections = [[r[0] for r in nesneler(w, 'LINE', 'DUVAR')]]; w.inputs = [os.path.join(OUT, 'oda-lazer.dxf'), 'h']; w.run('C:EALAZER')
ok('8 nesne yazıldı' in w.alerts[-1], 'oda duvarları DXF', w.alerts[-1])

# kapsama: hiç çalışmayan işlev var mı
calismayan = sorted(n for n in tanimli if n not in CAGRILAR)
print('hiç çalışmayan işlevler:', calismayan)
print('\n%d denetim geçti, %d hata' % (gecen, len(hatalar)))
for h in hatalar: print(' -', h)
sys.exit(1 if hatalar else 0)
