/* Dışa aktarma: SVG, DXF (R12), ZIP, CSV */
(function () {
  const f3 = v => (Math.round(v * 1000) / 1000).toString();

  function pathD(pts, closed, H) {
    let d = '';
    pts.forEach((p, i) => { d += (i ? 'L' : 'M') + f3(p[0]) + ' ' + f3(H - p[1]); });
    return d + (closed ? 'Z' : '');
  }

  /* geo: { cut:[{pts,closed}], eng:[...] } , W/H mm */
  function svg(geo, W, H, opt) {
    opt = opt || {};
    const sw = opt.strokeWidth || 0.01;
    let s = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${f3(W)}mm" height="${f3(H)}mm" viewBox="0 0 ${f3(W)} ${f3(H)}">\n`;
    if (opt.border) s += `<g id="PLAKA_SINIRI" fill="none" stroke="#00A000" stroke-width="${sw}"><rect x="0" y="0" width="${f3(W)}" height="${f3(H)}"/></g>\n`;
    s += `<g id="KAZIMA" fill="none" stroke="#0000FF" stroke-width="${sw}">\n`;
    for (const e of geo.eng) s += `<path d="${pathD(e.pts, e.closed, H)}"/>\n`;
    s += `</g>\n<g id="KESIM" fill="none" stroke="#FF0000" stroke-width="${sw}">\n`;
    for (const c of geo.cut) s += `<path d="${pathD(c.pts, c.closed, H)}"/>\n`;
    s += `</g>\n</svg>\n`;
    return s;
  }

  /* AutoCAD R12 ASCII DXF — lazer yazılımlarının neredeyse hepsi okur */
  function dxf(geo, W, H, opt) {
    opt = opt || {};
    const L = [];
    const w = (c, v) => { L.push(String(c)); L.push(String(v)); };
    w(0, 'SECTION'); w(2, 'HEADER');
    w(9, '$ACADVER'); w(1, 'AC1009');
    w(9, '$EXTMIN'); w(10, 0); w(20, 0); w(30, 0);
    w(9, '$EXTMAX'); w(10, f3(W)); w(20, f3(H)); w(30, 0);
    w(0, 'ENDSEC');
    w(0, 'SECTION'); w(2, 'TABLES');
    w(0, 'TABLE'); w(2, 'LTYPE'); w(70, 1);
    w(0, 'LTYPE'); w(2, 'CONTINUOUS'); w(70, 0); w(3, 'Solid line'); w(72, 65); w(73, 0); w(40, 0);
    w(0, 'ENDTAB');
    const borders = opt.borders || (opt.border ? [[[0, 0], [W, 0], [W, H], [0, H]]] : []);
    const layers = [['KESIM', 1], ['KAZIMA', 5]];
    if (borders.length) layers.push(['PLAKA_SINIRI', 3]);
    w(0, 'TABLE'); w(2, 'LAYER'); w(70, layers.length);
    for (const [n, c] of layers) { w(0, 'LAYER'); w(2, n); w(70, 0); w(62, c); w(6, 'CONTINUOUS'); }
    w(0, 'ENDTAB');
    w(0, 'ENDSEC');
    w(0, 'SECTION'); w(2, 'ENTITIES');
    const poly = (pts, closed, layer, color) => {
      if (pts.length === 2 && !closed) {
        w(0, 'LINE'); w(8, layer); w(62, color);
        w(10, f3(pts[0][0])); w(20, f3(pts[0][1])); w(30, 0);
        w(11, f3(pts[1][0])); w(21, f3(pts[1][1])); w(31, 0);
        return;
      }
      w(0, 'POLYLINE'); w(8, layer); w(62, color); w(66, 1); w(10, 0); w(20, 0); w(30, 0); w(70, closed ? 1 : 0);
      for (const p of pts) { w(0, 'VERTEX'); w(8, layer); w(10, f3(p[0])); w(20, f3(p[1])); w(30, 0); }
      w(0, 'SEQEND'); w(8, layer);
    };
    for (const b of borders) poly(b, true, 'PLAKA_SINIRI', 3);
    for (const e of geo.eng) poly(e.pts, e.closed, 'KAZIMA', 5);
    for (const c of geo.cut) poly(c.pts, c.closed, 'KESIM', 1);
    w(0, 'ENDSEC'); w(0, 'EOF');
    return L.join('\r\n') + '\r\n';
  }

  /* --- ZIP (sıkıştırmasız, harici kütüphane gerektirmez) --- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  function zip(files) {
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      chunks.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((s, c) => s + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/zip' });
  }

  function csv(rows) {
    return '﻿' + rows.map(r => r.map(v => {
      const s = String(v);
      return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(';')).join('\r\n');
  }

  function download(name, blobOrText, type) {
    const blob = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: type || 'text/plain' });
    // SketchUp eklentisi penceresinde: dosyayı SketchUp kaydetsin (gömülü tarayıcı indirme yapamıyor)
    if (window.sketchup && typeof window.sketchup.ebruKaydet === 'function') {
      const r = new FileReader();
      r.onload = () => window.sketchup.ebruKaydet(name, String(r.result).split(',')[1] || '');
      r.readAsDataURL(blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  EA.exporter = { svg, dxf, zip, csv, download };
})();
