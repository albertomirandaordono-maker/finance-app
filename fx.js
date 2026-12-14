// Exchange rates: ECB daily reference rates via the free Frankfurter API (no key, CORS enabled).
// Rates are stored as "units of currency per 1 EUR" for each ECB business day, in the "fx" store,
// so any pair (SGD→EUR, EUR→SGD, USD→SGD…) can be computed and the base currency can change freely.
// Only dates and currency codes are sent to the API — never amounts or anything else.
window.FX = (() => {
  const APIS = [
    (path) => `https://api.frankfurter.dev/v1/${path}`,
    (path) => `https://api.frankfurter.app/${path}`, // older address, same data
  ];
  let table = new Map(); // currency -> [[date, perEUR], ...] sorted by date
  let coverage = null;   // { key: "fxCoverage", from, to, symbols: [], updatedAt }

  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (s, k) => { const [y, m, d] = s.split("-").map(Number); return iso(new Date(y, m - 1, d + k)); };
  const today = () => iso(new Date());

  async function load() {
    table = new Map();
    for (const r of await DB.all("fx")) {
      if (!table.has(r.currency)) table.set(r.currency, []);
      table.get(r.currency).push([r.date, r.perEUR]);
    }
    table.forEach((arr) => arr.sort((a, b) => a[0].localeCompare(b[0])));
    coverage = (await DB.get("meta", "fxCoverage")) || null;
  }

  // Latest published rate on or before `date` (weekends and holidays use the previous business day).
  // Dates after the newest rate (e.g. today before 16:00 CET, or planned future spending) use the newest.
  function lookup(cur, date) {
    if (cur === "EUR") return { perEUR: 1, date };
    const arr = table.get(cur);
    if (!arr || !arr.length) return null;
    let lo = 0, hi = arr.length - 1, found = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (arr[mid][0] <= date) { found = mid; lo = mid + 1; } else hi = mid - 1; }
    if (found < 0) return arr[0][0] <= addDays(date, 7) ? { perEUR: arr[0][1], date: arr[0][0] } : null;
    return { perEUR: arr[found][1], date: arr[found][0] };
  }

  // How many `to` you get for 1 `from` on `date`, plus the ECB date the rate comes from.
  function rate(from, to, date) {
    if (from === to) return { rate: 1, date };
    const a = lookup(from, date), b = lookup(to, date);
    if (!a || !b) return null;
    return { rate: b.perEUR / a.perEUR, date: a.date > b.date ? a.date : b.date };
  }

  async function get(path) {
    let lastErr;
    for (const api of APIS) {
      try {
        const r = await fetch(api(path), { cache: "no-store" });
        if (r.ok) return await r.json();
        lastErr = new Error(`HTTP ${r.status}`);
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error("Sin conexión");
  }

  async function fetchRange(from, to, symbols) {
    if (!symbols.length) return;
    const data = await get(`${from}..${to}?symbols=${symbols.join(",")}`);
    const rows = [];
    for (const [date, rates] of Object.entries(data.rates || {}))
      for (const [currency, perEUR] of Object.entries(rates)) rows.push({ id: `${date}|${currency}`, date, currency, perEUR });
    await DB.putMany("fx", rows);
  }

  // Make sure we hold rates for `symbols` from `from` until today. Fetches only what is missing.
  // Returns true if something new was downloaded.
  let running = null;
  async function sync(from, symbols, force = false) {
    if (running) await running.catch(() => {});
    symbols = [...new Set(symbols)].filter((c) => c !== "EUR").sort();
    const start = addDays(from < today() ? from : today(), -7); // a week of margin for weekends/holidays
    const end = today();
    const job = (async () => {
      const known = coverage && symbols.every((c) => coverage.symbols.includes(c));
      const ranges = [];
      if (!known) ranges.push([start, end]);
      else {
        if (start < coverage.from) ranges.push([start, coverage.from]);
        if (force || coverage.to < end || coverage.updatedAt?.slice(0, 10) !== end) ranges.push([force ? addDays(coverage.to, -7) : coverage.to, end]);
      }
      if (!ranges.length) return false;
      const syms = known ? coverage.symbols : [...new Set([...(coverage?.symbols || []), ...symbols])].sort();
      // A new currency needs its full history, not just the missing edges.
      if (!known && coverage && coverage.from < start) ranges[0][0] = coverage.from;
      for (const [a, b] of ranges) await fetchRange(a, b, syms);
      const from2 = coverage && coverage.from < start ? coverage.from : start;
      coverage = { key: "fxCoverage", from: from2, to: end, symbols: syms, updatedAt: new Date().toISOString() };
      await DB.put("meta", coverage);
      await load();
      return true;
    })();
    running = job;
    try { return await job; } finally { if (running === job) running = null; }
  }

  return { load, rate, sync, get coverage() { return coverage; }, today };
})();
