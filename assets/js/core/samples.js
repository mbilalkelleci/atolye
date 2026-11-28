/* Denemek için örnek dosyalar üretir (metre cinsinden küçük bir ev + arazi) */
(function () {
  const G = EA.geom;

  function objWriter() {
    const L = ['# Ebru Mimarlik Atolyesi - ornek model (birim: metre)'];
    let vc = 0;
    return {
      group(name) { L.push('g ' + name); },
      object(name) { L.push('o ' + name); },
      quad(a, b, c, d) { this.poly([a, b, c, d]); },
      poly(P) { for (const p of P) L.push('v ' + p.map(x => x.toFixed(5)).join(' ')); const ids = P.map((_, i) => vc + i + 1); vc += P.length; L.push('f ' + ids.join(' ')); },
      tri(a, b, c) { this.poly([a, b, c]); },
      text() { return L.join('\n') + '\n'; }
    };
  }

  /* Dik açılı plaka: dış dikdörtgen + çıkarılan dikdörtgenler (pencere/kapı), ızgara hücreleriyle örülür */
  function gridPanel(w, h, t, cutouts, map, W) {
    const xs = new Set([0, w]), ys = new Set([0, h]);
    for (const c of cutouts) { xs.add(c[0]); xs.add(c[0] + c[2]); ys.add(c[1]); ys.add(c[1] + c[3]); }
    const X = Array.from(xs).sort((a, b) => a - b), Y = Array.from(ys).sort((a, b) => a - b);
    const filled = (i, j) => {
      if (i < 0 || j < 0 || i >= X.length - 1 || j >= Y.length - 1) return false;
      const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
      return !cutouts.some(c => cx > c[0] && cx < c[0] + c[2] && cy > c[1] && cy < c[1] + c[3]);
    };
    const P = (x, y, z) => map(x, y, z);
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
      if (!filled(i, j)) continue;
      const x0 = X[i], x1 = X[i + 1], y0 = Y[j], y1 = Y[j + 1];
      W.quad(P(x0, y0, 0), P(x0, y1, 0), P(x1, y1, 0), P(x1, y0, 0));      // ön (-w yönü)
      W.quad(P(x0, y0, t), P(x1, y0, t), P(x1, y1, t), P(x0, y1, t));      // arka
      if (!filled(i - 1, j)) W.quad(P(x0, y0, 0), P(x0, y0, t), P(x0, y1, t), P(x0, y1, 0));
      if (!filled(i + 1, j)) W.quad(P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, t), P(x1, y0, t));
      if (!filled(i, j - 1)) W.quad(P(x0, y0, 0), P(x1, y0, 0), P(x1, y0, t), P(x0, y0, t));
      if (!filled(i, j + 1)) W.quad(P(x0, y1, 0), P(x0, y1, t), P(x1, y1, t), P(x1, y1, 0));
    }
  }

  function prism(poly, z0, t, W) {
    const tris = G.earClip(poly);
    const ccw = G.area(poly) > 0;
    for (const tr of tris) {
      const a = poly[tr[0]], b = poly[tr[1]], c = poly[tr[2]];
      W.tri([c[0], c[1], z0], [b[0], b[1], z0], [a[0], a[1], z0]);
      W.tri([a[0], a[1], z0 + t], [b[0], b[1], z0 + t], [c[0], c[1], z0 + t]);
    }
    for (let i = 0; i < poly.length; i++) {
      let a = poly[i], b = poly[(i + 1) % poly.length];
      if (!ccw) [a, b] = [b, a];
      W.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z0 + t], [a[0], a[1], z0 + t]);
    }
  }

  function house3D() {
    const W = objWriter();
    const T = 0.2, H = 3;
    W.group('Duvarlar');
    // güney cephe: x yönünde, y=0
    W.object('Duvar_Guney');
    gridPanel(8, H, T, [[1, 0.9, 1.2, 1.2], [3.5, 0, 1, 2.2], [5.8, 0.9, 1.2, 1.2]], (s, z, w) => [s, w, z], W);
    W.object('Duvar_Kuzey');
    gridPanel(8, H, T, [[0.8, 1.2, 1.4, 0.9], [3.3, 1.2, 1.4, 0.9], [5.8, 1.2, 1.4, 0.9]], (s, z, w) => [s, 6 - T + w, z], W);
    W.object('Duvar_Dogu');
    gridPanel(6 - 2 * T, H, T, [[1.6, 0.9, 2.4, 1.4]], (s, z, w) => [8 - T + w, T + s, z], W);
    W.object('Duvar_Bati');
    gridPanel(6 - 2 * T, H, T, [[2.2, 1.0, 1.2, 1.2]], (s, z, w) => [w, T + s, z], W);
    W.group('Dosemeler');
    W.object('Zemin_Dosemesi');
    gridPanel(8, 6, T, [], (x, y, w) => [x, y, -T + w], W);
    W.object('Cati_Dosemesi');
    gridPanel(8.6, 6.6, T, [[5, 3.5, 1.2, 1.2]], (x, y, w) => [x - 0.3, y - 0.3, H + w], W);
    W.group('Topografya');
    for (let k = 0; k < 4; k++) {
      const pts = [];
      const R = 9 - k * 1.8;
      for (let i = 0; i < 48; i++) {
        const a = i / 48 * Math.PI * 2;
        const r = R * (1 + 0.12 * Math.sin(3 * a + k) + 0.06 * Math.cos(5 * a - k));
        pts.push([4 + r * Math.cos(a) + k * 0.6, 3 + r * Math.sin(a) * 0.75, 0]);
      }
      W.object('Kot_' + (k + 1));
      prism(pts, -1.4 + k * 0.3, 0.3, W);
    }
    return W.text();
  }

  /* 2B örnek: düz yatırılmış cephe parçaları (metre), farklı DXF nesne türleriyle */
  function facades2D() {
    const L = [];
    const w = (c, v) => { L.push(String(c), String(v)); };
    const rect = (x, y, rw, rh, layer) => {
      w(0, 'LWPOLYLINE'); w(8, layer); w(90, 4); w(70, 1);
      [[x, y], [x + rw, y], [x + rw, y + rh], [x, y + rh]].forEach(p => { w(10, p[0]); w(20, p[1]); });
    };
    const line = (a, b, layer) => { w(0, 'LINE'); w(8, layer); w(10, a[0]); w(20, a[1]); w(30, 0); w(11, b[0]); w(21, b[1]); w(31, 0); };
    w(0, 'SECTION'); w(2, 'HEADER'); w(9, '$INSUNITS'); w(70, 6); w(0, 'ENDSEC');
    w(0, 'SECTION'); w(2, 'ENTITIES');
    // Cephe 1: pencereler delik, doğramalar kazıma
    rect(0, 0, 10, 6.5, 'Cephe');
    for (let i = 0; i < 3; i++) {
      rect(1 + i * 3, 1, 2, 1.6, 'Cephe');
      rect(1 + i * 3, 3.8, 2, 1.6, 'Cephe');
      line([2 + i * 3, 1], [2 + i * 3, 2.6], 'Dograma');
      line([2 + i * 3, 3.8], [2 + i * 3, 5.4], 'Dograma');
    }
    line([0, 3.25], [10, 3.25], 'Dograma');
    // Cephe 2: dört ayrı LINE ile çizilmiş (birleştirme testi) + aynısından iki kez (çift çizgi testi)
    const c2 = [[12, 0], [19, 0], [19, 6.5], [12, 6.5]];
    for (let rep = 0; rep < 2; rep++) for (let i = 0; i < 4; i++) line(c2[i], c2[(i + 1) % 4], 'Cephe');
    rect(12.8, 3.6, 1.2, 1.6, 'Cephe');
    // yuvarlak pencere (CIRCLE) ve kemerli kapı (bulge'lı LWPOLYLINE)
    w(0, 'CIRCLE'); w(8, 'Cephe'); w(10, 17); w(20, 4.5); w(30, 0); w(40, 0.8);
    w(0, 'LWPOLYLINE'); w(8, 'Cephe'); w(90, 4); w(70, 1);
    w(10, 15); w(20, 0.8); w(10, 16.4); w(20, 0.8); w(10, 16.4); w(20, 2.6); w(42, 1); w(10, 15); w(20, 2.6);
    // Kule: yay (ARC) ile üstü yuvarlatılmış parça
    line([21, 0], [24, 0], 'Kule'); line([24, 0], [24, 5], 'Kule'); line([21, 5], [21, 0], 'Kule');
    w(0, 'ARC'); w(8, 'Kule'); w(10, 22.5); w(20, 5); w(30, 0); w(40, 1.5); w(50, 0); w(51, 180);
    rect(22, 1.5, 1, 1.5, 'Kule');
    w(0, 'ENDSEC'); w(0, 'EOF');
    return L.join('\n') + '\n';
  }

  EA.samples = {
    house3D: () => new File([house3D()], 'ornek_ev_modeli.obj', { type: 'text/plain' }),
    facades2D: () => new File([facades2D()], 'ornek_cepheler.dxf', { type: 'text/plain' })
  };
})();
