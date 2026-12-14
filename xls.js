// Minimal reader for old Excel files (.xls, BIFF8 inside an OLE compound file), as Renta 4 exports them.
// Reads text and numbers of every sheet; formats and formulas are ignored (formulas give their cached value).
// Same shape as XLSXLite.open: { names, rows(name?) } with rows as { _r, A, B, … }. Nothing leaves the phone.
window.XLSLite = (() => {
  // ---- compound file (OLE2): find the "Workbook" stream ----
  function cfbStream(buf, wanted) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    if (v.getUint32(0, true) !== 0xe011cfd0 || v.getUint32(4, true) !== 0xe11ab1a1) throw new Error("No es un archivo Excel (.xls)");
    const ss = 1 << v.getUint16(0x1e, true), mss = 1 << v.getUint16(0x20, true);
    const off = (s) => 512 + s * ss;
    // FAT sectors: the first 109 in the header, the rest in the DIFAT chain.
    const fatSecs = [];
    for (let i = 0; i < 109; i++) { const s = v.getInt32(0x4c + i * 4, true); if (s >= 0) fatSecs.push(s); }
    let dif = v.getInt32(0x44, true), ndif = v.getUint32(0x48, true);
    while (dif >= 0 && ndif-- > 0) {
      for (let i = 0; i < ss / 4 - 1; i++) { const s = v.getInt32(off(dif) + i * 4, true); if (s >= 0) fatSecs.push(s); }
      dif = v.getInt32(off(dif) + ss - 4, true);
    }
    const fat = new Int32Array(fatSecs.length * (ss / 4));
    fatSecs.forEach((s, k) => { for (let i = 0; i < ss / 4; i++) fat[k * (ss / 4) + i] = v.getInt32(off(s) + i * 4, true); });
    const chain = (start, size) => {
      const parts = []; let s = start, guard = 0;
      while (s >= 0 && guard++ < fat.length) { parts.push(u8.subarray(off(s), off(s) + ss)); s = fat[s]; }
      const out = new Uint8Array(parts.length * ss); parts.forEach((p, i) => out.set(p, i * ss));
      return size == null ? out : out.subarray(0, size);
    };
    const dir = chain(v.getInt32(0x30, true)), dv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
    const entries = [];
    for (let p = 0; p + 128 <= dir.length; p += 128) {
      const nlen = dv.getUint16(p + 0x40, true); if (!nlen) continue;
      let name = ""; for (let i = 0; i < nlen / 2 - 1; i++) name += String.fromCharCode(dv.getUint16(p + i * 2, true));
      entries.push({ name, type: dir[p + 0x42], start: dv.getInt32(p + 0x74, true), size: dv.getUint32(p + 0x78, true) });
    }
    const e = entries.find((x) => wanted.includes(x.name)); if (!e) throw new Error("No es un archivo Excel (.xls)");
    if (e.size >= v.getUint32(0x38, true)) return chain(e.start, e.size);
    // Small stream: lives in the mini stream (inside the root entry), chained by the mini FAT.
    const root = entries.find((x) => x.type === 5), mini = chain(root.start, root.size);
    const mf = chain(v.getInt32(0x3c, true)), mfv = new DataView(mf.buffer, mf.byteOffset, mf.byteLength);
    const out = new Uint8Array(e.size); let s = e.start, pos = 0;
    while (s >= 0 && pos < e.size) { out.set(mini.subarray(s * mss, s * mss + Math.min(mss, e.size - pos)), pos); pos += mss; s = mfv.getInt32(s * 4, true); }
    return out;
  }

  // ---- BIFF8 records ----
  const col = (c) => { let s = ""; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  function rk(x) {
    let n;
    if (x & 2) n = x >> 2;
    else { const b = new DataView(new ArrayBuffer(8)); b.setUint32(4, x & 0xfffffffc, true); n = b.getFloat64(0, true); }
    return x & 1 ? n / 100 : n;
  }

  function open(buf) {
    const st = cfbStream(buf, ["Workbook", "Book"]), v = new DataView(st.buffer, st.byteOffset, st.byteLength);
    // Split into records first: [type, start, length]
    const recs = [];
    for (let p = 0; p + 4 <= st.length;) { const t = v.getUint16(p, true), n = v.getUint16(p + 2, true); recs.push([t, p + 4, n]); p += 4 + n; }
    const sheets = [], sst = [];
    // Unicode string reader that can cross CONTINUE records (each continuation starts with a fresh flags byte).
    const strAt = (segs, cur, withLen16) => {
      let [si, p] = cur; const rd8 = () => { if (p >= segs[si][1]) { si++; p = segs[si][0]; } return st[p++]; };
      const rd16 = () => rd8() | (rd8() << 8), rd32 = () => (rd16() | (rd16() << 16)) >>> 0;
      const cch = withLen16 ? rd16() : rd8(); let fl = rd8();
      const runs = fl & 8 ? rd16() : 0, ext = fl & 4 ? rd32() : 0;
      let s = "";
      for (let i = 0; i < cch; i++) {
        if (p >= segs[si][1]) { si++; p = segs[si][0]; fl = st[p++]; } // continued: new flags byte
        s += String.fromCharCode(fl & 1 ? rd16() : rd8());
      }
      for (let i = 0; i < runs * 4 + ext; i++) rd8();
      return { s, cur: [si, p] };
    };
    let cur = null, lastFormula = null;
    for (let k = 0; k < recs.length; k++) {
      const [t, p, n] = recs[k];
      if (t === 0x0085) { // BOUNDSHEET
        const pos = v.getUint32(p, true), seg = [[p + 6, p + n]];
        sheets.push({ name: strAt(seg, [0, p + 6], false).s, pos, type: st[p + 5], rows: {} });
      } else if (t === 0x00fc) { // SST (+ CONTINUE)
        const segs = [[p + 8, p + n]]; let j = k + 1;
        while (j < recs.length && recs[j][0] === 0x003c) { segs.push([recs[j][1], recs[j][1] + recs[j][2]]); j++; }
        const total = v.getUint32(p + 4, true); let c = [0, p + 8];
        for (let i = 0; i < total; i++) { const r = strAt(segs, c, true); sst.push(r.s); c = r.cur; }
      } else if (t === 0x0809) { // BOF: which sheet starts here
        cur = sheets.find((s) => s.pos === p - 4) || null;
      } else if (cur) {
        const set = (r, c, val) => { (cur.rows[r] ||= { _r: r + 1 })[col(c)] = val; };
        if (t === 0x000a) { cur = null; continue; } // EOF
        if (n < 6) continue;
        const r = v.getUint16(p, true), c = v.getUint16(p + 2, true);
        if (t === 0x00fd) set(r, c, sst[v.getUint32(p + 6, true)]);
        else if (t === 0x0203) set(r, c, v.getFloat64(p + 6, true));
        else if (t === 0x027e) set(r, c, rk(v.getUint32(p + 6, true)));
        else if (t === 0x00bd) { const last = v.getUint16(p + n - 2, true); for (let cc = c, q = p + 4; cc <= last; cc++, q += 6) set(r, cc, rk(v.getUint32(q + 2, true))); }
        else if (t === 0x0204) set(r, c, strAt([[p + 6, p + n]], [0, p + 6], true).s);
        else if (t === 0x0006) { // FORMULA: number, or a string that follows in a STRING record
          if (v.getUint16(p + 12, true) === 0xffff) { if (st[p + 6] === 0) lastFormula = [r, c]; else if (st[p + 6] === 1) set(r, c, !!st[p + 8]); }
          else set(r, c, v.getFloat64(p + 6, true));
        } else if (t === 0x0207 && lastFormula) { set(lastFormula[0], lastFormula[1], strAt([[p, p + n]], [0, p], true).s); lastFormula = null; }
      }
    }
    const ws = sheets.filter((s) => s.type === 0);
    return {
      names: ws.map((s) => s.name),
      rows(name) { const s = name ? ws.find((x) => x.name === name) : ws[0]; if (!s) return []; return Object.keys(s.rows).map(Number).sort((a, b) => a - b).map((r) => s.rows[r]); },
    };
  }
  return { open };
})();
