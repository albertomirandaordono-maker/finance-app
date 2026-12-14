// Minimal .xlsx reader for the importers: an .xlsx is a zip of XML files.
// Reads the zip central directory, inflates with DecompressionStream and parses with DOMParser.
// Nothing leaves the phone.
window.XLSXLite = (() => {
  async function unzip(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf), files = {};
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("No es un archivo Excel (.xlsx)");
    let p = v.getUint32(eocd + 16, true);
    const n = v.getUint16(eocd + 10, true), dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
      const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      files[name] = { method, csize, off };
      p += 46 + nlen + xlen + clen;
    }
    return async (name) => {
      const f = files[name]; if (!f) return null;
      const start = f.off + 30 + v.getUint16(f.off + 26, true) + v.getUint16(f.off + 28, true);
      const data = u8.subarray(start, start + f.csize);
      if (f.method === 0) return dec.decode(data);
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return await new Response(stream).text();
    };
  }
  const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
  const colOf = (ref) => ref.replace(/\d+/g, "");

  // Opens a workbook. Returns { names: [sheet names], rows(name?) } where rows() gives the first sheet.
  // Each row is { _r: row number, A: value, B: value, … } with the cached value of formulas.
  async function open(buf) {
    const read = await unzip(buf);
    const sst = await read("xl/sharedStrings.xml");
    const strings = sst ? [...xml(sst).getElementsByTagName("si")].map((si) => [...si.getElementsByTagName("t")].map((t) => t.textContent).join("")) : [];
    // Sheet names → files, through the workbook relationships.
    const sheets = [];
    const wb = await read("xl/workbook.xml"), rels = await read("xl/_rels/workbook.xml.rels");
    if (wb && rels) {
      const target = {};
      for (const r of xml(rels).getElementsByTagName("Relationship")) target[r.getAttribute("Id")] = r.getAttribute("Target");
      for (const s of xml(wb).getElementsByTagName("sheet")) {
        const rid = s.getAttribute("r:id") || s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
        let t = target[rid]; if (!t) continue;
        t = t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, "");
        sheets.push({ name: s.getAttribute("name"), file: t });
      }
    }
    if (!sheets.length) sheets.push({ name: "", file: "xl/worksheets/sheet1.xml" });
    async function rows(name) {
      const s = name == null ? sheets[0] : sheets.find((x) => x.name.trim().toLowerCase() === name.trim().toLowerCase());
      if (!s) return null;
      const text = await read(s.file);
      if (!text) throw new Error("El Excel no tiene hojas");
      return [...xml(text).getElementsByTagName("row")].map((row, i) => {
        const out = { _r: +row.getAttribute("r") || i + 1 };
        for (const c of row.getElementsByTagName("c")) {
          const t = c.getAttribute("t"), vEl = c.getElementsByTagName("v")[0];
          const val = t === "inlineStr" ? c.textContent : vEl ? vEl.textContent : null;
          if (val == null) continue;
          out[colOf(c.getAttribute("r"))] = t === "s" ? strings[+val] : val;
        }
        return out;
      });
    }
    return { names: sheets.map((s) => s.name), rows };
  }

  // Excel serial day → "YYYY-MM-DD" (also accepts dates already written as text).
  function toISO(v) {
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    const n = Math.floor(parseFloat(v)); if (!(n > 0)) return null;
    return new Date(Date.UTC(1899, 11, 30) + n * 864e5).toISOString().slice(0, 10);
  }

  return { open, toISO };
})();
