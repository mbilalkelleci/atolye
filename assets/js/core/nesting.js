/* Parçaları plakalara yerleştirme (MaxRects + çoklu deneme) ve etiketleme */
(function () {
  const G = EA.geom;

  /* Parçayı yönlendirip (0,0)'a taşır, etiket noktasını hesaplar */
  function prepare(part, rotMode) {
    let ang = 0;
    if (rotMode === 'free') ang = G.minAreaRectAngle(part.outer);
    const c = Math.cos(ang), s = Math.sin(ang);
    const rot = pts => G.transform(pts, c, s, 0, 0);
    let outer = rot(part.outer), holes = part.holes.map(rot), cutLines = part.cutLines.map(rot);
    let engr = part.engr.map(e => ({ pts: rot(e.pts), closed: e.closed }));
    let bb = G.bbox([outer]);
    // yatay dursun (geniş kenar x yönünde) — yalnızca serbest modda
    if (rotMode === 'free' && bb.h > bb.w + 1e-9) {
      const r90 = pts => pts.map(p => [-p[1], p[0]]);
      outer = r90(outer); holes = holes.map(r90); cutLines = cutLines.map(r90);
      engr = engr.map(e => ({ pts: r90(e.pts), closed: e.closed }));
      bb = G.bbox([outer]);
    }
    const sh = pts => pts.map(p => [p[0] - bb.minX, p[1] - bb.minY]);
    outer = sh(outer); holes = holes.map(sh); cutLines = cutLines.map(sh);
    engr = engr.map(e => ({ pts: sh(e.pts), closed: e.closed }));
    const lab = G.polylabel([outer].concat(holes));
    return { src: part, outer, holes, cutLines, engr, w: bb.w, h: bb.h, label: { x: lab.x, y: lab.y, r: lab.d } };
  }

  /* --- MaxRects kutusu --- */
  function Bin(W, H) { this.W = W; this.H = H; this.free = [{ x: 0, y: 0, w: W, h: H }]; this.used = []; }
  Bin.prototype.score = function (w, h, heur) {
    let best = null;
    for (const f of this.free) {
      if (w > f.w + 1e-9 || h > f.h + 1e-9) continue;
      let s1, s2;
      const lw = f.w - w, lh = f.h - h;
      if (heur === 'bssf') { s1 = Math.min(lw, lh); s2 = Math.max(lw, lh); }
      else if (heur === 'blsf') { s1 = Math.max(lw, lh); s2 = Math.min(lw, lh); }
      else if (heur === 'baf') { s1 = f.w * f.h - w * h; s2 = Math.min(lw, lh); }
      else { s1 = f.y + h; s2 = f.x; } // alt-sol
      if (!best || s1 < best.s1 - 1e-9 || (Math.abs(s1 - best.s1) <= 1e-9 && s2 < best.s2)) best = { x: f.x, y: f.y, s1, s2 };
    }
    return best;
  };
  Bin.prototype.place = function (r) {
    const nf = [];
    for (const f of this.free) {
      if (r.x >= f.x + f.w || r.x + r.w <= f.x || r.y >= f.y + f.h || r.y + r.h <= f.y) { nf.push(f); continue; }
      if (r.x > f.x) nf.push({ x: f.x, y: f.y, w: r.x - f.x, h: f.h });
      if (r.x + r.w < f.x + f.w) nf.push({ x: r.x + r.w, y: f.y, w: f.x + f.w - r.x - r.w, h: f.h });
      if (r.y > f.y) nf.push({ x: f.x, y: f.y, w: f.w, h: r.y - f.y });
      if (r.y + r.h < f.y + f.h) nf.push({ x: f.x, y: r.y + r.h, w: f.w, h: f.y + f.h - r.y - r.h });
    }
    // başka bir boş alanın içinde kalanları at
    this.free = nf.filter((a, i) => !nf.some((b, j) => j !== i && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h && (j < i || a.w !== b.w || a.h !== b.h || a.x !== b.x || a.y !== b.y)));
    this.used.push(r);
  };

  function packOnce(items, W, H, heur, allowRot) {
    const bins = [];
    const placed = [];
    for (const it of items) {
      let done = false;
      for (let bi = 0; bi < bins.length && !done; bi++) done = tryBin(bins[bi], bi, it);
      if (!done) {
        const b = new Bin(W, H);
        bins.push(b);
        done = tryBin(b, bins.length - 1, it);
        if (!done) { bins.pop(); return null; }
      }
    }
    return { bins, placed };
    function tryBin(bin, bi, it) {
      const a = bin.score(it.w, it.h, heur);
      const b = allowRot ? bin.score(it.h, it.w, heur) : null;
      let pick = null;
      if (a && (!b || a.s1 < b.s1 - 1e-9 || (Math.abs(a.s1 - b.s1) <= 1e-9 && a.s2 <= b.s2))) pick = { ...a, rot: false };
      else if (b) pick = { ...b, rot: true };
      if (!pick) return false;
      const w = pick.rot ? it.h : it.w, h = pick.rot ? it.w : it.h;
      bin.place({ x: pick.x, y: pick.y, w, h });
      placed.push({ it, bin: bi, x: pick.x, y: pick.y, rot: pick.rot });
      return true;
    }
  }

  /* Bir malzeme grubundaki parçaları plakalara dağıtır */
  function nestGroup(preps, cfg) {
    const W = cfg.sheetW - 2 * cfg.margin + cfg.spacing;
    const H = cfg.sheetH - 2 * cfg.margin + cfg.spacing;
    const allowRot = cfg.rotMode !== 'fixed';
    const tooBig = [], items = [];
    for (const p of preps) {
      const w = p.w + cfg.spacing, h = p.h + cfg.spacing;
      const fits = (w <= W + 1e-9 && h <= H + 1e-9) || (allowRot && h <= W + 1e-9 && w <= H + 1e-9);
      if (fits) items.push({ p, w, h }); else tooBig.push(p);
    }
    const orders = [
      (a, b) => b.w * b.h - a.w * a.h,
      (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h),
      (a, b) => b.h - a.h || b.w - a.w,
      (a, b) => (b.w + b.h) - (a.w + a.h),
      (a, b) => b.w - a.w || b.h - a.h
    ];
    const heurs = ['bssf', 'baf', 'blsf', 'bl'];
    if (!items.length) return { sheets: [], tooBig }; // hiçbir parça sığmıyorsa boş plaka listesiyle çökme
    let best = null;
    for (const o of orders) for (const h of heurs) {
      const sorted = items.slice().sort(o);
      const r = packOnce(sorted, W, H, h, allowRot);
      if (!r) continue;
      // son plakadaki doluluğun kapladığı alan (küçük olması = kalan plaka daha temiz)
      const last = r.bins.length - 1;
      let mx = 0, my = 0;
      for (const u of r.bins[last].used) { mx = Math.max(mx, u.x + u.w); my = Math.max(my, u.y + u.h); }
      const score = r.bins.length * 1e12 + mx * my;
      if (!best || score < best.score) best = { score, r };
    }
    const sheets = [];
    if (best) {
      for (let i = 0; i < best.r.bins.length; i++) sheets.push({ W: cfg.sheetW, H: cfg.sheetH, items: [] });
      for (const pl of best.r.placed) sheets[pl.bin].items.push({ prep: pl.it.p, x: pl.x + cfg.margin, y: pl.y + cfg.margin, rot: pl.rot });
    }
    return { sheets, tooBig };
  }

  /* Yerleşmiş parçanın plaka koordinatlarındaki geometrisi */
  function placedGeometry(item, labelCfg) {
    const p = item.prep;
    const tf = item.rot ? (q => [p.h - q[1] + item.x, q[0] + item.y]) : (q => [q[0] + item.x, q[1] + item.y]);
    const cut = [{ pts: p.outer.map(tf), closed: true, outer: true }];
    for (const h of p.holes) cut.push({ pts: h.map(tf), closed: true });
    for (const l of p.cutLines) cut.push({ pts: l.map(tf), closed: false });
    const eng = p.engr.map(e => ({ pts: e.pts.map(tf), closed: e.closed }));
    let labelOk = false;
    if (labelCfg.on && p.labelText) {
      const sz = EA.font.size(p.labelText, 6);
      const halfDiag = Math.hypot(sz.w / 2, sz.h / 2) / 6; // 1 mm yükseklik başına
      let hgt = Math.min(labelCfg.height, (p.label.r * 0.85) / halfDiag);
      if (hgt >= labelCfg.minHeight) {
        const c = tf([p.label.x, p.label.y]);
        for (const st of EA.font.text(p.labelText, c[0], c[1], hgt)) eng.push({ pts: st, closed: false, label: true });
        labelOk = true;
      }
    }
    return { cut, eng, labelOk };
  }

  EA.nesting = { prepare, nestGroup, placedGeometry };
})();
