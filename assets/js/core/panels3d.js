/* 3B modelden (OBJ / STL / DXF mesh) lazer parçası çıkarma.
   Her katı nesne için en büyük düz yüzü bulur, kalınlığı ölçer ve konturu (delikleriyle) düzleme yatırır. */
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
    for (const t of tris) {
      const a = id(t[0]), b = id(t[1]), c = id(t[2]);
      if (a === b || b === c || a === c) continue;
      T.push([a, b, c]);
    }
    return { pos, T };
  }

  function components(T, nV) {
    const par = new Int32Array(nV).map((_, i) => i);
    const f = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (const t of T) { const a = f(t[0]), b = f(t[1]), c = f(t[2]); par[b] = a; par[f(c)] = a; }
    const groups = new Map();
    for (const t of T) { const r = f(t[0]); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(t); }
    return Array.from(groups.values());
  }

  function extractFromComponent(pos, T, opts) {
    // 1) üçgenleri düzlemlere kümele
    const clusters = [];
    let total = 0;
    for (const t of T) {
      const a = pos[t[0]], b = pos[t[1]], c = pos[t[2]];
      const cr = V.cross(V.sub(b, a), V.sub(c, a));
      const l = V.len(cr);
      if (l < 1e-12) continue;
      const area = l / 2;
      const n = [cr[0] / l, cr[1] / l, cr[2] / l];
      const d = V.dot(n, a);
      total += area;
      let cl = null;
      for (const c2 of clusters) {
        if (V.dot(n, c2.n) > 0.99995 && Math.abs(d - c2.d) < opts.planeTol) { cl = c2; break; }
      }
      if (!cl) { cl = { n, d, area: 0, tris: [] }; clusters.push(cl); }
      cl.area += area; cl.tris.push(t);
    }
    if (!clusters.length) return null;
    clusters.sort((x, y) => y.area - x.area);
    const C = clusters[0];
    let opp = null;
    // karşı yüz: ters normalli ve gerçekten mesafeli düzlem (SketchUp'ın "çift taraflı yüz" kopyalarını atla)
    for (const c2 of clusters) if (c2 !== C && V.dot(c2.n, C.n) < -0.99995 && Math.abs(C.d + c2.d) > opts.planeTol) { opp = c2; break; }
    const thickness = opp ? Math.abs(C.d + opp.d) : null;

    // 2) kümenin sınır kenarları
    const em = new Map();
    for (const t of C.tris) {
      for (let q = 0; q < 3; q++) {
        const a = t[q], b = t[(q + 1) % 3];
        const k = a < b ? a + '_' + b : b + '_' + a;
        const e = em.get(k);
        if (e) e.c++; else em.set(k, { a, b, c: 1 });
      }
    }
    let edges = [];
    for (const e of em.values()) if (e.c === 1) edges.push([e.a, e.b]);

    // 3) T-bağlantılarını çöz (komşu yüz ağları aynı noktaları paylaşmıyorsa)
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
        const proj = V.add(A, V.mul(AB, t));
        if (V.len(V.sub(P, proj)) < opts.planeTol) mids.push({ v, t });
      }
      mids.sort((x, y) => x.t - y.t);
      let prev = a;
      for (const m of mids) { split.push([prev, m.v]); prev = m.v; }
      split.push([prev, b]);
    }
    // ters yönlü eş kenarlar = iç dikiş, birbirini götürür
    const dir = new Map();
    for (const [a, b] of split) {
      const rk = b + '>' + a;
      if (dir.has(rk)) { const n = dir.get(rk) - 1; if (n) dir.set(rk, n); else dir.delete(rk); continue; }
      const k = a + '>' + b;
      if (!dir.has(k)) dir.set(k, 1);
    }
    edges = Array.from(dir.keys()).map(k => k.split('>').map(Number));

    // 4) kenarları döngülere zincirle
    const out = new Map();
    edges.forEach((e, i) => { if (!out.has(e[0])) out.set(e[0], []); out.get(e[0]).push(i); });
    const used = new Uint8Array(edges.length);
    const loops = [];
    let openChains = 0;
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
      if (cur === start && loop.length >= 3) loops.push(loop); else openChains++;
    }
    if (!loops.length) return null;

    // 5) düzleme yatır: dikey parçalarda "yukarı" yukarıda kalsın
    const n = C.n;
    const W = opts.upAxis === 'y' ? [0, 1, 0] : [0, 0, 1];
    let u;
    if (Math.abs(V.dot(n, W)) > 0.9) {
      const X = [1, 0, 0];
      u = V.norm(V.sub(X, V.mul(n, V.dot(X, n))));
    } else u = V.norm(V.cross(W, n));
    const v = V.cross(n, u);
    const loops2d = loops.map(lp => G.simplify(lp.map(i => [V.dot(pos[i], u), V.dot(pos[i], v)]), true, 1e-4)).filter(l => l.length >= 3);

    // eğri yüzeyler çok sayıda farklı yöne bakar; köşeli bloklar yalnızca birkaç yöne
    const dirs = [];
    for (const c of clusters) {
      if (c.area < total * 0.005) continue;
      if (!dirs.some(d => Math.abs(V.dot(d, c.n)) > 0.999)) dirs.push(c.n);
    }
    const blocky = dirs.length <= 8;
    return { loops: loops2d, thickness, planarRatio: C.area / total, blocky, openChains };
  }

  /**
   * meshes: [{name, layer, tris}] ; factor: kaynak birim -> çıktı mm
   */
  function extract(sources, opts) {
    const parts = [], warnings = [];
    let nonPlanar = 0, openTotal = 0, thick = 0, skippedLayers = 0;
    const multiNames = [];
    for (const src of sources) {
      for (const m of src.meshes) {
        const cfg = opts.layerCfg[m.layer] || {};
        if (cfg.action === 'ignore') { skippedLayers++; continue; }
        const { pos, T } = weld(m.tris, src.factor, 1e-3);
        const comps = components(T, pos.length);
        for (const comp of comps) {
          const r = extractFromComponent(pos, comp, { planeTol: 0.01, upAxis: opts.upAxis });
          if (!r) continue;
          openTotal += r.openChains;
          if (r.planarRatio < 0.2) { if (r.blocky) multiNames.push(m.name); else nonPlanar++; }
          const hier = EA.parts2d.buildHierarchy(r.loops.map(pts => ({ pts, layer: m.layer, src: m.name })));
          for (const p of hier) {
            p.thickness = r.thickness;
            const minDim = Math.min(p.bb.w, p.bb.h);
            if (r.thickness && r.thickness > minDim * 0.6) thick++;
            let g;
            if (opts.groupBy === 'layer') g = (cfg.group || m.layer);
            else g = r.thickness ? (Math.round(r.thickness * 10) / 10).toFixed(1) + ' mm' : 'Yüzey (kalınlıksız)';
            p.group = g;
            p.objName = m.name;
            parts.push(p);
          }
        }
      }
    }
    if (multiNames.length) {
      const ad = multiNames.slice(0, 3).map(n => '"' + n + '"').join(', ') + (multiNames.length > 3 ? ' …' : '');
      warnings.push(`${ad}: birbirine bitişik birçok parçadan (ya da bloktan) oluşan tek bir nesne. Uygulama her nesneden yalnızca tek bir düz parça çıkarabildiği için sonuç yanlış olur. Lazerde ayrı kesilecek her duvarı / döşemeyi / katmanı Rhino'da ayrı nesne, SketchUp'ta ayrı grup yap.`);
    }
    if (nonPlanar) warnings.push(nonPlanar + ' nesne büyük ölçüde eğri yüzeyli; yalnızca en büyük düz yüzü alındı.');
    if (thick) warnings.push(thick + ' nesne ince bir plaka değil, kalın bir blok gibi görünüyor. Uygulama her nesneden tek bir düz parça çıkarır: lazer için her duvarı, döşemeyi ya da kot katmanını ayrı bir grup / nesne yap. Tüm model tek gruptaysa bütün bina tek parça sayılır.');
    if (openTotal) warnings.push(openTotal + ' kapanmayan kenar zinciri atlandı (modelde açık kenar / bozuk ağ olabilir).');
    return { parts, warnings };
  }

  EA.panels3d = { extract };
})();
