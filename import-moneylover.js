// Importer for the Money Lover web export (the moneylover.json produced by the console script).
// Accepts the list of monthly responses, or a single response; walks the JSON looking for transactions.
// Transactions keep a stable id ("ml:<Money Lover id>") so importing the same file twice adds nothing.
window.MoneyLover = (() => {
  // Default mapping from Money Lover category name (lowercase) to our category ids.
  // Each entry is a list of [regex on the note, target id]; the first match wins, "" matches anything.
  const RULES = {
    // income
    "salary": [["bonus", "inc:salario/bonus"], ["award", "inc:salario/awards"], ["per diem", "inc:salario/per-diem"], ["reimburs", "inc:salario/reembolsos"], ["", "inc:salario/nomina"]],
    "collect interest": [["dividend", "inc:ingresos-financieros/dividendos"], ["", "inc:ingresos-financieros/intereses"]],
    "other income": [["reimburs|repayment|refund|reembols", "inc:salario/reembolsos"], ["", "inc:otros"]],
    // expenses
    "rentals": [["stamp duty", "exp:vivienda/impuestos"], ["", "exp:vivienda/alquiler"]],
    "tax": [["", "exp:impuestos/impuesto-sobre-la-renta-iras"]],
    "travel": [["flight|vuelo", "exp:viajes/vuelos"], ["hotel|night|noche|airbnb|hostel|resort|stay", "exp:viajes/alojamiento"],
      ["renfe|bahn|train|tren|\\bbus\\b|taxi|grab|metro|ferry|uber|didi", "exp:viajes/transporte"],
      ["museum|museo|park|ticket|oceanarium|tour|zoo|entrada", "exp:viajes/actividades"], ["", "exp:viajes"]],
    "leo necessities": [["", "exp:consumibles/leo-consumibles"]],
    "mateo necessities": [["", "exp:consumibles/mateo-consumibles"]],
    "restaurant": [["", "exp:f-b/restaurantes"]],
    "groceries": [["", "exp:consumibles/supermercado"]],
    "hospital insurance": [["", "exp:salud/seguro-medico"]],
    "transportation": [["grab|taxi|uber|didi|gojek|cab|tada|zig", "exp:transporte/grab-taxi"], ["ez.?link|\\bbus\\b|mrt|metro|easy ?card|octopus|subway|train", "exp:transporte/mrt-bus"],
      ["petrol|gasolin|parking|car\\b", "exp:transporte/coche-gasolina"], ["", "exp:transporte"]],
    "gifts": [["\\bchloe\\b", "exp:regalos/chloe"], ["\\bleo\\b", "exp:regalos/leo"], ["\\bmateo\\b", "exp:regalos/mateo"], ["", "exp:regalos/otros"]],
    "coffee & tea": [["", "exp:f-b/cafe-y-te"]],
    "hawker center": [["", "exp:f-b/hawker-kopitiam"]],
    "electricity bill": [["", "exp:vivienda/utilities"]],
    "other utility bills": [["", "exp:vivienda/utilities"]],
    "water bill": [["", "exp:vivienda/utilities"]],
    "gas bill": [["", "exp:vivienda/utilities"]],
    "fun money": [["switch|ps4|ps5|playstation|xbox|steam|nintendo|game|juego", "exp:ocio/videojuegos"],
      ["spotify|netflix|claude|chatgpt|youtube|icloud|disney|subscription|suscrip|prime", "exp:ocio/suscripciones"],
      ["cine|movie|cinema", "exp:ocio/cine"], ["", "exp:ocio/otros-entretenimiento"]],
    "food office": [["", "exp:f-b/comida-oficina"]],
    "medical check-up": [["", "exp:salud/check-up"]],
    "accesories and furniture": [["", "exp:otros/muebles"]],
    "accessories and furniture": [["", "exp:otros/muebles"]],
    "clothing": [["", "exp:discrecionales/ropa"]],
    "phone bill": [["", "exp:vivienda/movil"]],
    "internet bill": [["", "exp:vivienda/internet"]],
    "go out / drinks": [["", "exp:f-b/bares-y-copas"]],
    "family activities": [["", "exp:ocio/actividades-familia"]],
    "health & fitness": [["", "exp:salud/gimnasio-y-deporte"]],
    "home maintenance": [["", "exp:vivienda/mantenimiento"]],
    "home services": [["", "exp:vivienda/mantenimiento"]],
    "cleaning consumables": [["", "exp:consumibles/otros-consumibles"]],
    "houseware": [["", "exp:consumibles/otros-consumibles"]],
    "haircut": [["", "exp:discrecionales/peluqueria"]],
    "personal items": [["", "exp:discrecionales/cuidado-personal"]],
    "makeup": [["", "exp:discrecionales/cuidado-personal"]],
    "medical leo": [["", "exp:salud/medico-dentista"]],
    "medical mateo": [["", "exp:salud/medico-dentista"]],
    "medical": [["", "exp:salud/medico-dentista"]],
    "pharmacy": [["", "exp:salud/farmacia"]],
    "pregnancy/baby": [["", "exp:salud/embarazo"]],
    "food & beverage": [["", "exp:f-b"]],
    "movie": [["", "exp:ocio/cine"]],
    "entertainment": [["", "exp:ocio/otros-entretenimiento"]],
    "mobile phone": [["", "exp:otros/electronica"]],
    "per diem": [["", "exp:f-b"]],
    "education": [["", "exp:educacion"]],
    "other expense": [["", "exp:otros/otros"]],
  };

  // Find every Money Lover transaction anywhere in the JSON.
  function extract(json) {
    const out = [];
    const walk = (x) => {
      if (Array.isArray(x)) { x.forEach(walk); return; }
      if (!x || typeof x !== "object") return;
      if (x._id && typeof x.amount === "number" && x.category && x.displayDate) { out.push(x); return; }
      Object.values(x).forEach(walk);
    };
    walk(json);
    const seen = new Set();
    return out.filter((t) => !seen.has(t._id) && seen.add(t._id));
  }

  // Summary for the mapping screen.
  function analyse(list) {
    const cats = new Map(), accounts = new Map();
    for (const t of list) {
      const c = t.category, type = c.type === 1 ? "income" : "expense";
      if (!cats.has(c._id)) cats.set(c._id, { id: c._id, name: c.name, type, count: 0, total: 0 });
      const k = cats.get(c._id); k.count++; k.total += Math.abs(t.amount);
      const a = t.account || { _id: "?", name: "?" };
      if (!accounts.has(a._id)) accounts.set(a._id, { id: a._id, name: a.name, currencyId: a.currency_id, count: 0 });
      accounts.get(a._id).count++;
    }
    const dates = list.map((t) => t.displayDate.slice(0, 10)).sort();
    return {
      count: list.length, from: dates[0], to: dates[dates.length - 1],
      categories: [...cats.values()].sort((a, b) => (a.type === b.type ? b.count - a.count : a.type === "income" ? -1 : 1)),
      accounts: [...accounts.values()],
    };
  }

  // The default choice for a Money Lover category: "auto" when there are note rules, else the single target.
  function defaultTarget(name, type) {
    const r = RULES[name.trim().toLowerCase()];
    if (!r) return type === "income" ? "inc:otros" : "exp:otros/otros";
    return r.length > 1 ? "auto" : r[0][1];
  }
  function autoDescription(name) {
    const r = RULES[name.trim().toLowerCase()];
    return r && r.length > 1 ? r : null;
  }

  // Build our transaction records. mapping: { mlCategoryId: targetId | "auto" }, currencies: { accountId: "SGD" }
  function convert(list, mapping, currencies, resolve) {
    return list.map((t) => {
      const c = t.category, type = c.type === 1 ? "income" : "expense";
      let target = mapping[c._id] || defaultTarget(c.name, type);
      if (target === "auto") {
        const note = (t.note || "").toLowerCase();
        const rule = (RULES[c.name.trim().toLowerCase()] || []).find(([re]) => !re || new RegExp(re, "i").test(note));
        target = rule ? rule[1] : type === "income" ? "inc:otros" : "exp:otros";
      }
      const { categoryId, subId } = resolve(target, type);
      const created = Date.parse(t.createdAt) || Date.now();
      return {
        id: "ml:" + t._id, type, date: t.displayDate.slice(0, 10), amount: Math.round(Math.abs(t.amount) * 100) / 100,
        currency: currencies[t.account?._id] || "SGD", categoryId, subId, note: (t.note || "").trim(),
        manualRate: null, source: "moneylover", mlCategory: c.name, createdAt: created, updatedAt: created,
      };
    });
  }

  return { extract, analyse, defaultTarget, autoDescription, convert };
})();
