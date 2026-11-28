/* DXF, OBJ ve STL okuyucuları.
   Çıktı: { paths:[{layer, pts:[[x,y,z]], closed}], meshes:[{name, layer, tris:[[p,p,p]]}], unitMm, skipped:{TÜR:adet} } */
(function () {
  const G = EA.geom, V = G.v;
  const ARC_SEG = 180; // tam daire başına parça sayısı

  const UNITS = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000, 14: 100 };

  /* DXF "Arbitrary Axis" algoritması: OCS -> WCS */
  function ocs(ext) {
    if (!ext || (Math.abs(ext[0]) < 1e-12 && Math.abs(ext[1]) < 1e-12 && ext[2] > 0)) return null;
    const N = V.norm(ext);
    let Ax = (Math.abs(N[0]) < 1 / 64 && Math.abs(N[1]) < 1 / 64) ? V.cross([0, 1, 0], N) : V.cross([0, 0, 1], N);
    Ax = V.norm(Ax);
    const Ay = V.norm(V.cross(N, Ax));
    return p => [p[0] * Ax[0] + p[1] * Ay[0] + p[2] * N[0], p[0] * Ax[1] + p[1] * Ay[1] + p[2] * N[1], p[0] * Ax[2] + p[1] * Ay[2] + p[2] * N[2]];
  }

  function arcPts(cx, cy, r, a0, sweep, z) {
    const n = Math.max(2, Math.ceil(ARC_SEG * Math.abs(sweep) / (2 * Math.PI)));
    const out = [];
    for (let i = 0; i <= n; i++) { const a = a0 + sweep * i / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); }
    return out;
  }

  function bulgePts(p1, p2, b) {
    const dx = p2[0] - p1[0], dy = p2[1] - p1[1], c = Math.hypot(dx, dy);
    if (c < 1e-12 || Math.abs(b) < 1e-9) return [];
    const s = b * c / 2;
    const r = (c * c / 4 + s * s) / (2 * s);
    const nx = -dy / c, ny = dx / c;
    const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
    const cx = mx + nx * (r - s), cy = my + ny * (r - s);
    const a1 = Math.atan2(p1[1] - cy, p1[0] - cx);
    const sweep = 4 * Math.atan(b);
    const pts = arcPts(cx, cy, Math.abs(r), a1, sweep, p1[2]);
    return pts.slice(1, -1);
  }

  function deBoor(k, x, t, c, p) {
    const d = [];
    for (let j = 0; j <= p; j++) d.push(c[j + k - p].slice());
    for (let r = 1; r <= p; r++) {
      for (let j = p; j >= r; j--) {
        const den = t[j + 1 + k - r] - t[j + k - p];
        const alpha = den === 0 ? 0 : (x - t[j + k - p]) / den;
        for (let q = 0; q < 4; q++) d[j][q] = (1 - alpha) * d[j - 1][q] + alpha * d[j][q];
      }
    }
    return d[p];
  }

  function splinePts(deg, knots, ctrl, weights, fit, closed) {
    const n = ctrl.length;
    if (n >= 2 && knots.length === n + deg + 1 && deg >= 1) {
      const H = ctrl.map((p, i) => { const w = weights[i] != null ? weights[i] : 1; return [p[0] * w, p[1] * w, p[2] * w, w]; });
      const u0 = knots[deg], u1 = knots[n];
      const samples = Math.min(3000, Math.max(48, (n - deg) * 24));
      const out = [];
      for (let i = 0; i <= samples; i++) {
        const u = u0 + (u1 - u0) * i / samples;
        let k = deg;
        while (k < n - 1 && u >= knots[k + 1]) k++;
        const h = deBoor(k, u, knots, H, deg);
        out.push([h[0] / h[3], h[1] / h[3], h[2] / h[3]]);
      }
      return out;
    }
    if (fit.length >= 2) return fit.slice();
    return ctrl.slice();
  }

  /* --- DXF --- */
  function tokenize(text) {
    const lines = text.split(/\r\n|\r|\n/);
    const pairs = [];
    for (let i = 0; i + 1 < lines.length; i += 2) {
      const c = parseInt(lines[i].trim(), 10);
      if (isNaN(c)) { i -= 1; continue; }
      pairs.push([c, lines[i + 1].trim()]);
    }
    return pairs;
  }

  function parseDXF(text) {
    const pairs = tokenize(text);
    const res = { paths: [], meshes: [], unitMm: null, skipped: {}, layers: new Set() };
    const blocks = {};
    let i = 0;
    let section = null;
    const entitiesTop = [];
    let curBlock = null;

    // Kayıtlara ayır
    while (i < pairs.length) {
      const [c, v] = pairs[i];
      if (c === 0 && v === 'SECTION') { section = pairs[i + 1] && pairs[i + 1][1]; i += 2; continue; }
      if (c === 0 && v === 'ENDSEC') { section = null; i++; continue; }
      if (c === 0 && v === 'EOF') break;
      if (section === 'HEADER') {
        if (c === 9 && v === '$INSUNITS') {
          const u = pairs[i + 1] && parseInt(pairs[i + 1][1], 10);
          if (UNITS[u]) res.unitMm = UNITS[u];
        }
        i++; continue;
      }
      if ((section === 'ENTITIES' || section === 'BLOCKS') && c === 0) {
        const rec = { type: v, p: [] };
        i++;
        while (i < pairs.length && pairs[i][0] !== 0) { rec.p.push(pairs[i]); i++; }
        if (section === 'BLOCKS') {
          if (rec.type === 'BLOCK') {
            const name = val(rec, 2) || val(rec, 3);
            curBlock = { name, base: [num(rec, 10), num(rec, 20), num(rec, 30)], ents: [] };
            blocks[name] = curBlock;
          } else if (rec.type === 'ENDBLK') curBlock = null;
          else if (curBlock) curBlock.ents.push(rec);
        } else entitiesTop.push(rec);
        continue;
      }
      i++;
    }

    function val(rec, code) { for (const [c, v] of rec.p) if (c === code) return v; return null; }
    function num(rec, code, def) { const v = val(rec, code); return v == null ? (def || 0) : parseFloat(v); }
    function nums(rec, code) { const o = []; for (const [c, v] of rec.p) if (c === code) o.push(parseFloat(v)); return o; }
    function ext(rec) { const z = val(rec, 230); return z == null ? null : [num(rec, 210), num(rec, 220), parseFloat(z)]; }
    function skip(t) { res.skipped[t] = (res.skipped[t] || 0) + 1; }

    function emitPath(pts, closed, layer, xf) {
      if (pts.length < 2) return;
      res.layers.add(layer);
      res.paths.push({ layer, pts: xf ? pts.map(xf) : pts, closed });
    }
    const meshByKey = {};
    function emitTris(tris, layer, key, xf) {
      res.layers.add(layer);
      let m = meshByKey[key];
      if (!m) { m = meshByKey[key] = { name: key, layer, tris: [] }; res.meshes.push(m); }
      for (const t of tris) m.tris.push(xf ? t.map(xf) : t);
    }

    let polyfaceCounter = 0;

    function processList(list, parentLayer, xf, depth) {
      for (let k = 0; k < list.length; k++) {
        const e = list[k];
        let layer = val(e, 8) || '0';
        if (layer === '0' && parentLayer) layer = parentLayer;
        switch (e.type) {
          case 'LINE':
            emitPath([[num(e, 10), num(e, 20), num(e, 30)], [num(e, 11), num(e, 21), num(e, 31)]], false, layer, xf);
            break;
          case 'LWPOLYLINE': {
            const flags = num(e, 70), elev = num(e, 38);
            const verts = [];
            for (const [c, v] of e.p) {
              if (c === 10) verts.push({ x: parseFloat(v), y: 0, b: 0 });
              else if (c === 20 && verts.length) verts[verts.length - 1].y = parseFloat(v);
              else if (c === 42 && verts.length) verts[verts.length - 1].b = parseFloat(v);
            }
            const closed = (flags & 1) === 1;
            const pts = [];
            for (let j = 0; j < verts.length; j++) {
              const a = verts[j];
              pts.push([a.x, a.y, elev]);
              const nb = verts[(j + 1) % verts.length];
              if (a.b && (j < verts.length - 1 || closed)) pts.push(...bulgePts([a.x, a.y, elev], [nb.x, nb.y, elev], a.b));
            }
            const o = ocs(ext(e));
            emitPath(o ? pts.map(o) : pts, closed, layer, xf);
            break;
          }
          case 'POLYLINE': {
            const flags = num(e, 70);
            const verts = [];
            let j = k + 1;
            while (j < list.length && list[j].type === 'VERTEX') { verts.push(list[j]); j++; }
            if (j < list.length && list[j].type === 'SEQEND') j++;
            k = j - 1;
            if (flags & 64) { // polyface mesh
              const pos = [], tris = [];
              for (const vx of verts) {
                const vf = num(vx, 70);
                if ((vf & 128) && !(vf & 64)) {
                  const ids = [num(vx, 71), num(vx, 72), num(vx, 73), num(vx, 74)].map(Math.abs).filter(n => n > 0);
                  const P = ids.map(n => pos[n - 1]).filter(Boolean);
                  if (P.length >= 3) tris.push([P[0], P[1], P[2]]);
                  if (P.length === 4) tris.push([P[0], P[2], P[3]]);
                } else pos.push([num(vx, 10), num(vx, 20), num(vx, 30)]);
              }
              emitTris(tris, layer, layer + ' #' + (++polyfaceCounter), xf);
              break;
            }
            if (flags & 16) { skip('3B ızgara ağ'); break; }
            const is3d = (flags & 8) === 8;
            const closed = (flags & 1) === 1;
            const elev = num(e, 30);
            const pts = [];
            for (let q = 0; q < verts.length; q++) {
              const a = verts[q];
              const p = [num(a, 10), num(a, 20), is3d ? num(a, 30) : elev];
              pts.push(p);
              const b = num(a, 42);
              if (!is3d && b && (q < verts.length - 1 || closed)) {
                const nb = verts[(q + 1) % verts.length];
                pts.push(...bulgePts(p, [num(nb, 10), num(nb, 20), elev], b));
              }
            }
            const o = is3d ? null : ocs(ext(e));
            emitPath(o ? pts.map(o) : pts, closed, layer, xf);
            break;
          }
          case 'CIRCLE': {
            const r = num(e, 40);
            const pts = arcPts(num(e, 10), num(e, 20), r, 0, 2 * Math.PI, num(e, 30));
            pts.pop();
            const o = ocs(ext(e));
            emitPath(o ? pts.map(o) : pts, true, layer, xf);
            break;
          }
          case 'ARC': {
            const a0 = num(e, 50) * Math.PI / 180;
            let a1 = num(e, 51) * Math.PI / 180;
            if (a1 <= a0) a1 += 2 * Math.PI;
            const pts = arcPts(num(e, 10), num(e, 20), num(e, 40), a0, a1 - a0, num(e, 30));
            const o = ocs(ext(e));
            emitPath(o ? pts.map(o) : pts, false, layer, xf);
            break;
          }
          case 'ELLIPSE': {
            const c = [num(e, 10), num(e, 20), num(e, 30)];
            const M = [num(e, 11), num(e, 21), num(e, 31)];
            const N = ext(e) || [0, 0, 1];
            const ratio = num(e, 40, 1);
            const t0 = num(e, 41, 0);
            let t1 = val(e, 42) == null ? 2 * Math.PI : parseFloat(val(e, 42));
            if (t1 <= t0) t1 += 2 * Math.PI;
            const m = V.mul(V.norm(V.cross(V.norm(N), M)), V.len(M) * ratio);
            const full = Math.abs(t1 - t0 - 2 * Math.PI) < 1e-6;
            const n = Math.max(8, Math.ceil(ARC_SEG * (t1 - t0) / (2 * Math.PI)));
            const pts = [];
            for (let q = 0; q <= n; q++) {
              const t = t0 + (t1 - t0) * q / n;
              pts.push(V.add(c, V.add(V.mul(M, Math.cos(t)), V.mul(m, Math.sin(t)))));
            }
            if (full) pts.pop();
            emitPath(pts, full, layer, xf);
            break;
          }
          case 'SPLINE': {
            const flags = num(e, 70);
            const deg = num(e, 71, 3);
            const knots = nums(e, 40);
            const weights = nums(e, 41);
            const xs = nums(e, 10), ys = nums(e, 20), zs = nums(e, 30);
            const ctrl = xs.map((x, q) => [x, ys[q] || 0, zs[q] || 0]);
            const fx = nums(e, 11), fy = nums(e, 21), fz = nums(e, 31);
            const fit = fx.map((x, q) => [x, fy[q] || 0, fz[q] || 0]);
            const pts = splinePts(deg, knots, ctrl, weights, fit);
            let closed = (flags & 1) === 1;
            if (pts.length > 2) {
              const f = pts[0], l = pts[pts.length - 1];
              if (Math.hypot(f[0] - l[0], f[1] - l[1], f[2] - l[2]) < 1e-9) { pts.pop(); closed = true; }
            }
            emitPath(pts, closed, layer, xf);
            break;
          }
          case '3DFACE': {
            const P = [0, 1, 2, 3].map(q => [num(e, 10 + q), num(e, 20 + q), num(e, 30 + q)]);
            const tris = [[P[0], P[1], P[2]]];
            if (V.len(V.sub(P[3], P[2])) > 1e-12) tris.push([P[0], P[2], P[3]]);
            emitTris(tris, layer, layer + ' (3DFACE)', xf);
            break;
          }
          case 'INSERT': {
            const b = blocks[val(e, 2)];
            if (!b || depth > 8) { skip('blok'); break; }
            const ins = [num(e, 10), num(e, 20), num(e, 30)];
            const sx = num(e, 41, 1) || 1, sy = num(e, 42, 1) || 1, sz = num(e, 43, 1) || 1;
            const rot = num(e, 50) * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot);
            const base = b.base;
            const local = p => {
              const x = (p[0] - base[0]) * sx, y = (p[1] - base[1]) * sy, z = (p[2] - base[2]) * sz;
              return [ins[0] + x * cr - y * sr, ins[1] + x * sr + y * cr, ins[2] + z];
            };
            const comp = xf ? (p => xf(local(p))) : local;
            processList(b.ents, layer, comp, depth + 1);
            break;
          }
          case 'VERTEX': case 'SEQEND': case 'ATTRIB': case 'ATTDEF': break;
          case 'TEXT': case 'MTEXT': skip('yazı'); break;
          case 'HATCH': skip('tarama'); break;
          case 'DIMENSION': skip('ölçü'); break;
          case 'POINT': skip('nokta'); break;
          default: skip(e.type);
        }
      }
    }
    processList(entitiesTop, null, null, 0);
    res.layers = Array.from(res.layers);
    return res;
  }

  /* --- OBJ --- */
  function parseOBJ(text) {
    const res = { paths: [], meshes: [], unitMm: null, skipped: {}, layers: [] };
    const V3 = [];
    let cur = null, curName = 'nesne', curGroup = null;
    const layerSet = new Set();
    function ensure() {
      if (!cur) {
        const layer = curGroup || 'model';
        cur = { name: curName, layer, tris: [] };
        layerSet.add(layer);
        res.meshes.push(cur);
      }
      return cur;
    }
    const lines = text.split(/\r\n|\r|\n/);
    for (let raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line[0] === '#') {
        // "# birim: mm" (Ebru Atölye SketchUp eklentisi) veya "# units: m"
        const u = line.match(/^#\s*(?:birim|units?)\s*:\s*(mm|cm|m|in|inch)\b/i);
        if (u) res.unitMm = { mm: 1, cm: 10, m: 1000, in: 25.4, inch: 25.4 }[u[1].toLowerCase()];
        continue;
      }
      const sp = line.indexOf(' ');
      const tag = sp < 0 ? line : line.slice(0, sp);
      const rest = sp < 0 ? '' : line.slice(sp + 1).trim();
      if (tag === 'v') {
        const a = rest.split(/\s+/).map(parseFloat);
        V3.push([a[0] || 0, a[1] || 0, a[2] || 0]);
      } else if (tag === 'o') {
        curName = rest || 'nesne'; cur = null;
      } else if (tag === 'g') {
        curGroup = rest || null; if (!curName || curName === 'nesne') curName = rest || 'nesne'; cur = null;
      } else if (tag === 'f') {
        const ids = rest.split(/\s+/).map(tok => {
          let n = parseInt(tok.split('/')[0], 10);
          if (n < 0) n = V3.length + n; else n = n - 1;
          return n;
        }).filter(n => n >= 0 && n < V3.length);
        if (ids.length < 3) continue;
        const m = ensure();
        const P = ids.map(n => V3[n]);
        if (P.length <= 4) {
          m.tris.push([P[0], P[1], P[2]]);
          if (P.length === 4) m.tris.push([P[0], P[2], P[3]]);
        } else {
          // n-gen: baskın düzleme izdüşür ve kulak kırp
          let nrm = [0, 0, 0];
          for (let q = 0; q < P.length; q++) { const a = P[q], b = P[(q + 1) % P.length]; nrm[0] += (a[1] - b[1]) * (a[2] + b[2]); nrm[1] += (a[2] - b[2]) * (a[0] + b[0]); nrm[2] += (a[0] - b[0]) * (a[1] + b[1]); }
          const ax = [Math.abs(nrm[0]), Math.abs(nrm[1]), Math.abs(nrm[2])];
          const drop = ax[0] > ax[1] && ax[0] > ax[2] ? 0 : (ax[1] > ax[2] ? 1 : 2);
          const P2 = P.map(p => drop === 0 ? [p[1], p[2]] : drop === 1 ? [p[2], p[0]] : [p[0], p[1]]);
          for (const t of G.earClip(P2)) m.tris.push([P[t[0]], P[t[1]], P[t[2]]]);
        }
      }
    }
    res.meshes = res.meshes.filter(m => m.tris.length);
    res.layers = Array.from(new Set(res.meshes.map(m => m.layer)));
    return res;
  }

  /* --- STL --- */
  function parseSTL(buffer) {
    const res = { paths: [], meshes: [], unitMm: null, skipped: {}, layers: ['model'] };
    const dv = new DataView(buffer);
    if (buffer.byteLength >= 84) {
      const count = dv.getUint32(80, true);
      if (84 + count * 50 === buffer.byteLength) {
        const tris = [];
        for (let i = 0; i < count; i++) {
          const o = 84 + i * 50 + 12;
          const P = [];
          for (let q = 0; q < 3; q++) P.push([dv.getFloat32(o + q * 12, true), dv.getFloat32(o + q * 12 + 4, true), dv.getFloat32(o + q * 12 + 8, true)]);
          tris.push(P);
        }
        res.meshes.push({ name: 'model', layer: 'model', tris });
        return res;
      }
    }
    const text = new TextDecoder().decode(buffer);
    let cur = null, verts = [];
    for (const raw of text.split(/\r\n|\r|\n/)) {
      const line = raw.trim();
      if (line.startsWith('solid')) { cur = { name: line.slice(5).trim() || 'model', layer: 'model', tris: [] }; res.meshes.push(cur); }
      else if (line.startsWith('vertex')) {
        const a = line.split(/\s+/).slice(1).map(parseFloat);
        verts.push(a);
        if (verts.length === 3) { if (!cur) { cur = { name: 'model', layer: 'model', tris: [] }; res.meshes.push(cur); } cur.tris.push(verts); verts = []; }
      } else if (line.startsWith('endloop')) verts = [];
    }
    res.meshes = res.meshes.filter(m => m.tris.length);
    return res;
  }

  /* --- COLLADA (.dae) — SketchUp'ın her sürümü (ücretsiz olanlar dahil) bu biçimde dışa aktarır --- */
  function parseDAE(text) {
    const res = { paths: [], meshes: [], unitMm: null, skipped: {}, layers: [] };
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('DAE dosyası bozuk görünüyor');
    const kids = (el, tag) => Array.from(el.children).filter(c => c.localName === tag);
    const all = (el, tag) => Array.from(el.getElementsByTagName(tag));
    const nums = el => el.textContent.trim().split(/\s+/).filter(Boolean).map(Number);
    const ref = url => (url || '').replace(/^#/, '');
    const byId = {};
    for (const el of all(doc, '*')) { const id = el.getAttribute('id'); if (id) byId[id] = el; }

    const unit = all(doc, 'unit')[0];
    if (unit && unit.getAttribute('meter')) res.unitMm = parseFloat(unit.getAttribute('meter')) * 1000;
    const upEl = all(doc, 'up_axis')[0];
    const yUp = upEl && /Y_UP/i.test(upEl.textContent);

    // geometri id -> yerel üçgenler
    const geoCache = {};
    function geometry(id) {
      if (geoCache[id]) return geoCache[id];
      const g = byId[id];
      const tris = [];
      const mesh = g && kids(g, 'mesh')[0];
      if (mesh) {
        const posOf = srcId => {
          let el = byId[srcId];
          if (el && el.localName === 'vertices') {
            const inp = kids(el, 'input').find(i => i.getAttribute('semantic') === 'POSITION');
            el = inp && byId[ref(inp.getAttribute('source'))];
          }
          if (!el) return null;
          const fa = all(el, 'float_array')[0];
          const acc = all(el, 'accessor')[0];
          return { data: fa ? nums(fa) : [], stride: acc ? parseInt(acc.getAttribute('stride') || '3', 10) : 3 };
        };
        for (const prim of Array.from(mesh.children)) {
          const tag = prim.localName;
          if (!['triangles', 'polylist', 'polygons', 'trifans', 'tristrips'].includes(tag)) continue;
          const inputs = kids(prim, 'input');
          const vIn = inputs.find(i => i.getAttribute('semantic') === 'VERTEX');
          if (!vIn) continue;
          const off = parseInt(vIn.getAttribute('offset') || '0', 10);
          const step = inputs.reduce((m, i) => Math.max(m, parseInt(i.getAttribute('offset') || '0', 10)), 0) + 1;
          const pos = posOf(ref(vIn.getAttribute('source')));
          if (!pos) continue;
          const P = k => [pos.data[k * pos.stride], pos.data[k * pos.stride + 1], pos.data[k * pos.stride + 2]];
          const polys = [];
          const pEls = kids(prim, 'p');
          if (tag === 'triangles') {
            const p = pEls.length ? nums(pEls[0]) : [];
            for (let i = 0; i + 3 * step <= p.length; i += 3 * step) polys.push([p[i + off], p[i + step + off], p[i + 2 * step + off]]);
          } else if (tag === 'polylist') {
            const vc = kids(prim, 'vcount')[0] ? nums(kids(prim, 'vcount')[0]) : [];
            const p = pEls.length ? nums(pEls[0]) : [];
            let i = 0;
            for (const n of vc) { const poly = []; for (let k = 0; k < n; k++) poly.push(p[(i + k) * step + off]); polys.push(poly); i += n; }
          } else {
            for (const pe of pEls) { const p = nums(pe); const poly = []; for (let i = 0; i < p.length; i += step) poly.push(p[i + off]); polys.push(poly); }
          }
          for (const poly of polys) for (let k = 1; k + 1 < poly.length; k++) tris.push([P(poly[0]), P(poly[k]), P(poly[k + 1])]);
        }
      }
      return (geoCache[id] = tris);
    }

    const mul = (A, B) => { const C = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) C[r * 4 + c] += A[r * 4 + k] * B[k * 4 + c]; return C; };
    const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    function localMatrix(node) {
      let M = I;
      for (const el of Array.from(node.children)) {
        const v = ['matrix', 'translate', 'rotate', 'scale'].includes(el.localName) ? nums(el) : null;
        if (!v) continue;
        let T = I;
        if (el.localName === 'matrix' && v.length === 16) T = v;
        else if (el.localName === 'translate') T = [1, 0, 0, v[0], 0, 1, 0, v[1], 0, 0, 1, v[2], 0, 0, 0, 1];
        else if (el.localName === 'scale') T = [v[0], 0, 0, 0, 0, v[1], 0, 0, 0, 0, v[2], 0, 0, 0, 0, 1];
        else if (el.localName === 'rotate') {
          const [x, y, z] = V.norm([v[0], v[1], v[2]]); const a = v[3] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
          T = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0, t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0, t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0, 0, 0, 0, 1];
        }
        M = mul(M, T);
      }
      return M;
    }
    const tf = (M, p) => {
      let x = M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3];
      let y = M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7];
      let z = M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11];
      if (yUp) { const t = y; y = -z; z = t; }
      return [x, y, z];
    };

    const layerSet = new Set();
    let depth = 0;
    function walk(node, parentM, forcedName, layer) {
      if (++depth > 64) { depth--; return; }
      const M = mul(parentM, localMatrix(node));
      const name = forcedName || node.getAttribute('name') || node.getAttribute('id') || 'nesne';
      const lay = node.getAttribute('layer') || layer || 'model';
      const geos = kids(node, 'instance_geometry');
      if (geos.length) {
        const m = { name: /^sketchup$/i.test(name) ? 'Serbest yüzeyler' : name.replace(/_/g, ' '), layer: lay, tris: [] };
        for (const ig of geos) for (const t of geometry(ref(ig.getAttribute('url')))) m.tris.push(t.map(p => tf(M, p)));
        if (m.tris.length) { res.meshes.push(m); layerSet.add(lay); }
      }
      for (const inst of kids(node, 'instance_node')) {
        const lib = byId[ref(inst.getAttribute('url'))];
        if (lib) walk(lib, M, node.getAttribute('name') && geos.length === 0 ? name : null, lay);
      }
      for (const ch of kids(node, 'node')) walk(ch, M, null, lay);
      depth--;
    }
    const sceneRef = all(doc, 'instance_visual_scene')[0];
    const scene = (sceneRef && byId[ref(sceneRef.getAttribute('url'))]) || all(doc, 'visual_scene')[0];
    if (scene) for (const n of kids(scene, 'node')) walk(n, I, null, null);
    res.layers = Array.from(layerSet);
    return res;
  }

  EA.parsers = {
    parseFile: async function (file) {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (ext === 'dxf') return Object.assign(parseDXF(await file.text()), { format: 'DXF' });
      if (ext === 'obj') return Object.assign(parseOBJ(await file.text()), { format: 'OBJ' });
      if (ext === 'stl') return Object.assign(parseSTL(await file.arrayBuffer()), { format: 'STL' });
      if (ext === 'dae') return Object.assign(parseDAE(await file.text()), { format: 'DAE' });
      if (ext === 'skp') throw new Error("SketchUp dosyası (.skp) doğrudan okunamıyor. SketchUp'ta File › Export › 3D Model › COLLADA (.dae) ile kaydet ya da Ebru Atölye eklentisindeki Lazer düğmesini kullan.");
      throw new Error('Desteklenmeyen dosya türü: .' + ext + ' (DXF, OBJ, STL veya DAE kullan)');
    },
    parseDXF, parseOBJ, parseSTL, parseDAE
  };
})();
