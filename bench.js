// Day-by-day value of investment accounts and comparison with market benchmarks.
// Fund prices are only known on some days (each purchase, today's valuation, and the fund's 1/3/6/12-month returns).
// Between two known prices the curve follows a public index that behaves like the fund (an ETF of the same market,
// from prices.json) and is corrected so it lands exactly on the next known price. Index funds track their index
// almost perfectly, so the daily curve is very close to the real one; for active funds it is a good approximation.
window.Bench = (() => {
  const DAY = 864e5;
  const dnum = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / DAY);
  const diso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ");

  // prices.json → { key: { name, days: [day numbers], p: [prices] } }
  function prep(prices) {
    const S = {};
    for (const [k, s] of Object.entries(prices?.series || {})) { const b = dnum(s.d0); S[k] = { key: k, name: s.name, cur: s.cur || "EUR", days: s.t.map((t) => b + t), p: s.p }; }
    return S;
  }
  // Last price on or before a day (null before the series starts).
  function at(s, day) {
    const d = s.days; if (!d.length || day < d[0]) return null;
    let lo = 0, hi = d.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d[m] <= day) lo = m; else hi = m - 1; }
    return s.p[lo];
  }

  // Which public index a fund looks like, from its asset class and Morningstar category (no fund names in the code).
  function proxyOf(f) {
    const t = norm([f.category, f.area, f.name].join(" ")), c = f.cls;
    if (c === "MM" || /monetari/.test(t)) return { estr: 1 };
    if (c === "MX" || /mixto/.test(t)) return { acwi: 0.5, agg: 0.5 };
    if (c === "RF" || /renta fija|bond|bono/.test(t)) return /emergent|emerging|frontier/.test(t) ? { embond: 1 } : /corto plazo|short/.test(t) ? { eur13: 1 } : { agg: 1 };
    if (/oro|metales preciosos|gold/.test(t)) return { gold: 1 };
    if (/india/.test(t)) return { india: 1 };
    if (/pacifico|pacific|ex jap/.test(t)) return { pacxj: 1 }; // before Japan: "Pacific ex-Japan"
    if (/japon|japan/.test(t)) return { japan: 1 };
    if (/pequena|small|targeted value/.test(t)) return { wsmall: 1 };
    if (/usa|norteamerica|s p 500|us 500/.test(t)) return { sp500: 1 };
    if (/europa|europe/.test(t)) return { europe: 1 };
    if (/emergent|emerging/.test(t)) return { em: 1 };
    if (/world|global/.test(t)) return { world: 1 };
    return { acwi: 1 };
  }
  // The market a fund's money would sit in for the account's benchmark: equity → world equity (ACWI),
  // short-term euro bonds → euro government 1-3 years, other bonds → global bonds, money market → €STR, mixed → half and half.
  // In an SGD account, money market → SGD money market, and bond funds in SGD that are not hedged → Singapore bonds.
  function benchOf(f, cur) {
    const t = norm([f.category, f.area].join(" ")), c = f.cls, n = norm(f.fund || f.name || "");
    if (c === "MM" || /monetari/.test(t)) return cur === "SGD" ? { sgdmm: 1 } : { estr: 1 };
    if (c === "MX") return { acwi: 0.5, agg: 0.5 };
    if (c === "RF") return cur === "SGD" && /\bsgd\b/.test(n) && !/hedged/.test(n) ? { sgdbond: 1 } : /corto plazo/.test(t) ? { eur13: 1 } : { agg: 1 };
    return { acwi: 1 };
  }
  // Most index ETFs are in euros, a few in SGD. Unhedged equity in another currency moves with the exchange rate too
  // (EUR/SGD); the euro bond and money-market ETFs are taken as hedged to the account's currency, and so are funds
  // that say "hedged". Accounts in other currencies: no conversion.
  const HEDGED = new Set(["agg", "eur13", "estr", "embond"]);
  function fxRatio(S, k, d0, d1, cur, hedged) {
    const sc = S[k]?.cur || "EUR";
    if (!cur || hedged || HEDGED.has(k) || sc === cur) return 1;
    const s = S.eursgd; if (!s) return 1; const a = at(s, d0), b = at(s, d1); if (!a || !b) return 1;
    return sc === "EUR" && cur === "SGD" ? b / a : sc === "SGD" && cur === "EUR" ? a / b : 1;
  }
  // Buy-and-hold value of a blend between two days (ratio), or null if a price is missing.
  function blendRatio(S, w, d0, d1, cur, hedged) {
    let r = 0;
    for (const [k, x] of Object.entries(w)) { const s = S[k]; if (!s) return null; const a = at(s, d0), b = at(s, d1); if (a == null || b == null) return null; r += x * (b / a) * fxRatio(S, k, d0, d1, cur, hedged); }
    return r;
  }

  // Known prices of a fund (summary from R4Import): purchases, valuation and the ones implied by its returns.
  function anchors(f) {
    const pts = f.ops.filter((o) => o[2] > 0).map((o) => [dnum(o[0]), o[2]]);
    if (f.nav > 0 && f.asOf) {
      const end = dnum(f.asOf); pts.push([end, f.nav]);
      const back = (m) => { const d = new Date(f.asOf + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - m); return Math.round(d.getTime() / DAY); };
      const r = f.ret;
      if (r) {
        [["m1", 1], ["m3", 3], ["m6", 6], ["y1", 12]].forEach(([k, m]) => { if (r[k] != null) pts.push([back(m), f.nav / (1 + r[k] / 100)]); });
        if (r.ytd != null) pts.push([dnum(`${+f.asOf.slice(0, 4) - 1}-12-31`), f.nav / (1 + r.ytd / 100)]);
      }
    }
    const m = new Map(); pts.sort((a, b) => a[0] - b[0]).forEach(([d, n]) => { if (!m.has(d)) m.set(d, n); });
    return [...m];
  }
  // Price function of a fund: day number → estimated price.
  function navFn(f, S) {
    const A = anchors(f), w = proxyOf(f);
    return (d) => {
      if (!A.length) return null;
      if (d <= A[0][0]) return A[0][1];
      const last = A[A.length - 1];
      if (d >= last[0]) { const r = blendRatio(S, w, last[0], d); return last[1] * (r ?? 1); }
      let i = 1; while (A[i][0] < d) i++;
      const [a, na] = A[i - 1], [b, nb] = A[i], f0 = (d - a) / (b - a);
      const rd = blendRatio(S, w, a, d), rb = blendRatio(S, w, a, b);
      if (rd == null || rb == null) return Math.exp(Math.log(na) + f0 * (Math.log(nb) - Math.log(na))); // no index data: steady growth
      return na * rd * Math.pow(nb / na / rb, f0);
    };
  }

  // Day-by-day series of a group of funds from the first purchase to the valuation date.
  // days: trading days of the world index plus any day with money in or out.
  function curve(funds, S) {
    const fl = funds.filter((f) => f.ops.length); if (!fl.length) return null;
    const start = Math.min(...fl.map((f) => dnum(f.ops[0][0]))), end = Math.max(...fl.map((f) => dnum(f.asOf)));
    const grid = new Set((S.acwi?.days || []).filter((d) => d >= start && d <= end));
    fl.forEach((f) => f.ops.forEach((o) => grid.add(dnum(o[0])))); grid.add(start); grid.add(end);
    const days = [...grid].sort((a, b) => a - b);
    const navs = fl.map((f) => navFn(f, S)), ptr = fl.map(() => 0), units = fl.map(() => 0);
    const value = [], flow = [], invested = []; let inv = 0;
    days.forEach((d) => {
      let v = 0, fw = 0;
      fl.forEach((f, j) => {
        while (ptr[j] < f.ops.length && dnum(f.ops[ptr[j]][0]) <= d) { units[j] += f.ops[ptr[j]][1]; fw += f.ops[ptr[j]][3]; ptr[j]++; }
        if (units[j] > 1e-9) v += d >= dnum(f.asOf) && f.nav ? units[j] * f.nav : units[j] * navs[j](d);
      });
      inv += fw; value.push(v); flow.push(fw); invested.push(inv);
    });
    // Time-weighted return index: what 1 € invested at the start would be worth (money in/out does not count).
    const twr = []; let idx = 1;
    days.forEach((d, i) => { if (i && value[i - 1] > 0) idx *= (value[i] - flow[i]) / value[i - 1]; twr.push(idx); });
    return { days: days.map(diso), dn: days, value, flow, invested, twr };
  }

  // Benchmark of a group: blend of markets weighted by today's value of each fund, rebalanced daily.
  function weights(funds, cur) {
    const w = {}, tot = funds.reduce((s, f) => s + (f.value || 0), 0);
    const share = (f) => (tot > 0 ? (f.value || 0) / tot : 1 / funds.length); // nothing left today: all count the same
    funds.forEach((f) => Object.entries(benchOf(f, cur)).forEach(([k, x]) => (w[k] = (w[k] || 0) + x * share(f))));
    return w;
  }
  // Benchmark index on the curve's days, and what the same money put in on the same days would be worth in it.
  function compare(c, w, S, cur) {
    const keys = Object.keys(w).filter((k) => S[k]); if (!c || !keys.length) return null;
    const idx = []; let I = 1;
    c.dn.forEach((d, i) => {
      if (i) { let r = 0; keys.forEach((k) => { const a = at(S[k], c.dn[i - 1]), b = at(S[k], d); r += w[k] * (a && b ? b / a : 1) * fxRatio(S, k, c.dn[i - 1], d, cur); }); I *= r / keys.reduce((s, k) => s + w[k], 0); }
      idx.push(I);
    });
    let u = 0; const same = c.dn.map((_, i) => { u += c.flow[i] / idx[i]; return u * idx[i]; });
    return { idx, same };
  }
  // Return between two positions of an index series, annualised when longer than a year.
  function period(series, dn, i0, i1) {
    if (i0 < 0 || i1 <= i0 || !(series[i0] > 0)) return null;
    const r = series[i1] / series[i0], yrs = (dn[i1] - dn[i0]) / 365.25;
    return { total: r - 1, annual: yrs > 1 ? Math.pow(r, 1 / yrs) - 1 : null, yrs };
  }
  // Month-end values of one fund with the daily price function (better than a straight line between purchases).
  function monthEnds(f, S) {
    const nav = navFn(f, S), end = f.asOf;
    return f.months.map((x) => {
      const [y, m] = x.month.split("-").map(Number), last = `${x.month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
      const day = last < end ? last : end;
      const units = f.ops.filter((o) => o[0] <= day).reduce((s, o) => s + o[1], 0);
      const v = day === end && f.nav ? units * f.nav : units * nav(dnum(day));
      return { ...x, value: Math.round(v * 100) / 100 };
    });
  }
  // Day-by-day value of goals known only at month ends (Endowus): value at each month end and money in/out that month.
  // The money of a month is put in on its first trading day (Endowus invests at the start of the month); between two
  // month ends the value follows the goal's index and is corrected so it lands exactly on the statement's value.
  // goals: [{ months: [{ month, value, flow }], w: index blend, hedged }], asOf: last statement day.
  function monthsCurve(goals, S, cur, asOf) {
    const gl = goals.filter((g) => g.months.length); if (!gl.length) return null;
    const endOf = (m) => { const [y, mo] = m.split("-").map(Number); return dnum(`${m}-${String(new Date(y, mo, 0).getDate()).padStart(2, "0")}`); };
    const first = Math.min(...gl.map((g) => dnum(g.months[0].month + "-01"))), end = dnum(asOf);
    const td = (S.acwi?.days || []).filter((d) => d >= first && d <= end);
    const firstTd = (m) => { const d0 = dnum(m + "-01"); return td.find((d) => d >= d0 && d <= endOf(m)) ?? d0; };
    const grid = new Set(td); grid.add(end);
    gl.forEach((g) => g.months.forEach((x) => { grid.add(Math.min(endOf(x.month), end)); grid.add(firstTd(x.month)); }));
    const days = [...grid].sort((a, b) => a - b), N = days.length, pos = new Map(days.map((d, i) => [d, i]));
    const value = new Array(N).fill(0), flow = new Array(N).fill(0);
    gl.forEach((g) => {
      const R = (a, b) => blendRatio(S, g.w, a, b, cur, g.hedged) ?? 1;
      let prevDay = null, prevVal = 0;
      g.months.forEach((x) => {
        const b = Math.min(endOf(x.month), end), fd = firstTd(x.month), a = prevDay ?? fd;
        const ia = pos.get(a), ib = pos.get(b), fi = pos.get(fd);
        flow[fi] += x.flow;
        // Without correction: last month's value moving with the index, plus this month's money from its day.
        const base = (d) => (d < fd ? prevVal * R(a, d) : (prevVal * R(a, fd) + x.flow) * R(fd, d));
        const bb = base(b), c = bb > 1 && x.value > 0 ? x.value / bb : null;
        for (let i = prevDay == null ? ia : ia + 1; i <= ib; i++) {
          const d = days[i], f = (d - a) / Math.max(1, b - a);
          value[i] += i === ib ? x.value : Math.max(0, c ? base(d) * Math.pow(c, f) : base(d));
        }
        prevDay = b; prevVal = x.value;
      });
    });
    let inv = 0; const invested = flow.map((f) => (inv += f));
    const twr = []; let idx = 1;
    days.forEach((d, i) => { if (i && value[i - 1] > 0) idx *= (value[i] - flow[i]) / value[i - 1]; twr.push(idx); });
    return { days: days.map(diso), dn: days, value, flow, invested, twr };
  }
  const NAMES = { acwi: "MSCI ACWI (bolsa mundial)", world: "MSCI World (países desarrollados)", sp500: "S&P 500", europe: "MSCI Europe", em: "MSCI Emergentes",
    agg: "bonos globales", eur13: "bonos euro 1-3 años", estr: "€STR (monetario euro)", sgdbond: "bonos de Singapur", sgdmm: "monetario SGD", sti: "bolsa de Singapur (STI)" };
  // Benchmarks the user can choose for an account ("auto" = from the account's funds).
  const PRESETS = [
    ["auto", "Automático (según tus fondos)", null],
    ["acwi", "Bolsa mundial (MSCI ACWI)", { acwi: 1 }],
    ["world", "Países desarrollados (MSCI World)", { world: 1 }],
    ["sp500", "EE. UU. (S&P 500)", { sp500: 1 }],
    ["europe", "Europa (MSCI Europe)", { europe: 1 }],
    ["em", "Emergentes (MSCI EM)", { em: 1 }],
    ["sti", "Singapur (STI)", { sti: 1 }],
    ["8020", "80 % bolsa mundial · 20 % bonos", { acwi: 0.8, agg: 0.2 }],
    ["6040", "60 % bolsa mundial · 40 % bonos", { acwi: 0.6, agg: 0.4 }],
    ["4060", "40 % bolsa mundial · 60 % bonos", { acwi: 0.4, agg: 0.6 }],
    ["agg", "Bonos globales", { agg: 1 }],
    ["sgdbond", "Bonos de Singapur (SGD)", { sgdbond: 1 }],
    ["sgdmm", "Monetario SGD", { sgdmm: 1 }],
    ["eur13", "Bonos euro 1-3 años", { eur13: 1 }],
    ["estr", "Monetario euro (€STR)", { estr: 1 }],
  ];
  return { prep, at, proxyOf, benchOf, navFn, curve, monthsCurve, weights, compare, period, monthEnds, dnum, diso, NAMES, PRESETS };
})();
