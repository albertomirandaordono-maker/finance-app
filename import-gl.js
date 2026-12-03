// Importer for the monthly net-worth spreadsheet (sheet "GL - AMO"): one block of rows per month-end.
//   Row 1: currency of each cash section (CNY, EUR, SGD, USD).   Row 2: column labels.
//   Each month: a row with the date (Excel serial) and every account's value at month-end, then four rows:
//     "Exp", "Transfer", "Income", "Investment". They describe what happens during the NEXT month
//     (the block under 31 Jul holds what moved between 31 Jul and 31 Aug):
//       cash columns:        expenses, transfers between own accounts, income;
//       investment columns:  Transfer = % return, Income = market gain or loss, Investment = money in (−: out).
//   Property: an asset still held at the end is a home (revalued with the Spanish CPI); one that ends at 0 is a house
//   that was sold with deferred payment (its "Investment" row holds what the buyer paid); "Debt" is what was owed on a home.
// Everything is read on the phone; nothing is sent anywhere.
window.GLImport = (() => {
  const SHEET = /^gl\s*-?\s*amo$/i;
  const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
  const r2 = (n) => Math.round(n * 100) / 100;
  const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");

  // Cash columns: label → [name, institution]. Labels that appear in several currencies get the currency added.
  const CASH = {
    cmb: ["CMB", "China Merchants Bank"], ccb: ["CCB", "China Construction Bank"], icbc: ["ICBC", "ICBC"],
    ali: ["Alipay", "Alipay"], wech: ["WeChat Pay", "WeChat"], jd: ["JD", "JD"], oth: ["Otros", ""], cash: ["Efectivo", ""],
    santander: ["Santander", "Santander"], sabadell: ["Sabadell", "Sabadell"], renta4: ["Renta4 cash", "Renta4"],
    hsbc: ["HSBC", "HSBC"], trust: ["Trust Bank", "Trust Bank"], dbs: ["DBS", "DBS"], "moomoo cash": ["Moomoo cash", "Moomoo"],
    endowus: ["Endowus cash", "Endowus"], "ibkr cash": ["IBKR cash", "Interactive Brokers"],
  };
  const WITH_CURRENCY = new Set(["cmb", "cash", "oth", "ibkr cash"]);
  // Investment columns: label → account. `fromEUR`: the sheet holds it in EUR but the account is in SGD.
  const INV = {
    "sjp eur": { name: "Portfolio Adventurous", institution: "St James's Place", currency: "SGD", fromEUR: true },
    "renta4 fondos eur": { name: "Renta4 fondos", institution: "Renta4", currency: "EUR" },
    "renta4 monetario eur": { name: "Renta4 monetario", institution: "Renta4", currency: "EUR" },
    "renta4 r4fondo eur": { name: "Renta4 R4 Fondo", institution: "Renta4", currency: "EUR" },
    "renta4 bonos eur": { name: "Renta4 bonos", institution: "Renta4", currency: "EUR" },
    "endowus monetary": { name: "Endowus monetario", institution: "Endowus", currency: "SGD" },
    "endowus uob": { name: "Endowus UOB", institution: "Endowus", currency: "SGD" },
    "endowus distribution": { name: "Endowus renta fija", institution: "Endowus", currency: "SGD" },
    "endowus srs": { name: "Endowus SRS", institution: "Endowus", currency: "SGD", tag: "Jubilación" },
    "endowus leo": { name: "Endowus Leo", institution: "Endowus", currency: "SGD", tag: "Leo" },
    "endowus mateo": { name: "Endowus Mateo", institution: "Endowus", currency: "SGD", tag: "Mateo" },
    "endowus retirement": { name: "Endowus jubilación", institution: "Endowus", currency: "SGD", tag: "Jubilación" },
    "moomoo others": { name: "Moomoo acciones", institution: "Moomoo", currency: "SGD", also: ["moomoo"] },
    "moomoo cash mgmt": { name: "Moomoo monetario", institution: "Moomoo", currency: "SGD" },
    "moomoo reit": { name: "Moomoo REITs", institution: "Moomoo", currency: "SGD" },
    "moomoo crypto": { name: "Moomoo cripto", institution: "Moomoo", currency: "SGD" },
    "ibkr sgd": { name: "IBKR SGD", institution: "Interactive Brokers", currency: "SGD" },
    "ibkr usd": { name: "IBKR", institution: "Interactive Brokers", currency: "USD" },
  };
  const PLACE = { vdeaca: "Vega de Acá" };

  function parse(rows) {
    const byNum = new Map(rows.map((r) => [r._r, r]));
    // The labels row: the one with several "TOTAL" cells; the currency row is just above it.
    const head = rows.find((r) => Object.values(r).filter((v) => /^total$/i.test(String(v).trim())).length >= 2);
    if (!head) throw new Error("No encuentro la fila de cabeceras (CMB, CCB… TOTAL)");
    const curRow = byNum.get(head._r - 1) || {};
    const cols = Object.keys(head).filter((c) => c !== "_r" && c !== "A")
      .sort((a, b) => a.length - b.length || a.localeCompare(b));
    const label = (c) => String(head[c]).trim();
    const colBy = (re) => cols.find((c) => re.test(label(c)));
    const fxEur = colBy(/^fx cnyeur$/i), fxSgd = colBy(/^fx cnysgd$/i), totCol = colBy(/^total assets/i);

    // Month blocks.
    const blocks = [];
    for (const r of rows) {
      if (!(num(r.A) > 30000) || r._r <= head._r) continue;
      const iso = XLSXLite.toISO(r.A); if (!iso) continue;
      const b = { month: iso.slice(0, 7), val: r, exp: {}, tr: {}, inc: {}, inv: {} };
      for (let k = 1; k <= 5; k++) {
        const x = byNum.get(r._r + k); if (!x) continue;
        const t = norm(x.A);
        if (t === "exp") b.exp = x; else if (t === "transfer") b.tr = x; else if (t === "income") b.inc = x; else if (t === "investment") b.inv = x;
      }
      // SGD per EUR in the sheet's own rates (only used to turn the EUR-held SJP column back into SGD).
      b.sgdPerEur = fxEur && fxSgd && num(r[fxSgd]) ? num(r[fxEur]) / num(r[fxSgd]) : null;
      blocks.push(b);
    }
    blocks.sort((a, b) => a.month.localeCompare(b.month));
    if (blocks.length < 2) throw new Error("No encuentro los bloques mensuales");

    // Columns → account definitions.
    const defs = [];
    let section = null, cashZone = true;
    for (const c of cols) {
      const l = label(c), k = norm(l);
      if (curRow[c] && /^[A-Z]{3}$/.test(String(curRow[c]).trim()) && cashZone) section = String(curRow[c]).trim();
      if (/^change/i.test(l)) break; // summary columns from here on
      if (/^liquido$/i.test(l)) { cashZone = false; continue; }
      if (/^total$|^fx |^%$/i.test(l) || /\bnet$/i.test(l)) continue;
      if (cashZone) {
        const [name, institution] = CASH[k] || [l, ""];
        defs.push({ col: c, label: l, kind: "cash", currency: section, institution,
          name: WITH_CURRENCY.has(k) || !CASH[k] ? `${name} ${section}` : name, tag: "" });
      } else if (/\basset\b/i.test(l) || /\bdebt\b/i.test(l)) {
        const base = l.replace(/\b(asset|debt|eur)\b/gi, "").trim(), place = PLACE[norm(base)] || base;
        defs.push({ col: c, label: l, kind: "property", currency: "EUR", institution: "", place, role: /\bdebt\b/i.test(l) ? "debt" : "asset", name: place, tag: "" });
      } else {
        const d = INV[k];
        const cur = (l.match(/\b(EUR|USD|SGD|CNY)$/) || [])[1] || "SGD";
        defs.push({ col: c, label: l, kind: "invest", tag: "", institution: "", ...(d || { name: l.replace(/\s+(EUR|USD|SGD|CNY)$/, ""), currency: cur }) });
      }
    }

    const last = blocks.length - 1;
    const accounts = [];
    for (const d of defs) {
      const conv = (v, b) => (d.fromEUR ? (b.sgdPerEur ? v * b.sgdPerEur : null) : v);
      const vals = blocks.map((b) => num(b.val[d.col]));
      const nz = vals.map((v, i) => (Math.abs(v) > 0.005 ? i : -1)).filter((i) => i >= 0);
      if (!nz.length) continue;
      const i0 = nz[0], i1 = nz[nz.length - 1], closed = i1 < last;
      if (d.role === "asset") d.role = closed ? "receivable" : "home";
      // A house that was later sold with deferred payment: first the house, then what the buyer still owes.
      if (d.role === "receivable") { d.name = `Casa de ${d.place}`; d.institution = "Vendida · cobro aplazado"; }
      if (d.role === "debt") d.name = `${d.place} · deuda`;
      const balances = [];
      for (let i = i0; i <= Math.min(last, closed ? i1 + 1 : last); i++) {
        const b = blocks[i], prev = i > i0 ? blocks[i - 1] : null;
        const value = conv(vals[i], b); if (value == null) continue;
        const rec = { month: b.month, value: r2(value), flow: 0 };
        if (i === i0 && i > 0) {
          // An account that appears after the first month: its money came from somewhere. Cash: all of it was put in.
          // Investments: what the sheet says was put in (an account with no recorded contribution starts as "new").
          const before = blocks[i - 1];
          // Property: bought with your money (its value is what came out of your accounts).
          rec.flow = d.kind === "cash" || d.role === "receivable" ? rec.value : d.role === "debt" ? 0 : r2(conv(num(before.inv[d.col]), before) || 0);
        } else if (prev) {
          if (d.kind === "cash") { rec.exp = r2(num(prev.exp[d.col])); rec.inc = r2(num(prev.inc[d.col])); rec.tr = r2(num(prev.tr[d.col])); }
          else if (d.role === "debt") rec.flow = r2(value - conv(vals[i - 1], prev));
          else rec.flow = r2(conv(num(prev.inv[d.col]), prev) || 0);
        }
        balances.push(rec);
      }
      const a = { key: d.label + "|" + d.col, name: d.name, institution: d.institution, currency: d.currency, kind: d.kind, tag: d.tag || "",
        role: d.role || null, also: d.also || [], archived: closed, balances, fromEUR: !!d.fromEUR };
      // The home is revalued with the Spanish CPI from its first value, instead of the sheet's own estimate.
      if (d.role === "home") { a.index = { series: "ipc-es", month: balances[0].month, value: balances[0].value }; a.sheetLast = balances[balances.length - 1]; a.balances = []; a.also = ["vivienda almería", "vivienda almeria"]; }
      accounts.push(a);
    }
    const lb = blocks[last];
    return { from: blocks[0].month, to: lb.month, months: blocks.length, accounts,
      sheetTotal: totCol ? { month: lb.month, eur: num(lb.val[totCol]) } : null };
  }

  async function read(buf) {
    const wb = await XLSXLite.open(buf);
    const name = wb.names.find((n) => SHEET.test(n.trim()));
    if (!name) throw new Error(`No encuentro la hoja «GL - AMO» (hojas: ${wb.names.join(", ")})`);
    return parse(await wb.rows(name));
  }

  return { read, parse };
})();
