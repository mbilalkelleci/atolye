/* 2B çizgilerden lazer parçaları oluşturur:
   ölçekleme, kopuk çizgileri birleştirme, çift çizgi temizliği, delik / parça hiyerarşisi */
(function () {
  const G = EA.geom;

  /* Uç noktaları yakın olan açık çizgileri tek zincirde birleştirir */
  function joinPaths(paths, tol) {
    const items = paths.map(p => ({ pts: p.pts.slice(), used: false, layer: p.layer }));
    const cell = Math.max(tol * 4, 1e-6);
    const grid = new Map();
    const key = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
    const addEnd = (it, end) => {
      const p = end ? it.pts[it.pts.length - 1] : it.pts[0];
      const k = key(p[0], p[1]);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push({ it, end });
    };
    items.forEach(it => { addEnd(it, false); addEnd(it, true); });
    const find = (p, self) => {
      const cx = Math.floor(p[0] / cell), cy = Math.floor(p[1] / cell);
      let best = null, bd = tol;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const arr = grid.get((cx + dx) + ',' + (cy + dy));
        if (!arr) continue;
        for (const c of arr) {
          if (c.it.used || c.it === self) continue;
          const q = c.end ? c.it.pts[c.it.pts.length - 1] : c.it.pts[0];
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (d <= bd) { bd = d; best = c; }
        }
      }
      return best;
    };
    const closed = [], open = [];
    for (const it of items) {
      if (it.used) continue;
      it.used = true;
      let chain = it.pts.slice();
      const isClosed = () => { const f = chain[0], l = chain[chain.length - 1]; return chain.length > 2 && Math.hypot(f[0] - l[0], f[1] - l[1]) <= tol; };
      // sona doğru uzat (kontur kapanınca dur)
      for (;;) {
        if (isClosed()) break;
        const m = find(chain[chain.length - 1], it);
        if (!m) break;
        m.it.used = true;
        const add = m.end ? m.it.pts.slice().reverse() : m.it.pts.slice();
        chain = chain.concat(add.slice(1));
      }
      // başa doğru uzat
      for (;;) {
        if (isClosed()) break;
        const m = find(chain[0], it);
        if (!m) break;
        m.it.used = true;
        const add = m.end ? m.it.pts.slice() : m.it.pts.slice().reverse();
        chain = add.slice(0, -1).concat(chain);
      }
      const f = chain[0], l = chain[chain.length - 1];
      if (chain.length > 2 && Math.hypot(f[0] - l[0], f[1] - l[1]) <= tol) { chain.pop(); closed.push({ pts: chain, layer: it.layer }); }
      else open.push({ pts: chain, layer: it.layer });
    }
    return { closed, open };
  }

  /* Üst üste binen kopyaları ayıklar */
  function dedupe(list, closedShapes, tol) {
    const out = [], seen = new Map();
    let removed = 0;
    const q = v => Math.round(v / (tol * 4));
    for (const it of list) {
      const bb = G.bbox([it.pts]);
      const a = closedShapes ? Math.abs(G.area(it.pts)) : G.perimeter(it.pts, false);
      const k = [q(bb.minX), q(bb.minY), q(bb.maxX), q(bb.maxY)].join(',');
      const cands = seen.get(k) || [];
      let dup = false;
      for (const c of cands) {
        if (Math.abs(c.a - a) <= Math.max(1e-6, a * 1e-4) + tol * tol) {
          if (closedShapes || samePath(c.it.pts, it.pts, tol)) { dup = true; break; }
        }
      }
      if (dup) { removed++; continue; }
      cands.push({ a, it }); seen.set(k, cands);
      out.push(it);
    }
    return { list: out, removed };
  }
  function samePath(a, b, tol) {
    if (a.length !== b.length) return false;
    const fwd = a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) <= tol * 2);
    if (fwd) return true;
    const n = b.length - 1;
    return a.every((p, i) => Math.hypot(p[0] - b[n - i][0], p[1] - b[n - i][1]) <= tol * 2);
  }

  function contains(outerItem, inner) {
    const ob = outerItem.bb, ib = inner.bb;
    if (ib.minX < ob.minX - 1e-6 || ib.maxX > ob.maxX + 1e-6 || ib.minY < ob.minY - 1e-6 || ib.maxY > ob.maxY + 1e-6) return false;
    const pts = inner.pts;
    const step = Math.max(1, Math.floor(pts.length / 7));
    let inC = 0, tot = 0;
    for (let i = 0; i < pts.length && tot < 7; i += step) { tot++; if (G.pointInPoly(pts[i][0], pts[i][1], outerItem.pts)) inC++; }
    return inC * 2 > tot;
  }

  /* Kapalı döngülerden parça (dış kontur + delikler) hiyerarşisi kurar */
  function buildHierarchy(loops) {
    const L = loops.map(l => ({ ...l, bb: G.bbox([l.pts]), a: Math.abs(G.area(l.pts)) }))
      .filter(l => l.a > 1e-9)
      .sort((x, y) => y.a - x.a);
    const parts = [];
    for (let i = 0; i < L.length; i++) {
      let parent = null;
      for (let j = i - 1; j >= 0; j--) {
        if (L[j].a <= L[i].a) continue;
        if (contains(L[j], L[i])) { parent = L[j]; break; } // en küçük kapsayan (alan sıralı)
      }
      L[i].depth = parent ? parent.depth + 1 : 0;
      if (L[i].depth % 2 === 0) {
        L[i].part = { outer: L[i].pts, holes: [], cutLines: [], engr: [], layer: L[i].layer, bb: L[i].bb, area: L[i].a, src: L[i].src };
        parts.push(L[i].part);
      } else {
        parent.part.holes.push(L[i].pts);
        L[i].part = parent.part;
        parent.part.area -= L[i].a;
      }
    }
    return parts;
  }

  /* Çizgi grubunu içine düştüğü en küçük parçaya bağlar */
  function attach(parts, item) {
    const pts = item.pts;
    const probe = pts[Math.floor(pts.length / 2)];
    const probe2 = pts[0];
    let best = null;
    for (const p of parts) {
      const b = p.bb;
      if (probe[0] < b.minX || probe[0] > b.maxX || probe[1] < b.minY || probe[1] > b.maxY) continue;
      const inside = (q) => G.pointInPoly(q[0], q[1], p.outer) && !p.holes.some(h => G.pointInPoly(q[0], q[1], h));
      if (inside(probe) || inside(probe2)) { if (!best || p.area < best.area) best = p; }
    }
    return best;
  }

  /**
   * sources: [{ paths, factor (kaynak birim -> çıktı mm), name }]
   * layerCfg: { katmanAdı: { action: 'auto'|'cut'|'engrave'|'ignore', group } }
   */
  function build(sources, layerCfg, tol) {
    const warnings = [];
    let zWarn = false;
    const byLayer = new Map();
    for (const src of sources) {
      for (const p of src.paths) {
        const cfg = layerCfg[p.layer] || { action: 'auto' };
        if (cfg.action === 'ignore') continue;
        let z0 = p.pts[0][2] || 0;
        const pts = p.pts.map(q => { if (Math.abs((q[2] || 0) - z0) > 1e-6) zWarn = true; return [q[0] * src.factor, q[1] * src.factor]; });
        const simp = G.simplify(pts, p.closed, tol * 0.1);
        if (simp.length < 2) continue;
        if (!byLayer.has(p.layer)) byLayer.set(p.layer, { closed: [], open: [] });
        const b = byLayer.get(p.layer);
        let closed = p.closed;
        if (!closed && simp.length > 2) {
          const f = simp[0], l = simp[simp.length - 1];
          if (Math.hypot(f[0] - l[0], f[1] - l[1]) <= tol) { simp.pop(); closed = true; }
        }
        (closed && simp.length >= 3 ? b.closed : b.open).push({ pts: simp, layer: p.layer, src: src.name });
      }
    }
    if (zWarn) warnings.push('Bazı çizgiler düz (XY) düzlemde değildi; üstten görünüşe yansıtıldı.');

    let cutLoops = [], cutOpen = [], engrItems = [], dupRemoved = 0, joined = 0;
    for (const [layer, b] of byLayer) {
      const action = (layerCfg[layer] || {}).action || 'auto';
      // çift çizgileri birleştirmeden ÖNCE ayıkla; yoksa kontur iki kez dolaşılır
      const dOpen = dedupe(b.open, false, tol);
      dupRemoved += dOpen.removed;
      const j = joinPaths(dOpen.list, tol);
      joined += Math.max(0, dOpen.list.length - j.closed.length - j.open.length);
      const closedAll = b.closed.concat(j.closed);
      if (action === 'engrave') {
        engrItems.push(...closedAll.map(x => ({ ...x, closed: true })), ...j.open.map(x => ({ ...x, closed: false })));
      } else if (action === 'cut') {
        cutLoops.push(...closedAll); cutOpen.push(...j.open);
      } else {
        cutLoops.push(...closedAll);
        engrItems.push(...j.open.map(x => ({ ...x, closed: false })));
      }
    }
    let d = dedupe(cutLoops, true, tol); cutLoops = d.list; dupRemoved += d.removed;
    d = dedupe(cutOpen, false, tol); cutOpen = d.list; dupRemoved += d.removed;
    d = dedupe(engrItems, false, tol); engrItems = d.list; dupRemoved += d.removed;

    const parts = buildHierarchy(cutLoops);
    let orphans = 0;
    for (const it of cutOpen) { const p = attach(parts, it); if (p) p.cutLines.push(it.pts); else orphans++; }
    for (const it of engrItems) { const p = attach(parts, it); if (p) p.engr.push({ pts: it.pts, closed: it.closed }); else orphans++; }

    for (const p of parts) p.group = (layerCfg[p.layer] && layerCfg[p.layer].group) || 'Genel';

    if (dupRemoved) warnings.push(dupRemoved + ' adet üst üste binen (çift) çizgi temizlendi — lazerin aynı yeri iki kez yakması önlendi.');
    if (joined) warnings.push(joined + ' kopuk çizgi parçası birleştirilerek kapalı konturlar elde edildi.');
    if (orphans) warnings.push(orphans + ' açık çizgi hiçbir parçanın içinde değil; dışarıda bırakıldı. (Kapanmayan kontur olabilir — birleştirme toleransını artırmayı dene.)');
    return { parts, warnings };
  }

  EA.parts2d = { build, buildHierarchy, joinPaths };
})();
