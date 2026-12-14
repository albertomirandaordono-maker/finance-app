// Importer for the My Wallet+ (Block21) Excel export: My_Wallet_<from>_<to>.xlsx.
// Columns: From account, To account, Type, Date, Category, Subcategory, Description, Amount, Currency, Notes, Amount (CNY).
// The .xlsx is read in the browser (it is a zip of XML files); nothing leaves the phone.
// Ids are "mw:<date>|<amount>|<category>|<description>|<n>" so importing the same file twice adds nothing.
window.MyWallet = (() => {
  // Default mapping from "Category › Subcategory" (lowercase) to our category ids.
  // Each entry is a list of [regex on the description, target id]; the first match wins, "" matches anything.
  const TRAVEL = [["flight|vuelo|airline|iberia|ryanair|vueling", "exp:viajes/vuelos"], ["hotel|night|noche|airbnb|hostel|resort|booking", "exp:viajes/alojamiento"],
    ["train|tren|renfe|bahn|\\bbus\\b|taxi|didi|滴滴|grab|metro|地铁|ferry|uber|airport|cabify|car rental", "exp:viajes/transporte"],
    ["museum|museo|park|ticket|entrance|entrada|tour|zoo|temple", "exp:viajes/actividades"], ["", "exp:viajes"]];
  const RULES = {
    // income
    "income › salary": [["bonus", "inc:salario/bonus"], ["award", "inc:salario/awards"], ["", "inc:salario/nomina"]],
    "housing allowance › housing": [["", "inc:salario/nomina"]],
    "reimbursements › reimbursement": [["", "inc:salario/reembolsos"]],
    "interest and dividend › interest and dividend": [["dividend", "inc:ingresos-financieros/dividendos"], ["", "inc:ingresos-financieros/intereses"]],
    "savings plan › monthly savings plan": [["", "inc:otros"]],
    "工会 › voucher": [["", "inc:otros"]],
    // expenses
    "housing › rent": [["stamp duty", "exp:vivienda/impuestos"], ["", "exp:vivienda/alquiler"]],
    "housing › electricity": [["", "exp:vivienda/utilities"]],
    "household › food": [["hawker|kopitiam|food court", "exp:f-b/hawker-kopitiam"],
      ["office|canteen|食堂", "exp:f-b/comida-oficina"],
      ["coffee|caf[eé]|starbucks|\\btea\\b|bubble|奶茶|咖啡", "exp:f-b/cafe-y-te"],
      ["lunch|dinner|almuerzo|cena|desayuno|breakfast|comida|restaurant|mcdonald|kfc|burger|pizza|sushi|ajisen|curry", "exp:f-b/restaurantes"],
      ["", "exp:consumibles/supermercado"]],
    "household › consumables": [["@exp:consumibles/hijo-1-consumibles", "exp:consumibles/hijo-1-consumibles"], ["pañal|diaper|wipes|toallitas|biber", "exp:consumibles/hijo-1-consumibles"], ["", "exp:consumibles/otros-consumibles"]],
    "household › hygiene": [["", "exp:consumibles/higiene"]],
    "leisure › restaurant": [["", "exp:f-b/restaurantes"]],
    "leisure › pub": [["", "exp:f-b/bares-y-copas"]],
    "leisure › coffee": [["", "exp:f-b/cafe-y-te"]],
    "leisure › cinema": [["", "exp:ocio/cine"]],
    "leisure › books": [["", "exp:ocio/otros-entretenimiento"]],
    "leisure › hobby": [["switch|ps4|ps5|playstation|xbox|steam|nintendo|game|juego", "exp:ocio/videojuegos"],
      ["spotify|netflix|youtube|icloud|disney|subscription|suscrip|prime", "exp:ocio/suscripciones"],
      ["cine|movie|cinema", "exp:ocio/cine"], ["", "exp:ocio/otros-entretenimiento"]],
    "leisure › vacation": TRAVEL,
    "hotels › hotels": [["", "exp:business-trips/hotels"]],
    "per diem › per diem": [["", "exp:business-trips/per-diem"]],
    "other expenses › bus pass": [["", "exp:transporte/mrt-bus"]],
    "other expenses › childcare": [["", "exp:consumibles/hijo-1-consumibles"]],
    "other expenses › clothes and shoes": [["", "exp:discrecionales/ropa"]],
    "other expenses › healthcare": [["farmacia|pharmacy|药", "exp:salud/farmacia"], ["", "exp:salud/medico-dentista"]],
    "other expenses › other insurances": [["", "exp:otros/otros"]],
    "other expenses › other": [["\\btax|impuesto|个税", "exp:impuestos/otros"], ["utilities|electricity|water bill", "exp:vivienda/utilities"],
      ["haircut|peluquer", "exp:discrecionales/peluqueria"], ["", "exp:otros/otros"]],
    "clothes › clothes": [["", "exp:discrecionales/ropa"]],
    "communication › mobile": [["", "exp:vivienda/movil"]],
    "communication › telephony": [["", "exp:otros/electronica"]],
    "education › acca": [["", "exp:educacion/otros-gastos-educacion"]],
    "education › 中文课": [["", "exp:educacion/otros-gastos-educacion"]],
    "furniture › furniture": [["", "exp:otros/muebles"]],
    "gift › gift": [["@exp:regalos/pareja", "exp:regalos/pareja"], ["@exp:regalos/hijo-1", "exp:regalos/hijo-1"], ["@exp:regalos/hijo-2", "exp:regalos/hijo-2"], ["", "exp:regalos/otros"]],
    "transportation › taxi/train/bus": [["train|tren|metro|subway|地铁|\\bbus\\b|bahn|mrt", "exp:transporte/mrt-bus"], ["", "exp:transporte/grab-taxi"]],
    "transportation › car rental": [["", "exp:transporte/coche-gasolina"]],
    "transportation › gasoline": [["", "exp:transporte/coche-gasolina"]],
    "transportation › parking": [["", "exp:transporte/coche-gasolina"]],
    "vehicle › gas": [["", "exp:transporte/coche-gasolina"]],
    "vehicle › parking": [["", "exp:transporte/coche-gasolina"]],
    "vehicle › repair": [["", "exp:transporte/coche-gasolina"]],
    "vehicle › service": [["", "exp:transporte/coche-gasolina"]],
  };
  const keyOf = (r) => `${r.category} › ${r.subcategory || r.category}`;
  const rulesFor = (key) => RULES[key.trim().toLowerCase()];

  const toISO = (v) => XLSXLite.toISO(v);
  async function readXlsx(buf) { return (await (await XLSXLite.open(buf)).rows()).map(({ _r, ...r }) => r); }

  // Rows of the export as plain records. Throws if the file isn't a My Wallet+ export.
  async function extract(buf) {
    const rows = await readXlsx(buf);
    const head = rows.shift() || {};
    const col = {}; Object.entries(head).forEach(([c, name]) => (col[String(name).trim().toLowerCase()] = c));
    if (!col.type || !col.date || !col.category || !col.amount) throw new Error("No parece una exportación de My Wallet+");
    const seen = new Map();
    return rows.map((r) => {
      const type = /income/i.test(r[col.type]) ? "income" : /expense/i.test(r[col.type]) ? "expense" : null;
      const date = r[col.date] ? toISO(r[col.date]) : null, amount = Math.abs(parseFloat(r[col.amount]));
      if (!type || !date || !(amount > 0)) return null;
      const rec = { type, date, amount: Math.round(amount * 100) / 100, currency: (r[col.currency] || "CNY").trim().toUpperCase(),
        category: (r[col.category] || "").trim(), subcategory: (r[col.subcategory] || "").trim(),
        description: (r[col.description] || "").trim(), notes: (r[col.notes] || "").trim() };
      const base = `mw:${rec.date}|${rec.amount}|${rec.category}|${rec.subcategory}|${rec.description}`;
      const k = (seen.get(base) || 0) + 1; seen.set(base, k);
      rec.id = `${base}|${k}`;
      return rec;
    }).filter(Boolean);
  }

  function analyse(list) {
    const cats = new Map(), curs = new Map();
    for (const r of list) {
      const id = keyOf(r);
      if (!cats.has(id)) cats.set(id, { id, name: id, type: r.type, count: 0, total: 0 });
      const k = cats.get(id); k.count++; k.total += r.amount;
      curs.set(r.currency, (curs.get(r.currency) || 0) + 1);
    }
    const dates = list.map((r) => r.date).sort();
    return { count: list.length, from: dates[0], to: dates[dates.length - 1], currencies: [...curs.keys()],
      categories: [...cats.values()].sort((a, b) => (a.type === b.type ? b.count - a.count : a.type === "income" ? -1 : 1)) };
  }

  function defaultTarget(key, type) {
    const r = rulesFor(key);
    if (!r) return type === "income" ? "inc:otros" : "exp:otros/otros";
    return r.length > 1 ? "auto" : r[0][1];
  }
  const autoDescription = (key) => { const r = rulesFor(key); return r && r.length > 1 ? r : null; };

  function convert(list, mapping, resolve) {
    const now = Date.now();
    return list.map((r) => {
      const key = keyOf(r);
      let target = mapping[key] || defaultTarget(key, r.type);
      if (target === "auto") {
        const rule = (rulesFor(key) || []).find(([re]) => !re || new RegExp(window.ruleRe ? ruleRe(re) : re, "i").test(r.description));
        target = rule ? rule[1] : r.type === "income" ? "inc:otros" : "exp:otros";
      }
      const { categoryId, subId } = resolve(target, r.type);
      const note = [r.description, r.notes].filter(Boolean).join(" · ");
      return { id: r.id, type: r.type, date: r.date, amount: r.amount, currency: r.currency, categoryId, subId, note,
        manualRate: null, source: "mywallet", mlCategory: key, createdAt: now, updatedAt: now };
    });
  }

  return { extract, analyse, defaultTarget, autoDescription, convert };
})();
