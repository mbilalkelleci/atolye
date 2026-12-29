/* Aksonometrik (izometrik) çizim yardımcısı: kutulardan SVG diyagram üretir.
   Renkler CSS ile (tema uyumlu): .iso-w beyaz, .iso-g gri, .iso-a vurgu (sarı-yeşil), .iso-k siyah */
(function () {
  const C = Math.cos(Math.PI / 6), S = Math.sin(Math.PI / 6);
  const P = (x, y, z) => [(x - y) * C, (x + y) * S - z];

  /* boxes: [{x,y,z,w,d,h,c}] ; lines: [{a:[x,y,z], b:[x,y,z], dash}] */
  function scene(boxes, lines, opt) {
    opt = opt || {};
    const pts = [];
    const polys = [];
    const sorted = boxes.slice().sort((p, q) => (p.x + p.y + p.z * 0.9) - (q.x + q.y + q.z * 0.9) || p.z - q.z);
    for (const b of sorted) {
      const x0 = b.x, y0 = b.y, z0 = b.z, x1 = b.x + b.w, y1 = b.y + b.d, z1 = b.z + b.h;
      const top = [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)];
      const left = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
      const right = [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)];
      const c = b.c || 'w';
      polys.push(`<g class="iso-${c}${b.dash ? ' iso-dash' : ''}"><path class="l" d="${path(left)}"/><path class="r" d="${path(right)}"/><path class="t" d="${path(top)}"/></g>`);
      pts.push(...top, ...left, ...right);
    }
    const ln = (lines || []).map(l => {
      const a = P(...l.a), b = P(...l.b);
      pts.push(a, b);
      return `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" class="iso-line${l.dash ? ' dash' : ''}"/>`;
    });
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    const pad = opt.pad == null ? 1 : opt.pad;
    const vb = [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad].map(f).join(' ');
    return `<svg class="iso ${opt.cls || ''}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${ln.join('')}${polys.join('')}</svg>`;
  }
  function path(p) { return 'M' + p.map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z'; }
  function f(v) { return (Math.round(v * 100) / 100).toString(); }

  const B = (x, y, z, w, d, h, c, dash) => ({ x, y, z, w, d, h, c, dash });
  const L = (a, b, dash) => ({ a, b, dash: dash !== false });

  /* Her araç için özgün küçük diyagramlar */
  const PRESETS = {
    hero() {
      // havada ayrışmış (exploded) yapı: zemin, iki kat ve kule; vurgulu teras
      const boxes = [
        B(0, 0, 0, 16, 11, 0.6, 'g'),
        B(1, 1, 0.6, 9, 9, 3, 'w'), B(10.5, 2, 0.6, 4.5, 7, 3, 'w'),
        B(1, 1, 6.2, 9, 9, 0.5, 'a'),
        B(1, 1, 6.7, 4, 9, 3.2, 'w'), B(6, 1, 6.7, 4, 4, 3.2, 'w'),
        B(1, 1, 13.2, 4, 9, 0.4, 'g'), B(1, 1, 13.6, 4, 4, 5.5, 'w'), B(1, 5.2, 13.6, 4, 4.8, 2.4, 'k')
      ];
      const lines = [
        L([1, 10, 3.6], [1, 10, 6.2]), L([10, 10, 3.6], [10, 10, 6.2]), L([10, 1, 3.6], [10, 1, 6.2]),
        L([1, 10, 9.9], [1, 10, 13.2]), L([5, 10, 9.9], [5, 10, 13.2]), L([5, 1, 9.9], [5, 1, 13.2])
      ];
      return scene(boxes, lines, { cls: 'iso-hero' });
    },
    lazer() {
      const boxes = [
        B(0, 0, 0, 12, 8, 0.35, 'g'),
        B(0.8, 0.8, 2.4, 5, 3, 0.35, 'w'), B(6.6, 0.8, 3.4, 4.4, 2.4, 0.35, 'a'), B(0.8, 4.4, 4.4, 3.4, 2.8, 0.35, 'w'), B(5, 4, 5.4, 6, 3.2, 0.35, 'w')
      ];
      const lines = [L([0.8, 3.8, 0.35], [0.8, 3.8, 2.4]), L([11, 3.2, 0.35], [11, 3.2, 3.4]), L([4.2, 7.2, 0.35], [4.2, 7.2, 4.4]), L([11, 7.2, 0.35], [11, 7.2, 5.4])];
      return scene(boxes, lines);
    },
    sketchup() {
      return scene([
        B(0, 0, 0, 10, 8, 0.4, 'g'),
        B(0.5, 0.5, 0.4, 0.5, 7, 4, 'w'), B(0.5, 0.5, 0.4, 9, 0.5, 4, 'w'),
        B(4, 3.5, 0.4, 5.5, 0.5, 2.6, 'a'), B(8.5, 0.5, 0.4, 0.5, 7, 4, 'w')
      ]);
    },
    autocad() {
      // plan: zemine yatmış kâğıt, üstünde alçak duvar izleri, bir bölme vurgulu
      return scene([
        B(0, 0, 0, 11, 8, 0.25, 'g'),
        B(1, 1, 0.25, 9, 0.5, 0.9, 'w'), B(1, 1.5, 0.25, 0.5, 5.5, 0.9, 'w'), B(9.5, 1.5, 0.25, 0.5, 5.5, 0.9, 'w'),
        B(1.5, 6.5, 0.25, 3, 0.5, 0.9, 'w'), B(6.5, 6.5, 0.25, 3, 0.5, 0.9, 'w'),
        B(5.5, 1.5, 0.25, 0.5, 3.2, 0.9, 'a')
      ]);
    },
    model() {
      // tariften kurulan yapı: döşeme, duvarlar, vurgulu çatı; yanında ayrışmış parça
      return scene([
        B(0, 0, 0, 8, 6, 0.4, 'g'),
        B(0, 0, 0.4, 8, 0.5, 3, 'w'), B(0, 0.5, 0.4, 0.5, 5.5, 3, 'w'), B(7.5, 0.5, 0.4, 0.5, 5.5, 3, 'w'), B(0.5, 5.5, 0.4, 7, 0.5, 3, 'w'),
        B(-0.4, -0.4, 5, 8.8, 6.8, 0.5, 'a'), B(2.5, 2, 5.5, 3, 2, 1.6, 'k')
      ], [L([0, 6, 3.4], [0, 6, 5]), L([8, 6, 3.4], [8, 6, 5]), L([8, 0, 3.4], [8, 0, 5])]);
    },
    olcek() {
      return scene([
        B(0, 0, 0, 5, 5, 6, 'w'), B(0, 0, 6, 5, 5, 0.3, 'k'),
        B(7, 1.5, 0, 2.5, 2.5, 3, 'a'),
        B(11, 2.4, 0, 1.2, 1.2, 1.5, 'w')
      ], [L([0, 6.5, 0], [12.5, 6.5, 0], false)]);
    },
    planlayici() {
      const hs = [2, 3.4, 2.6, 4.2, 1.6, 3, 5];
      return scene(hs.map((h, i) => B(i * 1.6, 0, 0, 1.1, 1.1, h, i === 6 ? 'k' : i === 3 ? 'a' : 'w')), [L([-0.4, 1.6, 0], [11, 1.6, 0], false)]);
    },
    pafta() {
      return scene([
        B(0, 0, 0, 0.3, 9, 6.5, 'w'),
        B(0.3, 0.6, 3.6, 0.15, 4.5, 2.4, 'a'), B(0.3, 5.5, 3.6, 0.15, 2.9, 2.4, 'g'),
        B(0.3, 0.6, 0.6, 0.15, 2.6, 2.6, 'g'), B(0.3, 3.6, 0.6, 0.15, 4.8, 2.6, 'k')
      ]);
    },
    maliyet() {
      // basamak basamak plaka yığını (kaç plaka → ne kadar)
      return scene([0, 1, 2, 3].map(i => B(i * 1.3, i * 0.9, i * 1.1, 6 - i * 0.6, 4.6 - i * 0.4, 0.5, i === 3 ? 'a' : i % 2 ? 'g' : 'w')),
        [L([0, 4.6, 0.5], [1.3, 4.6, 1.1]), L([6, 4.6, 0.5], [6.7, 4.6, 1.1])]);
    },
    kilavuz() {
      return scene([
        B(0, 0, 0, 7, 7, 0.4, 'w'), B(0, 0, 2.6, 7, 7, 0.4, 'a'), B(0, 0, 5.2, 7, 7, 0.4, 'w'), B(2, 2, 5.6, 3, 3, 2.4, 'g')
      ], [L([0, 7, 0.4], [0, 7, 2.6]), L([7, 7, 0.4], [7, 7, 2.6]), L([7, 0, 0.4], [7, 0, 2.6]), L([0, 7, 3], [0, 7, 5.2]), L([7, 7, 3], [7, 7, 5.2]), L([7, 0, 3], [7, 0, 5.2])]);
    }
  };

  EA.iso = { scene, preset: id => (PRESETS[id] ? PRESETS[id]() : '') };
})();
