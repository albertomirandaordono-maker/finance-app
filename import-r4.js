// Renta 4 fund files (.xls exported from the website), read on the phone:
//  - "Operaciones" (Extractos de fondos integrados): every subscription / redemption per fund, and today's valuation.
//  - "Mi cartera" (sheets CARTERA, BÁSICO, RENTABILIDAD, GENERAL…): asset class, category, ISIN, fees and the fund's
//    own returns (year to date, 1, 3 and 6 months, 1 year), used as extra price points for the month-end values.
// No fund names or ISINs are stored in the code: everything comes from the files.
window.R4Import = (() => {
  const num = (x) => (typeof x === "number" ? x : parseFloat(String(x ?? "").replace(/\./g, "").replace(",", ".")) || 0);
  const isoOf = (s) => { const m = String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
  const normName = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
  // Which way each concept moves units and money: +1 in, −1 out, 0 ignore. Anything unknown is reported.
  function sign(concept) {
    const c = normName(concept);
    if (/valoracion/.test(c)) return 0;
    if (/reembolso|traspaso salida|trasp sal|salida|venta|retirada/.test(c)) return -1;
    if (/suscripcion|traspaso entrada|trasp ent|entrada|compra|aportacion/.test(c)) return 1;
    return null;
  }

  async function read(buf) {
    const u8 = new Uint8Array(buf, 0, 4);
    const wb = u8[0] === 0x50 && u8[1] === 0x4b ? await XLSXLite.open(buf) : XLSLite.open(buf);
    // Row object { _r, A, B, … } → array by column position (empty cells stay in their place).
    const ci = (k) => [...k].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    const vals = (r) => { const a = []; Object.keys(r).forEach((k) => { if (k !== "_r") a[ci(k)] = r[k]; }); return Array.from(a, (x) => x ?? ""); };
    if (wb.names.some((n) => normName(n) === "operaciones")) return { kind: "ops", ...parseOps(wb.rows(wb.names.find((n) => normName(n) === "operaciones")).map(vals)) };
    if (wb.names.some((n) => normName(n) === "general")) return { kind: "cartera", ...parseCartera(wb, vals) };
    throw new Error("No reconozco este archivo de Renta 4: sube «Operaciones» (extracto de fondos) o «Mi cartera».");
  }

  function parseOps(rows) {
    const h = rows.findIndex((r) => normName(r[0]) === "fecha" && normName(r[1]) === "concepto");
    if (h < 0) throw new Error("No encuentro la tabla de operaciones (FECHA, CONCEPTO…)");
    const funds = [], unknown = new Set(); let cur = null, asOf = null;
    for (const r of rows.slice(h + 1)) {
      const a = String(r[0] ?? "").trim(); if (!a) continue;
      const isin = String(r[2] ?? "").trim();
      if (ISIN.test(isin)) { cur = { isin, name: a, currency: String(r[1] || "EUR").trim(), ops: [] }; funds.push(cur); continue; }
      const date = isoOf(a); if (!date || !cur) continue;
      const s = sign(r[1]), units = Math.abs(num(r[2])), nav = num(r[3]), eur = Math.abs(num(r[8] ?? r[7]));
      if (s === 0) { cur.val = { date, units, nav, value: eur }; asOf = asOf && asOf > date ? asOf : date; continue; }
      if (s == null) { unknown.add(String(r[1])); continue; }
      cur.ops.push({ date, units: s * units, nav, amount: s * eur });
    }
    if (!funds.length) throw new Error("El archivo no tiene fondos");
    return { funds, asOf, unknown: [...unknown] };
  }

  // Columns by header name in a sheet whose header row starts with "Nombre".
  function table(wb, sheet, vals) {
    const name = wb.names.find((n) => normName(n) === sheet); if (!name) return [];
    const rows = wb.rows(name).map(vals), h = rows.findIndex((r) => normName(r[0]) === "nombre"); if (h < 0) return [];
    const head = rows[h].map(normName);
    return rows.slice(h + 1).filter((r) => r.length > 2 && String(r[0] ?? "").trim()).map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])));
  }
  function parseCartera(wb, vals) {
    const gen = table(wb, "general", vals), bas = table(wb, "basico", vals), ret = table(wb, "rentabilidad", vals);
    const byName = (t) => Object.fromEntries(t.map((r) => [normName(r.nombre), r]));
    const B = byName(bas), R = byName(ret);
    const info = {};
    gen.forEach((g) => {
      const isin = String(g.isin || "").trim(); if (!ISIN.test(isin)) return;
      const b = B[normName(g.nombre)] || {}, r = R[normName(g.nombre)] || {};
      const cls = String(b.activo || "").trim().toUpperCase() || { "renta variable": "RV", "renta fija": "RF", monetario: "MM", mixto: "MX" }[normName(g.activo)] || "";
      const pct = (k) => (r[k] === "" || r[k] == null ? null : num(r[k]));
      info[isin] = { name: String(g.nombre).trim(), cls, category: String(g.categoria || "").trim(), area: String(g["area geografica"] || "").trim(),
        ter: b["comis ter ogc"] === "" ? null : num(b["comis ter ogc"]), nav: b["valor liq"] ? num(b["valor liq"]) : null,
        ret: { ytd: pct("ano"), m1: pct("1 mes"), m3: pct("3 meses"), m6: pct("6 meses"), y1: pct("1 ano"), y3: pct("3 anos anualiz"), y5: pct("5 anos anualiz") } };
    });
    if (!Object.keys(info).length) throw new Error("No encuentro los fondos en «Mi cartera»");
    const stamp = wb.rows(wb.names[0]).flatMap(vals).map((x) => isoOf(x)).find(Boolean);
    return { info, asOf: stamp || null };
  }

  // ---- maths ----
  const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
  // Money-weighted return (XIRR): cash flows [date, amount] with money in negative and the value today positive.
  function xirr(cfs) {
    if (cfs.length < 2) return null;
    const t0 = cfs.reduce((m, [d]) => (d < m ? d : m), cfs[0][0]);
    const f = (r) => cfs.reduce((s, [d, v]) => s + v / Math.pow(1 + r, days(t0, d) / 365.25), 0);
    let lo = -0.99, hi = 10; if (f(lo) * f(hi) > 0) return null;
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  const minusMonths = (iso, k) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() - k); return d.toISOString().slice(0, 10); };
  // Known prices of a fund: each purchase/sale, today's valuation and, with «Mi cartera», the prices implied by its returns.
  function navPoints(f, info) {
    const pts = f.ops.filter((o) => o.nav > 0).map((o) => [o.date, o.nav]);
    if (f.val && f.val.nav > 0) {
      pts.push([f.val.date, f.val.nav]);
      const r = info?.ret;
      if (r) {
        [["m1", 1], ["m3", 3], ["m6", 6], ["y1", 12]].forEach(([k, m]) => { if (r[k] != null) pts.push([minusMonths(f.val.date, m), f.val.nav / (1 + r[k] / 100)]); });
        if (r.ytd != null) pts.push([`${+f.val.date.slice(0, 4) - 1}-12-31`, f.val.nav / (1 + r.ytd / 100)]);
      }
    }
    // One price per day (a purchase's own price wins over one implied by a return).
    const byDay = new Map(); pts.sort((a, b) => a[0].localeCompare(b[0])).forEach(([d, n]) => { if (!byDay.has(d)) byDay.set(d, n); });
    return [...byDay];
  }
  // Price on any date: between two known prices, a straight line in log terms (steady growth); outside, the nearest.
  function navAt(pts, d) {
    if (!pts.length) return null;
    if (d <= pts[0][0]) return pts[0][1];
    if (d >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    for (let i = 1; i < pts.length; i++) {
      const [d1, n1] = pts[i]; if (d > d1) continue;
      const [d0, n0] = pts[i - 1], f = days(d0, d) / Math.max(1, days(d0, d1));
      return Math.exp(Math.log(n0) + f * (Math.log(n1) - Math.log(n0)));
    }
  }
  const lastDay = (ym) => { const [y, m] = ym.split("-").map(Number); return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`; };
  const nextMonth = (ym) => { const [y, m] = ym.split("-").map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`; };

  // Everything the app keeps for one fund: position today, cost, gain, XIRR and month-end values and flows.
  function fundSummary(f, info) {
    const asOf = f.val?.date || f.ops[f.ops.length - 1]?.date;
    const pts = navPoints(f, info), months = [];
    if (f.ops.length) {
      for (let m = f.ops[0].date.slice(0, 7); m <= asOf.slice(0, 7); m = nextMonth(m)) {
        const end = lastDay(m) < asOf ? lastDay(m) : asOf;
        const units = f.ops.filter((o) => o.date <= end).reduce((s, o) => s + o.units, 0);
        const flow = f.ops.filter((o) => o.date.slice(0, 7) === m).reduce((s, o) => s + o.amount, 0);
        const value = end === asOf && f.val ? f.val.value * (units / (f.val.units || units || 1)) : units * navAt(pts, end);
        months.push({ month: m, value: Math.round(value * 100) / 100, flow: Math.round(flow * 100) / 100 });
      }
    }
    const cost = f.ops.reduce((s, o) => s + o.amount, 0), value = f.val ? f.val.value : 0;
    const cfs = f.ops.map((o) => [o.date, -o.amount]); if (value) cfs.push([asOf, value]);
    return { isin: f.isin, name: info?.name || f.name, cls: info?.cls || "", category: info?.category || "", area: info?.area || "", ter: info?.ter ?? null, ret: info?.ret || null,
      currency: f.currency, units: f.val?.units ?? f.ops.reduce((s, o) => s + o.units, 0), nav: f.val?.nav ?? null, value, cost: Math.round(cost * 100) / 100,
      gain: Math.round((value - cost) * 100) / 100, xirr: xirr(cfs), first: f.ops[0]?.date || null, asOf,
      ops: f.ops.map((o) => [o.date, Math.round(o.units * 1e6) / 1e6, o.nav, o.amount]), months };
  }
  // A group of funds (one app account): month-end values and flows added up; XIRR over all their flows.
  function groupSummary(funds) {
    const byM = {};
    funds.forEach((f) => f.months.forEach((x) => { const t = (byM[x.month] ||= { month: x.month, value: 0, flow: 0 }); t.value += x.value; t.flow += x.flow; }));
    const months = Object.values(byM).sort((a, b) => a.month.localeCompare(b.month)).map((x) => ({ ...x, value: Math.round(x.value * 100) / 100, flow: Math.round(x.flow * 100) / 100 }));
    const value = funds.reduce((s, f) => s + f.value, 0), cost = funds.reduce((s, f) => s + f.cost, 0);
    const asOf = funds.reduce((m, f) => (f.asOf > m ? f.asOf : m), "");
    const cfs = funds.flatMap((f) => f.ops.map(([d, , , a]) => [d, -a])); if (value) cfs.push([asOf, value]);
    return { value, cost, gain: value - cost, xirr: xirr(cfs), months, asOf };
  }
  return { read, fundSummary, groupSummary, xirr };
})();
