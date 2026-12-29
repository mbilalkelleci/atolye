# Küçük AutoLISP taklitçisi: eklentiyi sahte bir çizim veritabanı üzerinde çalıştırıp sınamak için.
# Yalnızca eklentinin kullandığı alt küme. Sözdizimi ve anlam AutoLISP'e sadık tutulmaya çalışıldı
# (dinamik kapsam, tamsayı bölmesi, noktalı çiftler, nil = boş liste).
import math, os, re, io, sys


class LispError(Exception):
    pass


class Sym:
    __slots__ = ('name',)
    _tab = {}

    def __new__(cls, name):
        name = name.upper()
        s = cls._tab.get(name)
        if s is None:
            s = object.__new__(cls)
            s.name = name
            cls._tab[name] = s
        return s

    def __repr__(self):
        return self.name


class Dot:
    __slots__ = ('car', 'cdr')

    def __init__(self, a, d):
        self.car, self.cdr = a, d

    def __eq__(self, o):
        return isinstance(o, Dot) and lisp_equal(self.car, o.car) and lisp_equal(self.cdr, o.cdr)

    def __repr__(self):
        return '(%r . %r)' % (self.car, self.cdr)


class Ename:
    def __init__(self, n):
        self.n = n

    def __repr__(self):
        return '<Ename %d>' % self.n


class SelSet(list):
    pass


class CatchErr:
    def __init__(self, msg):
        self.msg = msg


class LFile:
    def __init__(self, f):
        self.f = f


T = Sym('T')
QUOTE, FUNCTION, LAMBDA = Sym('QUOTE'), Sym('FUNCTION'), Sym('LAMBDA')
SLASH = Sym('/')


def lisp_equal(a, b, fuzz=0.0):
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) <= fuzz
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(lisp_equal(x, y, fuzz) for x, y in zip(a, b))
    if isinstance(a, Dot) and isinstance(b, Dot):
        return lisp_equal(a.car, b.car, fuzz) and lisp_equal(a.cdr, b.cdr, fuzz)
    if isinstance(a, str) and isinstance(b, str):
        return a == b
    return a is b


# ---------------------------------------------------------------- okuyucu
TOKEN = re.compile(r'''\s+|;[^\n]*|(\()|(\))|(')|("(?:\\.|[^"\\])*")|([^\s()'";]+)''')


def unescape(s):
    out, i = [], 0
    while i < len(s):
        c = s[i]
        if c == '\\' and i + 1 < len(s):
            n = s[i + 1]
            if n == 'n': out.append('\n'); i += 2
            elif n == 'r': out.append('\r'); i += 2
            elif n == 't': out.append('\t'); i += 2
            elif n == 'e': out.append('\x1b'); i += 2
            elif n in '\\"': out.append(n); i += 2
            elif n == 'U' and s[i + 2:i + 3] == '+' and re.fullmatch(r'[0-9A-Fa-f]{4}', s[i + 3:i + 7] or ''):
                out.append(chr(int(s[i + 3:i + 7], 16))); i += 7
            elif n.isdigit():
                m = re.match(r'[0-7]{1,3}', s[i + 1:])
                out.append(chr(int(m.group(0), 8))); i += 1 + len(m.group(0))
            else:
                raise LispError('bilinmeyen kaçış: \\' + n)
        else:
            out.append(c); i += 1
    return ''.join(out)


NUM_INT = re.compile(r'[+-]?\d+$')
NUM_REAL = re.compile(r'[+-]?(\d+\.\d*|\d*\.\d+|\d+)([eE][+-]?\d+)?$')


def atom(tok):
    if NUM_INT.match(tok):
        return int(tok)
    if NUM_REAL.match(tok) and any(ch.isdigit() for ch in tok):
        return float(tok)
    return Sym(tok)


def read_all(text):
    toks = []
    pos = 0
    while pos < len(text):
        m = TOKEN.match(text, pos)
        if not m:
            raise LispError('okunamadı: ' + text[pos:pos + 30])
        pos = m.end()
        if m.group(1): toks.append('(')
        elif m.group(2): toks.append(')')
        elif m.group(3): toks.append("'")
        elif m.group(4) is not None: toks.append(('s', unescape(m.group(4)[1:-1])))
        elif m.group(5): toks.append(('a', m.group(5)))
    i = 0

    def rd():
        nonlocal i
        if i >= len(toks):
            raise LispError('beklenmeyen dosya sonu (parantez eksik)')
        t = toks[i]; i += 1
        if t == '(':
            items = []
            while True:
                if i >= len(toks):
                    raise LispError('kapanmayan parantez')
                if toks[i] == ')':
                    i += 1
                    break
                if toks[i] == ('a', '.') and len(items) == 1:
                    i += 1
                    d = rd()
                    if toks[i] != ')':
                        raise LispError('noktalı çift bozuk')
                    i += 1
                    if d is None:
                        return [items[0]]
                    if isinstance(d, list):
                        return [items[0]] + d
                    return Dot(items[0], d)
                items.append(rd())
            return items or None
        if t == ')':
            raise LispError('fazla kapanış parantezi')
        if t == "'":
            return [QUOTE, rd()]
        if t[0] == 's':
            return t[1]
        v = atom(t[1])
        return None if v is Sym('NIL') else v

    forms = []
    while i < len(toks):
        forms.append(rd())
    return forms


