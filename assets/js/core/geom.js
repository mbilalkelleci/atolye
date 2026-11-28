/* Temel 2B / 3B geometri yardımcıları */
(function () {
  const G = {};

  G.area = function (pts) {
    let a = 0;
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  };

  G.bbox = function (ptsList) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const pts of ptsList) for (const p of pts) {
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    }
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
  };

  G.centroid = function (pts) {
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p[0]; cy += p[1]; }
    return [cx / pts.length, cy / pts.length];
  };

  G.pointInPoly = function (x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  };

  G.segDistSq = function (px, py, a, b) {
    let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; }
    }
    dx = px - x; dy = py - y;
    return dx * dx + dy * dy;
  };

  G.perimeter = function (pts, closed) {
    let L = 0;
    const n = pts.length;
    for (let i = 0; i < n - 1; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (closed && n > 1) L += Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]);
    return L;
  };

  G.transform = function (pts, cos, sin, tx, ty) {
    return pts.map(p => [p[0] * cos - p[1] * sin + tx, p[0] * sin + p[1] * cos + ty]);
  };

  /* Ardışık tekrar eden ve aynı doğru üzerindeki noktaları temizler */
  G.simplify = function (pts, closed, tol) {
    tol = tol || 1e-4;
    let out = [];
    for (const p of pts) {
      const l = out[out.length - 1];
      if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > tol) out.push(p);
    }
    if (closed && out.length > 1) {
      const f = out[0], l = out[out.length - 1];
      if (Math.hypot(f[0] - l[0], f[1] - l[1]) <= tol) out.pop();
    }
    // aynı doğrultudaki ara noktaları kaldır
    const colTol = tol * 0.5, minN = closed ? 3 : 2;
    let changed = true;
    while (changed && out.length > minN) {
      changed = false;
      let i = closed ? 0 : 1;
      while (out.length > minN && i < (closed ? out.length : out.length - 1)) {
        const n = out.length;
        const a = out[(i - 1 + n) % n], b = out[i], c = out[(i + 1) % n];
        const d2 = G.segDistSq(b[0], b[1], a, c);
        const dot = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]);
        if (d2 < colTol * colTol && dot > 0) { out.splice(i, 1); changed = true; } else i++;
      }
    }
    return out;
  };

  G.convexHull = function (points) {
    const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (pts.length < 3) return pts;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [];
    for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
    const upper = [];
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
    upper.pop(); lower.pop();
    return lower.concat(upper);
  };

  /* En küçük alanlı çevreleyen dikdörtgen için döndürme açısı (radyan) */
  G.minAreaRectAngle = function (points) {
    const hull = G.convexHull(points);
    if (hull.length < 3) return 0;
    let best = { area: Infinity, ang: 0 };
    for (let i = 0; i < hull.length; i++) {
      const a = hull[i], b = hull[(i + 1) % hull.length];
      const ang = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      const c = Math.cos(ang), s = Math.sin(ang);
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of hull) {
        const x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c;
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      const area = (maxX - minX) * (maxY - minY);
      if (area < best.area - 1e-9) best = { area, ang };
    }
    return best.ang;
  };

  /* Çokgenin içinde kenarlardan en uzak nokta (polylabel algoritması) */
  G.polylabel = function (rings, precision) {
    const bb = G.bbox([rings[0]]);
    const cellSize = Math.min(bb.w, bb.h);
    if (cellSize <= 0) return { x: bb.minX, y: bb.minY, d: 0 };
    precision = precision || Math.max(cellSize / 200, 0.01);
    const dist = (x, y) => {
      let inside = false, minSq = Infinity;
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const a = ring[i], b = ring[j];
          if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
          const d = G.segDistSq(x, y, a, b);
          if (d < minSq) minSq = d;
        }
      }
      return (inside ? 1 : -1) * Math.sqrt(minSq);
    };
    const mk = (x, y, h) => { const d = dist(x, y); return { x, y, h, d, max: d + h * Math.SQRT2 }; };
    const heap = [];
    const push = c => { heap.push(c); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].max >= heap[i].max) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].max > heap[m].max) m = l; if (r < heap.length && heap[r].max > heap[m].max) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const h0 = cellSize / 2;
    for (let x = bb.minX; x < bb.maxX; x += cellSize) for (let y = bb.minY; y < bb.maxY; y += cellSize) push(mk(x + h0, y + h0, h0));
    const c0 = G.centroid(rings[0]);
    let best = mk(c0[0], c0[1], 0);
    const bc = mk(bb.minX + bb.w / 2, bb.minY + bb.h / 2, 0);
    if (bc.d > best.d) best = bc;
    let guard = 0;
    while (heap.length && guard++ < 20000) {
      const c = pop();
      if (c.d > best.d) best = c;
      if (c.max - best.d <= precision) continue;
      const h = c.h / 2;
      push(mk(c.x - h, c.y - h, h)); push(mk(c.x + h, c.y - h, h));
      push(mk(c.x - h, c.y + h, h)); push(mk(c.x + h, c.y + h, h));
    }
    return { x: best.x, y: best.y, d: best.d };
  };

  /* Basit kulak kırpma üçgenleme (2B), indeks üçlüleri döner */
  G.earClip = function (pts) {
    const n = pts.length;
    if (n < 3) return [];
    const idx = [];
    for (let i = 0; i < n; i++) idx.push(i);
    if (G.area(pts) < 0) idx.reverse();
    const tris = [];
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inTri = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
    let guard = 0;
    while (idx.length > 3 && guard++ < n * n) {
      let clipped = false;
      for (let i = 0; i < idx.length; i++) {
        const ia = idx[(i - 1 + idx.length) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
        const a = pts[ia], b = pts[ib], c = pts[ic];
        if (cross(a, b, c) <= 0) continue;
        let ok = true;
        for (const j of idx) { if (j === ia || j === ib || j === ic) continue; if (inTri(pts[j], a, b, c)) { ok = false; break; } }
        if (!ok) continue;
        tris.push([ia, ib, ic]); idx.splice(i, 1); clipped = true; break;
      }
      if (!clipped) break;
    }
    if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
    return tris;
  };

  /* 3B vektör yardımcıları */
  G.v = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };

  window.EA = window.EA || {};
  EA.geom = G;
})();
