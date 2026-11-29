/* 3B modelden (OBJ / STL / DAE / DXF mesh) lazer parçası çıkarma.
   Gruplanmamış / birleşik modellerde de çalışır. Her bağlı parça için:
   - İnce plakalar (duvar, döşeme, kot katmanı): aralarında malzeme kalınlığı kadar mesafe olan karşılıklı yüz
     çiftleri → her çift bir parça. Birleşik duvarlarda köşeler: bir yöndeki duvarlar tam boy, diğerleri aralarına oturur.
   - Plaka olmayan nesneler (kütle blokları, eğri formlar): ayara göre
       'slice'   → malzeme kalınlığında yatay katmanlara dilimlenir (üst katmanın izi kazınır)
       'faces'   → her düz yüzü (cephe, çatı) ayrı parça
       'largest' → yalnızca en büyük düz yüz */
(function () {
  const G = EA.geom, V = G.v;

  function weld(tris, factor, grid) {
    const map = new Map(), pos = [], T = [];
    const id = p => {
      const x = p[0] * factor, y = p[1] * factor, z = p[2] * factor;
      const k = Math.round(x / grid) + ',' + Math.round(y / grid) + ',' + Math.round(z / grid);
      let i = map.get(k);
      if (i === undefined) { i = pos.length; pos.push([x, y, z]); map.set(k, i); }
      return i;
    };
    const seen = new Set();
    for (const t of tris) {
      const a = id(t[0]), b = id(t[1]), c = id(t[2]);
      if (a === b || b === c || a === c) continue;
      // aynı yönde iki kez kaydedilmiş üçgenleri at (ters yönlü kopyalar = çift taraflı yüz, onlar ayrıca ele alınır)
      const m = Math.min(a, b, c);
      const k = m === a ? a + ',' + b + ',' + c : m === b ? b + ',' + c + ',' + a : c + ',' + a + ',' + b;
      if (seen.has(k)) continue;
      seen.add(k);
      T.push([a, b, c]);
    }
    return { pos, T };
  }

  function unionFind(n) {
    const par = new Int32Array(n).map((_, i) => i);
    const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    return { find, union: (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a; } };
  }

  function components(T, nV) {
    const uf = unionFind(nV);
    for (const t of T) { uf.union(t[0], t[1]); uf.union(t[0], t[2]); }
    const groups = new Map();
    for (const t of T) { const r = uf.find(t[0]); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(t); }
    return Array.from(groups.values());
  }

  const upOf = axis => (axis === 'y' ? [0, 1, 0] : [0, 0, 1]);

  /* Düzlem için 2B taban: dikey yüzlerde "yukarı" yukarıda kalsın */
  function basisFor(n, axis) {
    const W = upOf(axis);
    let u;
    if (Math.abs(V.dot(n, W)) > 0.9) { const X = [1, 0, 0]; u = V.norm(V.sub(X, V.mul(n, V.dot(X, n)))); }
    else u = V.norm(V.cross(W, n));
    return { u, v: V.cross(n, u) };
  }

  /* Üçgenleri düzlemlere, sonra her düzlemi birbirine değen bölgelere ayırır */
  function planeRegions(pos, T, tol) {
    const clusters = [];
    let total = 0;
    for (const t of T) {
      const a = pos[t[0]], b = pos[t[1]], c = pos[t[2]];
      const cr = V.cross(V.sub(b, a), V.sub(c, a));
      const l = V.len(cr);
      if (l < 1e-12) continue;
      const n = [cr[0] / l, cr[1] / l, cr[2] / l];
      const d = V.dot(n, a);
      total += l / 2;
      let cl = null;
      for (const c2 of clusters) if (V.dot(n, c2.n) > 0.99995 && Math.abs(d - c2.d) < tol) { cl = c2; break; }
      if (!cl) { cl = { n, d, tris: [], areas: [] }; clusters.push(cl); }
      cl.tris.push(t); cl.areas.push(l / 2);
    }
    const regions = [];
    for (const c of clusters) {
      const uf = unionFind(c.tris.length);
      const byVertex = new Map();
      c.tris.forEach((t, i) => t.forEach(v => { if (byVertex.has(v)) uf.union(i, byVertex.get(v)); else byVertex.set(v, i); }));
      const parts = new Map();
      c.tris.forEach((t, i) => {
        const r = uf.find(i);
        if (!parts.has(r)) parts.set(r, { n: c.n, d: c.d, tris: [], area: 0 });
        const p = parts.get(r); p.tris.push(t); p.area += c.areas[i];
      });
      regions.push(...parts.values());
    }
    return { regions, total, clusters };
  }

  /* Bölgenin sınır döngüleri (3B köşe indeksleri) */
  function regionLoops(pos, tris, tol) {
    const em = new Map();
    for (const t of tris) {
      for (let q = 0; q < 3; q++) {
        const a = t[q], b = t[(q + 1) % 3];
        const k = a < b ? a + '_' + b : b + '_' + a;
        const e = em.get(k);
        if (e) e.c++; else em.set(k, { a, b, c: 1 });
      }
    }
    let edges = [];
    for (const e of em.values()) if (e.c === 1) edges.push([e.a, e.b]);
    const bverts = Array.from(new Set(edges.flat()));
    const split = [];
    for (const [a, b] of edges) {
      const A = pos[a], B = pos[b];
      const AB = V.sub(B, A), L2 = V.dot(AB, AB);
      const mids = [];
      for (const v of bverts) {
        if (v === a || v === b) continue;
        const P = pos[v];
        const t = V.dot(V.sub(P, A), AB) / L2;
        if (t <= 1e-6 || t >= 1 - 1e-6) continue;
        if (V.len(V.sub(P, V.add(A, V.mul(AB, t)))) < tol) mids.push({ v, t });
      }
      mids.sort((x, y) => x.t - y.t);
      let prev = a;
      for (const m of mids) { split.push([prev, m.v]); prev = m.v; }
      split.push([prev, b]);
    }
    const dir = new Map();
    for (const [a, b] of split) {
      const rk = b + '>' + a;
      if (dir.has(rk)) { const n = dir.get(rk) - 1; if (n) dir.set(rk, n); else dir.delete(rk); continue; }
      const k = a + '>' + b;
      if (!dir.has(k)) dir.set(k, 1);
    }
    edges = Array.from(dir.keys()).map(k => k.split('>').map(Number));
    const out = new Map();
    edges.forEach((e, i) => { if (!out.has(e[0])) out.set(e[0], []); out.get(e[0]).push(i); });
    const used = new Uint8Array(edges.length);
    const loops = [];
    let open = 0;
    for (let i = 0; i < edges.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const start = edges[i][0];
      const loop = [start];
      let cur = edges[i][1], guard = 0;
      while (cur !== start && guard++ < edges.length + 5) {
        loop.push(cur);
        const cand = (out.get(cur) || []).find(j => !used[j]);
        if (cand === undefined) { cur = -1; break; }
        used[cand] = 1; cur = edges[cand][1];
      }
      if (cur === start && loop.length >= 3) loops.push(loop); else open++;
    }
    return { loops, open };
  }

  function bbIn(pos, vids, basis) {
    let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;
    for (const i of vids) {
      const u = V.dot(pos[i], basis.u), v = V.dot(pos[i], basis.v);
      if (u < minU) minU = u; if (u > maxU) maxU = u; if (v < minV) minV = v; if (v > maxV) maxV = v;
    }
    return { minU, minV, maxU, maxV, w: maxU - minU, h: maxV - minV };
  }
  // kesişim alanı / büyük kutunun alanı
  function overlapBig(a, b) {
    const w = Math.min(a.maxU, b.maxU) - Math.max(a.minU, b.minU);
    const h = Math.min(a.maxV, b.maxV) - Math.max(a.minV, b.minV);
    if (w <= 0 || h <= 0) return 0;
    return (w * h) / Math.max(1e-9, Math.max(a.w * a.h, b.w * b.h));
  }
  function planeGap(r, s) { return V.dot(r.n, s.n) > 0 ? Math.abs(r.d - s.d) : Math.abs(r.d + s.d); }

  /* "from" yüzünün ne kadarı (alan oranı) "to" yüzünün tam karşısına düşüyor?
     Üst üste duran ama örtüşmeyen yüzler (ör. iki ayrı kotta teras) plaka çifti sayılmasın. */
  function projCover(pos, from, to) {
    const b = to.basis;
    if (!to._t2) to._t2 = to.tris.map(t => t.map(i => [V.dot(pos[i], b.u), V.dot(pos[i], b.v)]));
    const T2 = to._t2;
    const inTri = (x, y, q) => {
      const s1 = (q[1][0] - q[0][0]) * (y - q[0][1]) - (q[1][1] - q[0][1]) * (x - q[0][0]);
      const s2 = (q[2][0] - q[1][0]) * (y - q[1][1]) - (q[2][1] - q[1][1]) * (x - q[1][0]);
      const s3 = (q[0][0] - q[2][0]) * (y - q[2][1]) - (q[0][1] - q[2][1]) * (x - q[2][0]);
      return (s1 >= -1e-9 && s2 >= -1e-9 && s3 >= -1e-9) || (s1 <= 1e-9 && s2 <= 1e-9 && s3 <= 1e-9);
    };
    let hit = 0, all = 0;
    for (const t of from.tris) {
      const P = t.map(i => pos[i]);
      const a = V.len(V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0]))) / 2;
      const c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3, (P[0][2] + P[1][2] + P[2][2]) / 3];
      // üçgen başına 4 örnek: ağırlık merkezi + köşelere doğru üç nokta
      const samples = [c].concat(P.map(p => V.add(V.mul(c, 0.5), V.mul(p, 0.5))));
      for (const s of samples) {
        all += a / 4;
        const x = V.dot(s, b.u), y = V.dot(s, b.v);
        if (T2.some(q => inTri(x, y, q))) hit += a / 4;
      }
    }
    return all > 0 ? hit / all : 0;
  }

  function scalePart(p, s) {
    const sc = pts => pts.map(q => [q[0] * s, q[1] * s]);
    p.outer = sc(p.outer);
    p.holes = p.holes.map(sc);
    p.cutLines = (p.cutLines || []).map(sc);
    p.engr = (p.engr || []).map(e => ({ pts: sc(e.pts), closed: e.closed }));
    p.bb = G.bbox([p.outer]);
    p.area *= s * s;
    return p;
  }

  /* Plaka analizi: karşılıklı yüz çiftlerini bulur */
  function analyse(pos, T, opts) {
    const tol = opts.planeTol;
    const up = upOf(opts.upAxis);
    const { regions: R, total, clusters } = planeRegions(pos, T, tol);
    if (!R.length) return null;
    const dirs = [];
    for (const c of clusters) {
      const a = c.areas.reduce((s, x) => s + x, 0);
      if (a < total * 0.005) continue;
      if (!dirs.some(d => Math.abs(V.dot(d, c.n)) > 0.999)) dirs.push(c.n);
    }
    for (const r of R) {
      r.basis = basisFor(r.n, opts.upAxis);
      r.vids = Array.from(new Set(r.tris.flat()));
      r.bb = bbIn(pos, r.vids, r.basis);
    }
    R.sort((a, b) => b.area - a.area);
    const used = new Set();
    let dupArea = 0;
    // SketchUp'ın "çift taraflı" kopyaları: aynı düzlem, ters normal, aynı alan → birini at (yukarı bakanı tut)
    for (let i = 0; i < R.length; i++) {
      const r = R[i];
      if (used.has(r)) continue;
      for (let j = i + 1; j < R.length; j++) {
        const s = R[j];
        if (used.has(s) || V.dot(r.n, s.n) > -0.99995 || planeGap(r, s) > tol) continue;
        if (Math.abs(r.area - s.area) > 0.02 * r.area || overlapBig(r.bb, bbIn(pos, s.vids, r.basis)) < 0.8) continue;
        const drop = V.dot(s.n, up) > V.dot(r.n, up) + 1e-9 ? r : s;
        used.add(drop); dupArea += drop.area;
        break;
      }
    }
    const dropped = new Set(used);
    // ince plakalar: benzer büyüklükte, büyük ölçüde örtüşen, aralarında ince mesafe olan paralel yüz çiftleri
    const panels = [];
    let pairedArea = 0;
    for (const r of R) {
      if (used.has(r)) continue;
      const dim = Math.min(r.bb.w, r.bb.h);
      let best = null;
      for (const s of R) {
        if (s === r || used.has(s) || Math.abs(V.dot(s.n, r.n)) < 0.99995) continue;
        const gap = planeGap(r, s);
        // plaka: çok ince (en/boyun beşte birinden az) ve lazerle kesilebilir kalınlıkta (≤ 8 mm, çıktı ölçeğinde)
        // plaka: en/boyunun beşte birinden ince (ölçekten bağımsız, yalnızca geometriye bakar)
        if (gap <= tol || gap >= 0.2 * dim) continue;
        if (Math.min(r.area, s.area) / Math.max(r.area, s.area) < 0.5) continue;
        if (overlapBig(r.bb, bbIn(pos, s.vids, r.basis)) < 0.5) continue;
        if (best && gap >= best.gap) continue;
        // gerçekten karşı karşıya mı? (iki yüz birbirinin büyük ölçüde tam karşısında olmalı)
        if (projCover(pos, s, r) < 0.6 || projCover(pos, r, s) < 0.6) continue;
        best = { s, gap };
      }
      if (!best) continue;
      used.add(r); used.add(best.s);
      pairedArea += r.area + best.s.area;
      let take = r.area >= best.s.area ? r : best.s;
      const other = take === r ? best.s : r;
      if (Math.abs(V.dot(r.n, up)) < 0.3) {
        const along2 = Math.abs(r.n[0]) > Math.abs(opts.upAxis === 'y' ? r.n[2] : r.n[1]);
        if (along2) take = take.area <= other.area ? take : other;
      }
      panels.push({ region: take, other: take === r ? best.s : r, thickness: best.gap });
    }
    const realTotal = total - dupArea;
    // plakalara ait olmayan, kayda değer kalan yüzeyler (plaka kenar şeritleri hariç):
    // eğimli çatı, rampa, kalkan üçgeni gibi plaka çiftine uymayan yüzeyler kaybolmasın
    const tmax = panels.reduce((m, p) => Math.max(m, p.thickness), 0);
    const residual = [];
    let residualArea = 0;
    for (const r of R) {
      if (used.has(r) || r.area < 1) continue;
      const lp = regionLoops(pos, r.tris, tol);
      let per = 0;
      for (const l of lp.loops) for (let i = 0; i < l.length; i++) per += V.len(V.sub(pos[l[i]], pos[l[(i + 1) % l.length]]));
      const width = per > 0 ? 2 * r.area / per : 0;
      if (panels.length && width <= tmax * 1.6 + tol) continue;
      residual.push(r); residualArea += r.area;
    }
    // kapalı hacim mi, açık yüzey mi? (çift taraflı kopyalar atıldıktan sonra sınır kenarı kalıyor mu)
    const em = new Map();
    for (const r of R) {
      if (dropped.has(r)) continue;
      for (const t of r.tris) for (let q = 0; q < 3; q++) {
        const a = t[q], b = t[(q + 1) % 3];
        const k = a < b ? a + '_' + b : b + '_' + a;
        em.set(k, (em.get(k) || 0) + 1);
      }
    }
    // sınır kenarı içeren yüzeylerin alan payı: nesnenin çoğu açıksa "kalınlıksız yüzey" sayılır
    // (kapalı bir kütledeki tek bir cam yüzey bütün nesneyi açık yapmasın)
    let openArea = 0;
    for (const r of R) {
      if (dropped.has(r)) continue;
      let hasB = false;
      for (const t of r.tris) {
        for (let q = 0; q < 3 && !hasB; q++) {
          const a = t[q], b = t[(q + 1) % 3];
          if (em.get(a < b ? a + '_' + b : b + '_' + a) === 1) hasB = true;
        }
        if (hasB) break;
      }
      if (hasB) openArea += r.area;
    }
    // eğimli (ne yatay ne dikey) yüzeylerin payı
    let sloped = 0;
    for (const r of R) {
      if (dropped.has(r)) continue;
      const k = Math.abs(V.dot(r.n, up));
      if (k > 0.05 && k < 0.95) sloped += r.area;
    }
    // fasetli (köşeli çok yüzlü) form mu? Eğri yüzeyler yüzlerce küçük üçgenden oluşur;
    // kristal / cam yapı gibi fasetli formlarda ise az sayıda belirgin düz yüz vardır.
    let facetArea = 0, facetCount = 0;
    for (const r of R) {
      if (dropped.has(r) || r.area < realTotal * 0.002) continue;
      facetCount++; facetArea += r.area;
    }
    const faceted = facetCount <= 150 && facetArea >= realTotal * 0.9;
    return {
      R, total: realTotal, used, dropped, panels, up, blocky: dirs.length <= 8, faceted, residual,
      coverage: pairedArea / Math.max(1e-9, realTotal), residualShare: residualArea / Math.max(1e-9, realTotal),
      open: openArea / Math.max(1e-9, realTotal) > 0.5, slopedShare: sloped / Math.max(1e-9, realTotal)
    };
  }

  function flatten(pos, region, tol) {
    const lp = regionLoops(pos, region.tris, tol);
    const loops2d = lp.loops.map(l => G.simplify(l.map(i => [V.dot(pos[i], region.basis.u), V.dot(pos[i], region.basis.v)]), true, 1e-4)).filter(l => l.length >= 3);
    return { loops2d, open: lp.open, loops3d: lp.loops };
  }

  /* Düz yüzleri gerçek şekilleriyle (eğimliler yatırılarak) parça yapar.
     skipBottom: kapalı hacimlerde zemine oturan alt yüzü atla */
  function facePieces(pos, T, a, tol, regions, kind, skipBottom) {
    let minUp = Infinity;
    for (const v of new Set(T.flat())) minUp = Math.min(minUp, V.dot(pos[v], a.up));
    const out = [];
    for (const r of regions) {
      // yalnızca gerçekten önemsiz kırıntıları at (çıktıda 1 mm²'den küçük); küçük fasetler de parçadır
      if (a.dropped.has(r) || r.area < 1) continue;
      // taban: tam yatay ve bütün köşeleri en alt seviyede olan yüz (eğimli alt yüzler taban sayılmaz)
      if (skipBottom && Math.abs(V.dot(r.n, a.up)) > 0.995 && r.vids.every(v => Math.abs(V.dot(pos[v], a.up) - minUp) < tol * 10)) continue;
      const f = flatten(pos, r, tol);
      if (f.loops2d.length) out.push({ loops2d: f.loops2d, thickness: null, kind });
    }
    return out;
  }

  /* Katman dilimleme: kalınlık kadar yatay dilimler (yatay kesitler) */
  function slicePieces(pos, T, opts) {
    const up = upOf(opts.upAxis);
    const b = basisFor(up, opts.upAxis);
    const h = pos.map(p => V.dot(p, up));
    let lo = Infinity, hi = -Infinity;
    for (const t of T) for (const i of t) { if (h[i] < lo) lo = h[i]; if (h[i] > hi) hi = h[i]; }
    const H = hi - lo;
    if (H <= 1e-6) return { layers: [], step: 0 };
    const n = Math.max(1, Math.min(400, Math.round(H / opts.layerMm)));
    const step = H / n;
    const layers = [];
    for (let k = 0; k < n; k++) {
      let z = lo + (k + 0.5) * step;
      if (h.some(x => Math.abs(x - z) < 1e-6)) z += 2e-6;
      const segs = [];
      for (const t of T) {
        const pts = [];
        for (let q = 0; q < 3; q++) {
          const i = t[q], j = t[(q + 1) % 3];
          if ((h[i] - z) * (h[j] - z) < 0) {
            const s = (z - h[i]) / (h[j] - h[i]);
            const P = V.add(pos[i], V.mul(V.sub(pos[j], pos[i]), s));
            pts.push([V.dot(P, b.u), V.dot(P, b.v), 0]);
          }
        }
        if (pts.length === 2) segs.push(pts);
      }
      layers.push({ k, segs });
    }
    return { layers, step, n };
  }

  /**
   * sources: [{ meshes:[{name, layer, tris}], factor: kaynak birim -> çıktı mm }]
   * opts: { layerCfg, upAxis, groupBy, solidMode: 'slice'|'faces'|'largest', layerMm }
   */
  function extract(sources, opts) {
    const parts = [], warnings = [];
    const mode = opts.solidMode || 'auto';
    const layerMm = Math.max(0.2, opts.layerMm || 2);
    let open = 0, splitObjs = 0, faceCount = 0, curved = 0, sliced = 0, sliceLayers = 0, surfaceCount = 0, solidFaceCount = 0;
    const tol = 0.01;
    for (const src of sources) {
      for (const m of src.meshes) {
        const cfg = opts.layerCfg[m.layer] || {};
        if (cfg.action === 'ignore') continue;
        // Ölçekten bağımsız analiz: nesneyi köşegeni 1000 birim olacak şekilde ölçekle, tüm eşikler buna göre;
        // sonuçlar en sonda gerçek çıktı mm'sine çevrilir (k ile bölünür).
        let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (const t of m.tris) for (const p of t) for (let q = 0; q < 3; q++) { const v = p[q] * src.factor; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; }
        const diag = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
        const k = diag > 1e-9 && isFinite(diag) ? 1000 / diag : 1;
        const { pos, T } = weld(m.tris, src.factor * k, 1e-3);
        const pieces = [];
        for (const comp of components(T, pos.length)) {
          const a = analyse(pos, comp, { planeTol: tol, upAxis: opts.upAxis });
          if (!a) continue;
          // kapalı dolu hacimlerde yöntem: otomatikte eğimli çatı/yüzey varsa kutu gibi aç, yoksa dilimle
          // otomatik: eğimli yüzlü köşeli / fasetli kütleler (eğimli çatı, kristal, cam yapı) kutu gibi açılır;
          // düz çatılı bloklar ve gerçekten eğri formlar dilimlenir
          const solid = mode === 'auto'
            ? (a.blocky ? (a.slopedShare > 0.08 ? 'faces' : 'slice') : (a.faceted && a.slopedShare > 0.25 ? 'faces' : 'slice'))
            : mode;
          // nesne ağırlıklı olarak ince plakalardan mı oluşuyor? (yüzeyinin en az %60'ı karşılıklı plaka çiftleri)
          if (a.panels.length && a.coverage >= 0.6) {
            // ince plakalar + plaka çiftine uymayan yüzeyler (eğimli çatı, rampa, kalkan…)
            for (const p of a.panels) {
              let f = flatten(pos, p.region, tol);
              if (!f.loops2d.length || f.open) { const g = flatten(pos, p.other, tol); if (g.loops2d.length && (!g.open || !f.loops2d.length)) f = g; }
              open += f.open;
              if (f.loops2d.length) pieces.push({ loops2d: f.loops2d, thickness: p.thickness, kind: 'panel' });
            }
            const extra = facePieces(pos, comp, a, tol, a.residual, 'face', true);
            faceCount += extra.length;
            pieces.push(...extra);
          } else if (a.open) {
            // kalınlıksız yüzeyler (SketchUp'ta tek yüz çizilmiş çatı, eğimli yüzey…): her düz yüz gerçek şekliyle
            if (a.blocky || a.faceted) {
              const sp = facePieces(pos, comp, a, tol, a.R, 'surface', false);
              surfaceCount += sp.length;
              pieces.push(...sp);
            } else {
              const r = a.R.find(x => !a.dropped.has(x));
              if (r) { const f = flatten(pos, r, tol); curved++; if (f.loops2d.length) pieces.push({ loops2d: f.loops2d, thickness: null, kind: 'surface' }); }
            }
          } else if (solid === 'slice') {
            const s = slicePieces(pos, comp, { upAxis: opts.upAxis, layerMm: layerMm * k });
            if (s.layers.length) { sliced++; sliceLayers += s.layers.length; pieces.push({ kind: 'slices', slice: s }); }
          } else if (solid === 'faces' && (a.blocky || a.faceted)) {
            const fp = facePieces(pos, comp, a, tol, a.R, 'solidface', true);
            solidFaceCount += fp.length;
            pieces.push(...fp);
          } else {
            const r = a.R.find(x => !a.dropped.has(x));
            if (r) {
              const f = flatten(pos, r, tol);
              if (!a.blocky) curved++;
              if (f.loops2d.length) pieces.push({ loops2d: f.loops2d, thickness: null, kind: 'largest' });
            }
          }
        }
        if (pieces.filter(p => p.kind === 'panel').length > 1) splitObjs++;
        let idx = 0;
        const groupFor = (kind, th) => {
          if (opts.groupBy === 'layer') return cfg.group || m.layer;
          if (kind === 'solidface') return 'Kütle yüzeyleri';
          if (kind === 'face' || kind === 'surface') return 'Yüzeyler (eğimli / kalınlıksız)';
          if (kind === 'slices') return `Katmanlar (${(Math.round(th * 10) / 10).toFixed(1)} mm)`;
          return th ? (Math.round(th * 10) / 10).toFixed(1) + ' mm' : 'Yüzey (kalınlıksız)';
        };
        for (const pc of pieces) {
          if (pc.kind === 'slices') {
            const s = pc.slice;
            // her katmanı 2B parçalara çevir (birleştirme, çift çizgi temizliği, delikler)
            const built = s.layers.map(L => EA.parts2d.build([{ paths: L.segs.map(sg => ({ layer: '_', pts: sg, closed: false })), factor: 1, name: m.name }], {}, 0.05).parts);
            built.forEach((ps, li) => {
              const nextOuters = (built[li + 1] || []).map(q => q.outer);
              for (const p of ps) {
                p.engr = []; // açık dilim parçaları kazıma olmasın
                // üst katmanın izi (istiflerken hizalama için) — yalnızca bu parçanın üzerine düşen kısmı
                const inside = (x, y) => G.pointInPoly(x, y, p.outer) && !p.holes.some(hl => G.pointInPoly(x, y, hl));
                const rings = [p.outer].concat(p.holes);
                // a-b doğru parçasını parçanın kenarlarıyla kesiştiği yerlerden böl, içeride kalanları döndür
                const clip = (a, b) => {
                  const ts = [0, 1];
                  const dx = b[0] - a[0], dy = b[1] - a[1];
                  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
                    const c = ring[i], d = ring[(i + 1) % ring.length];
                    const ex = d[0] - c[0], ey = d[1] - c[1];
                    const den = dx * ey - dy * ex;
                    if (Math.abs(den) < 1e-12) continue;
                    const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den;
                    const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
                    if (t > 1e-9 && t < 1 - 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) ts.push(t);
                  }
                  ts.sort((x, y) => x - y);
                  const P = t => [a[0] + dx * t, a[1] + dy * t];
                  const out = [];
                  for (let i = 0; i + 1 < ts.length; i++) {
                    if (ts[i + 1] - ts[i] < 1e-9) continue;
                    const m = P((ts[i] + ts[i + 1]) / 2);
                    if (inside(m[0], m[1])) out.push([P(ts[i]), P(ts[i + 1])]);
                  }
                  return out;
                };
                for (const o of nextOuters) {
                  let run = null, last = null;
                  for (let i = 0; i < o.length; i++) {
                    for (const [s0, s1] of clip(o[i], o[(i + 1) % o.length])) {
                      if (run && last && Math.hypot(last[0] - s0[0], last[1] - s0[1]) < 1e-6) run.push(s1);
                      else { run = [s0, s1]; p.engr.push({ pts: run, closed: false }); }
                      last = s1;
                    }
                  }
                }
                scalePart(p, 1 / k);
                p.thickness = s.step / k;
                p.group = groupFor('slices', s.step / k);
                p.objName = `${m.name} · kat ${li + 1}/${s.n}`;
                p.layerNo = li + 1;
                parts.push(p);
              }
            });
            continue;
          }
          idx++;
          const hier = EA.parts2d.buildHierarchy(pc.loops2d.map(pts => ({ pts: pts.map(q => [q[0] / k, q[1] / k]), layer: m.layer, src: m.name })));
          const thOut = pc.thickness == null ? null : pc.thickness / k;
          for (const p of hier) {
            p.thickness = thOut;
            p.group = groupFor(pc.kind, thOut);
            p.objName = pieces.length > 1 ? `${m.name} · ${idx}` : m.name;
            parts.push(p);
          }
        }
      }
    }
    if (splitObjs) warnings.push(`${splitObjs} nesne birden fazla parçadan oluşuyordu; otomatik olarak ayrıldı (gruplamana gerek yok). Birleşik duvarlarda bir yöndeki duvarlar tam boy, diğer yöndekiler aralarına oturacak boyda çıkarıldı.`);
    if (sliced) warnings.push(`${sliced} kütle / eğri nesne ${layerMm} mm'lik katmanlara dilimlendi (${sliceLayers} katman). Katmanları sırayla üst üste yapıştır: her katmana bir üstteki katmanın izi mavi olarak kazındı, parça listesinde "kat 1, 2…" sırası yazıyor.`);
    if (faceCount) warnings.push(`${faceCount} plaka olmayan yüzey (eğimli çatı, rampa, kalkan gibi) gerçek şekliyle ayrı parça yapıldı ("Yüzeyler" grubu).`);
    if (surfaceCount) warnings.push(`${surfaceCount} kalınlıksız yüzey (ör. tek yüz olarak çizilmiş çatı) gerçek şekliyle, eğimi düzleme yatırılarak parça yapıldı ("Yüzeyler" grubu). Hangi malzemeden keseceğini sen seç.`);
    if (solidFaceCount) warnings.push(`${solidFaceCount} yüz (cephe, eğimli çatı, faset) gerçek şekliyle ayrı parça olarak çıkarıldı; zemine oturan taban hariç. Parçalar kenarlarından birleştirilir: köşelerde malzeme kalınlığı kadar bindirme olacağını hesaba kat.`);
    if (curved) warnings.push(curved + ' nesne büyük ölçüde eğri yüzeyli; yalnızca en büyük düz yüzü alındı.');
    if (open) warnings.push(open + ' kapanmayan kenar zinciri atlandı (modelde açık kenar / bozuk ağ olabilir).');
    return { parts, warnings };
  }

  EA.panels3d = { extract };
})();