# ---------------------------------------------------------------- yorumlayıcı
class Usubr:
    def __init__(self, params, locs, body, name='lambda'):
        self.params, self.locs, self.body, self.name = params, locs, body, name


class World:
    """Sahte AutoCAD: çizim veritabanı, sistem değişkenleri, kullanıcı girdileri."""

    def __init__(self):
        self.g = {}                     # değişkenler (dinamik kapsam: tek sözlük + kaydet/geri yükle)
        self.ents = []                  # [ename, data, silindi]
        self.tables = {'LAYER': {'0': {}}, 'STYLE': {'Standard': {}}, 'LTYPE': {'Continuous': {}}, 'APPID': {}}
        self.sysvar = {'CMDECHO': 1, 'OSMODE': 191, 'UNDOCTL': 53, 'INSUNITS': 0, 'CTAB': 'Model', 'ERRNO': 0,
                       'CDATE': 20261229.153045, 'DWGPREFIX': '', 'DWGNAME': 'proje.dwg', 'PSTYLEMODE': 1,
                       'BACKGROUNDPLOT': 2, 'CMDACTIVE': 0, 'DIMZIN': 8, 'AREA': 0.0}
        self.env = {}
        self.inputs = []                # sıradaki kullanıcı yanıtları
        self.selections = []            # sıradaki (ssget) sonuçları
        self.prompts = []               # sorulan sorular
        self.out = []                   # princ / prompt çıktısı
        self.alerts = []
        self.commands = []
        self.started = []
        self.initget = None
        self.http = None                # url -> metin (None: ActiveX yok)
        self.plot_creates_file = True
        self.calls = {}                 # çağrılan kullanıcı işlevleri (kapsama)
        self.depth = 0
        self.install()

    # ---- veritabanı
    def add(self, data):
        e = Ename(len(self.ents) + 1)
        self.ents.append([e, data, False])
        return e

    def rec(self, e):
        if not isinstance(e, Ename):
            raise LispError('bad argument type: lentityp ' + repr(e))
        return self.ents[e.n - 1]

    def live(self):
        return [r for r in self.ents if not r[2]]

    def dxf(self, e, code):
        for g in self.rec(e)[1]:
            if car(g) == code:
                return cdr(g)
        return None

    # ---- değerlendirme
    def ev(self, x):
        if isinstance(x, Sym):
            if x is T:
                return T
            return self.g.get(x.name)
        if not isinstance(x, list):
            return x
        head = x[0]
        if isinstance(head, Sym):
            sf = SPECIAL.get(head.name)
            if sf:
                return sf(self, x)
            fn = self.g.get(head.name)
            if fn is None:
                raise LispError('no function definition: ' + head.name)
        elif isinstance(head, list) and head and head[0] is LAMBDA:
            fn = make_lambda(head)
        else:
            raise LispError('bad function: ' + repr(head))
        args = [self.ev(a) for a in x[1:]]
        return self.apply(fn, args)

    def apply(self, fn, args):
        if isinstance(fn, Sym):
            f2 = self.g.get(fn.name)
            if f2 is None:
                raise LispError('no function definition: ' + fn.name)
            fn = f2
        if isinstance(fn, list) and fn and fn[0] is LAMBDA:
            fn = make_lambda(fn)
        if callable(fn):
            return fn(*args)
        if isinstance(fn, Usubr):
            if len(args) != len(fn.params):
                raise LispError('%s: %s argüman bekler, %d verildi' % (fn.name, len(fn.params), len(args)))
            self.calls[fn.name] = self.calls.get(fn.name, 0) + 1
            names = [p.name for p in fn.params] + [l.name for l in fn.locs]
            saved = [(n, self.g.get(n)) for n in names]
            for p, a in zip(fn.params, args):
                self.g[p.name] = a
            for l in fn.locs:
                self.g[l.name] = None
            self.depth += 1
            if self.depth > 400:
                raise LispError('çok derin özyineleme')
            try:
                r = None
                for form in fn.body:
                    r = self.ev(form)
                return r
            finally:
                self.depth -= 1
                for n, v in saved:
                    self.g[n] = v
        raise LispError('bad function: ' + repr(fn))

    def load_text(self, text):
        r = None
        for form in read_all(text):
            r = self.ev(form)
        return r

    def run(self, name):
        """Komutu çalıştırır; hata olursa AutoCAD gibi *error* işleyicisini çağırır."""
        try:
            return self.apply(Sym(name), [])
        except LispError as e:
            h = self.g.get('*ERROR*')
            self.last_error = str(e)
            if h is None:
                raise
            self.apply(h, [str(e)])
            return None

    # ---- girdi
    def next_input(self, what, prompt):
        self.prompts.append((what, prompt))
        if not self.inputs:
            raise LispError('SINAMA: girdi kuyruğu boş (%s: %s)' % (what, prompt))
        return self.inputs.pop(0)

    # ---- yerleşikler
    def install(self):
        g = self.g
        w = self
        g['PI'] = math.pi

        def num(v):
            if isinstance(v, bool) or not isinstance(v, (int, float)):
                raise LispError('bad argument type: numberp: ' + repr(v))
            return v

        def add(*a): return sum(num(v) for v in a) if a else 0

        def sub(*a):
            if len(a) == 1: return -num(a[0])
            r = num(a[0])
            for v in a[1:]: r -= num(v)
            return r

        def mul(*a):
            r = 1
            for v in a: r *= num(v)
            return r

        def div(*a):
            r = num(a[0])
            for v in a[1:]:
                num(v)
                if v == 0: raise LispError('divide by zero')
                if isinstance(r, int) and isinstance(v, int):
                    q = abs(r) // abs(v)
                    r = q if (r >= 0) == (v >= 0) else -q
                else:
                    r = r / v
            return r

        def rem(a, b):
            num(a); num(b)
            if isinstance(a, int) and isinstance(b, int):
                return int(math.fmod(a, b))
            return math.fmod(a, b)

        def cmp(op):
            def f(*a):
                for x, y in zip(a, a[1:]):
                    if isinstance(x, str) != isinstance(y, str):
                        raise LispError('bad argument type: karşılaştırma ' + repr((x, y)))
                    if x is None or y is None:
                        raise LispError('bad argument type: nil karşılaştırma')
                    if not op(x, y): return None
                return T
            return f

        def eqn(*a):
            for x, y in zip(a, a[1:]):
                if isinstance(x, (int, float)) and isinstance(y, (int, float)):
                    if x != y: return None
                elif isinstance(x, str) and isinstance(y, str):
                    if x != y: return None
                elif x is not y:
                    return None
            return T

        g['+'] = add; g['-'] = sub; g['*'] = mul; g['/'] = div; g['REM'] = rem
        g['1+'] = lambda a: num(a) + 1
        g['1-'] = lambda a: num(a) - 1
        g['<'] = cmp(lambda x, y: x < y); g['>'] = cmp(lambda x, y: x > y)
        g['<='] = cmp(lambda x, y: x <= y); g['>='] = cmp(lambda x, y: x >= y)
        g['='] = eqn
        g['/='] = lambda a, b: None if eqn(a, b) else T
        g['ABS'] = lambda a: abs(num(a))
        g['MIN'] = lambda *a: min(num(v) for v in a)
        g['MAX'] = lambda *a: max(num(v) for v in a)
        g['SIN'] = lambda a: math.sin(num(a)); g['COS'] = lambda a: math.cos(num(a))
        g['ATAN'] = lambda a, b=None: math.atan(num(a)) if b is None else math.atan2(a, b)
        g['SQRT'] = lambda a: math.sqrt(num(a))
        g['FIX'] = lambda a: int(num(a)); g['FLOAT'] = lambda a: float(num(a))
        g['LOGAND'] = lambda *a: __import__('functools').reduce(lambda x, y: x & y, a)
        g['NOT'] = g['NULL'] = lambda a: T if a is None else None
        g['EQ'] = lambda a, b: T if (a is b or (isinstance(a, (int, float, str)) and not isinstance(a, bool) and type(a) == type(b) and a == b)) else None
        g['EQUAL'] = lambda a, b, f=0.0: T if lisp_equal(a, b, f) else None
        g['CAR'] = car; g['CDR'] = cdr
        g['CADR'] = lambda x: car(cdr(x)); g['CADDR'] = lambda x: car(cdr(cdr(x)))
        g['CDDR'] = lambda x: cdr(cdr(x)); g['CAAR'] = lambda x: car(car(x)); g['CDAR'] = lambda x: cdr(car(x))
        g['LIST'] = lambda *a: list(a) or None
        g['CONS'] = cons
        g['APPEND'] = lambda *a: (sum((lst(v) for v in a), []) or None)
        g['REVERSE'] = lambda a: (lst(a)[::-1] or None)
        g['LENGTH'] = lambda a: len(lst(a))
        g['LAST'] = lambda a: lst(a)[-1] if a else None

        def nth(n, l):
            l = lst(l)
            if not isinstance(n, int) or n < 0: raise LispError('bad argument type: nth')
            return l[n] if n < len(l) else None
        g['NTH'] = nth

        def member(x, l):
            l = lst(l)
            for i, v in enumerate(l):
                if lisp_equal(x, v): return l[i:]
            return None
        g['MEMBER'] = member

        def assoc(k, l):
            for v in lst(l):
                if v is not None and lisp_equal(car(v), k): return v
            return None
        g['ASSOC'] = assoc
        g['SUBST'] = lambda new, old, l: [new if lisp_equal(v, old) else v for v in lst(l)] or None

        def mapcar(fn, *ls):
            ls = [lst(l) for l in ls]
            return [w.apply(fn, list(t)) for t in zip(*ls)] or None
        g['MAPCAR'] = mapcar
        g['APPLY'] = lambda fn, l: w.apply(fn, lst(l))

        def strcat(*a):
            for v in a:
                if not isinstance(v, str): raise LispError('bad argument type: stringp ' + repr(v))
            return ''.join(a)
        g['STRCAT'] = strcat
        g['STRLEN'] = lambda *a: sum(len(strarg(v)) for v in a)

        def substr(s, start, n=None):
            strarg(s)
            if not isinstance(start, int) or start < 1: raise LispError('bad argument value: substr start ' + repr(start))
            if start > len(s) + 1: raise LispError('bad argument value: substr start beyond end')
            if n is not None and (not isinstance(n, int) or n < 0): raise LispError('bad argument value: substr length')
            return s[start - 1:] if n is None else s[start - 1:start - 1 + n]
        g['SUBSTR'] = substr
        g['STRCASE'] = lambda s, low=None: strarg(s).lower() if low else strarg(s).upper()
        g['ITOA'] = lambda n: str(intarg(n))

        def atoi(s):
            m = re.match(r'\s*[+-]?\d+', strarg(s))
            return int(m.group(0)) if m else 0
        g['ATOI'] = atoi

        def atof(s):
            m = re.match(r'\s*[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)', strarg(s))
            return float(m.group(0)) if m else 0.0
        g['ATOF'] = atof

        def distof(s, mode=2):
            s = strarg(s).strip()
            if re.fullmatch(r'[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?', s): return float(s)
            return None
        g['DISTOF'] = distof

        def rtos(x, mode=2, prec=4):
            num(x)
            if mode != 2: raise LispError('rtos: yalnızca mod 2')
            s = '%.*f' % (prec, x)
            dz = w.sysvar['DIMZIN']
            if dz & 8 and '.' in s:
                s = s.rstrip('0').rstrip('.')
            if dz & 4 and (s.startswith('0.') or s.startswith('-0.')):
                s = s.replace('0.', '.', 1)
            if s in ('-0', '-', ''): s = '0'
            return s
        g['RTOS'] = rtos

        def vl_string_search(pat, s, start=0):
            i = strarg(s).find(strarg(pat), start)
            return None if i < 0 else i
        g['VL-STRING-SEARCH'] = vl_string_search

        def vl_sort(l, fn):
            import functools
            l = lst(l)

            def c(a, b):
                if w.apply(fn, [a, b]) is not None: return -1
                if w.apply(fn, [b, a]) is not None: return 1
                return 0
            out = sorted(l, key=functools.cmp_to_key(c))
            # AutoLISP'in bilinen huyu: birbirine eşit (equal) öğelerin kopyalarını atabilir
            ded = []
            for v in out:
                if not any(lisp_equal(v, u) for u in ded[-1:]): ded.append(v)
            return ded or None
        g['VL-SORT'] = vl_sort
        g['VL-REMOVE-IF'] = lambda fn, l: [v for v in lst(l) if w.apply(fn, [v]) is None] or None
        g['VL-FILENAME-BASE'] = lambda p: os.path.splitext(os.path.basename(strarg(p).replace('\\', '/')))[0]

        def vl_mkdir(p):
            try:
                os.makedirs(strarg(p)); return T
            except OSError:
                return None
        g['VL-MKDIR'] = vl_mkdir

        def catch_apply(fn, args):
            try:
                return w.apply(fn, lst(args))
            except LispError as e:
                return CatchErr(str(e))
        g['VL-CATCH-ALL-APPLY'] = catch_apply
        g['VL-CATCH-ALL-ERROR-P'] = lambda v: T if isinstance(v, CatchErr) else None

        def vl_load_com():
            if w.http is None and not getattr(w, 'activex', False):
                return None
            g[':VLAX-FALSE'] = Sym(':vlax-false'); g[':VLAX-TRUE'] = Sym(':vlax-true')

            class Http:
                url = None
            def create(progid):
                if progid != 'WinHttp.WinHttpRequest.5.1': raise LispError('ActiveX: ' + progid)
                return Http()
            def invoke(o, meth, *a):
                m = meth.name
                if m == 'OPEN': o.url = a[1]
                elif m == 'SEND':
                    if o.url not in w.http: raise LispError('Automation Error. sunucu bulunamadı')
                elif m != 'SETTIMEOUTS': raise LispError('ActiveX yöntem: ' + m)
                return None
            def getp(o, prop):
                if prop.name == 'STATUS': return 200
                if prop.name == 'RESPONSETEXT': return w.http[o.url]
                raise LispError('ActiveX özellik: ' + prop.name)
            g['VLAX-CREATE-OBJECT'] = create; g['VLAX-INVOKE-METHOD'] = invoke
            g['VLAX-GET-PROPERTY'] = getp; g['VLAX-RELEASE-OBJECT'] = lambda o: None
            # eğri örnekleme: sınamada SPLINE = (11 ...) uydurma noktalarından geçen kırık çizgi
            def cpts(e): return [cdr(gp) for gp in w.rec(e)[1] if car(gp) == 11]
            g['VLAX-CURVE-GETSTARTPARAM'] = lambda e: 0.0
            g['VLAX-CURVE-GETENDPARAM'] = lambda e: float(len(cpts(e)) - 1)
            def at(e, p):
                ps = cpts(e); i = min(int(p), len(ps) - 2); f = p - i
                return [ps[i][k] + (ps[i + 1][k] - ps[i][k]) * f for k in range(3)]
            g['VLAX-CURVE-GETPOINTATPARAM'] = at
            return None
        g['VL-LOAD-COM'] = vl_load_com

        def pt(p):
            p = lst(p)
            if len(p) < 2 or not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in p):
                raise LispError('bad argument type: nokta ' + repr(p))
            return p
        g['DISTANCE'] = lambda a, b: math.dist(pad(pt(a)), pad(pt(b))) if len(pt(a)) == 3 and len(pt(b)) == 3 else math.hypot(pt(a)[0] - pt(b)[0], pt(a)[1] - pt(b)[1])

        def angle(a, b):
            a, b = pt(a), pt(b)
            r = math.atan2(b[1] - a[1], b[0] - a[0])
            return r + 2 * math.pi if r < 0 else r
        g['ANGLE'] = angle

        def inters(p1, p2, p3, p4, onseg=T):
            p1, p2, p3, p4 = pt(p1), pt(p2), pt(p3), pt(p4)
            d1 = (p2[0] - p1[0], p2[1] - p1[1]); d2 = (p4[0] - p3[0], p4[1] - p3[1])
            den = d1[0] * d2[1] - d1[1] * d2[0]
            if abs(den) < 1e-14 * (math.hypot(*d1) * math.hypot(*d2) + 1e-300): return None
            s = ((p3[0] - p1[0]) * d2[1] - (p3[1] - p1[1]) * d2[0]) / den
            u = ((p3[0] - p1[0]) * d1[1] - (p3[1] - p1[1]) * d1[0]) / den
            if onseg is not None and not (-1e-12 <= s <= 1 + 1e-12 and -1e-12 <= u <= 1 + 1e-12): return None
            r = [p1[0] + s * d1[0], p1[1] + s * d1[1]]
            return r + [0.0] if len(p1) == 3 else r
        g['INTERS'] = inters
        g['TRANS'] = lambda p, a, b: list(pt(p))
        g['TYPE'] = lambda v: (None if v is None else Sym('STR') if isinstance(v, str) else Sym('INT') if isinstance(v, int)
                               else Sym('REAL') if isinstance(v, float) else Sym('LIST') if isinstance(v, (list, Dot))
                               else Sym('ENAME') if isinstance(v, Ename) else Sym('SYM') if isinstance(v, Sym) else Sym('USUBR'))

        # ---- çıktı / girdi
        def princ(v=None, f=None):
            if f is not None:
                if not isinstance(f, LFile): raise LispError('bad argument type: FILE')
                f.f.write(v if isinstance(v, str) else repr(v)); return v
            if v is not None: w.out.append(v if isinstance(v, str) else repr(v))
            return v
        g['PRINC'] = princ
        g['PROMPT'] = lambda s: (w.out.append(strarg(s)), None)[1]
        g['ALERT'] = lambda s: (w.alerts.append(strarg(s)), None)[1]

        def initget(*a):
            w.initget = a
            return None
        g['INITGET'] = initget

        def getstring(*a):
            prompt = a[-1] if a and isinstance(a[-1], str) else ''
            v = w.next_input('getstring', prompt)
            if not isinstance(v, str): raise LispError('SINAMA: getstring için metin gerek: ' + repr(v))
            return v
        g['GETSTRING'] = getstring

        def getkword(prompt=''):
            ig, w.initget = w.initget, None
            kws = [k for k in (ig or ()) if isinstance(k, str)]
            if not kws: raise LispError('getkword: initget yok')
            words = kws[0].split()
            # istemde gösterilen seçenekler initget ile aynı mı
            m = re.search(r'\[([^\]]+)\]', prompt)
            if not m or m.group(1).split('/') != words:
                raise LispError('getkword: istemdeki seçenekler initget ile uyuşmuyor: %r / %r' % (prompt, words))
            abbr = [''.join(c for c in k if c.isupper() or c.isdigit()) or k for k in words]
            if len(set(a.upper() for a in abbr)) != len(abbr):
                raise LispError('getkword: kısaltmalar çakışıyor: ' + repr(abbr))
            v = w.next_input('getkword', prompt)
            if v is None or v == '': return None
            for k, ab in zip(words, abbr):
                if v.upper() == k.upper() or v.upper() == ab.upper(): return k
            raise LispError('SINAMA: geçersiz seçenek %r (%r)' % (v, words))
        g['GETKWORD'] = getkword

        def getpoint(*a):
            v = w.next_input('getpoint', a[-1] if a else '')
            return None if v is None else [float(c) for c in v]
        g['GETPOINT'] = getpoint; g['GETCORNER'] = getpoint

        def entsel(prompt=''):
            v = w.next_input('entsel', prompt)
            if v is None: w.sysvar['ERRNO'] = 52; return None
            if v == 'miss': w.sysvar['ERRNO'] = 7; return None
            return [v[0], [float(c) for c in v[1]]]
        g['ENTSEL'] = entsel
        g['GETFILED'] = lambda title, default, ext, flags: w.next_input('getfiled', title)

        def getvar(n):
            n = strarg(n).upper()
            if n not in w.sysvar: raise LispError('SINAMA: bilinmeyen sistem değişkeni ' + n)
            return w.sysvar[n]
        g['GETVAR'] = getvar

        def setvar(n, v):
            n = strarg(n).upper()
            if n not in w.sysvar: raise LispError('SINAMA: bilinmeyen sistem değişkeni ' + n)
            if v is None: raise LispError('setvar: nil değer ' + n)
            w.sysvar[n] = v
            return v
        g['SETVAR'] = setvar
        g['GETENV'] = lambda n: w.env.get(strarg(n))

        def setenv(n, v):
            w.env[strarg(n)] = strarg(v)
            return v
        g['SETENV'] = setenv

        # ---- nesneler
        def entget(e, apps=None):
            r = w.rec(e)
            if r[2]: return None
            data = [g2 for g2 in r[1] if apps is not None or car(g2) != -3]
            return [Dot(-1, e)] + data
        g['ENTGET'] = entget

        def check(data):
            d = lst(data)
            typ = None
            for g2 in d:
                if not isinstance(g2, (Dot, list)): raise LispError('entmake: bozuk grup ' + repr(g2))
                if not isinstance(car(g2), int): raise LispError('entmake: grup kodu sayı değil ' + repr(g2))
                if car(g2) == 0: typ = cdr(g2)
            if not isinstance(typ, str): raise LispError('entmake: tür yok')

            def need(code, kind):
                vs = [cdr(g2) for g2 in d if car(g2) == code]
                if not vs: raise LispError('entmake %s: grup %d eksik' % (typ, code))
                for v in vs:
                    if kind == 'p3':
                        if not (isinstance(v, list) and len(v) == 3 and all(isinstance(c, (int, float)) for c in v)):
                            raise LispError('entmake %s: grup %d 3B nokta değil: %r' % (typ, code, v))
                    elif kind == 'p2':
                        if not (isinstance(v, list) and len(v) in (2, 3) and all(isinstance(c, (int, float)) for c in v)):
                            raise LispError('entmake %s: grup %d nokta değil: %r' % (typ, code, v))
                    elif kind == 'n':
                        if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or abs(v) == float('inf'):
                            raise LispError('entmake %s: grup %d sayı değil: %r' % (typ, code, v))
                    elif kind == 's':
                        if not isinstance(v, str): raise LispError('entmake %s: grup %d metin değil: %r' % (typ, code, v))
                return vs
            for g2 in d:
                v = cdr(g2)
                if isinstance(v, list):
                    for c in v:
                        if isinstance(c, float) and (c != c or abs(c) == float('inf')):
                            raise LispError('entmake %s: sonsuz/NaN koordinat' % typ)
            if typ == 'LINE': need(10, 'p3'); need(11, 'p3')
            elif typ == 'LWPOLYLINE':
                n = need(90, 'n')[0]; ps = need(10, 'p2'); need(70, 'n')
                if n != len(ps): raise LispError('entmake LWPOLYLINE: 90 = %r ama %d nokta' % (n, len(ps)))
            elif typ == 'TEXT': need(10, 'p3'); need(40, 'n'); need(1, 's')
            elif typ == 'ARC': need(10, 'p3'); need(40, 'n'); need(50, 'n'); need(51, 'n')
            elif typ == 'CIRCLE': need(10, 'p3'); need(40, 'n')
            elif typ in ('LAYER', 'STYLE'): need(2, 's')
            if typ not in ('LAYER', 'STYLE'):
                lay = [cdr(g2) for g2 in d if car(g2) == 8]
                if lay and not isinstance(lay[0], str): raise LispError('entmake: katman adı metin değil')
            return typ, d

        def entmake(data=None):
            typ, d = check(data)
            if typ in ('LAYER', 'STYLE'):
                name = [cdr(g2) for g2 in d if car(g2) == 2][0]
                w.tables[typ][name] = dict((car(g2), cdr(g2)) for g2 in d)
                return data
            for g2 in d:
                if car(g2) in (-1, 5): raise LispError('entmake: -1/5 grubu verilmemeli')
                if car(g2) == -3:
                    for app in cdr(g2):
                        if car(app) not in w.tables['APPID']: raise LispError('entmake: regapp yapılmamış ' + repr(car(app)))
            if typ != 'LAYER':
                lay = [cdr(g2) for g2 in d if car(g2) == 8]
                if lay: w.tables['LAYER'].setdefault(lay[0], {'auto': True})
            w.add(list(d))
            return data
        g['ENTMAKE'] = entmake

        def entmod(data):
            typ, d = check(data)
            e = [cdr(g2) for g2 in d if car(g2) == -1]
            if not e: raise LispError('entmod: -1 grubu yok')
            r = w.rec(e[0])
            if r[2]: return None
            keep3 = [g2 for g2 in r[1] if car(g2) == -3]
            r[1] = [g2 for g2 in d if car(g2) != -1] + ([] if any(car(g2) == -3 for g2 in d) else keep3)
            return data
        g['ENTMOD'] = entmod

        def entdel(e):
            r = w.rec(e); r[2] = not r[2]
            return e
        g['ENTDEL'] = entdel

        def entnext(e=None):
            i = 0 if e is None else w.rec(e)[0].n
            while i < len(w.ents):
                if not w.ents[i][2]: return w.ents[i][0]
                i += 1
            return None
        g['ENTNEXT'] = entnext

        def match(r, flt):
            flt = lst(flt); i = 0
            while i < len(flt):
                c, v = car(flt[i]), cdr(flt[i])
                if c == 410: pass
                elif c == -4:
                    if v != '&': raise LispError('SINAMA: ssget -4 ' + v)
                    i += 1
                    c2, v2 = car(flt[i]), cdr(flt[i])
                    cur = [cdr(g2) for g2 in r[1] if car(g2) == c2]
                    if not cur or (cur[0] & v2) != v2: return False
                elif c == 0:
                    typ = [cdr(g2) for g2 in r[1] if car(g2) == 0][0]
                    if typ not in v.split(','): return False
                else:
                    raise LispError('SINAMA: ssget süzgeci ' + repr(flt[i]))
                i += 1
            return True

        def ssget(*a):
            a = list(a)
            mode = a.pop(0) if a and isinstance(a[0], str) else None
            flt = a[-1] if a and isinstance(a[-1], list) else None
            if mode == '_X':
                s = SelSet(r[0] for r in w.live() if r[1] and car(r[1][0]) == 0 and cdr(r[1][0]) not in ('VERTEX', 'SEQEND') and match(r, flt))
            elif mode is None:
                if not w.selections: raise LispError('SINAMA: seçim kuyruğu boş')
                s = SelSet(e for e in (w.selections.pop(0) or []) if not w.rec(e)[2] and (flt is None or match(w.rec(e), flt)))
            else:
                raise LispError('SINAMA: ssget kipi ' + mode)
            return s or None
        g['SSGET'] = ssget

        def ss(v):
            if not isinstance(v, SelSet): raise LispError('bad argument type: lselsetp ' + repr(v))
            return v
        g['SSLENGTH'] = lambda s: len(ss(s))
        g['SSNAME'] = lambda s, i: ss(s)[i] if 0 <= i < len(s) else None
        g['TBLSEARCH'] = lambda tab, name: ([Dot(2, name)] if strarg(name).upper() in [k.upper() for k in w.tables[tab.upper()]] else None)

        def regapp(name):
            if name in w.tables['APPID']: return None
            w.tables['APPID'][name] = {}
            return name
        g['REGAPP'] = regapp

        def command(*a):
            w.commands.append(list(a))
            if a and a[0] == '_.UNDO':
                if a[1] == '_Begin':
                    if getattr(w, 'undo_open', False): raise LispError('SINAMA: UNDO Begin iki kez')
                    w.undo_open = True; w.undo_groups = getattr(w, 'undo_groups', 0) + 1
                elif a[1] == '_End':
                    if not getattr(w, 'undo_open', False): raise LispError('SINAMA: UNDO End, Begin olmadan')
                    w.undo_open = False
            if a and a[0] == '_.-PLOT' and w.plot_creates_file:
                path = a[-3]
                open(path, 'w').write('%PDF sahte')
            return None
        g['COMMAND'] = command
        # command-s bilerek tanımlı değil (eski sürüm davranışı); sınamada ayrıca açılır

        def lopen(path, mode):
            try:
                return LFile(io.open(strarg(path), mode, encoding='utf-8', newline='\n'))
            except OSError:
                return None
        g['OPEN'] = lopen

        def lclose(f):
            f.f.close(); return None
        g['CLOSE'] = lclose

        def write_line(s, f=None):
            if f is None: w.out.append(strarg(s) + '\n'); return s
            if not isinstance(f, LFile): raise LispError('bad argument type: FILE')
            f.f.write(strarg(s) + '\n'); return s
        g['WRITE-LINE'] = write_line
        g['FINDFILE'] = lambda p: p if os.path.isfile(strarg(p)) else None

        def load(path, onfail=None):
            if not os.path.isfile(path):
                if onfail is None: raise LispError('load failed: ' + path)
                return onfail
            return w.load_text(io.open(path, encoding='utf-8').read())
        g['LOAD'] = load
        g['STARTAPP'] = lambda *a: (w.started.append(list(a)), 33)[1]


