// Endowus monthly statements (PDF) → value and money in/out of each goal at each month end.
// The PDF is read on the device with pdf.js (vendor/), only the first pages (the goals summary).
// Two layouts: since Aug 2026 "Goals summary (by goal)" with three goals side by side;
// before, "All Investment Goals" with one row per goal (start, buy, sell, gain/loss, end).
window.EndowusImport = (() => {
  let lib = null;
  async function pdfjs() {
    if (!lib) { lib = await import("./vendor/pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.mjs"; }
    return lib;
  }
  const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const MONEY = /^([+-])?S\$([\d,]+\.\d{2})$/;
  const money = (s) => { const m = MONEY.exec(s.trim()); return m ? (m[1] === "-" ? -1 : 1) * Number(m[2].replace(/,/g, "")) : null; };
  const key = (s) => String(s).toLowerCase().replace(/…/g, "").replace(/\s+/g, " ").trim();

  // Text items of a page → lines (items on the same height), each sorted left to right.
  function lines(items) {
    const L = [];
    items.filter((it) => it.str && it.str.trim()).map((it) => ({ x: it.transform[4], y: it.transform[5], s: it.str.trim() }))
      .sort((a, b) => b.y - a.y || a.x - b.x)
      .forEach((it) => { const l = L[L.length - 1]; if (l && Math.abs(l.y - it.y) <= 2.5) l.items.push(it); else L.push({ y: it.y, items: [it] }); });
    return L.map((l) => { const items = l.items.sort((a, b) => a.x - b.x); return { items, text: items.map((i) => i.s).join(" "), vals: items.map((i) => money(i.s)).filter((v) => v != null) }; });
  }

  // Last day of the statement period, e.g. "01 Nov 2026 – 30 Nov 2026", "01 - 30 November 2023", "01 Jul - 31 Jul 2026".
  function period(pages) {
    const re = /\b\d{1,2}(?:\s+[A-Za-z]{3,})?(?:\s+\d{4})?\s*(?:–|-|to)\s*(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})\b/;
    for (const p of pages) for (const l of p) {
      const m = re.exec(l.text); if (!m) continue;
      const mi = MON.indexOf(m[2].slice(0, 3).toLowerCase()); if (mi < 0) continue;
      return `${m[3]}-${String(mi + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    }
    return null;
  }

  // New layout: three goals per page, rows of values.
  function byGoal(p) {
    const iA = p.findIndex((l) => /^Starting balance \(A\)/.test(l.text)); if (iA < 0) return [];
    const row = (re) => p.find((l) => re.test(l.text))?.vals || [];
    const end = row(/^Ending balance = A\+B\+C\+D/), n = end.length; if (!n) return [];
    const iHead = p.findIndex((l) => /^This section shows/.test(l.text));
    const head = p.slice(iHead + 1, iA).filter((l) => !/Statement Period|\d{4}/.test(l.text) && !l.items.every((i) => /^(SGD Cash|SRS|CPF.*|Cash|[A-Z]{3} Cash)$/.test(i.s)));
    const names = head.find((l) => l.items.length === n)?.items.map((i) => i.s); if (!names) return [];
    const A = row(/^Starting balance \(A\)/), B = row(/^Net investment \(B\)/), C = row(/^Net rebalancing \(C\)/), E = row(/^Distributions paid out \(E\)/), F = row(/^Other cashflows \(F\)/);
    // Money in/out of the goal = what changed that is not its return (gain/loss D plus distributions paid out E and other cash F).
    return names.map((name, i) => ({ name, start: A[i] ?? 0, end: end[i], flow: (B[i] ?? 0) + (C[i] ?? 0) - (E[i] ?? 0) - (F[i] ?? 0) }));
  }
  // Old layout: goal name in capitals, then one row per funding source: start, buy, sell, gain/loss, end.
  function allGoals(p, out) {
    const iH = p.findIndex((l) => /^Goal name/.test(l.text)); if (iH < 0) return;
    let name = null;
    for (const l of p.slice(iH + 1)) {
      if (l.vals.length === 5) {
        if (!name) continue;
        const [start, buy, sell, , end] = l.vals, g = out.find((x) => x.name === name);
        if (g) { g.start += start; g.end += end; g.flow += buy - Math.abs(sell); } else out.push({ name, start, end, flow: buy - Math.abs(sell) });
      } else if (!l.vals.length && /[A-Z]/.test(l.text) && l.text === l.text.toUpperCase() && !/^\(|^\d/.test(l.text)) name = l.text;
    }
  }

  // One statement: { month: "YYYY-MM", asOf, goals: [{ name, start, end, flow }] }
  async function read(buf) {
    const L = await pdfjs();
    const doc = await L.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    const pages = [], hold = [];
    for (let n = 1; n <= Math.min(doc.numPages, 50); n++) {
      const p = lines((await (await doc.getPage(n)).getTextContent()).items);
      // After the goals summary comes the list of funds held ("Aggregated asset allocation"); nothing else is needed after it.
      if (p.some((l, i) => /^Aggregated asset allocation/i.test(l.text) && p.slice(i + 1, i + 3).some((x) => /^This section shows/i.test(x.text)))) { hold.push(p); continue; }
      if (hold.length) break;
      pages.push(p);
    }
    const st = parse(pages);
    st.funds = holdings(hold);
    // Old layout: distributions paid out and fees paid from cash are on each goal's own page (found through the index on page 1).
    if (st.layout === "old") {
      const toc = [];
      pages.slice(0, 2).forEach((p) => p.forEach((l) => l.items.forEach((it, i) => { const nx = l.items[i + 1]; if (nx && /^\d{1,3}$/.test(nx.s) && !/^\d+$/.test(it.s)) toc.push([key(it.s), +nx.s]); })));
      for (const g of st.goals) {
        const k = key(g.name), hit = toc.find(([t]) => t === k || k.startsWith(t) || t.startsWith(k)); if (!hit) continue;
        for (const n of [hit[1], hit[1] + 1, hit[1] - 1]) {
          if (n < 1 || n > doc.numPages) continue;
          const its = lines((await (await doc.getPage(n)).getTextContent()).items).flatMap((l) => l.items);
          if (!its.slice(0, 8).some((it) => { const t = key(it.s); return t.length > 5 && (k.startsWith(t) || t.startsWith(k)); })) continue; // the goal's name is at the top
          const val = (re) => { const L = its.find((it) => re.test(it.s)); if (!L) return 0;
            const c = its.filter((it) => it.x > L.x && Math.abs(it.y - L.y) < 4 && money(it.s) != null).sort((a, b) => a.x - b.x)[0]; return c ? money(c.s) : 0; };
          const E = val(/^Distributions paid out$/), F = val(/^Other cashflows$/);
          g.flow = Math.round((g.flow - E - F) * 100) / 100; g.paid = E;
          break;
        }
      }
    }
    doc.destroy();
    return st;
  }
  // Funds held at the month end: name, asset class (RV equity, RF bonds, MX mixed, MM money market), funding source and value.
  function holdings(pages) {
    const out = [], ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
    for (const p of pages) {
      const its = p.flatMap((l) => l.items), cx = its.find((i) => /^Asset class$/i.test(i.s))?.x, sx = its.find((i) => /^Funding/i.test(i.s))?.x;
      if (cx == null || sx == null) continue;
      const iH = p.findIndex((l) => l.items.some((i) => /^Fund name$/i.test(i.s)));
      let row = null;
      for (const l of p.slice(iH + 1)) {
        if (/^Page \d|@/.test(l.text) || l.items.some((i) => /^Page$/.test(i.s))) continue;
        const name = l.items.filter((i) => i.x < cx - 5 && !ISIN.test(i.s)).map((i) => i.s).join(" ");
        const cls = l.items.filter((i) => i.x >= cx - 5 && i.x < sx - 5).map((i) => i.s).join(" ");
        const src = l.items.find((i) => Math.abs(i.x - sx) < 20 && /[A-Za-z]/.test(i.s));
        if (l.vals.length && src) { row = { name, cls, source: src.s, value: l.vals[l.vals.length - 1] }; out.push(row); }
        else if (row && !l.vals.length && !/^(Due to|Note|\*)/i.test(l.text) && l.text.length < 90) { if (name) row.name += " " + name; if (cls) row.cls += " " + cls; }
      }
    }
    const C = (t) => (/equit/i.test(t) ? "RV" : /fixed|bond/i.test(t) ? "RF" : /multi|mixed|balanced/i.test(t) ? "MX" : /money|cash/i.test(t) ? "MM" : "");
    return out.map((r) => ({ name: r.name.replace(/\s+/g, " ").trim(), cls: C(r.cls), source: r.source, value: r.value }));
  }

  function parse(pages) {
    if (!pages.some((p) => p.some((l) => /Endowus|Goals summary|All Investment Goals/i.test(l.text)))) throw new Error("No parece un extracto de Endowus");
    if (pages.some((p) => p.some((l) => /Display currency:/i.test(l.text) && !/Singapore Dollar/i.test(l.text)))) throw new Error("El extracto tiene que estar en dólares de Singapur (SGD)");
    const asOf = period(pages); if (!asOf) throw new Error("No encuentro el periodo del extracto");
    const goals = [], isNew = pages.some((p) => p.some((l) => /^Goals summary \(by goal\)/.test(l.text)));
    pages.forEach((p) => { if (!isNew) allGoals(p, goals); else if (p.some((l) => /^Goals summary \(by goal\)/.test(l.text))) goals.push(...byGoal(p)); });
    const r2 = (v) => Math.round(v * 100) / 100;
    return { month: asOf.slice(0, 7), asOf, layout: isNew ? "new" : "old", goals: goals.map((g) => ({ ...g, start: r2(g.start), end: r2(g.end), flow: r2(g.flow) })) };
  }

  // Several statements → goals with their monthly values. The same goal is recognised by its name (cut with "…"
  // in the new layout, so a cut name matches any name it starts) or, when Endowus renamed it, because it starts
  // the month with exactly what a goal that disappeared that month ended the previous one with.
  function merge(stmts) {
    const goals = [], byMonth = new Map();
    stmts.forEach((s) => byMonth.set(s.month, s)); // one statement per month (the last one given)
    const months = [...byMonth.keys()].sort();
    const same = (a, b) => a.k === b.k || (a.cut && b.k.startsWith(a.k)) || (b.cut && a.k.startsWith(b.k));
    months.forEach((m, mi) => {
      const list = byMonth.get(m).goals.map((x) => ({ ...x, k: key(x.name), cut: /…/.test(x.name) }));
      const found = list.map((x) => goals.find((g) => g.names.some((y) => same(x, y))));
      const prevM = months[mi - 1];
      list.forEach((x, i) => {
        if (found[i] || !(x.start > 0) || !prevM) return;
        const gone = goals.filter((g) => !found.includes(g) && g.months.some((y) => y.month === prevM && Math.abs(y.value - x.start) < 0.02));
        if (gone.length === 1) found[i] = gone[0];
      });
      list.forEach((x, i) => {
        let g = found[i];
        if (!g) { g = { id: x.k, name: x.name, names: [], months: [] }; goals.push(g); }
        if (!g.names.some((y) => y.k === x.k)) g.names.push({ k: x.k, cut: x.cut });
        g.name = x.name; // the latest name
        const prev = g.months.find((y) => y.month === m);
        if (prev) { prev.value += x.end; prev.flow += x.flow; } else g.months.push({ month: m, value: x.end, flow: x.flow });
      });
    });
    const lastM = months[months.length - 1];
    goals.forEach((g) => { const l = g.months[g.months.length - 1]; g.value = l.month === lastM ? l.value : 0; g.id = g.names.map((y) => y.k).sort((a, b) => b.length - a.length)[0]; });
    return { goals, months, asOf: lastM ? byMonth.get(lastM).asOf : null };
  }
  // Each goal's fund (name, asset class, hedged or not): the fund whose month-end value is exactly the goal's,
  // or, when two goals share a fund, the fund whose name shares most words with the goal's.
  function classify(goals, stmts) {
    const words = (t) => key(t).split(/[^a-z0-9&]+/).filter((w) => w.length >= 2 && !/^(fund|index|sgd|dist|the|and|hedged|srs|cash|ie)$/.test(w));
    const all = stmts.flatMap((s) => s.funds || []);
    goals.forEach((g) => {
      const votes = new Map();
      g.months.forEach((x) => { if (!(x.value > 0)) return; const st = stmts.find((s) => s.month === x.month);
        (st?.funds || []).filter((f) => Math.abs(f.value - x.value) < 0.015).forEach((f) => votes.set(f.name, (votes.get(f.name) || 0) + 1)); });
      let name = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!name) {
        const gw = g.names.flatMap((y) => words(y.k.split(" - ").slice(1).join(" ") || y.k));
        // Score: words in common, minus a little for each word of the fund's name that the goal does not have.
        const sc = [...new Set(all.map((f) => f.name))].map((n) => { const fw = words(n), hit = fw.filter((w) => gw.some((v) => w.startsWith(v) || v.startsWith(w))).length; return [n, hit ? hit - 0.1 * (fw.length - hit) : 0]; }).sort((a, b) => b[1] - a[1]);
        if (sc[0]?.[1]) name = sc[0][0];
      }
      const f = all.find((x) => x.name === name);
      g.fund = name || null; g.cls = f?.cls || (/liquid|monetar|cash/i.test(g.id) ? "MM" : ""); g.hedged = /hedged/i.test(name || "");
    });
    return goals;
  }

  // A group of goals: month-end value and money in/out, total put in, gain and money-weighted return.
  function groupSummary(goals, asOf) {
    const by = new Map();
    goals.forEach((g) => g.months.forEach((x) => { const y = by.get(x.month) || { month: x.month, value: 0, flow: 0 }; y.value += x.value; y.flow += x.flow; by.set(x.month, y); }));
    const months = [...by.values()].sort((a, b) => (a.month < b.month ? -1 : 1)).map((x) => ({ month: x.month, value: Math.round(x.value * 100) / 100, flow: Math.round(x.flow * 100) / 100 }));
    const value = goals.reduce((s, g) => s + g.value, 0), cost = months.reduce((s, x) => s + x.flow, 0);
    const cfs = months.filter((x) => x.flow).map((x) => [`${x.month}-15`, -x.flow]); // money moves within the month: taken at mid-month
    if (asOf) cfs.push([asOf, value]);
    return { value, cost, gain: value - cost, xirr: window.R4Import ? R4Import.xirr(cfs) : null, months, asOf };
  }
  // PDFs inside a .zip (as Endowus or the phone zips them): stored or deflated entries.
  async function unzipPdfs(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf), out = [];
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("No es un .zip");
    let p = v.getUint32(eocd + 16, true);
    const n = v.getUint16(eocd + 10, true), dec = new TextDecoder();
    for (let k = 0; k < n && v.getUint32(p, true) === 0x02014b50; k++) {
      const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), off = v.getUint32(p + 42, true);
      const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
      if (!/\.pdf$/i.test(name) || /(^|\/)(__MACOSX|\.)/.test(name)) continue;
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), data = u8.slice(start, start + csize);
      if (method === 0) out.push(data.buffer);
      else if (method === 8) out.push(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    }
    return out;
  }
  return { read, parse, merge, classify, groupSummary, lines, unzipPdfs };
})();
