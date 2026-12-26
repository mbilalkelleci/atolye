/* Model tarifi: kısa bir JSON tarifinden (duvar, döşeme, çatı, kutu, merdiven, arazi…) 3B model üretir.
   Tarifi elle yazabilir ya da bir yapay zekâya yazdırabilirsin; geometriyi burası kurar, o yüzden
   sonuç her seferinde ölçülü ve kapalı (su sızdırmaz) gövdelerden oluşur. */
(function () {
  const EA = window.EA = window.EA || {};
  const EPS = 1e-7;

  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const area2 = p => { let a = 0; for (let i = 0, n = p.length; i < n; i++) { const q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const same2 = (a, b) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;

  class Hata extends Error {}
  const sayi = (v, ad, def) => {
    if (v === undefined || v === null) { if (def !== undefined) return def; throw new Hata(`"${ad}" eksik`); }
    const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
    if (typeof n !== 'number' || !isFinite(n)) throw new Hata(`"${ad}" sayı olmalı`);
    return n;
  };
  const nokta = (v, ad, n) => {
    if (!Array.isArray(v) || v.length < n) throw new Hata(`"${ad}" [${n === 2 ? 'x, y' : 'x, y, z'}] biçiminde olmalı`);
    return v.slice(0, n).map((c, i) => sayi(c, `${ad}[${i}]`));
  };
  const cokgen = (v, ad, min) => {
    if (!Array.isArray(v) || v.length < (min || 3)) throw new Hata(`"${ad}" en az ${min || 3} noktalı bir liste olmalı: [[x, y], …]`);
    const out = [];
    v.forEach((p, i) => { const q = nokta(p, `${ad}[${i}]`, 2); if (!out.length || !same2(out[out.length - 1], q)) out.push(q); });
    if (out.length > 1 && same2(out[0], out[out.length - 1])) out.pop();
    return out;
  };

  /* ---------- üçgen ağı ---------- */
  function Ag() { this.tris = []; }
  Ag.prototype.tri = function (a, b, c) { this.tris.push([a, b, c]); };
  // dörtgen / üçgen yüz: sarım yönü verilen dış yöne göre ayarlanır
  Ag.prototype.yuz = function (pts, out) {
    const n = cross3(sub3(pts[1], pts[0]), sub3(pts[2], pts[0]));
    const p = dot3(n, out) < 0 ? pts.slice().reverse() : pts;
    for (let i = 1; i + 1 < p.length; i++) this.tris.push([p[0], p[i], p[i + 1]]);
  };
  // hacim negatifse (içi dışına dönükse) tüm yüzleri çevir
  Ag.prototype.duzelt = function () {
    let v = 0;
    for (const t of this.tris) v += dot3(t[0], cross3(t[1], t[2]));
    if (v < 0) this.tris = this.tris.map(t => [t[0], t[2], t[1]]);
    return this;
  };

  /* ---------- delikli çokgen üçgenleme ---------- */
  function kesisir(a, b, c, d) { // ab ile cd kesişiyor mu (uç uca değme hariç)
    if (same2(a, c) || same2(a, d) || same2(b, c) || same2(b, d)) return false;
    const d1 = cr(c, d, a), d2 = cr(c, d, b), d3 = cr(a, b, c), d4 = cr(a, b, d);
    if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) return true;
    const on = (p, q, r) => Math.abs(cr(p, q, r)) <= EPS && Math.min(p[0], q[0]) - EPS <= r[0] && r[0] <= Math.max(p[0], q[0]) + EPS && Math.min(p[1], q[1]) - EPS <= r[1] && r[1] <= Math.max(p[1], q[1]) + EPS;
    return on(c, d, a) || on(c, d, b) || on(a, b, c) || on(a, b, d);
  }
  function ucgenle(outer, holes) {
    let poly = area2(outer) < 0 ? outer.slice().reverse() : outer.slice();
    const hs = (holes || []).map(h => (area2(h) > 0 ? h.slice().reverse() : h.slice()))
      .sort((p, q) => Math.max.apply(null, q.map(v => v[0])) - Math.max.apply(null, p.map(v => v[0])));
    hs.forEach((h, hi) => {
      let m = 0;
      h.forEach((v, i) => { if (v[0] > h[m][0]) m = i; });
      const edges = [];
      const addE = pl => pl.forEach((p, i) => edges.push([p, pl[(i + 1) % pl.length]]));
      addE(poly); hs.slice(hi).forEach(addE);
      const cnt = new Map();
      poly.forEach(v => { const k = v[0] + ',' + v[1]; cnt.set(k, (cnt.get(k) || 0) + 1); });
      const dup = i => (cnt.get(poly[i][0] + ',' + poly[i][1]) > 1 ? 1 : 0); // daha önce köprü kurulmuş köşeleri sona bırak
      const dist = i => Math.hypot(poly[i][0] - h[m][0], poly[i][1] - h[m][1]);
      const order = poly.map((v, i) => i).sort((i, j) => dup(i) - dup(j) || dist(i) - dist(j));
      let vi = order.find(i => !edges.some(e => kesisir(h[m], poly[i], e[0], e[1])));
      if (vi === undefined) vi = order[0];
      const ring = h.slice(m).concat(h.slice(0, m));
      poly = poly.slice(0, vi + 1).concat(ring, [ring[0]], poly.slice(vi));
    });
    // kulak kırpma (köprü yüzünden çift geçen köşeler hesaba katılır)
    const idx = poly.map((v, i) => i), tris = [];
    const inTri = (p, a, b, c) => !same2(p, a) && !same2(p, b) && !same2(p, c) && cr(a, b, p) >= -EPS && cr(b, c, p) >= -EPS && cr(c, a, p) >= -EPS;
    let guard = poly.length * poly.length + 10;
    while (idx.length > 3 && guard-- > 0) {
      let clipped = false;
      for (let i = 0; i < idx.length; i++) {
        const ia = idx[(i - 1 + idx.length) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
        const a = poly[ia], b = poly[ib], c = poly[ic];
        const k = cr(a, b, c);
        if (k < -EPS) continue;
        if (k <= EPS) { idx.splice(i, 1); clipped = true; break; } // doğrusal köşe: at
        let ok = true;
        for (const j of idx) { if (j === ia || j === ib || j === ic) continue; if (inTri(poly[j], a, b, c)) { ok = false; break; } }
        if (!ok) continue;
        tris.push([a, b, c]); idx.splice(i, 1); clipped = true; break;
      }
      if (!clipped) break;
    }
    if (idx.length === 3 && Math.abs(cr(poly[idx[0]], poly[idx[1]], poly[idx[2]])) > EPS) tris.push([poly[idx[0]], poly[idx[1]], poly[idx[2]]]);
    return tris;
  }

  // 2B çokgeni (delikleriyle) w0..w1 arasında uzatır; map(u, v, w) -> [x, y, z]
  function uzat(ag, outer, holes, w0, w1, map) {
    const o = area2(outer) < 0 ? outer.slice().reverse() : outer;
    const hs = (holes || []).map(h => (area2(h) > 0 ? h.slice().reverse() : h));
    for (const t of ucgenle(o, hs)) {
      ag.tri(map(t[0][0], t[0][1], w1), map(t[1][0], t[1][1], w1), map(t[2][0], t[2][1], w1));
      ag.tri(map(t[0][0], t[0][1], w0), map(t[2][0], t[2][1], w0), map(t[1][0], t[1][1], w0));
    }
    for (const ring of [o].concat(hs)) ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const a = map(p[0], p[1], w0), b = map(q[0], q[1], w0), c = map(q[0], q[1], w1), d = map(p[0], p[1], w1);
      ag.tri(a, b, c); ag.tri(a, c, d);
    });
  }
  const dikey = taban => (u, v, w) => [u, v, w + taban];

  /* ---------- öğeler ---------- */
  function duvar(o, uyar) {
    const kapali = o.kapali === true || o.kapali === 1 || ascii(o.kapali) === 'true' || ascii(o.kapali) === 'evet';
    const P = cokgen(o.yol, 'yol', 2);
    if (P.length < 2) throw new Hata('"yol" en az iki farklı nokta içermeli');
    const t = sayi(o.kalinlik, 'kalinlik', 0.2), h = sayi(o.yukseklik, 'yukseklik'), z0 = sayi(o.taban, 'taban', 0);
    if (!(t > 0) || !(h > 0)) throw new Hata('"kalinlik" ve "yukseklik" sıfırdan büyük olmalı');
    const hz = String(o.hizalama || 'orta').toLowerCase();
    const oL = hz === 'sol' ? t : hz === 'sag' || hz === 'sağ' ? 0 : t / 2, oR = oL - t;
    const n = P.length, nseg = kapali ? n : n - 1;
    if (kapali && n < 3) throw new Hata('kapalı duvar için en az üç nokta gerekir');
    const dir = [], nor = [], len = [];
    for (let i = 0; i < nseg; i++) {
      const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      dir.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); nor.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]); len.push(l);
    }
    // köşe noktaları (gönye birleşim); açık uçlarda dik kesim
    const kose = (j, off) => {
      const prev = kapali ? (j - 1 + nseg) % nseg : j - 1, next = kapali ? j % nseg : j;
      const a = prev >= 0 && prev < nseg ? nor[prev] : null, b = next >= 0 && next < nseg ? nor[next] : null;
      const p = P[j % n];
      if (!a || !b) { const m = a || b; return [p[0] + m[0] * off, p[1] + m[1] * off]; }
      let mx = a[0] + b[0], my = a[1] + b[1];
      const ml = Math.hypot(mx, my);
      if (ml < 1e-6) return [p[0] + b[0] * off, p[1] + b[1] * off];
      mx /= ml; my /= ml;
      const k = Math.min(4, 1 / Math.max(1e-6, mx * b[0] + my * b[1]));
      return [p[0] + mx * off * k, p[1] + my * off * k];
    };
    // boşluklar: kenara göre grupla; z kırılma noktaları tüm duvarda ortak (kenarlar arası çatlak olmasın)
    const bos = Array.from({ length: nseg }, () => []);
    const zs = [0, h];
    (Array.isArray(o.bosluklar) ? o.bosluklar : []).forEach((b, bi) => {
      try {
        const e = sayi(b.kenar, 'kenar', 0);
        if (e !== Math.floor(e) || e < 0 || e >= nseg) throw new Hata(`"kenar" 0 ile ${nseg - 1} arasında tam sayı olmalı`);
        const w = sayi(b.genislik, 'genislik'), bh = sayi(b.yukseklik, 'yukseklik'), alt = Math.max(0, sayi(b.alt, 'alt', 0));
        let x0 = sayi(b.konum, 'konum');
        if (b.ortala) x0 = (len[e] - w) / 2;
        const z1 = Math.min(h, alt + bh);
        if (!(w > 0) || !(z1 > alt)) throw new Hata('genişlik ve yükseklik sıfırdan büyük olmalı');
        bos[e].push({ x0, x1: x0 + w, z0: alt, z1, i: bi });
        zs.push(alt, z1);
      } catch (err) { uyar(`boşluk ${bi + 1}: ${err.message}; atlandı`); }
    });
    const uniq = arr => arr.sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 1e-6);
    const Z = uniq(zs);
    const ag = new Ag();
    for (let i = 0; i < nseg; i++) {
      const d = dir[i], nn = nor[i], A = P[i];
      const C = [[kose(i, oL), kose(i + 1, oL)], [kose(i, oR), kose(i + 1, oR)]]; // [yan][baş/son]
      const sOf = p => (p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1];
      const lo = Math.max(sOf(C[0][0]), sOf(C[1][0])) + 1e-4, hi = Math.min(sOf(C[0][1]), sOf(C[1][1])) - 1e-4;
      const ops = [];
      for (const b of bos[i]) {
        const x0 = Math.max(lo, b.x0), x1 = Math.min(hi, b.x1);
        if (x1 - x0 < 1e-4) { uyar(`boşluk ${b.i + 1}: ${i}. kenara sığmıyor (kenar ${len[i].toFixed(2)} uzunluğunda); atlandı`); continue; }
        if (x0 > b.x0 + 1e-3 || x1 < b.x1 - 1e-3) uyar(`boşluk ${b.i + 1}: ${i}. kenardan taşıyordu; kırpıldı`);
        ops.push({ x0, x1, z0: b.z0, z1: b.z1 });
      }
      const X = [null].concat(uniq(ops.reduce((s, b) => s.concat([b.x0, b.x1]), [])), [null]); // baş ve son: köşe noktaları
      const nx = X.length - 1, nz = Z.length - 1;
      const pt = (side, ix, z) => {
        const off = side ? oR : oL;
        const p = ix === 0 ? C[side][0] : ix === nx ? C[side][1] : [A[0] + nn[0] * off + d[0] * X[ix], A[1] + nn[1] * off + d[1] * X[ix]];
        return [p[0], p[1], z0 + z];
      };
      const mid = ix => ((ix === 0 ? lo : X[ix]) + (ix + 1 === nx ? hi : X[ix + 1])) / 2;
      const dolu = (ix, iz) => {
        if (ix < 0 || ix >= nx) return false;
        if (iz < 0 || iz >= nz) return false;
        const x = mid(ix), z = (Z[iz] + Z[iz + 1]) / 2;
        return !ops.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
      };
      const ucAcik = [kapali || i > 0, kapali || i < nseg - 1]; // komşu kenarla birleşen uç: kapak yüzü yok
      const N3 = [nn[0], nn[1], 0], D3 = [d[0], d[1], 0];
      for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
        if (!dolu(ix, iz)) continue;
        const za = Z[iz], zb = Z[iz + 1];
        ag.yuz([pt(0, ix, za), pt(0, ix + 1, za), pt(0, ix + 1, zb), pt(0, ix, zb)], oL >= oR ? N3 : [-N3[0], -N3[1], 0]);
        ag.yuz([pt(1, ix, za), pt(1, ix + 1, za), pt(1, ix + 1, zb), pt(1, ix, zb)], oL >= oR ? [-N3[0], -N3[1], 0] : N3);
        if (!dolu(ix, iz - 1)) ag.yuz([pt(0, ix, za), pt(0, ix + 1, za), pt(1, ix + 1, za), pt(1, ix, za)], [0, 0, -1]);
        if (!dolu(ix, iz + 1)) ag.yuz([pt(0, ix, zb), pt(0, ix + 1, zb), pt(1, ix + 1, zb), pt(1, ix, zb)], [0, 0, 1]);
        if (!dolu(ix - 1, iz) && !(ix === 0 && ucAcik[0])) ag.yuz([pt(0, ix, za), pt(1, ix, za), pt(1, ix, zb), pt(0, ix, zb)], [-D3[0], -D3[1], 0]);
        if (!dolu(ix + 1, iz) && !(ix + 1 === nx && ucAcik[1])) ag.yuz([pt(0, ix + 1, za), pt(1, ix + 1, za), pt(1, ix + 1, zb), pt(0, ix + 1, zb)], D3);
      }
    }
    return ag;
  }

  function prizma(o) {
    const sinir = cokgen(o.sinir, 'sinir');
    const delik = (Array.isArray(o.delikler) ? o.delikler : []).map((d, i) => cokgen(d, `delikler[${i}]`));
    let z0, h;
    if (o.tip === 'doseme') { // döşeme: "kot" üst yüzün kotu, "kalinlik" aşağı doğru
      h = sayi(o.kalinlik, 'kalinlik', 0.2);
      z0 = o.kot !== undefined ? sayi(o.kot, 'kot') - h : o.taban !== undefined ? sayi(o.taban, 'taban') : -h;
    } else { z0 = sayi(o.taban, 'taban', 0); h = sayi(o.yukseklik, 'yukseklik'); }
    if (!(h > 0)) throw new Hata('yükseklik / kalınlık sıfırdan büyük olmalı');
    const ag = new Ag();
    uzat(ag, sinir, delik, 0, h, dikey(z0));
    return ag.duzelt();
  }

  function kutu(o) {
    const p = nokta(o.konum, 'konum', 3), b = nokta(o.boyut, 'boyut', 3);
    if (!(b[0] > 0 && b[1] > 0 && b[2] > 0)) throw new Hata('"boyut" değerleri sıfırdan büyük olmalı');
    const ag = new Ag();
    uzat(ag, [[p[0], p[1]], [p[0] + b[0], p[1]], [p[0] + b[0], p[1] + b[1]], [p[0], p[1] + b[1]]], [], 0, b[2], dikey(p[2]));
    return ag.duzelt();
  }

  function daire(c, r, seg) { const out = []; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } return out; }
  function silindir(o) {
    const c = nokta(o.merkez, 'merkez', 2);
    const r = o.yaricap !== undefined ? sayi(o.yaricap, 'yaricap') : sayi(o.cap, 'cap') / 2;
    const h = sayi(o.yukseklik, 'yukseklik');
    if (!(r > 0 && h > 0)) throw new Hata('çap ve yükseklik sıfırdan büyük olmalı');
    const ag = new Ag();
    uzat(ag, daire(c, r, 36), [], 0, h, dikey(sayi(o.taban, 'taban', 0)));
    return ag.duzelt();
  }

  function kolon(o) {
    const pts = cokgen(o.noktalar, 'noktalar', 1);
    const h = sayi(o.yukseklik, 'yukseklik'), z0 = sayi(o.taban, 'taban', 0);
    const ag = new Ag();
    for (const c of pts) {
      if (o.cap !== undefined) uzat(ag, daire(c, sayi(o.cap, 'cap') / 2, 24), [], 0, h, dikey(z0));
      else {
        const b = Array.isArray(o.boyut) ? nokta(o.boyut, 'boyut', 2) : [sayi(o.boyut, 'boyut', 0.4), sayi(o.boyut, 'boyut', 0.4)];
        uzat(ag, [[c[0] - b[0] / 2, c[1] - b[1] / 2], [c[0] + b[0] / 2, c[1] - b[1] / 2], [c[0] + b[0] / 2, c[1] + b[1] / 2], [c[0] - b[0] / 2, c[1] + b[1] / 2]], [], 0, h, dikey(z0));
      }
    }
    return ag.duzelt();
  }

  function cati(o) {
    const p = nokta(o.konum, 'konum', 2), b = nokta(o.boyut, 'boyut', 2);
    const sac = Math.max(0, sayi(o.sacak, 'sacak', 0)), z0 = sayi(o.taban, 'taban'), h = sayi(o.yukseklik, 'yukseklik');
    if (!(b[0] > 0 && b[1] > 0 && h > 0)) throw new Hata('"boyut" ve "yukseklik" sıfırdan büyük olmalı');
    const x0 = p[0] - sac, y0 = p[1] - sac, x1 = p[0] + b[0] + sac, y1 = p[1] + b[1] + sac;
    const tur = String(o.tur || 'besik').toLowerCase().replace('ş', 's').replace('ı', 'i');
    let mahya = String(o.mahya || '').toLowerCase();
    if (mahya !== 'x' && mahya !== 'y') mahya = (x1 - x0) >= (y1 - y0) ? 'x' : 'y';
    const yk = ascii(o.yuksek_kenar); // tek eğim: yüksek kenar hangi yönde
    if (tur === 'tek' && yk) mahya = yk === 'dogu' || yk === 'bati' ? 'y' : 'x';
    const ters = yk === 'guney' || yk === 'bati';
    const ag = new Ag();
    if (tur === 'duz') { uzat(ag, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [], 0, h, dikey(z0)); return ag.duzelt(); }
    // (u: mahyaya dik, w: mahya boyunca) -> dünya
    const U0 = mahya === 'x' ? y0 : x0, U1 = mahya === 'x' ? y1 : x1, W0 = mahya === 'x' ? x0 : y0, W1 = mahya === 'x' ? x1 : y1;
    const map = mahya === 'x' ? (u, v, w) => [w, u, z0 + v] : (u, v, w) => [u, w, z0 + v];
    if (tur === 'besik' || tur === 'tek') {
      const prof = tur === 'besik' ? [[U0, 0], [U1, 0], [(U0 + U1) / 2, h]] : [[U0, 0], [U1, 0], [ters ? U0 : U1, h]];
      uzat(ag, prof, [], W0, W1, map);
      return ag.duzelt();
    }
    if (tur === 'kirma' || tur === 'piramit') {
      const ic = Math.min((U1 - U0) / 2, (W1 - W0) / 2), um = (U0 + U1) / 2;
      const B = [map(U0, 0, W0), map(U1, 0, W0), map(U1, 0, W1), map(U0, 0, W1)];
      const R0 = map(um, h, W0 + ic), R1 = map(um, h, W1 - ic);
      const ortak = (W1 - W0) - 2 * ic < 1e-6; // kare taban: mahya tek noktaya iner
      const c = [(B[0][0] + B[2][0]) / 2, (B[0][1] + B[2][1]) / 2, z0 + h / 3];
      const yuz = pts => { const m = pts.reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0]).map(v => v / pts.length); ag.yuz(pts, sub3(m, c)); };
      yuz([B[0], B[1], B[2], B[3]]);
      yuz([B[0], B[1], R0]); yuz([B[2], B[3], R1]);
      if (ortak) { yuz([B[1], B[2], R0]); yuz([B[3], B[0], R0]); }
      else { yuz([B[1], B[2], R1, R0]); yuz([B[3], B[0], R0, R1]); }
      return ag;
    }
    throw new Hata(`çatı türü "${o.tur}" tanınmıyor (besik, kirma, tek, duz)`);
  }

  function merdiven(o) {
    const p = nokta(o.bas, 'bas', 3);
    const n = Math.round(sayi(o.basamak_sayisi, 'basamak_sayisi')), r = sayi(o.riht, 'riht', 0.17), g = sayi(o.basamak, 'basamak', 0.28), w = sayi(o.genislik, 'genislik', 1.2);
    if (!(n >= 1 && n <= 200 && r > 0 && g > 0 && w > 0)) throw new Hata('basamak sayısı, rıht, basamak ve genişlik sıfırdan büyük olmalı');
    const a = sayi(o.yon, 'yon', 0) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a);
    const prof = [[0, 0], [n * g, 0], [n * g, n * r]];
    for (let i = n - 1; i >= 0; i--) { prof.push([i * g, (i + 1) * r]); if (i > 0) prof.push([i * g, i * r]); }
    const ag = new Ag();
    uzat(ag, prof, [], -w / 2, w / 2, (u, v, ww) => [p[0] + dx * u - dy * ww, p[1] + dy * u + dx * ww, p[2] + v]);
    return ag.duzelt();
  }

  function arazi(o) {
    if (!Array.isArray(o.katmanlar) || !o.katmanlar.length) throw new Hata('"katmanlar" listesi gerekli: [{ "kot": 1, "sinir": [[x, y], …] }, …]');
    const L = o.katmanlar.map((k, i) => ({ kot: sayi(k.kot, `katmanlar[${i}].kot`), sinir: cokgen(k.sinir, `katmanlar[${i}].sinir`) })).sort((a, b) => a.kot - b.kot);
    const adim = L.length > 1 ? (L[L.length - 1].kot - L[0].kot) / (L.length - 1) : 1;
    let alt = sayi(o.taban, 'taban', L[0].kot - (adim || 1));
    const ag = new Ag();
    for (const k of L) {
      if (k.kot - alt > 1e-6) { const part = new Ag(); uzat(part, k.sinir, [], 0, k.kot - alt, dikey(alt)); ag.tris.push(...part.duzelt().tris); }
      alt = k.kot;
    }
    return ag;
  }

  const TIPLER = {
    duvar: [duvar, 'Duvar', 'Duvarlar'], doseme: [prizma, 'Döşeme', 'Döşemeler'], prizma: [prizma, 'Kütle', 'Kütleler'],
    kutu: [kutu, 'Kutu', 'Kütleler'], silindir: [silindir, 'Silindir', 'Kütleler'], kolon: [kolon, 'Kolon', 'Kolonlar'],
    cati: [cati, 'Çatı', 'Çatı'], merdiven: [merdiven, 'Merdiven', 'Merdivenler'], arazi: [arazi, 'Arazi', 'Arazi']
  };
  const ascii = s => String(s || '').toLowerCase().replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').trim();

  /* ---------- tarif -> model ---------- */
  function build(tarif) {
    const uyarilar = [], meshes = [], sayac = {};
    if (!tarif || typeof tarif !== 'object') throw new Hata('Tarif bir JSON nesnesi olmalı.');
    const ogeler = Array.isArray(tarif) ? tarif : tarif.ogeler;
    if (!Array.isArray(ogeler) || !ogeler.length) throw new Hata('Tarifte "ogeler" listesi yok ya da boş.');
    const birim = ascii(tarif.birim || 'm');
    const unitMm = { mm: 1, cm: 10, m: 1000 }[birim] || 1000;
    let adet = 0;
    function ekle(o, yol, T) {
      if (!o || typeof o !== 'object') { uyarilar.push(`${yol}: öğe bir nesne olmalı; atlandı`); return; }
      const tip = ascii(o.tip);
      const rot = sayi(o.donus, 'donus', 0) * Math.PI / 180;
      const merkez = o.donus_merkezi ? nokta(o.donus_merkezi, 'donus_merkezi', 2) : [0, 0];
      const tasi = o.tasi ? nokta(o.tasi, 'tasi', 3) : [0, 0, 0];
      const c = Math.cos(rot), s = Math.sin(rot);
      const kendi = p => { // önce döndür, sonra taşı, sonra dıştaki "tekrar" dönüşümü
        const x = p[0] - merkez[0], y = p[1] - merkez[1];
        return T([merkez[0] + x * c - y * s + tasi[0], merkez[1] + x * s + y * c + tasi[1], p[2] + tasi[2]]);
      };
      if (tip === 'tekrar') {
        const n = Math.round(sayi(o.adet, 'adet')), of = nokta(o.ofset, 'ofset', 3);
        if (!(n >= 1 && n <= 500)) throw new Hata('"adet" 1 ile 500 arasında olmalı');
        if (!Array.isArray(o.ogeler)) throw new Hata('"tekrar" içinde "ogeler" listesi gerekli');
        for (let k = 0; k < n; k++) o.ogeler.forEach((ch, ci) => {
          const Tk = p => kendi([p[0] + of[0] * k, p[1] + of[1] * k, p[2] + of[2] * k]);
          try { ekle(ch, `${yol} › ${k + 1}. tekrar › öğe ${ci + 1}`, Tk); } catch (e) { if (!(e instanceof Hata)) throw e; if (k === 0) uyarilar.push(`${yol} › öğe ${ci + 1}: ${e.message}; atlandı`); }
        });
        return;
      }
      const def = TIPLER[tip];
      if (!def) throw new Hata(`"tip": "${o.tip}" tanınmıyor (${Object.keys(TIPLER).join(', ')}, tekrar)`);
      if (++adet > 4000) throw new Hata('çok fazla öğe (en fazla 4000)');
      const ag = def[0](o, m => uyarilar.push(`${yol}: ${m}`));
      if (!ag.tris.length) { uyarilar.push(`${yol}: yüzey üretilemedi; atlandı`); return; }
      sayac[tip] = (sayac[tip] || 0) + 1;
      meshes.push({ name: String(o.ad || `${def[1]} ${sayac[tip]}`), layer: String(o.katman || def[2]), tip, tris: ag.tris.map(t => t.map(kendi)) });
    }
    ogeler.forEach((o, i) => {
      const yol = `Öğe ${i + 1}${o && o.ad ? ` (${o.ad})` : o && o.tip ? ` (${o.tip})` : ''}`;
      try { ekle(o, yol, p => p); } catch (e) { if (!(e instanceof Hata)) throw e; uyarilar.push(`${yol}: ${e.message}; atlandı`); }
    });
    if (!meshes.length) throw new Hata('Hiçbir öğe üretilemedi.\n' + uyarilar.join('\n'));
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    let nt = 0;
    for (const m of meshes) for (const t of m.tris) { nt++; for (const p of t) for (let k = 0; k < 3; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; } }
    return { ad: String(tarif.ad || 'model'), meshes, unitMm, birim: { 1: 'mm', 10: 'cm', 1000: 'm' }[unitMm], uyarilar, sayac, min: mn, max: mx, ucgen: nt };
  }

  /* ---------- metinden tarif (yapay zekâ yanıtını hoş görerek okur) ---------- */
  function parse(text) {
    let s = String(text || '').trim();
    if (!s) throw new Hata('Tarif boş.');
    const fence = s.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
    if (fence) s = fence[1];
    const a = s.search(/[{[]/);
    if (a < 0) throw new Hata('Metinde tarif bulunamadı: { ile başlayan JSON bekleniyor.');
    const open = s[a], close = open === '{' ? '}' : ']';
    const b = s.lastIndexOf(close);
    if (b <= a) throw new Hata('Tarif yarım kalmış görünüyor: kapanış parantezi yok. Yanıtın tamamını kopyaladığından emin ol.');
    s = s.slice(a, b + 1)
      .replace(/[\u201C\u201D]/g, '"')                 // kıvrık tırnak
      .replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, str) => str || '') // yorumlar
      .replace(/,\s*([}\]])/g, '$1');                  // sondaki virgül
    let o;
    try { o = JSON.parse(s); } catch (e) { throw new Hata('Tarif okunamadı (JSON hatası): ' + e.message); }
    return Array.isArray(o) ? { ogeler: o } : o;
  }

  /* ---------- dışa aktarım ---------- */
  const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f6 = v => (Math.abs(v) < 5e-7 ? 0 : +v.toFixed(6));
  function toDAE(model) {
    const geos = [], nodes = [];
    model.meshes.forEach((m, i) => {
      const map = new Map(), pos = [], idx = [];
      for (const t of m.tris) for (const p of t) {
        const key = f6(p[0]) + ' ' + f6(p[1]) + ' ' + f6(p[2]);
        let k = map.get(key);
        if (k === undefined) { k = map.size; map.set(key, k); pos.push(key); }
        idx.push(k);
      }
      const id = 'g' + i;
      geos.push(`<geometry id="${id}" name="${xml(m.name)}"><mesh>` +
        `<source id="${id}-p"><float_array id="${id}-pa" count="${pos.length * 3}">${pos.join(' ')}</float_array>` +
        `<technique_common><accessor source="#${id}-pa" count="${pos.length}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>` +
        `<vertices id="${id}-v"><input semantic="POSITION" source="#${id}-p"/></vertices>` +
        `<triangles count="${idx.length / 3}"><input semantic="VERTEX" source="#${id}-v" offset="0"/><p>${idx.join(' ')}</p></triangles></mesh></geometry>`);
      nodes.push(`<node id="n${i}" name="${xml(m.name)}" layer="${xml(m.layer)}"><instance_geometry url="#${id}"/></node>`);
    });
    const now = new Date().toISOString();
    return `<?xml version="1.0" encoding="UTF-8"?>\n<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">\n` +
      `<asset><contributor><authoring_tool>Ebru Atolye Model Uretici</authoring_tool></contributor><created>${now}</created><modified>${now}</modified>` +
      `<unit name="${{ 1: 'millimeter', 10: 'centimeter', 1000: 'meter' }[model.unitMm]}" meter="${model.unitMm / 1000}"/><up_axis>Z_UP</up_axis></asset>\n` +
      `<library_geometries>${geos.join('\n')}</library_geometries>\n` +
      `<library_visual_scenes><visual_scene id="sahne" name="${xml(model.ad)}">${nodes.join('')}</visual_scene></library_visual_scenes>\n` +
      `<scene><instance_visual_scene url="#sahne"/></scene>\n</COLLADA>\n`;
  }
  function toOBJ(model) {
    const out = ['# Ebru Atolye Model Uretici', '# birim: ' + model.birim];
    let n = 0;
    for (const m of model.meshes) {
      out.push('g ' + m.layer.replace(/\s+/g, '_'), 'o ' + m.name.replace(/\s+/g, '_'));
      for (const t of m.tris) { for (const p of t) out.push(`v ${f6(p[0])} ${f6(p[1])} ${f6(p[2])}`); out.push(`f ${n + 1} ${n + 2} ${n + 3}`); n += 3; }
    }
    return out.join('\n') + '\n';
  }

  /* ---------- yapay zekâ istemi ---------- */
  const KURALLAR = `Sen bir mimari modelleme yardımcısısın. Görevin, anlatılan yapıyı aşağıdaki "tarif" biçiminde yazmak. Tarifi bir program okuyup 3B modeli kendisi kuracak; o yüzden biçime harfiyen uy.

ÇIKTI KURALLARI
- Yalnızca tek bir \`\`\`json kod bloğu ver. Öncesinde ya da sonrasında açıklama yazma.
- Geçerli JSON olsun: yorum satırı yok, sondaki virgül yok, sayılar hesaplanmış olsun (3*2 gibi ifade yazma).
- Anahtar adlarını aşağıdaki gibi (Türkçe karaktersiz) kullan.

KOORDİNAT SİSTEMİ
- Birim metre. x doğuya, y kuzeye, z yukarı. Zemin kat döşemesinin üstü z = 0.
- Yapının sol-alt (güneybatı) köşesini [0, 0] al. Açılar derece, saat yönünün tersine.

TARİF
{ "ad": "kısa ad", "birim": "m", "ogeler": [ … ] }

ÖĞE TÜRLERİ ("tip")
1) "duvar": bir yol boyunca kalınlıklı duvar.
   "yol": [[x,y], …]  köşe noktaları sırayla · "kapali": true ise son nokta ilkine bağlanır
   "kalinlik" · "yukseklik" · "taban" (duvarın oturduğu kot, varsayılan 0)
   "hizalama": "orta" (yol duvarın ekseni) | "sol" (duvar gövdesi ilerleme yönünün solunda) | "sag"
      → Dış sınırı saat yönünün TERSİNE verip "sol" dersen duvar içe doğru kalınlaşır (dış ölçü korunur).
   "bosluklar": [ { "kenar": k, "konum": a, "genislik": g, "yukseklik": h, "alt": p } ]
      kenar: yolun k. parçası (0 = 1. noktadan 2. noktaya; kapalı yolda son parça son noktadan ilk noktaya) · konum: o parçanın başlangıç noktasından boşluğun başına uzaklık
      alt: boşluğun altının duvar tabanından yüksekliği (kapıda 0, pencerede genelde 0.9)
      Boşluk kenar uzunluğunu aşmamalı; kenarın iki ucunda köşeden en az (duvar kalınlığı + 0.1) pay bırak.
2) "doseme": "sinir": [[x,y], …] · "kot": üst yüzün kotu · "kalinlik" (aşağı doğru) · "delikler": [ [[x,y], …], … ] (merdiven boşluğu, galeri)
3) "prizma": herhangi bir plan biçiminin yükseltilmesi (kütle, saçak, teras). "sinir" · "taban" · "yukseklik" · "delikler"
4) "kutu": "konum": [x,y,z] (sol-alt-ön köşe) · "boyut": [en(x), derinlik(y), yükseklik(z)]
5) "silindir": "merkez": [x,y] · "cap" · "taban" · "yukseklik"
6) "kolon": "noktalar": [[x,y], …] · "boyut": [a,b] ya da "cap" · "taban" · "yukseklik"
7) "cati": dikdörtgen plan üstüne çatı. "konum": [x,y] · "boyut": [en, derinlik] · "taban": çatının oturduğu kot · "yukseklik": mahya yüksekliği
   "tur": "besik" | "kirma" | "tek" | "duz" · "mahya": "x" | "y" (mahya doğrultusu) · "sacak": taşma payı
   "tek" (tek eğim) için "yuksek_kenar": "kuzey" | "guney" | "dogu" | "bati" (yüksek kalan kenar)
   Çatı dolu bir gövdedir: kalkan (alın) duvarlarını ve çatı altını ayrıca çizme; duvarları çatının "taban" kotunda bitir.
8) "merdiven": düz kol, altı dolu. "bas": [x,y,z] (ilk rıhtın alt orta noktası) · "yon": çıkış yönü (0 = +x, 90 = +y) · "genislik" · "basamak_sayisi" · "riht" (0.17) · "basamak" (0.28)
9) "arazi": basamaklı arazi maketi. "katmanlar": [ { "kot": z, "sinir": [[x,y], …] }, … ] (alttan üste; her katman bir alttakinin üstüne oturur) · "taban"
10) "tekrar": içindeki öğeleri çoğaltır. "adet": n · "ofset": [dx,dy,dz] · "ogeler": [ … ]  (katları ya da kolon akslarını çoğaltmak için; iç içe kullanılabilir)

HER ÖĞEDE İSTEĞE BAĞLI
"ad": öğenin adı · "katman": malzeme / katman adı (ör. "Duvarlar", "Dosemeler", "Cati") · "donus": derece, "donus_merkezi": [x,y] çevresinde · "tasi": [dx,dy,dz]

İYİ MODEL İÇİN
- Her kat için: bir döşeme, dış duvarlar (kapalı yol, "sol" hizalama), gerekiyorsa iç duvarlar (açık yol, "orta").
- Kat yüksekliği verilmediyse 3.0, dış duvar 0.25, iç duvar 0.12, döşeme 0.2, kapı 0.9 × 2.1, pencere 1.2 × 1.4 (alt 0.9) al.
- Üst kat duvarının "taban" değeri = alt katın kotu + kat yüksekliği. Döşemenin "kot" değeri o katın zemin kotudur.
- Ölçüler birbiriyle tutarlı olsun: iç duvarlar dış duvarın iç yüzüne kadar gelsin, çatı duvarların üst kotuna otursun.
- Verilmeyen ölçüleri mimari olarak makul seç; tarifte boş bırakma.

ÖRNEK
\`\`\`json
{ "ad": "tek katli ev", "birim": "m", "ogeler": [
  { "tip": "doseme", "ad": "Zemin dosemesi", "sinir": [[0,0],[8,0],[8,6],[0,6]], "kot": 0, "kalinlik": 0.3 },
  { "tip": "duvar", "ad": "Dis duvarlar", "yol": [[0,0],[8,0],[8,6],[0,6]], "kapali": true, "hizalama": "sol", "kalinlik": 0.25, "yukseklik": 3,
    "bosluklar": [ { "kenar": 0, "konum": 1.0, "genislik": 0.9, "yukseklik": 2.1, "alt": 0 },
                   { "kenar": 0, "konum": 4.5, "genislik": 1.6, "yukseklik": 1.4, "alt": 0.9 },
                   { "kenar": 2, "konum": 2.0, "genislik": 1.2, "yukseklik": 1.4, "alt": 0.9 } ] },
  { "tip": "duvar", "ad": "Ic duvar", "yol": [[4,0.25],[4,5.75]], "kalinlik": 0.12, "yukseklik": 3,
    "bosluklar": [ { "kenar": 0, "konum": 2.0, "genislik": 0.9, "yukseklik": 2.1, "alt": 0 } ] },
  { "tip": "cati", "konum": [0,0], "boyut": [8,6], "taban": 3, "yukseklik": 1.6, "tur": "besik", "mahya": "x", "sacak": 0.4 }
] }
\`\`\``;

  // KURALLAR'dan sonra gelen, yapıya özel kısım (API ile gönderirken KURALLAR sistem istemi olur)
  function istek(aciklama, mevcut, gorselSayisi) {
    const a = String(aciklama || '').trim();
    const gorsel = gorselSayisi ? `\n\nMesaja ${gorselSayisi} görsel (eskiz, plan ya da fotoğraf) ekledim: ölçü ve yerleşimi onlardan al; okunamayan ölçüleri makul seç.` : '';
    if (mevcut) {
      return `ŞU ANKİ TARİF\n\`\`\`json\n${String(mevcut).trim()}\n\`\`\`\n\nİSTENEN DEĞİŞİKLİK\n${a || '(buraya değişikliği yaz)'}${gorsel}\n\nTarifin tamamını, değişiklik uygulanmış hâliyle yeniden yaz.`;
    }
    return `MODELLENECEK YAPI\n${a || '(buraya yapıyı anlat: kat sayısı, ölçüler, odalar, çatı…)'}${gorsel}`;
  }
  // Kopyala-yapıştır yolu için tek parça istem
  function prompt(aciklama, mevcut) {
    const son = mevcut ? '' : '\n\nMesaja bir eskiz, plan ya da fotoğraf eklediysem ölçü ve yerleşimi ondan al; okunamayan ölçüleri makul seç.';
    return `${KURALLAR}\n\n${istek(aciklama, mevcut, 0)}${son}`;
  }

  const ORNEKLER = [
    ['Tek katlı ev (beşik çatı)', { ad: 'tek katli ev', birim: 'm', ogeler: [
      { tip: 'doseme', ad: 'Zemin dosemesi', sinir: [[0, 0], [8, 0], [8, 6], [0, 6]], kot: 0, kalinlik: 0.3 },
      { tip: 'duvar', ad: 'Dis duvarlar', yol: [[0, 0], [8, 0], [8, 6], [0, 6]], kapali: true, hizalama: 'sol', kalinlik: 0.25, yukseklik: 3,
        bosluklar: [{ kenar: 0, konum: 1, genislik: 0.9, yukseklik: 2.1, alt: 0 }, { kenar: 0, konum: 4.5, genislik: 1.6, yukseklik: 1.4, alt: 0.9 },
          { kenar: 1, konum: 2, genislik: 1.6, yukseklik: 1.4, alt: 0.9 }, { kenar: 2, konum: 2, genislik: 1.2, yukseklik: 1.4, alt: 0.9 }, { kenar: 2, konum: 5, genislik: 1.2, yukseklik: 1.4, alt: 0.9 }] },
      { tip: 'duvar', ad: 'Ic duvar', yol: [[4, 0.25], [4, 5.75]], kalinlik: 0.12, yukseklik: 3, bosluklar: [{ kenar: 0, konum: 2, genislik: 0.9, yukseklik: 2.1, alt: 0 }] },
      { tip: 'cati', konum: [0, 0], boyut: [8, 6], taban: 3, yukseklik: 1.6, tur: 'besik', mahya: 'x', sacak: 0.4 }
    ] }],
    ['İki katlı, teraslı, arazide', { ad: 'iki katli terasli', birim: 'm', ogeler: [
      { tip: 'arazi', taban: -1.5, katmanlar: [
        { kot: -1, sinir: [[-8, -7], [20, -7], [20, 16], [-8, 16]] },
        { kot: -0.5, sinir: [[-5, -4], [20, -5], [20, 16], [-6, 16]] },
        { kot: 0, sinir: [[-2, -2], [20, -3], [20, 16], [-3, 14]] }] },
      { tip: 'doseme', ad: 'Zemin dosemesi', sinir: [[0, 0], [12, 0], [12, 8], [0, 8]], kot: 0, kalinlik: 0.25 },
      { tip: 'duvar', ad: 'Zemin kat duvarlari', yol: [[0, 0], [12, 0], [12, 8], [0, 8]], kapali: true, hizalama: 'sol', kalinlik: 0.25, yukseklik: 2.95,
        bosluklar: [{ kenar: 0, konum: 1.2, genislik: 3.6, yukseklik: 2.4, alt: 0 }, { kenar: 0, konum: 7, genislik: 3.6, yukseklik: 2.4, alt: 0 },
          { kenar: 1, konum: 6.2, genislik: 1.2, yukseklik: 1.4, alt: 0.9 }, { kenar: 2, konum: 2, genislik: 3, yukseklik: 1.5, alt: 0.9 }, { kenar: 3, konum: 3, genislik: 1, yukseklik: 2.1, alt: 0 }] },
      { tip: 'doseme', ad: 'Birinci kat dosemesi', sinir: [[0, 0], [12, 0], [12, 8], [0, 8]], kot: 3.2, kalinlik: 0.25 },
      { tip: 'duvar', ad: 'Ust kat duvarlari', yol: [[0, 0], [7, 0], [7, 8], [0, 8]], kapali: true, hizalama: 'sol', kalinlik: 0.25, yukseklik: 2.95, taban: 3.2,
        bosluklar: [{ kenar: 0, konum: 1.5, genislik: 4, yukseklik: 1.5, alt: 0.9 }, { kenar: 1, konum: 3, genislik: 1.8, yukseklik: 2.2, alt: 0 }, { kenar: 2, konum: 2, genislik: 3, yukseklik: 1.5, alt: 0.9 }] },
      { tip: 'duvar', ad: 'Teras korkulugu', yol: [[7, 0], [12, 0], [12, 8], [7, 8]], hizalama: 'sol', kalinlik: 0.12, yukseklik: 1, taban: 3.2,
        bosluklar: [{ kenar: 1, konum: 5.5, genislik: 1.1, yukseklik: 1, alt: 0 }] },
      { tip: 'doseme', ad: 'Cati dosemesi', sinir: [[-0.5, -0.5], [7.5, -0.5], [7.5, 8.5], [-0.5, 8.5]], kot: 6.4, kalinlik: 0.25 },
      { tip: 'merdiven', ad: 'Dis merdiven', bas: [12.6, 1, 0], yon: 90, genislik: 1.1, basamak_sayisi: 16, riht: 0.2, basamak: 0.28 },
      { tip: 'doseme', ad: 'Sahanlik', sinir: [[12, 5.48], [13.15, 5.48], [13.15, 6.7], [12, 6.7]], kot: 3.2, kalinlik: 0.25 }
    ] }],
    ['Kütle çalışması (kuleler ve kaide)', { ad: 'kutle calismasi', birim: 'm', ogeler: [
      { tip: 'prizma', ad: 'Kaide', sinir: [[0, 0], [40, 0], [40, 24], [22, 24], [22, 14], [0, 14]], taban: 0, yukseklik: 6 },
      { tip: 'kutu', ad: 'Kule A', konum: [2, 2, 6], boyut: [12, 10, 30] },
      { tip: 'kutu', ad: 'Kule B', konum: [26, 4, 6], boyut: [12, 18, 18], donus: 12, donus_merkezi: [32, 13] },
      { tip: 'silindir', ad: 'Rotunda', merkez: [18, 7], cap: 6, taban: 6, yukseklik: 5 },
      { tip: 'tekrar', adet: 6, ofset: [0, 0, 5], ogeler: [{ tip: 'doseme', ad: 'Kat tablasi', sinir: [[1.4, 1.4], [14.6, 1.4], [14.6, 12.6], [1.4, 12.6]], kot: 11, kalinlik: 0.4 }] }
    ] }]
  ];

  EA.tarif = { Hata, build, parse, prompt, istek, toDAE, toOBJ, ORNEKLER, KURALLAR, _test: { ucgenle, uzat, Ag } };
})();