def strarg(v):
    if not isinstance(v, str): raise LispError('bad argument type: stringp ' + repr(v))
    return v


def intarg(v):
    if isinstance(v, bool) or not isinstance(v, int): raise LispError('bad argument type: fixnump ' + repr(v))
    return v


def pad(p):
    return list(p) + [0.0] * (3 - len(p))


def lst(v):
    if v is None: return []
    if not isinstance(v, list): raise LispError('bad argument type: listp ' + repr(v))
    return v


def car(x):
    if x is None: return None
    if isinstance(x, Dot): return x.car
    if isinstance(x, list): return x[0]
    raise LispError('bad argument type: consp ' + repr(x))


def cdr(x):
    if x is None: return None
    if isinstance(x, Dot): return x.cdr
    if isinstance(x, list): return x[1:] or None
    raise LispError('bad argument type: consp ' + repr(x))


def cons(a, d):
    if d is None: return [a]
    if isinstance(d, list): return [a] + d
    return Dot(a, d)


def make_lambda(x, name='lambda'):
    spec = x[1] or []
    if SLASH in spec:
        i = spec.index(SLASH)
        params, locs = spec[:i], spec[i + 1:]
    else:
        params, locs = spec, []
    for s in params + locs:
        if not isinstance(s, Sym): raise LispError('defun: parametre simge değil')
        if s.name in ('T', 'PI', 'NIL'): raise LispError('defun %s: %s değişken olamaz' % (name, s.name))
    return Usubr(params, locs, x[2:], name)


