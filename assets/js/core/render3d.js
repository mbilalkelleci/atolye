/* 3B modelden pafta görünüşü: ortografik yazılım çizici.
   z-buffer + gölge haritası + görünür kenar çizgileri + kesit dolgusu (poché).
   Dış kütüphane yok; her şey tarayıcıda, dosya bilgisayardan çıkmaz. */
(function () {
  const EA = window.EA = window.EA || {};
  const SUB = 256; // alt-piksel hassasiyeti (tam sayı kenar fonksiyonları için)

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const add3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

  const VIEWS = [
    ['aks-os', 'Aksonometri (ön-sağ)'], ['aks-ol', 'Aksonometri (ön-sol)'],
    ['aks-as', 'Aksonometri (arka-sağ)'], ['aks-al', 'Aksonometri (arka-sol)'],
    ['ust', 'Üst görünüş / vaziyet'],
    ['on', 'Ön görünüş'], ['arka', 'Arka görünüş'], ['sag', 'Sağ görünüş'], ['sol', 'Sol görünüş'],
    ['plan', 'Plan (yatay kesit)'], ['kesit-on', 'Kesit (önden bakış)'], ['kesit-yan', 'Kesit (yandan bakış)']
  ];
  const STYLES = [['maket', 'Maket (gri tonlu, gölgeli)'], ['golge', 'Çizgi + gölge'], ['cizgi', 'Yalnız çizgi']];
  const isCut = v => v === 'plan' || v === 'kesit-on' || v === 'kesit-yan';
  const isAxo = v => v.indexOf('aks') === 0;

  /* ---------- hazırlık: kaynak, yinelenen üçgen ayıklama, kenarlar, kapalı gövdeler ---------- */
  function prepare(meshes, opt) {
    opt = opt || {};
    const yUp = !!opt.yUp;
    let total = 0;
    for (const m of meshes) total += m.tris.length;
    if (!total) throw new Error('Modelde yüzey bulunamadı.');
    const P = p => yUp ? [p[0], -p[2], p[1]] : p;
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const m of meshes) for (const t of m.tris) for (const p0 of t) {
      const p = P(p0);
      for (let k = 0; k < 3; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; }
    }
    const diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1;
    const q = diag * 2e-6;
    const vmap = new Map();
    const pos = [];
    const vid = p0 => {
      const p = P(p0);
      const key = Math.round(p[0] / q) + ',' + Math.round(p[1] / q) + ',' + Math.round(p[2] / q);
      let i = vmap.get(key);
      if (i === undefined) { i = pos.length / 3; vmap.set(key, i); pos.push(p[0], p[1], p[2]); }
      return i;
    };
    const seen = new Set();
    const triL = [];
    for (const m of meshes) for (const t of m.tris) {
      const a = vid(t[0]), b = vid(t[1]), c = vid(t[2]);
      if (a === b || b === c || a === c) continue;
      const s = [a, b, c].sort((x, y) => x - y);
      const key = s[0] + ',' + s[1] + ',' + s[2];
      if (seen.has(key)) continue; // çift taraflı / üst üste yüzeyler
      seen.add(key);
      triL.push(a, b, c);
    }
    const nt = triL.length / 3, nv = pos.length / 3;
    const tri = Int32Array.from(triL);
    const V = Float64Array.from(pos);
    const N = new Float32Array(nt * 3);
    for (let t = 0; t < nt; t++) {
      const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3;
      const n = norm(cross([V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]]));
      N[t * 3] = n[0]; N[t * 3 + 1] = n[1]; N[t * 3 + 2] = n[2];
    }
    // kenarlar
    const emap = new Map();
    const ea = [], eb = [], e1 = [], e2 = [], eflip = [], ecnt = [];
    for (let t = 0; t < nt; t++) {
      for (let k = 0; k < 3; k++) {
        const a = tri[t * 3 + k], b = tri[t * 3 + (k + 1) % 3];
        const lo = Math.min(a, b), hi = Math.max(a, b), key = lo * nv + hi, fwd = a < b ? 1 : 0;
        let e = emap.get(key);
        if (e === undefined) {
          e = ea.length; emap.set(key, e);
          ea.push(lo); eb.push(hi); e1.push(t); e2.push(-1); eflip.push(fwd); ecnt.push(1);
        } else {
          ecnt[e]++;
          if (e2[e] < 0) { e2[e] = t; eflip[e] = eflip[e] === fwd ? 1 : 0; } // aynı yönde dolaşılıyorsa sarım ters
        }
      }
    }
    const ne = ea.length;
    // bağlı bileşenler (ortak köşe): kesit dolgusu her gövde için ayrı hesaplanır
    const par = new Int32Array(nv);
    for (let i = 0; i < nv; i++) par[i] = i;
    const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (let t = 0; t < nt; t++) {
      const a = find(tri[t * 3]);
      for (let k = 1; k < 3; k++) { const b = find(tri[t * 3 + k]); if (a !== b) par[b] = a; }
    }
    const comp = new Int32Array(nt);
    for (let t = 0; t < nt; t++) comp[t] = find(tri[t * 3]);
    // sert kenarlar: sınır, çoklu, ya da belirgin kırıklık
    const COS = Math.cos(24 * Math.PI / 180);
    const hard = new Uint8Array(ne);
    for (let e = 0; e < ne; e++) {
      if (ecnt[e] !== 2) { hard[e] = 1; continue; }
      const a = e1[e] * 3, b = e2[e] * 3;
      let d = N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2];
      if (eflip[e]) d = -d;
      if (d < COS) hard[e] = 1;
    }
    return {
      V, tri, N, nt, nv, ne, comp, hard,
      ea: Int32Array.from(ea), eb: Int32Array.from(eb), e1: Int32Array.from(e1), e2: Int32Array.from(e2), eflip: Uint8Array.from(eflip),
      min: mn, max: mx, diag, unitMm: opt.unitMm || null
    };
  }

  /* ---------- kamera ---------- */
  function camera(view) {
    let f, up = [0, 0, 1];
    const axo = az => { const a = az * Math.PI / 180, t = 32 * Math.PI / 180; return [Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), -Math.sin(t)]; };
    switch (view) {
      case 'aks-ol': f = axo(45); break;
      case 'aks-as': f = axo(225); break;
      case 'aks-al': f = axo(315); break;
      case 'ust': case 'plan': f = [0, 0, -1]; up = [0, 1, 0]; break;
      case 'on': case 'kesit-on': f = [0, 1, 0]; break;
      case 'arka': f = [0, -1, 0]; break;
      case 'sag': case 'kesit-yan': f = [-1, 0, 0]; break;
      case 'sol': f = [1, 0, 0]; break;
      default: f = axo(135);
    }
    f = norm(f);
    const r = norm(cross(f, up));
    const u = cross(r, f);
    return { f, r, u };
  }

  function lightDir(view, cam) {
    if (isAxo(view)) {
      const fh = norm([cam.f[0], cam.f[1], 0]);
      return norm([cam.r[0] * 0.8 + fh[0] * 0.3, cam.r[1] * 0.8 + fh[1] * 0.3, -1.05]);
    }
    if (view === 'ust' || view === 'plan') return norm(add3(add3(add3([0, 0, 0], cam.r, 0.55), cam.u, -0.55), cam.f, 1));
    return norm(add3(add3(add3([0, 0, 0], cam.r, 0.75), cam.u, -0.9), cam.f, 0.8));
  }

  /* ---------- üçgen tarama (tam sayı kenar fonksiyonları: ortak kenarlarda boşluk / çift sayım olmaz) ---------- */
  function raster(S, X, Y, D, W, H, zb, ib, cutD) {
    const tri = S.tri, nt = S.nt;
    const useCut = cutD !== null;
    for (let t = 0; t < nt; t++) {
      let i0 = tri[t * 3], i1 = tri[t * 3 + 1], i2 = tri[t * 3 + 2];
      let x0 = X[i0], y0 = Y[i0], x1 = X[i1], y1 = Y[i1], x2 = X[i2], y2 = Y[i2];
      let area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (area === 0) continue;
      if (area < 0) { const tx = x1, ty = y1, ti = i1; x1 = x2; y1 = y2; i1 = i2; x2 = tx; y2 = ty; i2 = ti; area = -area; }
      const minx = Math.max(0, Math.floor((Math.min(x0, x1, x2)) / SUB)), maxx = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) / SUB));
      const miny = Math.max(0, Math.floor((Math.min(y0, y1, y2)) / SUB)), maxy = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) / SUB));
      if (minx > maxx || miny > maxy) continue;
      // kenar fonksiyonları: E(p) = (bx-ax)*(py-ay) - (by-ay)*(px-ax)
      const ax = [x1, x2, x0], ay = [y1, y2, y0], bx = [x2, x0, x1], by = [y2, y0, y1]; // karşı köşe: 0,1,2
      const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], own = [0, 0, 0];
      const px0 = minx * SUB + SUB / 2, py0 = miny * SUB + SUB / 2;
      for (let k = 0; k < 3; k++) {
        const dx = bx[k] - ax[k], dy = by[k] - ay[k];
        A[k] = -dy * SUB; B[k] = dx * SUB;
        C[k] = dx * (py0 - ay[k]) - dy * (px0 - ax[k]);
        own[k] = (dy > 0 || (dy === 0 && dx > 0)) ? 0 : -1; // 0: tam kenardaki piksel dışarıda, -1: içeride (komşu üçgende tersi)
      }
      const d0 = D[i0], d1 = D[i1], d2 = D[i2];
      let r0 = C[0], r1 = C[1], r2 = C[2];
      for (let y = miny; y <= maxy; y++) {
        let w0 = r0, w1 = r1, w2 = r2;
        let o = y * W + minx;
        for (let x = minx; x <= maxx; x++, o++) {
          if (w0 > own[0] && w1 > own[1] && w2 > own[2]) {
            const d = (w0 * d0 + w1 * d1 + w2 * d2) / area;
            if (d < zb[o] && !(useCut && d < cutD)) { zb[o] = d; if (ib) ib[o] = t; } // kesme düzleminin önündekiler atılır
          }
          w0 += A[0]; w1 += A[1]; w2 += A[2];
        }
        r0 += B[0]; r1 += B[1]; r2 += B[2];
      }
    }
  }

  // Parçaları uç uca ekleyip kapalı halkaları bulur (uçlar tol piksel içinde eşleşir)
  function chainLoops(segs, tol) {
    const cell = tol * 2, grid = new Map(), nx = [], ny = [];
    const node = (x, y) => {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const l = grid.get((cx + dx) + ',' + (cy + dy));
        if (l) for (const i of l) if (Math.abs(nx[i] - x) <= tol && Math.abs(ny[i] - y) <= tol) return i;
      }
      const i = nx.length, key = cx + ',' + cy;
      nx.push(x); ny.push(y);
      const l = grid.get(key); if (l) l.push(i); else grid.set(key, [i]);
      return i;
    };
    const A = [], B = [];
    for (let i = 0; i < segs.length; i += 4) { const a = node(segs[i], segs[i + 1]), b = node(segs[i + 2], segs[i + 3]); if (a !== b) { A.push(a); B.push(b); } }
    const adj = nx.map(() => []);
    for (let s = 0; s < A.length; s++) { adj[A[s]].push(s); adj[B[s]].push(s); }
    const used = new Uint8Array(A.length), loops = [];
    for (let s0 = 0; s0 < A.length; s0++) {
      if (used[s0]) continue;
      used[s0] = 1;
      const start = A[s0], pts = [start];
      let cur = B[s0], ok = false;
      for (;;) {
        if (cur === start) { ok = true; break; }
        pts.push(cur);
        let nxt = -1;
        for (const s of adj[cur]) if (!used[s]) { nxt = s; break; }
        if (nxt < 0) break;
        used[nxt] = 1;
        cur = A[nxt] === cur ? B[nxt] : A[nxt];
      }
      if (ok && pts.length > 2) loops.push(pts.map(i => [nx[i], ny[i]]));
    }
    return loops;
  }

  function inPoly(p, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  // Plan için kesme yüksekliği önerisi: duvarların en "ince ve uzun" kesildiği kot.
  // (Araziyi ya da döşemeyi kesen kotlar geniş dolgu verir, puanı düşüktür.)
  function suggestPlanCut(S) {
    if (S._planCut) return S._planCut;
    const V = S.V, tri = S.tri, comp = S.comp, z0 = S.min[2], h = S.max[2] - z0;
    if (!(h > 0)) return 0.4;
    const boxA = ((S.max[0] - S.min[0]) * (S.max[1] - S.min[1])) || 1;
    let best = 0.4, bestScore = 0, bestOpen = 0.4, bestP = 0;
    for (let k = 0; k < 36; k++) {
      const t = 0.06 + 0.88 * (k + 0.37) / 36, z = z0 + t * h;
      const byComp = new Map();
      let open = 0;
      for (let q = 0; q < S.nt; q++) {
        const i = [tri[q * 3] * 3, tri[q * 3 + 1] * 3, tri[q * 3 + 2] * 3];
        const d = [V[i[0] + 2] - z, V[i[1] + 2] - z, V[i[2] + 2] - z];
        if ((d[0] > 0) === (d[1] > 0) && (d[1] > 0) === (d[2] > 0)) continue;
        const pts = [];
        for (let e = 0; e < 3; e++) {
          const a = e, b = (e + 1) % 3;
          if ((d[a] > 0) !== (d[b] > 0)) { const tt = d[a] / (d[a] - d[b]); pts.push(V[i[a]] + (V[i[b]] - V[i[a]]) * tt, V[i[a] + 1] + (V[i[b] + 1] - V[i[a] + 1]) * tt); }
        }
        if (pts.length !== 4) continue;
        open += Math.hypot(pts[2] - pts[0], pts[3] - pts[1]);
        let l = byComp.get(comp[q]);
        if (!l) byComp.set(comp[q], l = []);
        l.push(pts[0], pts[1], pts[2], pts[3]);
      }
      let P = 0, A = 0, nLoops = 0;
      for (const l of byComp.values()) {
        const loops = chainLoops(l, S.diag * 1e-4);
        const ar = loops.map(lp => {
          let a2 = 0;
          lp.forEach((p, j) => { const n = lp[(j + 1) % lp.length]; a2 += p[0] * n[1] - n[0] * p[1]; P += Math.hypot(n[0] - p[0], n[1] - p[1]); });
          return Math.abs(a2) / 2;
        });
        nLoops += loops.length;
        loops.forEach((lp, i) => { // başka bir halkanın içindeyse boşluktur: alanı düş
          let depth = 0;
          if (loops.length <= 300) for (let j = 0; j < loops.length; j++) if (j !== i && ar[j] > ar[i] && inPoly(lp[0], loops[j])) depth++;
          A += depth % 2 ? -ar[i] : ar[i];
        });
      }
      // çok parçalı kesim (pencere ve kapı boşluklarından geçen kot) öne alınır
      const score = P / Math.sqrt(Math.max(A, 0) + boxA * 1e-4) * Math.pow(Math.max(1, nLoops), 0.35);
      if (score > bestScore) { bestScore = score; best = t; }
      if (open > bestP) { bestP = open; bestOpen = t; }
    }
    return (S._planCut = bestScore > 0 ? best : bestOpen);
  }

  function niceBar(mm) { // hedef uzunluğa en yakın "güzel" ölçek çubuğu boyu (mm)
    const p = Math.pow(10, Math.floor(Math.log10(mm)));
    for (const k of [5, 2, 1]) if (k * p <= mm) return k * p;
    return p;
  }
  function scaleBar(ctx, W, H, mmPerPx, pad) {
    const target = W * 0.22 * mmPerPx;
    const len = niceBar(target), px = len / mmPerPx;
    const h = Math.max(5, W / 220), x = pad, y = H - pad * 0.45 - h;
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y, px, h);
    ctx.fillStyle = '#0e0e0e';
    for (let i = 0; i < 4; i += 2) ctx.fillRect(x + px * i / 4, y, px / 4, h);
    ctx.lineWidth = Math.max(1, W / 1800); ctx.strokeStyle = '#0e0e0e'; ctx.strokeRect(x, y, px, h);
    const fs = Math.max(9, W / 85);
    ctx.font = `500 ${fs}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'bottom';
    const [div, unit] = len >= 1000 ? [1000, 'm'] : len >= 10 ? [10, 'cm'] : [1, 'mm'];
    const lab = v => (v / div).toLocaleString('tr-TR');
    ctx.textAlign = 'left'; ctx.fillText('0', x, y - fs * 0.25);
    ctx.textAlign = 'center'; ctx.fillText(lab(len / 2), x + px / 2, y - fs * 0.25);
    ctx.textAlign = 'left'; ctx.fillText(lab(len) + ' ' + unit, x + px - ctx.measureText(lab(len)).width / 2, y - fs * 0.25);
    ctx.restore();
  }

  /* ---------- çizim ---------- */
  function render(S, o) {
    o = Object.assign({ view: 'aks-os', style: 'maket', px: 2400, cut: 0.4, line: 1, bar: true }, o || {});
    const view = o.view, cut = isCut(view);
    const cam = camera(view);
    const { f, r, u } = cam;
    const style = o.style;
    const shadows = style !== 'cizgi' && !cut;
    const L = lightDir(view, cam);
    const V = S.V, nv = S.nv, nt = S.nt, N = S.N, tri = S.tri;
    const zmin = S.min[2];

    // izdüşüm sınırları
    const PX = new Float64Array(nv), PY = new Float64Array(nv), PD = new Float64Array(nv);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, dmin = Infinity, dmax = -Infinity;
    for (let i = 0; i < nv; i++) {
      const a = V[i * 3], b = V[i * 3 + 1], c = V[i * 3 + 2];
      const px = a * r[0] + b * r[1] + c * r[2], py = a * u[0] + b * u[1] + c * u[2], pd = a * f[0] + b * f[1] + c * f[2];
      PX[i] = px; PY[i] = py; PD[i] = pd;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; if (pd < dmin) dmin = pd; if (pd > dmax) dmax = pd;
    }
    const ground = shadows && f[2] < -0.2; // zemine düşen gölge (yukarıdan bakışlarda)
    if (ground) {
      // gölgenin taşacağı alanı da kadraja al: her köşenin zemindeki gölgesi (en fazla %50 genişlet)
      const bx0 = x0, bx1 = x1, by0 = y0, by1 = y1, mw = (x1 - x0) * 0.5, mh = (y1 - y0) * 0.5;
      const Lr = dot(L, r), Lu = dot(L, u);
      for (let i = 0; i < nv; i++) {
        const t = (V[i * 3 + 2] - zmin) / -L[2];
        const gx = PX[i] + Lr * t, gy = PY[i] + Lu * t;
        if (gx < x0) x0 = gx; if (gx > x1) x1 = gx; if (gy < y0) y0 = gy; if (gy > y1) y1 = gy;
      }
      x0 = Math.max(x0, bx0 - mw); x1 = Math.min(x1, bx1 + mw); y0 = Math.max(y0, by0 - mh); y1 = Math.min(y1, by1 + mh);
    }
    const wX = Math.max(x1 - x0, 1e-9), wY = Math.max(y1 - y0, 1e-9);
    const pad = Math.round(o.px * 0.035);
    const ortho = !isAxo(view);
    const barOn = o.bar && ortho && S.unitMm;
    const padB = pad + (barOn ? Math.round(o.px * 0.045) : 0);
    const s = (o.px - 2 * pad) / Math.max(wX, wY);
    const W = Math.max(8, Math.round(wX * s) + 2 * pad), H = Math.max(8, Math.round(wY * s) + pad + padB);
    const sx = x => (x - x0) * s + pad, sy = y => (y1 - y) * s + pad;

    const X = new Float64Array(nv), Y = new Float64Array(nv);
    for (let i = 0; i < nv; i++) { X[i] = Math.round(sx(PX[i]) * SUB); Y[i] = Math.round(sy(PY[i]) * SUB); }

    let cutD = null;
    if (cut) {
      // plan: tabandan yukarı doğru ölçülür; kesit: bakış yönünde modelin içine doğru
      const t = Math.min(0.999, Math.max(0.001, o.cut));
      cutD = (view === 'plan' ? dmax - t * (dmax - dmin) : dmin + t * (dmax - dmin)) + (dmax - dmin) * 1.2345e-5;
    }

    const zb = new Float32Array(W * H).fill(Infinity);
    const ib = new Int32Array(W * H).fill(-1);
    raster(S, X, Y, PD, W, H, zb, ib, cutD);

    // gölge haritası
    let sm = null, SW = 0, SH = 0, lr, lu, ls = 1, lx0 = 0, ly1 = 0;
    if (shadows) {
      lr = norm(cross(L, Math.abs(L[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])); lu = cross(lr, L);
      const LX = new Float64Array(nv), LY = new Float64Array(nv), LD = new Float64Array(nv);
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let i = 0; i < nv; i++) {
        const a = V[i * 3], b = V[i * 3 + 1], c = V[i * 3 + 2];
        const px = a * lr[0] + b * lr[1] + c * lr[2], py = a * lu[0] + b * lu[1] + c * lu[2];
        LX[i] = px; LY[i] = py; LD[i] = a * L[0] + b * L[1] + c * L[2];
        if (px < a0) a0 = px; if (px > a1) a1 = px; if (py < b0) b0 = py; if (py > b1) b1 = py;
      }
      const res = Math.min(4096, Math.max(1024, Math.round(o.px * 1.4)));
      ls = (res - 4) / Math.max(a1 - a0, b1 - b0, 1e-9);
      SW = Math.round((a1 - a0) * ls) + 4; SH = Math.round((b1 - b0) * ls) + 4;
      lx0 = a0; ly1 = b1;
      for (let i = 0; i < nv; i++) { LX[i] = Math.round(((LX[i] - a0) * ls + 2) * SUB); LY[i] = Math.round(((b1 - LY[i]) * ls + 2) * SUB); }
      sm = new Float32Array(SW * SH).fill(Infinity);
      raster(S, LX, LY, LD, SW, SH, sm, null, null);
    }
    const biasL = shadows ? S.diag * 5e-4 + 2.2 / ls : 0;
    const nOff = shadows ? S.diag * 6e-4 + 1.5 / ls : 0;
    function shadowAt(wx, wy, wz) { // 0 = aydınlık, 1 = tam gölge (3×3 yumuşatma)
      const lx = (wx * lr[0] + wy * lr[1] + wz * lr[2] - lx0) * ls + 2;
      const ly = (ly1 - (wx * lu[0] + wy * lu[1] + wz * lu[2])) * ls + 2;
      const ld = wx * L[0] + wy * L[1] + wz * L[2] - biasL;
      const cx = Math.floor(lx), cy = Math.floor(ly);
      let hit = 0;
      for (let j = -1; j <= 1; j++) {
        const yy = cy + j; if (yy < 0 || yy >= SH) continue;
        for (let i = -1; i <= 1; i++) {
          const xx = cx + i; if (xx < 0 || xx >= SW) continue;
          if (ld > sm[yy * SW + xx]) hit++;
        }
      }
      return hit / 9;
    }

    // boyama
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const px = img.data;
    const maket = style === 'maket';
    for (let y = 0, i = 0; y < H; y++) {
      const wy = y1 - (y + 0.5 - pad) / s; // ekran -> izdüşüm
      for (let x = 0; x < W; x++, i++) {
        const id = ib[i];
        let v = 255;
        if (id >= 0) {
          let nx = N[id * 3], ny = N[id * 3 + 1], nz = N[id * 3 + 2];
          if (nx * f[0] + ny * f[1] + nz * f[2] > 0) { nx = -nx; ny = -ny; nz = -nz; } // kameraya dön
          const lit = Math.max(0, -(nx * L[0] + ny * L[1] + nz * L[2]));
          let sh = 0;
          if (shadows && lit > 0.02) {
            const wx = x0 + (x + 0.5 - pad) / s, d = zb[i];
            sh = shadowAt(wx * r[0] + wy * u[0] + d * f[0] + nx * nOff, wx * r[1] + wy * u[1] + d * f[1] + ny * nOff, wx * r[2] + wy * u[2] + d * f[2] + nz * nOff);
          }
          if (maket) v = 255 * Math.min(1, 0.56 + 0.05 * nz + 0.5 * lit * (1 - sh));
          else if (style === 'golge') v = lit <= 0.02 ? 236 : 255 - 34 * sh;
          else v = 255;
        } else if (ground) {
          const wx = x0 + (x + 0.5 - pad) / s;
          const bz = wx * r[2] + wy * u[2];
          const t = (zmin - bz) / f[2];
          const sh = shadowAt(wx * r[0] + wy * u[0] + t * f[0], wx * r[1] + wy * u[1] + t * f[1], zmin + nOff);
          v = 255 - (maket ? 62 : 40) * sh;
        }
        const o4 = i * 4;
        px[o4] = px[o4 + 1] = px[o4 + 2] = v; px[o4 + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // görünür kenarlar
    const eps = S.diag * 4e-4 + 1.5 / s;
    const thin = [], thick = [];
    const { ea, eb, e1, e2, eflip, hard, ne } = S;
    for (let e = 0; e < ne; e++) {
      const t1 = e1[e], t2 = e2[e];
      const s1 = N[t1 * 3] * f[0] + N[t1 * 3 + 1] * f[1] + N[t1 * 3 + 2] * f[2];
      let sil = t2 < 0;
      if (t2 >= 0) {
        let s2 = N[t2 * 3] * f[0] + N[t2 * 3 + 1] * f[1] + N[t2 * 3 + 2] * f[2];
        if (eflip[e]) s2 = -s2;
        sil = s1 * s2 <= 0;
      }
      if (!hard[e] && !sil) continue;
      const a = ea[e], b = eb[e];
      const ax = X[a] / SUB, ay = Y[a] / SUB, ad = PD[a], bx = X[b] / SUB, by = Y[b] / SUB, bd = PD[b];
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.ceil(len));
      let run = -1;
      const out = sil ? thick : thin;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const x = ax + (bx - ax) * t, y = ay + (by - ay) * t, d = ad + (bd - ad) * t;
        let vis = false;
        const xi = Math.floor(x), yi = Math.floor(y);
        if (xi >= 0 && yi >= 0 && xi < W && yi < H && !(cut && d < cutD - eps)) {
          let zm = -Infinity;
          for (let j = -1; j <= 1 && zm !== Infinity; j++) {
            const yy = yi + j; if (yy < 0 || yy >= H) { zm = Infinity; break; }
            for (let q = -1; q <= 1; q++) {
              const xx = xi + q; if (xx < 0 || xx >= W) { zm = Infinity; break; }
              const z = zb[yy * W + xx]; if (z > zm) zm = z;
            }
          }
          vis = d <= zm + eps;
        }
        if (vis && run < 0) run = t;
        if ((!vis || k === steps) && run >= 0) {
          const te = vis ? t : (k - 1) / steps;
          if (te > run || len < 1) out.push(ax + (bx - ax) * run, ay + (by - ay) * run, ax + (bx - ax) * te, ay + (by - ay) * te);
          run = -1;
        }
      }
    }
    const lw = Math.max(0.6, o.px / 1500) * o.line;
    const stroke = (segs, w, col) => {
      if (!segs.length) return;
      ctx.beginPath();
      for (let i = 0; i < segs.length; i += 4) { ctx.moveTo(segs[i], segs[i + 1]); ctx.lineTo(segs[i + 2], segs[i + 3]); }
      ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke();
    };
    stroke(thin, lw, maket ? '#2a2a2a' : '#1a1a1a');
    stroke(thick, lw * 1.7, '#0e0e0e');

    // kesit: kesme düzlemiyle kesişen üçgenlerin izi. Kapanan izler siyah dolgu (poché), hepsi kalın çizgi.
    if (cut) {
      const segs = [], byComp = new Map(), comp = S.comp;
      for (let t = 0; t < nt; t++) {
        const i = [tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]];
        const d = [PD[i[0]] - cutD, PD[i[1]] - cutD, PD[i[2]] - cutD];
        if ((d[0] > 0) === (d[1] > 0) && (d[1] > 0) === (d[2] > 0)) continue;
        const pts = [];
        for (let k = 0; k < 3; k++) {
          const a = k, b = (k + 1) % 3;
          if ((d[a] > 0) !== (d[b] > 0)) {
            const tt = d[a] / (d[a] - d[b]);
            pts.push((X[i[a]] + (X[i[b]] - X[i[a]]) * tt) / SUB, (Y[i[a]] + (Y[i[b]] - Y[i[a]]) * tt) / SUB);
          }
        }
        if (pts.length !== 4) continue;
        segs.push(pts[0], pts[1], pts[2], pts[3]);
        let l = byComp.get(comp[t]);
        if (!l) byComp.set(comp[t], l = []);
        l.push(pts[0], pts[1], pts[2], pts[3]);
      }
      ctx.fillStyle = '#121212';
      for (const l of byComp.values()) {
        const loops = chainLoops(l, 0.3);
        if (!loops.length) continue;
        ctx.beginPath();
        for (const lp of loops) { lp.forEach((p, i) => { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
        ctx.fill('evenodd');
      }
      stroke(segs, lw * 2.6, '#0e0e0e');
    }
    // cephe ve kesitlerde zemin çizgisi
    if (ortho && Math.abs(f[2]) < 0.01) {
      const gy = sy(zmin);
      ctx.beginPath(); ctx.moveTo(pad * 0.3, gy); ctx.lineTo(W - pad * 0.3, gy);
      ctx.lineWidth = lw * 3; ctx.strokeStyle = '#0e0e0e'; ctx.lineCap = 'butt'; ctx.stroke();
    }
    if (barOn) scaleBar(ctx, W, H, S.unitMm / s, pad);
    return c;
  }

  /* ---------- 2B çizim (DXF yolları) ---------- */
  function drawPaths(paths, o) {
    o = Object.assign({ px: 2400, line: 1, unitMm: null, bar: true, hidden: null }, o || {});
    const list = o.hidden ? paths.filter(p => !o.hidden[p.layer]) : paths;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of list) for (const q of p.pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    if (!isFinite(x0)) { x0 = y0 = 0; x1 = y1 = 1; }
    const wX = Math.max(x1 - x0, 1e-9), wY = Math.max(y1 - y0, 1e-9);
    const pad = Math.round(o.px * 0.03);
    const barOn = o.bar && o.unitMm;
    const padB = pad + (barOn ? Math.round(o.px * 0.045) : 0);
    const s = (o.px - 2 * pad) / Math.max(wX, wY);
    const W = Math.max(8, Math.round(wX * s) + 2 * pad), H = Math.max(8, Math.round(wY * s) + pad + padB);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.beginPath();
    for (const p of list) {
      p.pts.forEach((q, i) => { const x = (q[0] - x0) * s + pad, y = (y1 - q[1]) * s + pad; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      if (p.closed) ctx.closePath();
    }
    ctx.lineWidth = Math.max(0.6, o.px / 1300) * o.line; ctx.strokeStyle = '#0e0e0e'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.stroke();
    if (barOn) scaleBar(ctx, W, H, o.unitMm / s, pad);
    return c;
  }

  EA.render3d = { VIEWS, STYLES, isCut, isAxo, prepare, render, drawPaths, suggestPlanCut, _test: { camera, raster, niceBar, chainLoops } };
})();