def sf_quote(w, x): return x[1]


def sf_setq(w, x):
    if len(x) % 2 == 0: raise LispError('setq: eksik değer')
    r = None
    for i in range(1, len(x), 2):
        if not isinstance(x[i], Sym) or x[i].name in ('T', 'PI'): raise LispError('setq: geçersiz hedef ' + repr(x[i]))
        r = w.ev(x[i + 1])
        w.g[x[i].name] = r
    return r


def sf_defun(w, x):
    name = x[1]
    w.g[name.name] = make_lambda([LAMBDA] + x[2:], name.name)
    return name


def sf_if(w, x):
    if len(x) not in (3, 4): raise LispError('if: %d parça (2 ya da 3 olmalı): %r' % (len(x) - 1, x[1]))
    if w.ev(x[1]) is not None: return w.ev(x[2])
    return w.ev(x[3]) if len(x) == 4 else None


def sf_cond(w, x):
    for cl in x[1:]:
        if not isinstance(cl, list): raise LispError('cond: bozuk dal')
        v = w.ev(cl[0])
        if v is not None:
            for f in cl[1:]: v = w.ev(f)
            return v
    return None


def sf_progn(w, x):
    r = None
    for f in x[1:]: r = w.ev(f)
    return r


def sf_while(w, x):
    r = None
    n = 0
    while w.ev(x[1]) is not None:
        for f in x[2:]: r = w.ev(f)
        n += 1
        if n > 2000000: raise LispError('while: sonsuz döngü')
    return r


def sf_repeat(w, x):
    r = None
    for _ in range(intarg(w.ev(x[1]))):
        for f in x[2:]: r = w.ev(f)
    return r


def sf_foreach(w, x):
    name = x[1].name
    saved = w.g.get(name)
    r = None
    try:
        for v in lst(w.ev(x[2])):
            w.g[name] = v
            for f in x[3:]: r = w.ev(f)
    finally:
        w.g[name] = saved
    return r


def sf_and(w, x):
    for f in x[1:]:
        if w.ev(f) is None: return None
    return T


def sf_or(w, x):
    for f in x[1:]:
        if w.ev(f) is not None: return T
    return None


def sf_lambda(w, x): return make_lambda(x)


SPECIAL = {'QUOTE': sf_quote, 'FUNCTION': sf_quote, 'SETQ': sf_setq, 'DEFUN': sf_defun, 'IF': sf_if, 'COND': sf_cond,
           'PROGN': sf_progn, 'WHILE': sf_while, 'REPEAT': sf_repeat, 'FOREACH': sf_foreach, 'AND': sf_and, 'OR': sf_or,
           'LAMBDA': sf_lambda}
