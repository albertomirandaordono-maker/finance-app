{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const APP_VERSION = "2.0.0-paso2b.12";

/* ---------- currencies (the ones the ECB publishes daily rates for) ---------- */
const CURRENCIES = {
  SGD: "Dólar de Singapur", EUR: "Euro", USD: "Dólar estadounidense", GBP: "Libra esterlina", CNY: "Yuan chino",
  HKD: "Dólar de Hong Kong", JPY: "Yen japonés", KRW: "Won surcoreano", MYR: "Ringgit malayo", THB: "Baht tailandés",
  IDR: "Rupia indonesia", PHP: "Peso filipino", INR: "Rupia india", AUD: "Dólar australiano", NZD: "Dólar neozelandés",
  CAD: "Dólar canadiense", CHF: "Franco suizo", SEK: "Corona sueca", NOK: "Corona noruega", DKK: "Corona danesa",
  PLN: "Esloti polaco", CZK: "Corona checa", HUF: "Forinto húngaro", RON: "Leu rumano", ISK: "Corona islandesa",
  TRY: "Lira turca", ILS: "Séquel israelí", ZAR: "Rand sudafricano", BRL: "Real brasileño", MXN: "Peso mexicano",
};

/* ---------- small UI helpers ---------- */
// Short message at the bottom. Optional action, e.g. { label: "Deshacer", fn }.
function toast(msg, action) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
  if (action) $("button", t).onclick = () => { t.hidden = true; action.fn(); };
  t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), action ? 5000 : 2400);
}
// Animation after creating a movement: an expense shakes and its coins fall away; an income pops with confetti.
// Drawn on top of everything and ignores taps; with "reduce motion" it is just a short fade.
function saveAnimation(type, text) {
  const inc = type === "income" || type === "salary", home = type === "housing", reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const box = document.createElement("div");
  box.className = `saveanim ${inc ? "inc" : home ? "home" : "exp"}`; box.setAttribute("aria-hidden", "true");
  box.innerHTML = `<div class="sa-amt"><span class="sa-ico">${inc ? "🎉" : home ? "🏠" : "💸"}</span>${esc(text)}${home ? `<small>Gasto necesario</small>` : ""}</div>`;
  document.body.append(box);
  const amt = box.firstChild;
  const done = (a) => a.finished.catch(() => {});
  const all = [];
  if (reduce) {
    all.push(amt.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1200, fill: "forwards" }));
  } else if (home) {
    // Calm: rises a little, a small "nod", fades away.
    all.push(amt.animate([{ transform: "translateY(14px)", opacity: 0 }, { transform: "none", opacity: 1, offset: 0.18 },
      { transform: "translateY(4px)", offset: 0.3 }, { transform: "none", offset: 0.4 }, { transform: "none", opacity: 1, offset: 0.78 },
      { transform: "translateY(-10px)", opacity: 0 }], { duration: 1500, easing: "ease-out", fill: "forwards" }));
  } else if (inc) {
    all.push(amt.animate([{ transform: "scale(.3)", opacity: 0 }, { transform: "scale(1.18)", opacity: 1, offset: 0.18 }, { transform: "scale(1)", offset: 0.3 },
      { transform: "scale(1)", opacity: 1, offset: 0.8 }, { transform: "translateY(-30px) scale(.95)", opacity: 0 }], { duration: 1700, easing: "ease-out", fill: "forwards" }));
    const colors = ["#0f8a5f", "#2fbf86", "#f2b705", "#e8613c", "#3b82f6", "#a855f7", "#ec4899"];
    for (let i = 0; i < 46; i++) {
      const c = document.createElement("i"); c.className = "sa-conf";
      c.style.background = colors[i % colors.length];
      if (i % 3 === 0) c.style.borderRadius = "50%";
      box.append(c);
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 160 + Math.random() * 190;
      const dx = Math.cos(ang) * v, dy = Math.sin(ang) * v, fall = 260 + Math.random() * 220, rot = (Math.random() - 0.5) * 1080;
      all.push(c.animate([
        { transform: "translate(0,0) rotate(0)", opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.35, easing: "ease-in" },
        { transform: `translate(${dx * 1.3}px,${dy + fall}px) rotate(${rot}deg)`, opacity: 0 },
      ], { duration: 1400 + Math.random() * 500, delay: 60 + Math.random() * 120, easing: "cubic-bezier(.2,.7,.4,1)", fill: "backwards" }));
    }
  } else {
    all.push(amt.animate([{ transform: "translateY(-12px) scale(.9)", opacity: 0 }, { transform: "none", opacity: 1, offset: 0.12 },
      { transform: "translateX(-10px) rotate(-2deg)", offset: 0.2 }, { transform: "translateX(9px) rotate(2deg)", offset: 0.28 },
      { transform: "translateX(-6px) rotate(-1deg)", offset: 0.36 }, { transform: "translateX(3px)", offset: 0.43 }, { transform: "none", opacity: 1, offset: 0.62 },
      { transform: "translateY(140px) rotate(6deg) scale(.85)", opacity: 0 }], { duration: 1800, easing: "ease-in-out", fill: "forwards" }));
    for (let i = 0; i < 9; i++) {
      const c = document.createElement("span"); c.className = "sa-coin"; c.textContent = i % 3 ? "🪙" : "💸";
      box.append(c);
      const dx = (Math.random() - 0.5) * 180, fall = 320 + Math.random() * 220, rot = (Math.random() - 0.5) * 420;
      all.push(c.animate([
        { transform: "translate(0,0) rotate(0)", opacity: 0 },
        { transform: `translate(${dx * 0.2}px,-14px) rotate(${rot * 0.1}deg)`, opacity: 1, offset: 0.15 },
        { transform: `translate(${dx}px,${fall}px) rotate(${rot}deg)`, opacity: 0 },
      ], { duration: 1100 + Math.random() * 400, delay: 380 + i * 55, easing: "cubic-bezier(.5,0,.9,.6)", fill: "backwards" }));
    }
  }
  Promise.all(all.map(done)).then(() => box.remove());
}

// Bottom sheet with a list of actions. Resolves with the chosen key, or null.
function sheet(title, actions) {
  return new Promise((resolve) => {
    const d = $("#sheet");
    d.innerHTML = `<form method="dialog" class="sheet">
      <p class="sheet-title">${esc(title)}</p>
      ${actions.map((a) => `<button value="${esc(a.key)}" class="sheet-btn ${a.danger ? "danger" : ""}">${esc(a.label)}</button>`).join("")}
      <button value="" class="sheet-btn cancel">Cancelar</button></form>`;
    d.onclose = () => resolve(d.returnValue || null);
    d.returnValue = ""; d.showModal();
  });
}
// Text input dialog. Resolves with the trimmed text, or null if cancelled.
function ask(title, value = "", ok = "Guardar") {
  return new Promise((resolve) => {
    const d = $("#sheet");
    d.innerHTML = `<form method="dialog" class="sheet">
      <p class="sheet-title">${esc(title)}</p>
      <input class="field" name="v" value="${esc(value)}" autocomplete="off" enterkeyhint="done">
      <div class="row2"><button value="" class="btn ghost" formnovalidate>Cancelar</button><button value="ok" class="btn primary">${esc(ok)}</button></div></form>`;
    const inp = $("input", d);
    // Enter would otherwise trigger the first button (Cancelar).
    inp.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); d.close("ok"); } };
    d.onclose = () => resolve(d.returnValue === "ok" ? inp.value.trim() || null : null);
    d.returnValue = ""; d.showModal(); inp.focus(); inp.select();
  });
}
async function confirmBox(title, ok = "Confirmar", danger = false) {
  return (await sheet(title, [{ key: "ok", label: ok, danger }])) === "ok";
}

/* ---------- state ---------- */
const DEFAULT_SETTINGS = { key: "settings", baseCurrency: "SGD", currencies: ["SGD", "EUR"], theme: "light", sound: true };
let S = { ...DEFAULT_SETTINGS };
let CATS = [];

const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const TYPE_PREFIX = { expense: "exp", income: "inc" };

function parseDefaults(type, text) {
  const out = [];
  text.trim().split("\n").map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const [name, subs] = line.split(":");
    const id = `${TYPE_PREFIX[type]}:${slug(name)}`;
    out.push({ id, type, name: name.trim(), parentId: null, order: i, archived: false });
    (subs || "").split(",").map((s) => s.trim()).filter(Boolean).forEach((sub, j) => {
      out.push({ id: `${id}/${slug(sub)}`, type, name: sub, parentId: id, order: j, archived: false });
    });
  });
  return out;
}

async function seedIfNeeded() {
  if (await DB.get("meta", "seeded")) return;
  const D = window.DEFAULT_CATEGORIES;
  await DB.putMany("categories", [...parseDefaults("expense", D.expense), ...parseDefaults("income", D.income)]);
  await DB.put("meta", { ...DEFAULT_SETTINGS });
  await DB.put("meta", { key: "seeded", at: new Date().toISOString() });
}

// Old category ids that carried family names → neutral ids. Applied on every load (cheap when there is nothing
// to do), so an old backup restored later is migrated too. Only ids change: the names you see stay as they are.
// Each old id is recognised by its FNV-1a hash (the old ids are not written here), mapped to its new id.
const OLD_ID_HASHES = { "a7fd0f04": "exp:consumibles/hijo-1-consumibles", "7575a4c2": "exp:consumibles/hijo-2-consumibles", "75739529": "exp:educacion/hijo-1-guarderia", "38b636ff": "exp:educacion/hijo-2-guarderia", "fe343508": "exp:regalos/hijo-1", "938f9b5a": "exp:regalos/hijo-2", "ca23064d": "exp:regalos/pareja" };
const fnv1a = (str) => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(str)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); };
let ID_RENAMES = {};
function remapIds(v) {
  if (typeof v === "string") return ID_RENAMES[v] || v;
  if (Array.isArray(v)) return v.map(remapIds);
  if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
    const o = {}; for (const [k, x] of Object.entries(v)) o[ID_RENAMES[k] || k] = remapIds(x); return o;
  }
  return v;
}
async function migrateIds() {
  const cats = await DB.all("categories");
  ID_RENAMES = {};
  cats.forEach((c) => { const n = OLD_ID_HASHES[fnv1a(c.id)]; if (n && !cats.some((x) => x.id === n)) ID_RENAMES[c.id] = n; });
  if (!Object.keys(ID_RENAMES).length) return;
  for (const store of ["categories", "transactions", "budgets", "meta", "accounts"]) {
    const list = await DB.all(store), put = [], del = [];
    const key = store === "meta" ? "key" : "id";
    list.forEach((r) => { const n = remapIds(r); if (JSON.stringify(n) !== JSON.stringify(r)) { put.push(n); if (n[key] !== r[key]) del.push(r[key]); } });
    if (put.length) await DB.putMany(store, put); // new ids first, then the old ones go
    if (del.length) await DB.delMany(store, del);
  }
}
// Importer rules can say "@<category id>": the first word of that category's name on this phone (a person's name),
// so names never have to be written in the code.
function ruleRe(re) {
  if (!re || re[0] !== "@") return re;
  const c = CATS.find((x) => x.id === re.slice(1)), w = c && c.name.trim().split(/\s+/)[0];
  return w ? `\\b${w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b` : "(?!)";
}
window.ruleRe = ruleRe;

async function load() {
  await migrateIds();
  S = { ...DEFAULT_SETTINGS, ...((await DB.get("meta", "settings")) || {}) };
  CATS = await DB.all("categories");
  await FX.load();
}

/* ---------- currency conversion ---------- */
// Amount of a movement in the base currency, or null if we don't have the rate yet.
// A manual rate ({ quote, rate }: 1 unit of the movement's currency = rate × quote) wins over the ECB one.
function toBase(t, base = S.baseCurrency) {
  if (t.currency === base) return t.amount;
  let amt = t.amount, cur = t.currency;
  if (t.manualRate) { amt *= t.manualRate.rate; cur = t.manualRate.quote; if (cur === base) return amt; }
  const r = FX.rate(cur, base, t.date);
  return r ? amt * r.rate : null;
}
// "1 EUR = 1,4695 SGD", flipped when the number would be tiny (1 SGD = 12.050 IDR).
function fmtRate(from, to, rate) {
  const f = (n) => n.toLocaleString("es-ES", n >= 1 ? { maximumFractionDigits: 4 } : { maximumSignificantDigits: 4 });
  return rate >= 0.01 ? `1 ${from} = ${f(rate)} ${to}` : `1 ${to} = ${f(1 / rate)} ${from}`;
}
const fmtDay = (iso) => parseISO(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
// Download whatever rates are missing for the currencies and dates in use. Never throws.
async function syncFx({ extraDate, force = false } = {}) {
  try {
    const all = await DB.all("transactions");
    const curs = new Set([S.baseCurrency, ...S.currencies]);
    all.forEach((t) => { curs.add(t.currency); if (t.manualRate) curs.add(t.manualRate.quote); });
    (await DB.all("accounts")).forEach((a) => curs.add(a.currency));
    let from = all.reduce((m, t) => (t.date < m ? t.date : m), extraDate && extraDate < FX.today() ? extraDate : FX.today());
    (await DB.all("balances")).forEach((b) => { if (`${b.month}-01` < from) from = `${b.month}-01`; });
    const changed = await FX.sync(from, [...curs], force);
    if (changed) dispatchEvent(new Event("fx-updated"));
    return changed;
  } catch { return false; }
}
const saveSettings = () => DB.put("meta", S);

const byOrder = (a, b) => a.order - b.order || a.name.localeCompare(b.name, "es");
const parents = (type, archived = false) => CATS.filter((c) => c.type === type && !c.parentId && !!c.archived === archived).sort(byOrder);
const children = (pid, archived = false) => CATS.filter((c) => c.parentId === pid && !!c.archived === archived).sort(byOrder);

/* ---------- icons ---------- */
const I = {
  entrada: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  analisis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20h16"/><path d="M7 16v-4M12 16V7M17 16v-6"/></svg>',
  presupuesto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  evaluacion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/></svg>',
  patrimonio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20h18"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
};

/* ---------- views ---------- */
const TABS = [
  ["entrada", "Entrada"], ["analisis", "Análisis"], ["presupuesto", "Presupuesto"], ["evaluacion", "Evaluación"], ["patrimonio", "Patrimonio"],
];
const monthLabel = (d = new Date()) => d.toLocaleDateString("es-ES", { month: "long", year: "numeric" });

function comingSoon(step, title, lead, bullets) {
  return `<section class="view wrap">
    <h2>${title}</h2><p class="sub">${lead}</p>
    <div class="card soon"><span class="pill">Paso ${step}</span>
      <p>En construcción. Esta pestaña tendrá:</p>
      <ul>${bullets.map((b) => `<li>${b}</li>`).join("")}</ul></div></section>`;
}

const VIEWS = {
  entrada: viewEntrada,
  analisis: viewAnalisis,
  presupuesto: () => viewPresupuesto(),
  evaluacion: () => viewEvaluacion(),
  patrimonio: () => viewPatrimonio(),
  ajustes: viewSettings,
  categorias: viewCategories,
};

async function viewSettings() {
  const counts = {};
  for (const s of ["transactions", "budgets"]) counts[s] = await DB.count(s);
  const allTx = await DB.all("transactions");
  counts.ml = allTx.filter((t) => t.source === "moneylover").length;
  counts.mw = allTx.filter((t) => t.source === "mywallet").length;
  counts.gl = (await DB.all("balances")).filter((b) => b.source === "gl").length;
  counts.r4 = !!(await DB.get("meta", "r4-undo"));
  counts.en = !!(await DB.get("meta", "en-undo"));
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
  const others = Object.keys(CURRENCIES).filter((c) => !S.currencies.includes(c));
  const nExp = parents("expense").length, nInc = parents("income").length;
  return `<section class="view wrap">
    <h2>Ajustes</h2><p class="sub">Todo se guarda solo en este dispositivo.</p>

    <h3>Apariencia</h3>
    <div class="seg three" role="tablist">
      ${[["light", "Claro"], ["dark", "Oscuro"], ["auto", "Automático"]].map(([k, l]) => `<button role="tab" data-theme-pick="${k}" aria-selected="${(S.theme || "light") === k}">${l}</button>`).join("")}
    </div>

    <h3>Al abrir la app</h3>
    <div class="card">
      <label class="checkrow"><input type="checkbox" id="quickadd" ${S.quickAdd !== false ? "checked" : ""}><span>Empezar con un gasto nuevo<span class="mute small">Al abrir la app (o volver a ella tras unos minutos) va a Entrada con un gasto nuevo listo: toca el importe y escribe.</span></span></label>
    </div>

    <h3>Sonidos</h3>
    <div class="card">
      <div class="seg" role="tablist">${[[true, "Activados"], [false, "Desactivados"]].map(([v, l]) => `<button role="tab" data-sound="${v}" aria-selected="${(S.sound !== false) === v}">${l}</button>`).join("")}</div>
      ${await (async () => { let h = ""; for (const [k, l, d] of [["expense", "Al crear un gasto", "Un «wah-wah-waaah» de decepción"], ["housing", "Al crear un gasto de Vivienda", "Un «vale» tranquilo: es un gasto necesario"], ["income", "Al crear un ingreso", "El modelo que elijas abajo"], ["salary", "Al crear un ingreso de Nómina o Bonus", "Sube tu audio; si no, suena el del ingreso"]]) {
        const own = await DB.get("meta", `sound-${k}`);
        h += `<div class="sndrow"><div><b>${l}</b><span class="mute small">${own ? `Tu audio: ${esc(own.name || "archivo")}` : d}</span></div>
          <div class="sndbtns"><button type="button" class="btn small" data-sndtest="${k}" data-nosnd>Probar</button>
          ${own ? `<button type="button" class="btn small" data-sndclear="${k}">Quitar el mío</button>` : `<button type="button" class="btn small" data-sndpick="${k}">Usar mi audio</button>`}</div></div>`; }
        return h; })()}
      ${[["income", "Modelo del ingreso", "Si no usas tu propio audio"], ["tab", "Al cambiar de pestaña", "Menú de abajo"], ["button", "Al pulsar un botón", "El resto de botones: un toque suave"]].map(([k, l, d]) => `<div class="sndrow"><div><b>${l}</b><span class="mute small">${d}</span></div>
        <div class="sndbtns"><select class="field small sndsel" data-sndkind="${k}" data-nosnd>${Sound.presets(k).map(([v, n]) => `<option value="${v}" ${Sound.chosen(k) === v ? "selected" : ""}>${n}</option>`).join("")}</select>
        <button type="button" class="btn small" data-sndprev="${k}" data-nosnd>Probar</button></div></div>`).join("")}
      ${Sound.presets("tab").length ? `<p class="lbl">Escuchar todos</p><div class="sndall">${["income", "tab", "button"].map((k) => Sound.presets(k).filter(([v]) => v !== "none").map(([v, n]) => `<button type="button" class="chip" data-sndone="${k}:${v}" data-nosnd>${{ income: "Ingreso", tab: "Pestaña", button: "Botón" }[k]} · ${n}</button>`).join("")).join("")}</div>` : ""}
      ${Sound.canIgnoreSilent() ? `<label class="checkrow"><input type="checkbox" id="sndsilent" ${S.soundSilent ? "checked" : ""}><span>Sonar aunque el iPhone esté en silencio<span class="mute small">Si no, con el interruptor de silencio puesto no suena nada. Mientras suena, pausa la música que tengas puesta.</span></span></label>` : ""}
      <input type="file" id="sndfile" accept="audio/*,video/mp4,video/quicktime,.mp4,.mov,.m4a,.mp3,.wav,.aac" hidden>
      <p class="hint">Tu propio sonido puede ser un audio o un vídeo (mp4, mov): se queda solo el sonido, sin los silencios del principio y del final y como mucho 6 segundos. Se guarda solo en este móvil (no va en la copia de seguridad). Si el vídeo es largo, recórtalo antes en Fotos a la parte que quieras.</p>
    </div>

    <h3>Moneda base</h3>
    <div class="card">
      <label class="lbl" for="base">Los totales, presupuestos y gráficas se muestran en esta moneda.</label>
      <select id="base" class="field">${Object.entries(CURRENCIES).map(([c, n]) => `<option value="${c}" ${c === S.baseCurrency ? "selected" : ""}>${c} · ${esc(n)}</option>`).join("")}</select>
      <p class="hint">Puedes cambiarla cuando quieras (p. ej. de SGD a EUR). Cada movimiento se convierte con el tipo de cambio de su propia fecha, así que el histórico no se distorsiona.</p>
    </div>

    <h3>Monedas que uso</h3>
    <div class="card">
      <p class="lbl">Aparecen al apuntar un movimiento.</p>
      <div class="chips">${S.currencies.map((c) => `<span class="chip ${c === S.baseCurrency ? "on" : ""}">${c}${c === S.baseCurrency ? "" : `<button class="x" data-rm="${c}" aria-label="Quitar ${c}">×</button>`}</span>`).join("")}</div>
      <select id="addcur" class="field"><option value="">Añadir moneda…</option>${others.map((c) => `<option value="${c}">${c} · ${esc(CURRENCIES[c])}</option>`).join("")}</select>
    </div>

    <h3>Tipos de cambio</h3>
    <div class="card">
      ${(() => {
        const cov = FX.coverage;
        const lines = S.currencies.filter((c) => c !== S.baseCurrency).map((c) => {
          const r = FX.rate(c, S.baseCurrency, FX.today());
          return `<p class="stat"><span>${r ? fmtRate(c, S.baseCurrency, r.rate) : `${c} → ${S.baseCurrency}`}</span><b class="mute">${r ? `BCE ${fmtDay(r.date)}` : "sin datos"}</b></p>`;
        }).join("");
        return `${lines}
          <p class="hint">${cov ? `Actualizado el ${new Date(cov.updatedAt).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.` : "Aún no se han descargado."}
          Tipos de referencia del BCE (vía Frankfurter); se actualizan solos al abrir la app con conexión. Solo se envían códigos de moneda y fechas, nunca importes.</p>`;
      })()}
      <button class="btn full" id="fxsync">Actualizar ahora</button>
    </div>

    <h3>Categorías</h3>
    <a class="card rowlink" href="#categorias"><span><b>Editar categorías</b><br><span class="mute">${nExp} de gastos · ${nInc} de ingresos</span></span>${I.chev}</a>

    <h3>Datos</h3>
    <div class="card">
      <p class="stat"><span>Movimientos</span><b>${counts.transactions}</b></p>
      <p class="stat"><span>Partidas de presupuesto</span><b>${counts.budgets}</b></p>
      <p class="stat"><span>Almacenamiento protegido</span><b>${persisted === true ? "Sí" : persisted === false ? "No" : "—"}</b></p>
      ${persisted === false ? `<p class="hint">En iPhone, añade la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) para que el sistema no borre los datos. Haz también copias de seguridad de vez en cuando.</p>` : ""}
      <div class="row2"><button class="btn" id="export">Exportar copia</button><button class="btn" id="import">Restaurar copia</button></div>
      <input type="file" id="importfile" accept="application/json,.json" hidden>
      <button class="btn full" id="mlimport">Importar de Money Lover</button>
      <input type="file" id="mlfile" accept="application/json,.json,text/plain" hidden>
      ${counts.ml ? `<button class="btn danger full" id="mlundo">Deshacer importación de Money Lover (${counts.ml.toLocaleString("es-ES")})</button>` : ""}
      <button class="btn full" id="mwimport">Importar de My Wallet+</button>
      <input type="file" id="mwfile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
      <button class="btn full" id="glimport">Importar histórico de patrimonio (Excel)</button>
      <input type="file" id="glfile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
      <button class="btn full" id="r4import">Importar fondos de Renta 4 (.xls)</button>
      <input type="file" id="r4file" accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple hidden>
      ${counts.r4 ? `<button class="btn danger full" id="r4undo">Deshacer importación de Renta 4</button>` : ""}
      <button class="btn full" id="enimport">Importar extractos de Endowus (PDF)</button>
      <input type="file" id="enfile" accept=".pdf,.zip,application/pdf,application/zip" multiple hidden>
      ${counts.en ? `<button class="btn danger full" id="enundo">Deshacer importación de Endowus</button>` : ""}
      ${counts.gl ? `<button class="btn danger full" id="glundo">Deshacer histórico de patrimonio (${counts.gl.toLocaleString("es-ES")} saldos)</button>` : ""}
      ${counts.mw ? `<button class="btn danger full" id="mwundo">Deshacer importación de My Wallet+ (${counts.mw.toLocaleString("es-ES")})</button>` : ""}
      <p class="hint">La copia es un archivo .json con todos tus datos. La exportación a CSV llegará en el paso 7.</p>
      <button class="btn danger full" id="wipe">Borrar todos los datos</button>
    </div>
    <p class="foot mute">Versión ${APP_VERSION}</p>
  </section>`;
}

function applyTheme() {
  const t = S.theme || "light";
  if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  $('meta[name="theme-color"]').setAttribute("content", dark ? "#111312" : "#ffffff");
}

function bindSettings() {
  $("#quickadd") && ($("#quickadd").onchange = async (e) => { S.quickAdd = e.target.checked; await saveSettings(); });
  $$("[data-sound]").forEach((b) => (b.onclick = async () => { S.sound = b.dataset.sound === "true"; Sound.setEnabled(S.sound); await saveSettings(); if (S.sound) Sound.play("tab"); render(); }));
  $("#sndsilent") && ($("#sndsilent").onchange = async (e) => { S.soundSilent = e.target.checked; Sound.setIgnoreSilent(S.soundSilent); await saveSettings(); Sound.play("expense", true); });
  $$("[data-sndkind]").forEach((s) => (s.onchange = async () => { const k = s.dataset.sndkind; Sound.choose(k, s.value); if (k === "tab") S.sndTab = s.value; else if (k === "income") S.sndInc = s.value; else S.sndBtn = s.value; await saveSettings(); Sound.preview(k, s.value); }));
  $$("[data-sndprev]").forEach((b) => (b.onclick = () => Sound.preview(b.dataset.sndprev)));
  $$("[data-sndone]").forEach((b) => (b.onclick = () => { const [k, v] = b.dataset.sndone.split(":"); Sound.preview(k, v); }));
  $$("[data-sndtest]").forEach((b) => (b.onclick = () => Sound.play(b.dataset.sndtest, true)));
  let sndFor = null;
  $$("[data-sndpick]").forEach((b) => (b.onclick = () => { sndFor = b.dataset.sndpick; $("#sndfile").click(); }));
  $("#sndfile").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f || !sndFor) return;
    if (f.size > 80e6) { toast("Es demasiado grande: recórtalo a unos segundos (máx. 80 MB)"); return; }
    toast("Preparando el sonido…");
    let clip;
    const kind = sndFor;
    try {
      try { clip = await Sound.prepare(f); }
      catch (err) {
        if (err?.code !== "DECODE") throw err;
        // Safari can't decode some iPhone videos directly: play it silently and record its sound instead.
        if (!(await confirmBox("No puedo leer el sonido de este vídeo directamente. Lo saco reproduciéndolo por dentro, sin que se oiga (tarda lo que dura el vídeo, como mucho 30 s).", "Extraer el sonido"))) return;
        toast("Extrayendo el sonido… 0 s");
        clip = await Sound.prepareByPlaying(f, (s) => toast(`Extrayendo el sonido… ${Math.floor(s)} s`));
      }
      await Sound.setCustom(kind, clip.blob);
    } catch (err) { toast(/sonido|vídeo/.test(err?.message || "") ? err.message : "No se pudo sacar el sonido de ese archivo"); return; }
    sndFor = kind;
    await DB.put("meta", { key: `sound-${sndFor}`, blob: clip.blob, name: f.name, seconds: clip.seconds });
    toast(`Listo: ${clip.seconds.toLocaleString("es-ES", { maximumFractionDigits: 1 })} s${clip.cut ? " (recortado)" : ""}`);
    Sound.play(sndFor, true); render();
  };
  $$("[data-sndclear]").forEach((b) => (b.onclick = async () => { await DB.del("meta", `sound-${b.dataset.sndclear}`); await Sound.setCustom(b.dataset.sndclear, null); render(); }));
  $$("[data-theme-pick]").forEach((b) => (b.onclick = async () => { S.theme = b.dataset.themePick; await saveSettings(); applyTheme(); render(); }));
  $("#base").onchange = async (e) => {
    S.baseCurrency = e.target.value;
    if (!S.currencies.includes(S.baseCurrency)) S.currencies.unshift(S.baseCurrency);
    await saveSettings(); toast(`Moneda base: ${S.baseCurrency}`); render();
    if (await syncFx()) render();
  };
  $("#addcur").onchange = async (e) => {
    if (!e.target.value) return;
    S.currencies.push(e.target.value); await saveSettings(); render();
    if (await syncFx()) render();
  };
  $("#fxsync").onclick = async (e) => {
    e.target.disabled = true; e.target.textContent = "Actualizando…";
    const ok = await syncFx({ force: true });
    toast(ok ? "Tipos de cambio actualizados" : "No se pudo conectar. Inténtalo luego.");
    render();
  };
  $$("[data-rm]").forEach((b) => (b.onclick = async () => {
    S.currencies = S.currencies.filter((c) => c !== b.dataset.rm); await saveSettings(); render();
  }));
  $("#export").onclick = exportBackup;
  $("#mlimport").onclick = () => $("#mlfile").click();
  $("#mlfile").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) openMlImport(f); };
  $("#glimport").onclick = () => $("#glfile").click();
  $("#glfile").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) openGlImport(f); };
  $("#glundo") && ($("#glundo").onclick = undoGlImport);
  $("#r4import").onclick = () => $("#r4file").click();
  $("#r4file").onchange = (e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) openR4Import(fs); };
  $("#r4undo") && ($("#r4undo").onclick = undoR4Import);
  $("#enimport").onclick = () => $("#enfile").click();
  $("#enfile").onchange = (e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) openEndowusImport(fs); };
  $("#enundo") && ($("#enundo").onclick = undoEndowusImport);
  $("#mwimport").onclick = () => $("#mwfile").click();
  $("#mwfile").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) openMwImport(f); };
  $("#mwundo") && ($("#mwundo").onclick = async () => {
    const ids = (await DB.all("transactions")).filter((t) => t.source === "mywallet").map((t) => t.id);
    if (!(await confirmBox(`Se borrarán los ${ids.length.toLocaleString("es-ES")} movimientos importados de My Wallet+. Lo demás no se toca.`, "Borrar importados", true))) return;
    await DB.delMany("transactions", ids); toast("Importación deshecha"); render();
  });
  $("#mlundo") && ($("#mlundo").onclick = async () => {
    const ids = (await DB.all("transactions")).filter((t) => t.source === "moneylover").map((t) => t.id);
    if (!(await confirmBox(`Se borrarán los ${ids.length.toLocaleString("es-ES")} movimientos importados de Money Lover. Lo que hayas apuntado a mano no se toca.`, "Borrar importados", true))) return;
    await DB.delMany("transactions", ids); toast("Importación deshecha"); render();
  });
  $("#import").onclick = () => $("#importfile").click();
  $("#importfile").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!(await confirmBox("¿Reemplazar todos los datos de este dispositivo por los de la copia?", "Restaurar", true))) return;
      await DB.restore(data); await load(); toast("Copia restaurada"); render();
      if (await syncFx()) render();
    } catch (err) { toast(err.message || "No se pudo leer el archivo"); }
  };
  $("#wipe").onclick = async () => {
    if (!(await confirmBox("Se borrarán todos los movimientos, presupuestos y ajustes de este dispositivo.", "Borrar todo", true))) return;
    if (!(await confirmBox("¿Seguro? Esto no se puede deshacer.", "Sí, borrar", true))) return;
    await DB.wipe(); await seedIfNeeded(); await load(); toast("Datos borrados"); render();
  };
}

async function exportBackup() {
  const data = await DB.dump();
  // Your own sound files stay on this device: they are audio, not JSON.
  if (data.meta) data.meta = data.meta.filter((m) => !String(m.key).startsWith("sound-"));
  const name = `finanzas-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(data, null, 1)], name, { type: "application/json" });
  // On phones, the share sheet is the easiest way to get the file to a computer (AirDrop, mail, Drive…).
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* categories editor */
let catType = "expense";
function viewCategories() {
  const list = parents(catType);
  const arch = CATS.filter((c) => c.type === catType && c.archived && (!c.parentId || !CATS.find((p) => p.id === c.parentId)?.archived));
  return `<section class="view wrap">
    <a class="backlink" href="#ajustes">${I.back} Ajustes</a>
    <h2>Categorías</h2><p class="sub">El presupuesto va por categoría; la subcategoría es opcional al apuntar.</p>
    <div class="seg" role="tablist">
      <button role="tab" data-t="expense" aria-selected="${catType === "expense"}">Gastos</button>
      <button role="tab" data-t="income" aria-selected="${catType === "income"}">Ingresos</button>
    </div>
    ${list.map((p) => `<div class="card cat">
      <div class="cat-head"><b>${CAT_ICONS(p.id)}${esc(p.name)}</b><button class="iconbtn sm" data-cat="${esc(p.id)}" aria-label="Opciones de ${esc(p.name)}">${I.more}</button></div>
      <div class="chips">${children(p.id).map((c) => `<button class="chip" data-sub="${esc(c.id)}">${esc(c.name)}</button>`).join("")}
        <button class="chip add" data-addsub="${esc(p.id)}">+ Subcategoría</button></div>
    </div>`).join("")}
    <button class="btn full" id="addcat">+ Nueva categoría de ${catType === "expense" ? "gasto" : "ingreso"}</button>
    ${arch.length ? `<h3>Archivadas</h3><p class="hint">No aparecen al apuntar, pero los movimientos antiguos las conservan.</p>
      <div class="card"><div class="chips">${arch.map((c) => `<button class="chip off" data-restore="${esc(c.id)}">${esc(c.parentId ? CATS.find((p) => p.id === c.parentId)?.name + " › " : "")}${esc(c.name)} ↺</button>`).join("")}</div></div>` : ""}
  </section>`;
}

function nameTaken(type, parentId, name, exceptId) {
  const n = name.toLocaleLowerCase("es");
  return CATS.some((c) => c.type === type && c.parentId === parentId && c.id !== exceptId && c.name.toLocaleLowerCase("es") === n);
}
async function addCategory(type, parentId) {
  const name = await ask(parentId ? `Nueva subcategoría de ${CATS.find((c) => c.id === parentId).name}` : "Nueva categoría", "", "Añadir");
  if (!name) return;
  if (nameTaken(type, parentId, name)) { toast("Ya existe con ese nombre"); return; }
  let id = parentId ? `${parentId}/${slug(name)}` : `${TYPE_PREFIX[type]}:${slug(name)}`;
  if (CATS.some((c) => c.id === id)) id += "-" + uid().slice(-4);
  const siblings = CATS.filter((c) => c.type === type && c.parentId === parentId);
  await DB.put("categories", { id, type, name, parentId, order: siblings.length ? Math.max(...siblings.map((c) => c.order)) + 1 : 0, archived: false });
  await load(); render();
}
async function editCategory(id) {
  const c = CATS.find((x) => x.id === id); if (!c) return;
  const actions = [{ key: "rename", label: "Renombrar" }];
  if (!c.parentId) actions.push({ key: "addsub", label: "Añadir subcategoría" });
  const siblings = c.parentId ? children(c.parentId) : parents(c.type);
  const idx = siblings.findIndex((x) => x.id === id);
  if (idx > 0) actions.push({ key: "up", label: "Mover arriba" });
  if (idx < siblings.length - 1) actions.push({ key: "down", label: "Mover abajo" });
  actions.push({ key: "archive", label: "Archivar", danger: true });
  const choice = await sheet(c.parentId ? `${CATS.find((p) => p.id === c.parentId).name} › ${c.name}` : c.name, actions);
  if (choice === "rename") {
    const name = await ask("Nuevo nombre", c.name);
    if (!name || name === c.name) return;
    if (nameTaken(c.type, c.parentId, name, c.id)) { toast("Ya existe con ese nombre"); return; }
    await DB.put("categories", { ...c, name });
  } else if (choice === "addsub") { return addCategory(c.type, c.id); }
  else if (choice === "up" || choice === "down") {
    // Renumber siblings so the order is always 0..n-1, then swap with the neighbour.
    const arr = siblings.slice(); const j = choice === "up" ? idx - 1 : idx + 1;
    [arr[idx], arr[j]] = [arr[j], arr[idx]];
    await DB.putMany("categories", arr.map((x, i) => ({ ...x, order: i })));
  } else if (choice === "archive") {
    const msg = c.parentId ? `Archivar «${c.name}». Los movimientos que ya la usan la conservan.`
      : `Archivar «${c.name}» y sus subcategorías. Los movimientos que ya la usan la conservan.`;
    if (!(await confirmBox(msg, "Archivar", true))) return;
    await DB.put("categories", { ...c, archived: true });
  } else return;
  await load(); render();
}
function bindCategories() {
  $$(".seg button").forEach((b) => (b.onclick = () => { catType = b.dataset.t; render(); }));
  $$("[data-cat]").forEach((b) => (b.onclick = () => editCategory(b.dataset.cat)));
  $$("[data-sub]").forEach((b) => (b.onclick = () => editCategory(b.dataset.sub)));
  $$("[data-addsub]").forEach((b) => (b.onclick = () => addCategory(catType, b.dataset.addsub)));
  $("#addcat").onclick = () => addCategory(catType, null);
  $$("[data-restore]").forEach((b) => (b.onclick = async () => {
    const c = CATS.find((x) => x.id === b.dataset.restore);
    const toRestore = [c];
    const parent = c.parentId && CATS.find((p) => p.id === c.parentId);
    if (parent && parent.archived) toRestore.push(parent); // a sub can't be active under an archived parent
    await DB.putMany("categories", toRestore.map((x) => ({ ...x, archived: false })));
    await load(); toast(`«${c.name}» restaurada`); render();
  }));
}

/* ---------- entrada: movements of a month + add/edit form ---------- */
const pad = (n) => String(n).padStart(2, "0");
// Local date (not UTC: in Singapore UTC would still be "yesterday" until 8am).
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d || 1); };
const shiftMonth = (ym, k) => { const d = parseISO(ym + "-01"); d.setMonth(d.getMonth() + k); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const DECIMALS = { JPY: 0, KRW: 0, IDR: 0, ISK: 0, HUF: 0 };
function fmtMoney(n, cur, sign = false) {
  const s = new Intl.NumberFormat("es-ES", { minimumFractionDigits: DECIMALS[cur] ?? 2, maximumFractionDigits: DECIMALS[cur] ?? 2, useGrouping: "always" }).format(Math.abs(n));
  return `${sign ? (n < 0 ? "−" : "+") : n < 0 ? "−" : ""}${s} ${cur}`;
}
// Accepts "12,5", "12.50", "1.234,56", "1,234.56", "1 234".
function parseAmount(raw) {
  let s = String(raw).replace(/[\s']/g, "");
  if (!s) return NaN;
  const lc = s.lastIndexOf(","), ld = s.lastIndexOf(".");
  if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (lc > -1 || ld > -1) {
    const sep = lc > -1 ? "," : ".";
    // "1.234" / "12,345,678" are thousands; anything else with one separator is decimals.
    if (new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`).test(s)) s = s.split(sep).join("");
    else s = s.replace(sep, ".");
  }
  if (!/^\d*\.?\d*$/.test(s) || s === ".") return NaN;
  return parseFloat(s);
}
const catName = (id) => CATS.find((c) => c.id === id)?.name ?? "Sin categoría";

let month = todayISO().slice(0, 7);
let laterOpen = false;

async function viewEntrada() {
  const tx = (await DB.range("transactions", "date", `${month}-01`, `${month}-31`))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  // Totals in the base currency, each movement converted at the rate of its own date.
  const B = S.baseCurrency;
  const tot = { expense: 0, income: 0 }, missing = {};
  let foreign = false;
  tx.forEach((t) => {
    const v = toBase(t);
    if (t.currency !== B) foreign = true;
    if (v == null) missing[t.currency] = (missing[t.currency] || 0) + 1; else tot[t.type] += v;
  });
  const nMissing = Object.values(missing).reduce((a, b) => a + b, 0);
  const net = tot.income - tot.expense;
  // Movements dated after today (scheduled) go in a collapsed block, so today's are the first thing you see.
  // In a month that is entirely in the future they are listed as usual, just greyed out.
  const today = todayISO(), isNow = month === today.slice(0, 7);
  const later = isNow ? tx.filter((t) => t.date > today).reverse() : [];
  const groupDays = (list) => { const out = []; list.forEach((t) => { const last = out[out.length - 1]; if (last && last.date === t.date) last.items.push(t); else out.push({ date: t.date, items: [t] }); }); return out; };
  const days = groupDays(isNow ? tx.filter((t) => t.date <= today) : tx);
  // Each day's header carries its total in the base currency: income − expenses (so a day of spending shows in minus).
  const dayTot = (d) => { const v = d.items.reduce((s, t) => s + (toBase(t) ?? 0) * (t.type === "income" ? 1 : -1), 0); return `<span class="daytot ${v > 0 ? "pos" : ""}">${fmtMoney(v, B, true)}</span>`; };
  const dayHtml = (d) => `<h3 class="dayh"><span>${d.date === today ? "Hoy · " : ""}${parseISO(d.date).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" })}</span>${dayTot(d)}</h3>
      <div class="card list">${d.items.map((t) => txRow(t, "", t.date > today)).join("")}</div>`;
  const laterNet = later.reduce((s, t) => s + (toBase(t) ?? 0) * (t.type === "income" ? 1 : -1), 0);
  return `<section class="view wrap">
    <div class="monthnav">
      <button class="iconbtn" id="mprev" aria-label="Mes anterior">${I.back}</button>
      <button type="button" class="mpick" id="mpick" aria-label="Elegir mes"><h2>${monthLabel(parseISO(month + "-01"))}</h2><span class="mpick-caret" aria-hidden="true">▾</span></button>
      <button class="iconbtn" id="mnext" aria-label="Mes siguiente">${I.chev}</button>
    </div>
    ${isNow ? "" : `<p class="center"><button class="linkbtn" id="mnow">Volver al mes actual</button></p>`}
    <div class="addrow">
      <button class="btn primary big" data-new="expense">− Gasto</button>
      <button class="btn big inc" data-new="income">+ Ingreso</button>
    </div>
    <div class="searchbox">
      <svg class="sicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="q" type="search" class="field" placeholder="Buscar en todos los movimientos" autocomplete="off" enterkeyhint="search" value="${esc(searchQ)}">
      <button class="sclear" id="qclear" aria-label="Borrar búsqueda" ${searchQ ? "" : "hidden"}>×</button>
    </div>
    <div id="entbody">${searchQ ? await searchResults(searchQ) : `${tx.length ? `<div class="card totals">
      <div class="tgrid">
        <div><span class="tl">Gastos</span><b>${fmtMoney(tot.expense, B).replace(" " + B, "")}</b></div>
        <div><span class="tl">Ingresos</span><b class="pos">${fmtMoney(tot.income, B).replace(" " + B, "")}</b></div>
        <div><span class="tl">Neto</span><b class="${net >= 0 ? "pos" : "neg"}">${fmtMoney(net, B, true).replace(" " + B, "")}</b></div>
      </div>
      <p class="hint">En ${B}${foreign ? ", cada movimiento convertido con el tipo del BCE de su fecha" : ""}.</p>
      ${nMissing ? `<p class="hint warn">${nMissing} movimiento${nMissing > 1 ? "s" : ""} en ${Object.keys(missing).join(", ")} sin tipo de cambio todavía: no ${nMissing > 1 ? "cuentan" : "cuenta"} en el total hasta que la app se conecte.</p>` : ""}
    </div>
    ${later.length ? `<details class="later" id="later" ${laterOpen ? "open" : ""}>
      <summary><span>📅 ${later.length} con fecha futura</span><span class="mute">${fmtMoney(laterNet, B, true)}</span></summary>
      ${groupDays(later).map(dayHtml).join("")}
    </details>` : ""}
    ${days.map(dayHtml).join("")}
    ${isNow && !days.length && later.length ? `<p class="mute center">Nada hasta hoy este mes.</p>` : ""}`
    : `<div class="card empty"><p><b>Sin movimientos en ${monthLabel(parseISO(month + "-01"))}.</b></p><p class="mute">Apunta tu primer gasto o ingreso con los botones de arriba.</p></div>`}`}</div>
  </section>`;
}

// One movement as a tappable row (used in Entrada and in Análisis drill-downs).
// Soft colour per parent category (classes in app.css); custom categories fall back to grey.
const TINTED = new Set(["exp:vivienda", "exp:consumibles", "exp:f-b", "exp:transporte", "exp:salud", "exp:discrecionales", "exp:ocio",
  "exp:viajes", "exp:business-trips", "exp:educacion", "exp:impuestos", "exp:regalos", "exp:otros", "inc:salario", "inc:alquiler", "inc:ingresos-financieros", "inc:otros"]);
const tintClass = (id) => "tint " + (TINTED.has(id) ? "t-" + id.replace(":", "-") : id.startsWith("inc:") ? "t-inc-otros" : "t-none");

function txRow(t, extra = "", future = false) {
  const B = S.baseCurrency;
  return `<button class="txrow ${tintClass(t.categoryId)}${future ? " future" : ""}" data-tx="${esc(t.id)}">
    <span class="txic ${tintClass(t.categoryId)}">${CAT_ICONS(t.categoryId)}</span>
    <span class="txmain"><b>${esc(t.subId ? catName(t.subId) : catName(t.categoryId))}</b>
      <span class="mute">${esc([extra, t.subId ? catName(t.categoryId) : "", t.note].filter(Boolean).join(" · ")) || "&nbsp;"}</span></span>
    <span class="amtcol"><span class="amt ${t.type === "income" ? "pos" : ""}">${fmtMoney(t.type === "income" ? t.amount : -t.amount, t.currency, t.type === "income")}</span>
      ${t.currency !== B ? (() => { const v = toBase(t); return `<span class="conv">${v == null ? "sin tipo" : "≈ " + fmtMoney(v, B)}${t.manualRate ? " ✎" : ""}</span>`; })() : ""}</span>
  </button>`;
}

/* search: every word must appear in the note, category, subcategory, amount, currency or date */
let searchQ = "";
const norm = (x) => String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function haystack(t) {
  const n = Number(t.amount);
  return norm([t.note, catName(t.categoryId), t.subId ? catName(t.subId) : "", t.currency,
    t.type === "income" ? "ingreso" : "gasto", n.toFixed(2), n.toFixed(2).replace(".", ","),
    fmtMoney(n, t.currency), String(Math.round(n)), t.date,
    parseISO(t.date).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })].join(" | "));
}
async function searchResults(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const B = S.baseCurrency;
  // A number is an amount: "25" finds 25,00 to 25,99, "25,50" exactly 25,50; 4-digit numbers also match the year.
  const test = (w) => {
    if (!/^\d+([.,]\d{1,2})?$/.test(w)) return (t, h) => h.includes(w);
    const n = parseFloat(w.replace(",", ".")), exact = /[.,]/.test(w);
    return (t, h) => (exact ? Math.abs(t.amount - n) < 0.005 : Math.trunc(t.amount) === n) || (w.length === 4 && t.date.startsWith(w));
  };
  const tests = words.map(test);
  const hits = (await DB.all("transactions")).filter((t) => { const h = haystack(t); return tests.every((f) => f(t, h)); })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  if (!hits.length) return `<div class="card empty"><p><b>Nada encontrado</b> para "${esc(q)}".</p><p class="mute">Busca por nota, categoría, importe (p. ej. 25,50) o fecha (p. ej. marzo 2025).</p></div>`;
  const tot = { expense: 0, income: 0 }; let missing = 0;
  hits.forEach((t) => { const v = toBase(t); if (v == null) missing++; else tot[t.type] += v; });
  const shown = hits.slice(0, 200);
  const days = [];
  shown.forEach((t) => { const last = days[days.length - 1]; if (last && last.date === t.date) last.items.push(t); else days.push({ date: t.date, items: [t] }); });
  return `<div class="card totals">
      <p class="sres"><b>${hits.length.toLocaleString("es-ES")} movimiento${hits.length === 1 ? "" : "s"}</b>${tot.expense ? ` · gastos ${fmtMoney(tot.expense, B)}` : ""}${tot.income ? ` · ingresos ${fmtMoney(tot.income, B)}` : ""}</p>
      ${missing ? `<p class="hint warn">${missing} sin tipo de cambio, fuera del total.</p>` : ""}
    </div>
    ${days.map((d) => `<h3>${parseISO(d.date).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</h3>
      <div class="card list">${d.items.map((t) => txRow(t)).join("")}</div>`).join("")}
    ${hits.length > shown.length ? `<p class="hint center">Mostrando los 200 más recientes. Añade otra palabra para afinar.</p>` : ""}`;
}
function bindTxRows(root = document) {
  $$("[data-tx]", root).forEach((b) => (b.onclick = async () => openTxForm(await DB.get("transactions", b.dataset.tx))));
}

function bindEntrada() {
  const lat = $("#later"); if (lat) lat.ontoggle = () => { laterOpen = lat.open; };
  const q = $("#q");
  let timer;
  q.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      searchQ = q.value.trim();
      // Only the list below changes while typing, so the phone keyboard stays open.
      if (!searchQ) { render(); return; }
      $("#qclear").hidden = false;
      $("#entbody").innerHTML = await searchResults(searchQ); bindTxRows($("#entbody"));
    }, 200);
  };
  q.onkeydown = (e) => { if (e.key === "Enter") q.blur(); };
  $("#qclear").onclick = () => { searchQ = ""; render(); };
  $("#mpick").onclick = async () => { const m = await pickMonth(month); if (m && m !== month) { month = m; render(); } };
  $("#mprev").onclick = () => { month = shiftMonth(month, -1); render(); };
  $("#mnext").onclick = () => { month = shiftMonth(month, 1); render(); };
  $("#mnow") && ($("#mnow").onclick = () => { month = todayISO().slice(0, 7); render(); });
  $$("[data-new]").forEach((b) => (b.onclick = () => openTxForm({ type: b.dataset.new })));
  $$("[data-tx]").forEach((b) => (b.onclick = async () => openTxForm(await DB.get("transactions", b.dataset.tx))));
}

// The add/edit form lives in its own dialog so confirmation sheets can open on top of it.
function openTxForm(t) {
  const isNew = !t.id;
  const defCur = S.currencies.includes(S.lastCurrency) ? S.lastCurrency : S.baseCurrency;
  const draft = {
    type: t.type || "expense", amount: t.amount != null ? String(t.amount).replace(".", ",") : "",
    currency: t.currency || defCur, date: t.date || (isNow() ? todayISO() : `${month}-01`),
    categoryId: t.categoryId || null, subId: t.subId || null, note: t.note || "",
    // Manual exchange rate: edited as "real amount in base currency" when it is against the base.
    manualRate: t.manualRate || null, manualBase: null,
  };
  const num2 = (n) => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");
  if (draft.manualRate && draft.manualRate.quote === S.baseCurrency && t.amount) {
    draft.manualBase = num2(t.amount * draft.manualRate.rate); draft.manualRate = null;
  }
  function isNow() { return month === todayISO().slice(0, 7); }
  const d = $("#form");
  let error = "";

  function draw() {
    // Archived categories only show up when this movement already uses them.
    const cats = parents(draft.type).concat(CATS.filter((c) => c.id === draft.categoryId && c.archived));
    const subs = draft.categoryId ? children(draft.categoryId).concat(CATS.filter((c) => c.id === draft.subId && c.archived)) : [];
    const curs = S.currencies.includes(draft.currency) ? S.currencies : [...S.currencies, draft.currency];
    d.innerHTML = `<div class="sheet tall">
      <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button>
        <b>${isNew ? "Nuevo movimiento" : "Editar movimiento"}</b>
        <button type="button" class="linkbtn strong" data-act="save" data-nosnd>Guardar</button></div>
      <div class="seg">
        <button type="button" data-type="expense" aria-selected="${draft.type === "expense"}">Gasto</button>
        <button type="button" data-type="income" aria-selected="${draft.type === "income"}">Ingreso</button>
      </div>
      <label class="lbl" for="f-amt">Importe</label>
      <input id="f-amt" class="field amount" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(draft.amount)}">
      <div class="chips cur">${curs.map((c) => `<button type="button" class="chip ${c === draft.currency ? "on" : ""}" data-cur="${c}">${c}</button>`).join("")}</div>
      <div id="fxbox"></div>
      <label class="lbl" for="f-note">Concepto <span class="opt">(opcional)</span></label>
      <input id="f-note" class="field" autocomplete="off" autocapitalize="sentences" maxlength="120" placeholder="p. ej. Kopi McPherson" value="${esc(draft.note)}">
      <div id="sugg" class="sugg"></div>
      <label class="lbl" for="f-date">Fecha</label>
      <input id="f-date" class="field" type="date" value="${esc(draft.date)}">
      <p class="lbl">Categoría</p>
      <div class="chips">${cats.map((c) => `<button type="button" class="chip ${c.id === draft.categoryId ? "on" : ""}" data-catpick="${esc(c.id)}">${CAT_ICONS(c.id)}${esc(c.name)}</button>`).join("")}</div>
      ${subs.length ? `<p class="lbl">Subcategoría <span class="opt">(opcional)</span></p>
      <div class="chips">${subs.map((c) => `<button type="button" class="chip ${c.id === draft.subId ? "on" : ""}" data-subpick="${esc(c.id)}">${esc(c.name)}</button>`).join("")}</div>` : ""}
      ${error ? `<p class="err" role="alert">${esc(error)}</p>` : ""}
      <button type="button" class="btn primary full" data-act="save" data-nosnd>Guardar</button>
      ${isNew ? "" : `<div class="row2"><button type="button" class="btn" data-act="dup">Duplicar</button><button type="button" class="btn danger" data-act="del">Borrar</button></div>`}
    </div>`;
    $("#f-amt", d).oninput = (e) => { draft.amount = e.target.value; drawFx(); };
    $("#f-date", d).onchange = (e) => {
      draft.date = e.target.value; drawFx();
      if (draft.currency !== S.baseCurrency && draft.date && !FX.rate(draft.currency, S.baseCurrency, draft.date)) syncFx({ extraDate: draft.date });
    };
    $("#f-note", d).oninput = (e) => { draft.note = e.target.value; drawSugg(); };
    // Leaving the field with a concept typed exactly as before picks its category (if none chosen yet).
    $("#f-note", d).onchange = () => { const m = memo && memo.get(norm(draft.note.trim())); if (m && !draft.categoryId) applyMemo(m, false); };
    $$("[data-type]", d).forEach((b) => (b.onclick = () => { if (draft.type !== b.dataset.type) { draft.type = b.dataset.type; draft.categoryId = draft.subId = null; draw(); } }));
    $$("[data-cur]", d).forEach((b) => (b.onclick = () => { draft.currency = b.dataset.cur; draft.manualBase = draft.manualRate = null; draw(); }));
    $$("[data-catpick]", d).forEach((b) => (b.onclick = () => { if (draft.categoryId !== b.dataset.catpick) { draft.categoryId = b.dataset.catpick; draft.subId = null; error = ""; draw(); } }));
    // Tapping the selected subcategory again clears it (it's optional).
    $$("[data-subpick]", d).forEach((b) => (b.onclick = () => { draft.subId = draft.subId === b.dataset.subpick ? null : b.dataset.subpick; draw(); }));
    $$("[data-act=cancel]", d).forEach((b) => (b.onclick = () => d.close()));
    $$("[data-act=save]", d).forEach((b) => (b.onclick = save));
    $("[data-act=dup]", d) && ($("[data-act=dup]", d).onclick = () => { d.close(); openTxForm({ ...draft, amount: parseAmount(draft.amount), date: todayISO() }); });
    $("[data-act=del]", d) && ($("[data-act=del]", d).onclick = del);
    drawFx();
  }

  // Predictive concepts: every past concept, with how often and how recently it was used, and what it was
  // filed under the last time (type, category, subcategory, amount, currency).
  let memo = null;
  DB.all("transactions").then((all) => {
    const m = new Map();
    all.sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0)).forEach((x) => {
      const note = (x.note || "").trim(); if (!note || x.id === t.id) return;
      const k = norm(note), e = m.get(k) || { n: 0 };
      m.set(k, { ...e, n: e.n + 1, note, last: x.date, type: x.type, categoryId: x.categoryId, subId: x.subId, amount: x.amount, currency: x.currency });
    });
    memo = m; drawSugg();
  });
  function matches(q) {
    q = norm(q.trim()); if (!memo || q.length < 2) return [];
    const now = Date.now(), out = [];
    for (const [k, e] of memo) {
      if (k === q && draft.categoryId === e.categoryId) continue; // already filled in
      const starts = k.startsWith(q), word = !starts && k.split(/[\s\-/·,.]+/).some((w) => w.startsWith(q));
      if (!starts && !word) continue;
      if (!CATS.some((c) => c.id === e.categoryId && !c.archived)) continue;
      const days = (now - parseISO(e.last)) / 864e5;
      out.push({ e, score: (starts ? 2 : 1) * Math.log2(1 + e.n) * (1 / (1 + days / 60)) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 4).map((o) => o.e);
  }
  function drawSugg() {
    const box = $("#sugg", d); if (!box) return;
    const list = matches(draft.note);
    box.innerHTML = list.map((e, i) => `<button type="button" class="sugg-it" data-sugg="${i}">
      <span class="txic ${tintClass(e.categoryId)}">${CAT_ICONS(e.categoryId)}</span>
      <span class="sugg-main"><b>${esc(e.note)}</b><span class="mute">${esc([catName(e.categoryId), e.subId ? catName(e.subId) : ""].filter(Boolean).join(" › "))} · ${esc(fmtMoney(e.type === "income" ? e.amount : -e.amount, e.currency, e.type === "income"))}</span></span>
    </button>`).join("");
    $$("[data-sugg]", box).forEach((b) => (b.onclick = () => applyMemo(list[+b.dataset.sugg], true)));
  }
  // Fill the form from a past concept: text, type and category always; amount and currency only if
  // no amount is written yet (a different price can still be typed over it).
  function applyMemo(e, full) {
    if (full) draft.note = e.note;
    draft.type = e.type; draft.categoryId = e.categoryId; draft.subId = CATS.some((c) => c.id === e.subId && !c.archived) ? e.subId : null;
    if (full && !(parseAmount(draft.amount) > 0)) {
      draft.amount = Number.isInteger(e.amount) ? String(e.amount) : num2(e.amount);
      if (draft.currency !== e.currency) { draft.currency = e.currency; draft.manualBase = draft.manualRate = null; }
    }
    error = ""; const st = d.scrollTop; draw(); d.scrollTop = st;
  }

  // Conversion preview under the amount, and the manual override.
  function drawFx() {
    const box = $("#fxbox", d); if (!box) return;
    const B = S.baseCurrency, cur = draft.currency;
    if (cur === B) { box.innerHTML = ""; return; }
    const amt = parseAmount(draft.amount);
    const market = FX.rate(cur, B, draft.date || todayISO());
    if (draft.manualBase != null) {
      const implied = () => { const mb = parseAmount(draft.manualBase); return amt > 0 && mb > 0 ? mb / amt : null; };
      const hint = () => { const r = implied(); return r ? `Tipo resultante: ${fmtRate(cur, B, r)}${market ? ` · BCE: ${fmtRate(cur, B, market.rate)}` : ""}` : "Escribe lo que te cobró el banco o la tarjeta."; };
      box.innerHTML = `<div class="fxbox">
        <label class="lbl" for="f-base">Importe real en ${B}</label>
        <input id="f-base" class="field" inputmode="decimal" autocomplete="off" value="${esc(draft.manualBase)}" placeholder="${amt > 0 && market ? num2(amt * market.rate) : "0,00"}">
        <p class="hint" id="f-implied">${esc(hint())}</p>
        <button type="button" class="linkbtn" data-act="fxauto">Usar el tipo del BCE</button></div>`;
      $("#f-base", box).oninput = (e) => { draft.manualBase = e.target.value; $("#f-implied", box).textContent = hint(); };
    } else if (draft.manualRate) {
      box.innerHTML = `<div class="fxbox"><p class="fxline">Tipo manual: ${esc(fmtRate(cur, draft.manualRate.quote, draft.manualRate.rate))}</p>
        <button type="button" class="linkbtn" data-act="fxauto">Usar el tipo del BCE</button></div>`;
    } else {
      box.innerHTML = `<div class="fxbox"><p class="fxline">${market
        ? `${amt > 0 ? `<b>≈ ${fmtMoney(amt * market.rate, B)}</b><br>` : ""}${fmtRate(cur, B, market.rate)} <span class="mute">· BCE ${fmtDay(market.date)}</span>`
        : `Sin tipo de cambio para esta fecha todavía; se calculará al conectarte.`}</p>
        <button type="button" class="linkbtn" data-act="fxmanual">Ajustar a mano</button></div>`;
    }
    $("[data-act=fxauto]", box) && ($("[data-act=fxauto]", box).onclick = () => { draft.manualBase = draft.manualRate = null; drawFx(); });
    $("[data-act=fxmanual]", box) && ($("[data-act=fxmanual]", box).onclick = () => {
      draft.manualBase = amt > 0 && market ? num2(amt * market.rate) : ""; drawFx(); $("#f-base", box).focus(); $("#f-base", box).select();
    });
  }
  const onFx = () => drawFx();
  addEventListener("fx-updated", onFx);
  d.addEventListener("close", () => removeEventListener("fx-updated", onFx), { once: true });

  async function save() {
    const amount = parseAmount(draft.amount);
    let manualRate = null;
    if (draft.currency !== S.baseCurrency) {
      if (draft.manualBase != null) { const mb = parseAmount(draft.manualBase); if (mb > 0 && amount > 0) manualRate = { quote: S.baseCurrency, rate: mb / amount }; }
      else if (draft.manualRate) manualRate = draft.manualRate;
    }
    error = !(amount > 0) ? "Escribe un importe mayor que cero." : !draft.date ? "Elige una fecha." : !draft.categoryId ? "Elige una categoría."
      : draft.manualBase != null && !manualRate ? `Escribe el importe real en ${S.baseCurrency}, o usa el tipo del BCE.` : "";
    if (error) { const st = d.scrollTop; draw(); d.scrollTop = st; return; }
    const now = Date.now();
    const rec = {
      ...(isNew ? { id: uid(), createdAt: now } : t),
      type: draft.type, date: draft.date, amount: Math.round(amount * 100) / 100, currency: draft.currency,
      categoryId: draft.categoryId, subId: draft.subId, note: draft.note.trim(), manualRate, updatedAt: now,
    };
    await DB.put("transactions", rec);
    if (S.lastCurrency !== rec.currency) { S.lastCurrency = rec.currency; saveSettings(); }
    d.close();
    month = rec.date.slice(0, 7); // show the month where it landed
    toast(isNew ? (rec.type === "income" ? "Ingreso guardado" : "Gasto guardado") : "Cambios guardados");
    render();
    // Housing is necessary spending: a calm sound and a neutral animation instead of the "letdown".
    const kind = rec.type === "expense" && rec.categoryId === "exp:vivienda" ? "housing"
      : rec.type === "income" && ["inc:salario/nomina", "inc:salario/bonus"].includes(rec.subId) ? "salary" : rec.type;
    if (isNew) Sound.play(kind);
    if (isNew) saveAnimation(kind, `${rec.type === "income" ? "+" : "−"}${fmtMoney(rec.amount, rec.currency)}`);
    if (await syncFx({ extraDate: rec.date })) render(); // e.g. an old date we had no rate for yet
  }

  async function del() {
    if (!(await confirmBox("¿Borrar este movimiento?", "Borrar", true))) return;
    await DB.del("transactions", t.id);
    d.close(); render();
    toast("Movimiento borrado", { label: "Deshacer", fn: async () => { await DB.put("transactions", t); render(); } });
  }

  draw();
  d.showModal();
  d.scrollTop = 0;
  if (isNew) $("#f-amt", d).focus();
}

/* ---------- análisis ---------- */
// Colours: orange = gastos, blue = ingresos (validated for colour-blindness in light and dark).
// Category colours (pie chart): the 7 categories with the most money all-time get a fixed slot each;
// the rest share a neutral grey. Fixed per category, so changing the period never repaints a slice.
// Period chips: this week, this month, rolling months, YTD, each past calendar year with data,
// "since <year>", 24 months and everything. Built from the data so new years appear on their own.
function rangeList(first) {
  const Y = +todayISO().slice(0, 4), fy = first ? +first.slice(0, 4) : Y;
  const past = []; for (let y = Y - 1; y >= fy; y--) past.push([`y${y}`, String(y)]);
  const since = []; for (let y = Y - 1; y >= fy; y--) since.push([`from${y}`, `Desde ${y}`]);
  return [["1w", "Esta semana"], ["1m", "Este mes"], ["3m", "3 meses"], ["6m", "6 meses"], ["12m", "12 meses"], ["ytd", "YTD"],
    ...past, ...since, ["all", "Todo"]];
}
let ana = { view: "resumen", range: "6m", type: "expense", cat: null, gran: "month" };
const TYPE_LABEL = { expense: "Gastos", income: "Ingresos", savings: "Ahorro" };

// first: the month of the oldest movement (only used by "all").
function rangeMonths(r, first) {
  const now = todayISO().slice(0, 7);
  const span = (a, b) => { const out = []; for (let m = a; m <= b; m = shiftMonth(m, 1)) out.push(m); return out; };
  if (r === "1w") { const m0 = mondayOf(todayISO()); return span(m0.slice(0, 7), addDaysISO(m0, 6).slice(0, 7)); }
  if (/^y\d{4}$/.test(r)) return span(`${r.slice(1)}-01`, `${r.slice(1)}-12`);
  if (/^from\d{4}$/.test(r)) return span(`${r.slice(4)}-01`, now);
  let n = r === "ytd" ? Number(now.slice(5)) : parseInt(r, 10);
  if (r === "all") n = first && first < now ? (+now.slice(0, 4) - +first.slice(0, 4)) * 12 + (+now.slice(5) - +first.slice(5)) + 1 : 1;
  return Array.from({ length: n }, (_, i) => shiftMonth(now, i - n + 1));
}
const monthShort = (ym) => parseISO(ym + "-01").toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
const monthLong = (ym) => parseISO(ym + "-01").toLocaleDateString("es-ES", { month: "long", year: "numeric" });
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDaysISO = (iso, k) => { const d = parseISO(iso); d.setDate(d.getDate() + k); return isoOf(d); };
const mondayOf = (iso) => { const d = parseISO(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoOf(d); };
const daysIn = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate();
const dayShort = (iso) => parseISO(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "");
// Compact axis/label numbers: 950 · 1,2 mil · 12 mil · 1,3 M
function fmtCompact(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " M";
  if (a >= 1e4) return Math.round(n / 1e3).toLocaleString("es-ES") + " mil";
  if (a >= 1e3) return (n / 1e3).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " mil";
  return Math.round(n).toLocaleString("es-ES");
}
function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
  return (f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
const money0 = (v) => fmtMoney(v, S.baseCurrency).replace(" " + S.baseCurrency, "");
// Movements converted to the base currency: [{ t, v }]; also reports those without a rate yet.
function convertAll(list) {
  const rows = [], missing = {};
  list.forEach((t) => { const v = toBase(t); if (v == null) missing[t.currency] = (missing[t.currency] || 0) + 1; else rows.push({ t, v }); });
  return { rows, missing, nMissing: Object.values(missing).reduce((a, b) => a + b, 0) };
}
const missingNote = (m, n) => (n ? `<p class="hint warn">${n} movimiento${n > 1 ? "s" : ""} en ${Object.keys(m).join(", ")} sin tipo de cambio todavía; no se incluye${n > 1 ? "n" : ""}.</p>` : "");
// Fixed colour slot (1–7) per category, from all-time totals; 0 = grey.
function colorSlots(allRows) {
  const slots = {};
  for (const type of ["expense", "income"]) {
    const tot = {};
    allRows.forEach(({ t, v }) => { if (t.type === type) tot[t.categoryId] = (tot[t.categoryId] || 0) + v; });
    Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 7).forEach(([id], i) => (slots[id] = i + 1));
  }
  return slots;
}
// "▲ 12%" coloured good/bad; for expenses going up is bad, for income going down is bad.
function deltaBadge(cur, prev, type) {
  if (!(prev > 0)) return `<span class="delta">—</span>`;
  const p = (cur - prev) / prev, good = type === "expense" ? p <= 0 : p >= 0;
  const pct = Math.abs(p) >= 10 ? Math.round(Math.abs(p) * 100).toLocaleString("es-ES") : (Math.abs(p) * 100).toLocaleString("es-ES", { maximumFractionDigits: Math.abs(p) < 0.1 ? 1 : 0 });
  return `<span class="delta ${Math.abs(p) < 0.005 ? "" : good ? "good" : "bad"}">${p > 0.005 ? "▲" : p < -0.005 ? "▼" : "="} ${pct}%</span>`;
}

// Savings: "▲ +1,2 mil" in money, good when we saved more than last period.
function savingsDelta(cur, prev) {
  const d = cur - prev;
  if (Math.abs(d) < 0.5) return `<span class="delta">= 0</span>`;
  return `<span class="delta ${d > 0 ? "good" : "bad"}">${d > 0 ? "▲ +" : "▼ −"}${fmtCompact(Math.abs(d))}</span>`;
}

/* charts */
const CHARTS = {};
// Column chart in SVG. series: [{ key, name, values[] }]; colours come from CSS (.s-expense / .s-income).
// Each column group is one tap/hover target; the tooltip is filled with textContent (names are user data).
function columnChart(id, { labels, series, tips, every = 1, line = null }) {
  CHARTS[id] = { tips };
  const W = 360, H = 190, L = 44, R = 6, T = 10, Bm = 24;
  const pw = W - L - R, ph = H - T - Bm, n = labels.length;
  const lv = line ? line.values : [];
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values), ...lv));
  const lowest = Math.min(0, ...lv, ...series.flatMap((s) => s.values)), lo = lowest < 0 ? -niceMax(-lowest) : 0;
  const y = (v) => T + ph - ((v - lo) / (max - lo)) * ph, base = y(0);
  const band = pw / n, k = series.length, gap = 2;
  const bw = Math.max(1.5, Math.min(24, (band * 0.72 - gap * (k - 1)) / k));
  const groupW = bw * k + gap * (k - 1);
  let svg = (lo < 0 ? [lo, 0, max] : [0, max / 2, max]).map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${fmtCompact(v)}</text>`).join("");
  for (let i = 0; i < n; i++) {
    const x0 = L + band * i + (band - groupW) / 2;
    series.forEach((s, j) => {
      const v = s.values[i]; if (!v) return;
      const x = x0 + j * (bw + gap);
      // Rounded data end, square at the baseline (below it for negative values).
      if (v > 0) { const top = y(v), r = Math.min(4, bw / 2, base - top);
        svg += `<path class="s-${s.key}" d="M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${base}Z"/>`; }
      else { const bot = y(v), r = Math.min(4, bw / 2, bot - base);
        svg += `<path class="s-${s.key}" d="M${x},${base}V${bot - r}Q${x},${bot} ${x + r},${bot}H${x + bw - r}Q${x + bw},${bot} ${x + bw},${bot - r}V${base}Z"/>`; }
    });
    // The last label is forced only when it is far enough from the previous one not to overlap.
    if (i % every === 0 || (i === n - 1 && (n - 1) % every >= Math.max(1, every * 0.75))) svg += `<text class="tick" x="${L + band * i + band / 2}" y="${H - 7}" text-anchor="middle">${esc(labels[i])}</text>`;
    svg += `<rect class="hit" data-chart="${id}" data-i="${i}" x="${L + band * i}" y="${T}" width="${band}" height="${ph + Bm}" tabindex="0" role="button" aria-label="${esc(tips[i].title)}"/>`;
  }
  svg += `<line class="axis" x1="${L}" x2="${W - R}" y1="${base}" y2="${base}"/>`;
  if (line) {
    const cx = (i) => (L + band * i + band / 2).toFixed(1);
    svg += `<path class="ln s-${line.key}" d="${lv.map((v, i) => `${i ? "L" : "M"}${cx(i)},${y(v).toFixed(1)}`).join("")}"/>`;
    if (n <= 24) svg += lv.map((v, i) => `<circle class="dot s-${line.key}" cx="${cx(i)}" cy="${y(v).toFixed(1)}" r="2.6"/>`).join("");
    // Hit areas go on top of the line so tapping a month still works.
    svg = svg.replace(/(<rect class="hit"[^>]*\/>)/g, "") + [...svg.matchAll(/<rect class="hit"[^>]*\/>/g)].map((m) => m[0]).join("");
  }
  const keys = [...series.map((s) => `<span><i class="sw s-${s.key}"></i>${esc(s.name)}</span>`), ...(line ? [`<span><i class="lk s-${line.key}"></i>${esc(line.name)}</span>`] : [])];
  const legend = keys.length > 1 ? `<div class="legend">${keys.join("")}</div>` : "";
  return `${legend}<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de columnas">${svg}</svg><div class="tip" hidden></div></div>`;
}

// Stacked columns: stacks[i] = [{ slot, v }] bottom-up; colours are the category slots (c0–c7).
function stackChart(id, { labels, stacks, legend, tips, every = 1 }) {
  CHARTS[id] = { tips };
  const W = 360, H = 190, L = 44, R = 6, T = 10, Bm = 24;
  const pw = W - L - R, ph = H - T - Bm, n = labels.length;
  const max = niceMax(Math.max(0, ...stacks.map((st) => st.reduce((a, x) => a + x.v, 0))));
  const y = (v) => T + ph - (v / max) * ph;
  const band = pw / n, bw = Math.max(2, Math.min(26, band * 0.7));
  let svg = [0, max / 2, max].map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${fmtCompact(v)}</text>`).join("");
  for (let i = 0; i < n; i++) {
    const x = L + band * i + (band - bw) / 2;
    let acc = 0;
    stacks[i].forEach((seg, j) => {
      const y0 = y(acc), y1 = y(acc + seg.v); acc += seg.v;
      const last = j === stacks[i].length - 1, r = last ? Math.min(3, bw / 2, y0 - y1) : 0;
      // 1px surface gap between segments; only the top segment gets rounded corners.
      const top = y1 + (last ? 0 : 0.5), bot = y0 - (j ? 0.5 : 0);
      if (bot - top < 0.3) return;
      svg += `<path class="${seg.cls || "c" + seg.slot}" d="M${x},${bot}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${bot}Z"/>`;
    });
    if (i % every === 0) svg += `<text class="tick" x="${L + band * i + band / 2}" y="${H - 7}" text-anchor="middle">${esc(labels[i])}</text>`;
    svg += `<rect class="hit" data-chart="${id}" data-i="${i}" x="${L + band * i}" y="${T}" width="${band}" height="${ph + Bm}" tabindex="0" role="button" aria-label="${esc(tips[i].title)}"/>`;
  }
  svg += `<line class="axis" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
  const leg = legend.length ? `<div class="legend">${legend.map((l) => `<span><i class="sw ${l.cls || "c" + l.slot}"></i>${esc(l.name)}</span>`).join("")}</div>` : "";
  return `${leg}<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Columnas por categoría">${svg}</svg><div class="tip" hidden></div></div>`;
}

// Cumulative line chart with a crosshair. series: [{ key, name, values[] }] (null = no data yet).
// The first series is the current period (accent colour, end dot); the others are context in grey.
function lineChart(id, { n, series, labelAt, tipTitle, cur: money = null }) {
  const W = 360, H = 190, L = 44, R = 10, T = 12, Bm = 24, pw = W - L - R, ph = H - T - Bm;
  const vals = series.flatMap((s) => s.values.filter((v) => v != null));
  const hi = Math.max(0, ...vals), lowest = Math.min(0, ...vals);
  const max = niceMax(hi), lo = lowest < 0 ? -niceMax(-lowest) : 0;
  const x = (i) => L + (n > 1 ? (i * pw) / (n - 1) : pw / 2), y = (v) => T + ph - ((v - lo) / (max - lo)) * ph;
  CHARTS[id] = { kind: "line", n, series, tipTitle, L, pw, T, ph, W, H, max, lo, cur: money };
  // A negative tick too close to 0 would overlap it: then leave it out.
  let svg = (lo < 0 ? (y(lo) - y(0) < 14 ? [0, max] : [lo, 0, max]) : [0, max / 2, max]).map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${fmtCompact(v)}</text>`).join("");
  for (let i = 0; i < n; i++) { const l = labelAt(i); if (l) svg += `<text class="tick" x="${x(i)}" y="${H - 7}" text-anchor="middle">${esc(l)}</text>`; }
  svg += `<line class="axis" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>`;
  // Context series first so the current one is drawn on top.
  [...series].reverse().forEach((s) => {
    let d = "", pen = false;
    s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
    svg += `<path class="ln s-${s.key}" d="${d}"/>`;
  });
  const cur = series[0], last = cur.values.reduce((m, v, i) => (v != null ? i : m), -1);
  if (last >= 0) svg += `<circle class="dot s-${cur.key}" cx="${x(last)}" cy="${y(cur.values[last])}" r="4"/>`;
  svg += `<line class="xhair" x1="0" x2="0" y1="${T}" y2="${T + ph}" visibility="hidden"/>`;
  series.forEach((s, j) => (svg += `<circle class="dot hov s-${s.key}" data-s="${j}" r="4" visibility="hidden"/>`));
  svg += `<rect class="lhit" data-chart="${id}" x="${L}" y="${T}" width="${pw}" height="${ph + Bm}"/>`;
  const legend = `<div class="legend">${series.map((s) => `<span><i class="lk s-${s.key}"></i>${esc(s.name)}</span>`).join("")}</div>`;
  return `${legend}<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de líneas">${svg}</svg><div class="tip" hidden></div></div>`;
}

// Donut ("pie") chart. items: [{ name, value, slot }]; 2px surface gap between slices.
function donutChart(id, items, total, centerTop, centerBottom) {
  const R = 80, r = 54, C = 90;
  CHARTS[id] = { tips: items.map((it) => ({ title: it.name, rows: [["", `${Math.round((it.value / total) * 100)}%`, fmtMoney(it.value, S.baseCurrency)]] })) };
  let a0 = -Math.PI / 2, svg = "";
  const pt = (rad, a) => `${(C + rad * Math.cos(a)).toFixed(2)},${(C + rad * Math.sin(a)).toFixed(2)}`;
  items.forEach((it, i) => {
    const frac = it.value / total; if (frac <= 0) return;
    const a1 = a0 + Math.min(frac, 0.9999) * 2 * Math.PI, big = a1 - a0 > Math.PI ? 1 : 0;
    svg += `<path class="slice c${it.slot}" data-chart="${id}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(it.name)}"
      d="M${pt(R, a0)}A${R},${R} 0 ${big} 1 ${pt(R, a1)}L${pt(r, a1)}A${r},${r} 0 ${big} 0 ${pt(r, a0)}Z"/>`;
    a0 = a1;
  });
  svg += `<text class="dc-top" x="${C}" y="${C - 2}" text-anchor="middle">${esc(centerTop)}</text><text class="dc-bot" x="${C}" y="${C + 16}" text-anchor="middle">${esc(centerBottom)}</text>`;
  return `<div class="chart donut" id="${id}"><svg viewBox="0 0 180 180" role="img" aria-label="Gráfico circular">${svg}</svg><div class="tip" hidden></div></div>`;
}

function showTip(box, anchorX, t) {
  const tip = $(".tip", box);
  tip.replaceChildren();
  const head = document.createElement("b"); head.textContent = t.title; tip.append(head);
  t.rows.forEach(([key, label, value]) => {
    const row = document.createElement("div"); row.className = "tiprow";
    if (key) { const k = document.createElement("i"); k.className = "key " + (/^c\d$/.test(key) ? key : "s-" + key); row.append(k); }
    const v = document.createElement("strong"); v.textContent = value;
    const l = document.createElement("span"); l.textContent = label;
    row.append(v, l); tip.append(row);
  });
  tip.hidden = false;
  const bw = box.getBoundingClientRect().width;
  tip.style.left = Math.max(0, Math.min(bw - tip.offsetWidth, anchorX - tip.offsetWidth / 2)) + "px";
}
function bindCharts() {
  $$(".hit, .slice").forEach((h) => {
    const show = () => {
      const box = h.closest(".chart"), c = CHARTS[h.dataset.chart];
      $$(".on", box).forEach((x) => x.classList.remove("on")); h.classList.add("on");
      const br = box.getBoundingClientRect(), hr = h.getBoundingClientRect();
      showTip(box, hr.left - br.left + hr.width / 2, c.tips[+h.dataset.i]);
    };
    h.addEventListener("pointerenter", show); h.addEventListener("click", show); h.addEventListener("focus", show);
  });
  $$(".lhit").forEach((h) => {
    const box = h.closest(".chart"), svg = $("svg", box), c = CHARTS[h.dataset.chart];
    const move = (e) => {
      const r = svg.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * c.W;
      const i = Math.max(0, Math.min(c.n - 1, Math.round(((sx - c.L) / c.pw) * (c.n - 1))));
      const X = c.L + (c.n > 1 ? (i * c.pw) / (c.n - 1) : c.pw / 2);
      const xh = $(".xhair", svg); xh.setAttribute("x1", X); xh.setAttribute("x2", X); xh.setAttribute("visibility", "visible");
      $$(".dot.hov", svg).forEach((d) => {
        const v = c.series[+d.dataset.s].values[i];
        if (v == null) { d.setAttribute("visibility", "hidden"); return; }
        d.setAttribute("cx", X); d.setAttribute("cy", c.T + c.ph - ((v - (c.lo || 0)) / (c.max - (c.lo || 0))) * c.ph); d.setAttribute("visibility", "visible");
      });
      showTip(box, (X / c.W) * r.width, { title: c.tipTitle(i), rows: c.series.map((s) => [s.key, s.name, s.values[i] == null ? "—" : fmtMoney(s.values[i], c.cur || S.baseCurrency)]) });
    };
    h.addEventListener("pointermove", move); h.addEventListener("pointerdown", move);
  });
  $$(".chart").forEach((box) => box.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    $(".tip", box).hidden = true; $$(".on", box).forEach((x) => x.classList.remove("on"));
    $$(".xhair, .dot.hov", box).forEach((x) => x.setAttribute("visibility", "hidden"));
  }));
}

// Ranked horizontal bars (largest first, one hue). rows: [{ id, name, value, slot? }]
function rankBars(rows, type, total, attr, withIcon) {
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;
  return rows.map((r) => `<button class="rank" ${attr ? `${attr}="${esc(r.id)}"` : "disabled"}>
      <span class="rank-top"><span class="rank-name">${r.slot != null ? `<i class="sw c${r.slot}"></i>` : ""}${withIcon ? CAT_ICONS(r.id) : ""}<span>${esc(r.name)}</span></span><span class="rank-val"><b>${money0(r.value)}</b> <span class="mute">${total > 0 ? Math.round((r.value / total) * 100) : 0}%</span></span></span>
      <span class="rank-track"><span class="rank-bar s-${type}" style="width:${Math.max(0.5, (r.value / max) * 100)}%"></span></span>
      ${attr ? I.chev : ""}
    </button>`).join("");
}

const typeSeg = (withSavings) => `<div class="seg${withSavings ? " three" : ""}" role="tablist">
      <button role="tab" data-atype="expense" aria-selected="${ana.type === "expense"}">Gastos</button>
      <button role="tab" data-atype="income" aria-selected="${ana.type === "income"}">Ingresos</button>
      ${withSavings ? `<button role="tab" data-atype="savings" aria-selected="${ana.type === "savings"}">Ahorro</button>` : ""}
    </div>`;

async function viewAnalisis() {
  const head = `<h2>Análisis</h2>
    <div class="seg subnav" role="tablist">
      <button role="tab" data-aview="resumen" aria-selected="${ana.view === "resumen"}">Resumen</button>
      <button role="tab" data-aview="comparar" aria-selected="${ana.view === "comparar"}">Comparar</button>
    </div>`;
  if (ana.view !== "comparar" && ana.type === "savings") ana.type = "expense";
  return `<section class="view wrap">${head}${ana.view === "comparar" ? await viewComparar() : await viewResumen()}</section>`;
}

async function viewResumen() {
  const B = S.baseCurrency;
  const everything = await DB.all("transactions");
  const first = everything.reduce((m, t) => (!m || t.date < m ? t.date : m), null)?.slice(0, 7);
  const RANGES = rangeList(first);
  if (!RANGES.some(([k]) => k === ana.range)) ana.range = "6m";
  const months = rangeMonths(ana.range, first);
  const week = ana.range === "1w";
  const single = months.length === 1 || week, lastM = months[months.length - 1];
  const from = week ? mondayOf(todayISO()) : `${months[0]}-01`, to = week ? addDaysISO(from, 6) : `${lastM}-31`;
  const { rows, missing, nMissing } = convertAll(everything.filter((t) => t.date >= from && t.date <= to));
  const slots = colorSlots(convertAll(everything).rows);
  const sum = (f) => rows.filter(f).reduce((a, r) => a + r.v, 0);
  const exp = sum((r) => r.t.type === "expense"), inc = sum((r) => r.t.type === "income"), net = inc - exp;

  const periodLabel = week ? `Semana del ${dayShort(from)} al ${dayShort(to)}` : /^y\d{4}$/.test(ana.range) ? `Año ${ana.range.slice(1)}` : single ? monthLong(months[0])
    : `${monthShort(months[0])}${months[0].slice(0, 4) !== lastM.slice(0, 4) ? " " + months[0].slice(0, 4) : ""} – ${monthLong(lastM)}`;
  const filters = `<p class="sub">${periodLabel} · en ${B}</p><div class="filters">
    <div class="chips scroll" id="ranges" role="tablist">${RANGES.map(([k, l]) => `<button class="chip ${ana.range === k ? "on" : ""}" data-range="${k}" role="tab" aria-selected="${ana.range === k}">${l}</button>`).join("")}</div>
  </div>`;
  if (!rows.length) return `${filters}${missingNote(missing, nMissing)}<div class="card empty"><p><b>Sin movimientos en este periodo.</b></p><p class="mute">Apunta gastos e ingresos en la pestaña Entrada y aquí verás el desglose.</p></div>`;

  const kpis = [
    ["Gastos", money0(exp), ""], ["Ingresos", money0(inc), ""],
    ["Neto", fmtMoney(net, B, true).replace(" " + B, ""), net >= 0 ? "pos" : "neg"],
    ["Tasa de ahorro", inc > 0 ? Math.round((net / inc) * 100) + "%" : "—", inc > 0 ? (net >= 0 ? "pos" : "neg") : ""],
  ];
  if (!single) kpis.push(["Gasto medio al mes", money0(exp / months.length), ""]);
  if (week) kpis.push(["Gasto medio al día", money0(exp / Math.max(1, Math.min(7, Math.round((parseISO(todayISO()) - parseISO(from)) / 864e5) + 1))), ""]);

  // Trend: per month or per week (gastos vs ingresos), or per day when looking at a single month.
  let trend;
  const twoSeries = (per) => [{ key: "expense", name: "Gastos", values: per.map((x) => x.e) }, { key: "income", name: "Ingresos", values: per.map((x) => x.i) }];
  const tipRows = (x) => [["expense", "gastos", fmtMoney(x.e, B)], ["income", "ingresos", fmtMoney(x.i, B)], ["", "neto", fmtMoney(x.i - x.e, B, true)]];
  if (!single) {
    if (months.length >= 12) ana.gran = "month";
    const granSeg = months.length >= 12 ? "" : `<div class="seg mini" role="tablist">
      <button role="tab" data-gran="month" aria-selected="${ana.gran === "month"}">Por mes</button>
      <button role="tab" data-gran="week" aria-selected="${ana.gran === "week"}">Por semana</button></div>`;
    if (ana.gran === "week") {
      const weeks = [];
      for (let w = mondayOf(from), end = `${lastM}-${pad(daysIn(lastM))}`; w <= end; w = addDaysISO(w, 7)) weeks.push({ w, e: 0, i: 0 });
      const idx = Object.fromEntries(weeks.map((x, k) => [x.w, k]));
      rows.forEach(({ t, v }) => { const x = weeks[idx[mondayOf(t.date)]]; if (x) t.type === "expense" ? (x.e += v) : (x.i += v); });
      const avgE = exp / weeks.length;
      trend = `<h3>Evolución semanal</h3><div class="card">${granSeg}
        ${columnChart("trend", {
          labels: weeks.map((x) => dayShort(x.w) + (weeks.length > 30 ? " " + x.w.slice(2, 4) : "")), series: twoSeries(weeks),
          tips: weeks.map((x) => ({ title: `Semana del ${dayShort(x.w)} ${x.w.slice(0, 4)}`, rows: tipRows(x) })),
          every: Math.max(1, Math.ceil(weeks.length / 5)),
        })}
        <p class="hint">Gasto medio por semana: <b>${fmtMoney(avgE, B)}</b> · ${weeks.length} semanas</p></div>`;
    } else if (ana.range === "all" || /^from\d{4}$/.test(ana.range)) {
      // Since a year, or everything: one column per year, plus the savings line.
      const today = todayISO(), y0 = +months[0].slice(0, 4), y1 = +lastM.slice(0, 4);
      const firstData = rows.reduce((m, r) => (r.t.date < m ? r.t.date : m), "9999");
      const per = []; for (let y = y0; y <= y1; y++) per.push({ y, e: 0, i: 0 });
      rows.forEach(({ t, v }) => { const x = per[+t.date.slice(0, 4) - y0]; if (x) t.type === "expense" ? (x.e += v) : (x.i += v); });
      // Years that aren't complete: the current one, and the first one if the data starts after January.
      const partial = (y) => y === +today.slice(0, 4) || (y === +firstData.slice(0, 4) && firstData.slice(5, 7) > "01");
      const yLabel = (y) => `${String(y).slice(2)}${partial(y) ? "*" : ""}`;
      const yTitle = (y) => `${y}${y === +today.slice(0, 4) ? " (hasta hoy)" : partial(y) ? " (incompleto)" : ""}`;
      const notes = per.filter((x) => partial(x.y)).map((x) => (x.y === +today.slice(0, 4) ? `${x.y} va hasta hoy` : `${x.y} empieza en ${monthLong(firstData.slice(0, 7)).split(" ")[0]}`));
      trend = `<h3>Evolución anual</h3><div class="card">
        ${columnChart("trend", {
          labels: per.map((x) => yLabel(x.y)), series: twoSeries(per),
          line: { key: "savings", name: "Ahorro", values: per.map((x) => x.i - x.e) },
          tips: per.map((x) => ({ title: yTitle(x.y), rows: tipRows(x) })),
        })}
        ${notes.length ? `<p class="hint">* ${notes.join("; ")}.</p>` : ""}
        <details class="tablev"><summary>Ver tabla</summary><table><thead><tr><th>Año</th><th>Gastos</th><th>Ingresos</th><th>Neto</th></tr></thead><tbody>
          ${per.map((x) => `<tr><td>${x.y}${partial(x.y) ? "*" : ""}</td><td>${fmtCompact(x.e)}</td><td>${fmtCompact(x.i)}</td><td>${(x.i - x.e >= 0 ? "+" : "−") + fmtCompact(Math.abs(x.i - x.e))}</td></tr>`).join("")}
        </tbody></table></details></div>`;
      if (ana.range === "all") {
        const best = per.reduce((b, x) => (!partial(x.y) && (!b || x.i - x.e > b.i - b.e) ? x : b), null);
        trend += `<h3>Ahorro anual</h3><div class="card">
          ${columnChart("ysav", {
            labels: per.map((x) => yLabel(x.y)), series: [{ key: "savings", name: "Ahorro del año", values: per.map((x) => x.i - x.e) }],
            tips: per.map((x) => ({ title: yTitle(x.y), rows: [["savings", `ahorro${x.i > 0 ? ` (${Math.round(((x.i - x.e) / x.i) * 100)}% de los ingresos)` : ""}`, fmtMoney(x.i - x.e, B, true)]] })),
          })}
          ${best ? `<p class="hint">Tu mejor año completo: <b>${best.y}</b>, con ${fmtMoney(best.i - best.e, B)} ahorrados.</p>` : ""}</div>`;
      }
      // Cumulative savings, month by month.
      const pm = months.map((m) => ({ m, e: 0, i: 0 }));
      const mi = Object.fromEntries(months.map((m, k) => [m, k]));
      rows.forEach(({ t, v }) => { const x = pm[mi[t.date.slice(0, 7)]]; if (x) t.type === "expense" ? (x.e += v) : (x.i += v); });
      let acc = 0;
      const cum = pm.map((x) => (acc += x.i - x.e));
      const every = Math.max(1, Math.ceil(pm.length / 6));
      trend += `<h3>Ahorro acumulado</h3><div class="card">
        ${lineChart("cumsav", {
          n: pm.length, series: [{ key: "savings", name: "Ahorro acumulado", values: cum }],
          labelAt: (i) => (i % every === 0 ? `${monthShort(pm[i].m)} ${pm[i].m.slice(2, 4)}` : ""), tipTitle: (i) => capFirst(monthLong(pm[i].m)),
        })}
        <p class="hint">Desde ${monthLong(pm[0].m)} has ahorrado <b>${fmtMoney(acc, B, true)}</b>: ingresos menos gastos, mes a mes.</p></div>`;
    } else {
      const mLabel = (m) => (months.length > 12 ? `${monthShort(m)} ${m.slice(2, 4)}` : monthShort(m));
      const per = months.map((m) => ({ m, e: 0, i: 0 }));
      rows.forEach(({ t, v }) => { const x = per[months.indexOf(t.date.slice(0, 7))]; if (x) t.type === "expense" ? (x.e += v) : (x.i += v); });
      trend = `<h3>Evolución mensual</h3><div class="card">${granSeg}
        ${columnChart("trend", {
          labels: per.map((x) => mLabel(x.m)), series: twoSeries(per),
          line: { key: "savings", name: "Ahorro", values: per.map((x) => x.i - x.e) },
          tips: per.map((x) => ({ title: monthLong(x.m), rows: tipRows(x) })),
          every: months.length > 12 ? Math.ceil(months.length / 6) : months.length > 8 ? 2 : 1,
        })}
        <details class="tablev"><summary>Ver tabla</summary><table><thead><tr><th>Mes</th><th>Gastos</th><th>Ingresos</th><th>Neto</th></tr></thead><tbody>
          ${per.map((x) => `<tr><td>${mLabel(x.m)}</td><td>${fmtCompact(x.e)}</td><td>${fmtCompact(x.i)}</td><td>${(x.i - x.e >= 0 ? "+" : "−") + fmtCompact(Math.abs(x.i - x.e))}</td></tr>`).join("")}
        </tbody></table></details></div>`;
    }
  } else {
    // Day by day (a month or this week), each bar split by category of the selected type.
    const days = []; for (let d = from; d <= to; d = addDaysISO(d, 1)) days.push(d);
    const di = Object.fromEntries(days.map((d, i) => [d, i]));
    const perDay = days.map(() => ({}));
    const catTot = {};
    rows.forEach(({ t, v }) => {
      if (t.type !== ana.type || di[t.date] == null) return;
      const k = slots[t.categoryId] ? t.categoryId : "_rest";
      perDay[di[t.date]][k] = (perDay[di[t.date]][k] || 0) + v; catTot[k] = (catTot[k] || 0) + v;
    });
    const order = Object.keys(catTot).sort((a, b) => (a === "_rest") - (b === "_rest") || catTot[b] - catTot[a]);
    const slotOf = (k) => (k === "_rest" ? 0 : slots[k]);
    const nameOf = (k) => (k === "_rest" ? "Resto" : catName(k));
    trend = `<h3>${TYPE_LABEL[ana.type]} por día</h3><div class="card">
      ${stackChart("trend", {
        labels: days.map((d) => (week ? `${WEEKDAYS[di[d]]} ${+d.slice(8)}` : String(+d.slice(8)))),
        stacks: perDay.map((o) => order.filter((k) => o[k] > 0).map((k) => ({ slot: slotOf(k), v: o[k] }))),
        legend: order.map((k) => ({ slot: slotOf(k), name: nameOf(k) })),
        tips: perDay.map((o, i) => {
          const parts = order.filter((k) => o[k] > 0);
          const total = parts.reduce((a, k) => a + o[k], 0);
          return { title: parseISO(days[i]).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" }),
            rows: [...parts.map((k) => ["c" + slotOf(k), nameOf(k), fmtMoney(o[k], B)]), ["", "total", fmtMoney(total, B)]] };
        }),
        every: week ? 1 : 5,
      })}</div>`;
  }

  // Breakdown by category: donut + ranked list (or drill-down into one category).
  const ofType = rows.filter((r) => r.t.type === ana.type);
  const totalType = ofType.reduce((a, r) => a + r.v, 0);
  let breakdown;
  const cat = ana.cat && CATS.find((c) => c.id === ana.cat && c.type === ana.type);
  if (!cat) {
    const byCat = {};
    ofType.forEach(({ t, v }) => (byCat[t.categoryId] = (byCat[t.categoryId] || 0) + v));
    const list = Object.entries(byCat).map(([id, value]) => ({ id, name: catName(id), value, slot: slots[id] || 0 })).sort((a, b) => b.value - a.value);
    // Donut: coloured categories keep their own slice; grey ones are merged into "Resto".
    const coloured = list.filter((x) => x.slot), rest = list.filter((x) => !x.slot).reduce((a, x) => a + x.value, 0);
    const slices = [...coloured, ...(rest > 0 ? [{ name: "Resto", value: rest, slot: 0 }] : [])];
    breakdown = `<h3>${TYPE_LABEL[ana.type]} por categoría</h3>
      <div class="card">${list.length ? `${donutChart("pie", slices, totalType, money0(totalType), B)}
        ${rankBars(list, ana.type, totalType, "data-drill", true)}<p class="hint">Toca una categoría para ver el detalle.${rest > 0 ? " En el gráfico, las categorías en gris se agrupan en «Resto»." : ""}</p>`
        : `<p class="mute">Sin ${TYPE_LABEL[ana.type].toLowerCase()} en este periodo.</p>`}</div>`;
  } else {
    const inCat = ofType.filter((r) => r.t.categoryId === cat.id);
    const catTotal = inCat.reduce((a, r) => a + r.v, 0);
    const bySub = {};
    inCat.forEach(({ t, v }) => { const k = t.subId || "_"; bySub[k] = (bySub[k] || 0) + v; });
    const subs = Object.entries(bySub).map(([id, value]) => ({ id, name: id === "_" ? "Sin subcategoría" : catName(id), value })).sort((a, b) => b.value - a.value);
    let catTrend = "";
    if (!single) {
      const mLabel = (m) => (months.length > 12 ? `${monthShort(m)} ${m.slice(2, 4)}` : monthShort(m));
      const per = months.map((m) => inCat.filter((r) => r.t.date.startsWith(m)).reduce((a, r) => a + r.v, 0));
      catTrend = `<p class="lbl">Por mes</p>${columnChart("cattrend", {
        labels: months.map(mLabel), series: [{ key: ana.type, name: cat.name, values: per }],
        tips: months.map((m, i) => ({ title: monthLong(m), rows: [[ana.type, cat.name, fmtMoney(per[i], B)]] })),
        every: months.length > 12 ? Math.ceil(months.length / 6) : months.length > 8 ? 2 : 1,
      })}`;
    }
    const top = inCat.sort((a, b) => b.v - a.v).slice(0, 5).map((r) => r.t);
    breakdown = `<h3>${TYPE_LABEL[ana.type]} por categoría</h3>
      <div class="card drill">
        <button class="linkbtn back" id="undrill">${I.back} Todas las categorías</button>
        <div class="drill-head"><b>${CAT_ICONS(cat.id)}${esc(cat.name)}</b><span><b>${fmtMoney(catTotal, B)}</b> <span class="mute">${totalType > 0 ? Math.round((catTotal / totalType) * 100) : 0}% del total</span></span></div>
        ${single ? "" : `<p class="mute small">Media: ${fmtMoney(catTotal / months.length, B)} al mes</p>`}
        ${subs.length > 1 || subs[0]?.id !== "_" ? `<p class="lbl">Por subcategoría</p>${rankBars(subs, ana.type, catTotal)}` : ""}
        ${catTrend}
        <p class="lbl">Movimientos más grandes</p>
      </div>
      <div class="card list">${top.map((t) => txRow(t, fmtDay(t.date))).join("")}</div>`;
  }

  return `${filters}${missingNote(missing, nMissing)}
    <div class="kpis">${kpis.map(([l, v, c]) => `<div class="kpi"><span class="tl">${l}</span><b class="${c}">${v}</b></div>`).join("")}</div>
    ${trend}
    ${typeSeg()}
    ${breakdown}`;
}

// Per-category comparison rows: current vs previous, biggest differences first.
function savingsTable(curRows, prevRows, curLabel, prevLabel) {
  const tot = (rs, k) => rs.filter((r) => r.t.type === k).reduce((a, r) => a + Math.abs(r.v), 0);
  const [ci, ce, pi, pe] = [tot(curRows, "income"), tot(curRows, "expense"), tot(prevRows, "income"), tot(prevRows, "expense")];
  // Below −100% (income almost nil, e.g. early in the month before payday) a rate says nothing.
  const ok = (i, e) => i > 0 && (i - e) / i >= -1;
  const rate = (i, e) => (ok(i, e) ? Math.round(((i - e) / i) * 100) + "%" : "—");
  const row = (name, icon, a, b, delta) => `<div class="cmp-row"><span class="cmp-name">${icon}<span>${name}</span></span>
      <span>${a}</span><span class="mute">${b}</span>${delta}</div>`;
  const rateDelta = () => {
    if (!(ok(ci, ce) && ok(pi, pe))) return `<span class="delta">—</span>`;
    const d = Math.round(((ci - ce) / ci - (pi - pe) / pi) * 100);
    return `<span class="delta ${d > 0 ? "good" : d < 0 ? "bad" : ""}">${d > 0 ? "▲ +" : d < 0 ? "▼ −" : "= "}${Math.abs(d)} pp</span>`;
  };
  return `<div class="cmp"><div class="cmp-row cmp-head"><span></span><span>${esc(curLabel)}</span><span>${esc(prevLabel)}</span><span></span></div>
    ${row("Ingresos", `<i class="sw s-income"></i>`, fmtCompact(ci), fmtCompact(pi), deltaBadge(ci, pi, "income"))}
    ${row("Gastos", `<i class="sw s-expense"></i>`, fmtCompact(ce), fmtCompact(pe), deltaBadge(ce, pe, "expense"))}
    ${row("<b>Ahorro</b>", `<i class="sw s-savings"></i>`, `<b>${fmtCompact(ci - ce)}</b>`, fmtCompact(pi - pe), savingsDelta(ci - ce, pi - pe))}
    ${row("% ahorro", `<i class="sw"></i>`, rate(ci, ce), rate(pi, pe), rateDelta())}</div>`;
}

function compareTable(curRows, prevRows, type, curLabel, prevLabel) {
  const a = {}, b = {};
  curRows.forEach(({ t, v }) => (a[t.categoryId] = (a[t.categoryId] || 0) + v));
  prevRows.forEach(({ t, v }) => (b[t.categoryId] = (b[t.categoryId] || 0) + v));
  const ids = [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .map((id) => ({ id, cur: a[id] || 0, prev: b[id] || 0 }))
    .sort((x, y) => Math.abs(y.cur - y.prev) - Math.abs(x.cur - x.prev));
  if (!ids.length) return `<p class="mute">Sin ${TYPE_LABEL[type].toLowerCase()} en ninguno de los dos periodos.</p>`;
  return `<div class="cmp"><div class="cmp-row cmp-head"><span>Categoría</span><span>${esc(curLabel)}</span><span>${esc(prevLabel)}</span><span></span></div>
    ${ids.map((r) => `<div class="cmp-row"><span class="cmp-name">${CAT_ICONS(r.id)}<span>${esc(catName(r.id))}</span></span>
      <span>${fmtCompact(r.cur)}</span><span class="mute">${fmtCompact(r.prev)}</span>${deltaBadge(r.cur, r.prev, type)}</div>`).join("")}</div>`;
}

async function viewComparar() {
  const B = S.baseCurrency, type = ana.type, today = todayISO();
  const Y = +today.slice(0, 4), cm = today.slice(0, 7), lm = shiftMonth(cm, -1), D = +today.slice(8);
  const all = await DB.range("transactions", "date", "0000-01-01", `${Y}-12-31`);
  const sav = type === "savings";
  const conv = convertAll(all.filter((t) => (sav || t.type === type) && t.date <= today));
  const { missing, nMissing } = conv;
  // For savings, income counts positive and expenses negative, so every sum below is the net.
  const rows = sav ? conv.rows.map((r) => ({ t: r.t, v: r.t.type === "income" ? r.v : -r.v })) : conv.rows;
  const lower = TYPE_LABEL[type].toLowerCase();
  const badge = (a, b) => (sav ? savingsDelta(a, b) : deltaBadge(a, b, type));
  const table = (a, b, la, lb) => (sav ? savingsTable(a, b, la, lb) : compareTable(a, b, type, la, lb));

  // ----- Mes en curso vs mes pasado, al mismo día -----
  const lmDays = daysIn(lm), dCut = Math.min(D, lmDays);
  const lmCut = `${lm}-${pad(dCut)}`;
  const curM = rows.filter((r) => r.t.date.startsWith(cm)), prevM = rows.filter((r) => r.t.date.startsWith(lm));
  const prevMToDate = prevM.filter((r) => r.t.date <= lmCut);
  const sumR = (rs) => rs.reduce((a, r) => a + r.v, 0);
  const mtd = sumR(curM), lmtd = sumR(prevMToDate), lmFull = sumR(prevM);
  const nDays = Math.max(daysIn(cm), lmDays);
  const cumul = (rs, len, upto) => { const per = Array(len).fill(0); rs.forEach((r) => (per[+r.t.date.slice(8) - 1] += r.v)); let s = 0; return per.map((v, i) => (i < upto ? (s += v) : null)); };
  const curLine = cumul(curM, nDays, D), prevLine = cumul(prevM, nDays, lmDays);
  const mName = (ym) => parseISO(ym + "-01").toLocaleDateString("es-ES", { month: "long" });
  const projected = D > 0 ? (mtd / D) * daysIn(cm) : 0;
  const mtdBlock = `<h3>Este mes vs mes pasado</h3>
    <div class="card">
      <div class="cmp-kpis">
        <div><span class="tl">${mName(cm)} (a día ${D})</span><b>${money0(mtd)}</b>${badge(mtd, lmtd)}</div>
        <div><span class="tl">${mName(lm)} a día ${dCut}</span><b class="mute2">${money0(lmtd)}</b><span class="mute small">Mes completo: ${money0(lmFull)}</span></div>
      </div>
      <p class="hint">${sav
        ? `${mtd >= 0 ? `Llevas ${fmtMoney(mtd, B)} ahorrados` : `Llevas ${fmtMoney(-mtd, B)} más gastados que ingresados`} este mes: ${fmtMoney(Math.abs(mtd - lmtd), B)} ${mtd >= lmtd ? "mejor" : "peor"} que el mes pasado a estas alturas.`
        : mtd <= lmtd === (type === "expense")
        ? `Vas ${type === "expense" ? "por debajo" : "por encima"} del mes pasado: ${fmtMoney(Math.abs(mtd - lmtd), B)} de diferencia a estas alturas.`
        : `Vas ${type === "expense" ? "por encima" : "por debajo"} del mes pasado: ${fmtMoney(Math.abs(mtd - lmtd), B)} de diferencia a estas alturas.`}
        ${type === "expense" ? ` A este ritmo cerrarías el mes en unos <b>${money0(projected)} ${B}</b>.` : ""}</p>
      ${lineChart("mtd", {
        n: nDays, series: [{ key: type, name: `${mName(cm)} (acumulado)`, values: curLine }, { key: "prev", name: mName(lm), values: prevLine }],
        labelAt: (i) => ([0, 4, 9, 14, 19, 24, 29].includes(i) ? String(i + 1) : ""), tipTitle: (i) => `Día ${i + 1}`,
      })}
      <p class="lbl">${sav ? "Desglose" : "Por categoría"} (hasta el día ${D})</p>
      ${table(curM, prevMToDate, mName(cm).slice(0, 3), mName(lm).slice(0, 3))}
    </div>`;

  // ----- Año en curso vs año pasado, a la misma fecha -----
  const md = today.slice(5) === "02-29" ? "02-28" : today.slice(5);
  const lyCut = `${Y - 1}-${md}`;
  const curY = rows.filter((r) => r.t.date.startsWith(String(Y))), prevY = rows.filter((r) => r.t.date.startsWith(String(Y - 1)));
  const prevYToDate = prevY.filter((r) => r.t.date <= lyCut);
  const ytd = sumR(curY), lytd = sumR(prevYToDate), lyFull = sumR(prevY);
  // Day-of-year index on a 365-day axis.
  const doy = (iso) => Math.min(364, Math.round((parseISO(iso) - new Date(+iso.slice(0, 4), 0, 1)) / 864e5));
  const cumY = (rs, upto) => { const per = Array(365).fill(0); rs.forEach((r) => (per[doy(r.t.date)] += r.v)); let s = 0; return per.map((v, i) => (i <= upto ? (s += v) : null)); };
  const todayIdx = doy(today);
  const yLines = [cumY(curY, todayIdx), cumY(prevY, 364)];
  const monthStarts = Array.from({ length: 12 }, (_, m) => doy(`${Y - 1}-${pad(m + 1)}-01`));
  const ytdBlock = `<h3>Este año vs año pasado</h3>
    <div class="card">
      <div class="cmp-kpis">
        <div><span class="tl">${Y} hasta hoy</span><b>${money0(ytd)}</b>${badge(ytd, lytd)}</div>
        <div><span class="tl">${Y - 1} al ${dayShort(lyCut)}</span><b class="mute2">${money0(lytd)}</b><span class="mute small">Año completo: ${money0(lyFull)}</span></div>
      </div>
      ${lineChart("ytd", {
        n: 365, series: [{ key: type, name: `${Y} (acumulado)`, values: yLines[0] }, { key: "prev", name: String(Y - 1), values: yLines[1] }],
        labelAt: (i) => { const m = monthStarts.indexOf(i); return m >= 0 && m % 2 === 0 ? monthShort(`${Y}-${pad(m + 1)}`) : ""; },
        tipTitle: (i) => { const d = new Date(Y - 1, 0, 1 + i); return d.toLocaleDateString("es-ES", { day: "numeric", month: "long" }); },
      })}
      <p class="lbl">${sav ? "Desglose" : "Por categoría"} (1 ene – ${dayShort(today)})</p>
      ${table(curY, prevYToDate, String(Y), String(Y - 1))}
    </div>`;

  // ----- Este año vs todos los años anteriores, a la misma fecha -----
  const years = [...new Set(rows.map((r) => +r.t.date.slice(0, 4)))].filter((y) => y < Y).sort((a, b) => b - a);
  let yearsBlock = "";
  if (years.length > 1) {
    const ySeries = [{ key: type, name: String(Y), values: yLines[0] }].concat(years.map((y, i) => {
      const rs = rows.filter((r) => r.t.date.startsWith(String(y)));
      // A year the data starts partway through: no line (and no %) before its first movement.
      const start = rs.reduce((m, r) => Math.min(m, doy(r.t.date)), 364), partial = start > 31;
      const values = cumY(rs, 364).map((v, d) => (partial && d < start ? null : v));
      return { key: `y${Math.min(i + 1, 5)}`, name: String(y), values, rs, partial };
    }));
    const firstPartial = ySeries.find((s) => s.partial);
    const atDate = (rs, y) => sumR(rs.filter((r) => r.t.date <= `${y}-${md}`));
    const yrow = (name, key, a, full, delta) => `<div class="cmp-row"><span class="cmp-name"><i class="sw s-${key}"></i><span>${name}</span></span>
      <span>${a}</span><span class="mute">${full}</span>${delta}</div>`;
    yearsBlock = `<h3>Este año vs años anteriores</h3>
    <div class="card">
      ${lineChart("years", {
        n: 365, series: ySeries.map(({ key, name, values }) => ({ key, name, values })),
        labelAt: (i) => { const m = monthStarts.indexOf(i); return m >= 0 && m % 2 === 0 ? monthShort(`${Y}-${pad(m + 1)}`) : ""; },
        tipTitle: (i) => { const d = new Date(Y - 1, 0, 1 + i); return d.toLocaleDateString("es-ES", { day: "numeric", month: "long" }); },
      })}
      <p class="lbl">Acumulado al ${dayShort(today)} de cada año</p>
      <div class="cmp"><div class="cmp-row cmp-head"><span>Año</span><span>A esta fecha</span><span>Año completo</span><span>${Y} vs</span></div>
        ${yrow(`<b>${Y}</b>`, type, `<b>${fmtCompact(ytd)}</b>`, "en curso", `<span class="delta"></span>`)}
        ${ySeries.slice(1).map((s) => { const v = atDate(s.rs, s.name); return yrow(s.partial ? `${s.name}*` : s.name, s.key, fmtCompact(v), fmtCompact(sumR(s.rs)), s.partial ? `<span class="delta">—</span>` : badge(ytd, v)); }).join("")}
      </div>
      ${firstPartial ? `<p class="hint">* Tus datos de ${firstPartial.name} empiezan a mitad de año, así que no es comparable con un año completo.</p>` : ""}
    </div>`;
  }

  // ----- Por año, en columnas apiladas (años completos; el actual hasta hoy) -----
  const allYears = [...new Set(rows.map((r) => +r.t.date.slice(0, 4)))].sort((a, b) => a - b);
  let stackBlock = "";
  if (allYears.length > 1) {
    const firstDate = rows.reduce((m, r) => (r.t.date < m ? r.t.date : m), "9999");
    const partialY = (y) => y === Y || (y === +firstDate.slice(0, 4) && firstDate.slice(5, 7) > "01");
    const labels = allYears.map((y) => `${String(y).slice(2)}${partialY(y) ? "*" : ""}`);
    let stacks, legend, tips;
    if (sav) {
      // Each year's income, split into what was spent and what was saved.
      const per = allYears.map((y) => {
        const rs = conv.rows.filter((r) => r.t.date.startsWith(String(y)));
        const inc = rs.filter((r) => r.t.type === "income").reduce((a, r) => a + r.v, 0), exp = rs.filter((r) => r.t.type === "expense").reduce((a, r) => a + r.v, 0);
        return { inc, exp, s: inc - exp };
      });
      stacks = per.map((p) => [{ cls: "s-expense", v: p.exp }, { cls: "s-savings", v: Math.max(0, p.s) }]);
      legend = [{ cls: "s-expense", name: "Gastado" }, { cls: "s-savings", name: "Ahorrado" }];
      tips = per.map((p, i) => ({ title: `${allYears[i]}${partialY(allYears[i]) ? (allYears[i] === Y ? " (hasta hoy)" : " (incompleto)") : ""}`,
        rows: [["income", "ingresos", fmtMoney(p.inc, B)], ["expense", "gastado", fmtMoney(p.exp, B)], ["savings", `ahorrado${p.inc > 0 ? ` (${Math.round((p.s / p.inc) * 100)}%)` : ""}`, fmtMoney(p.s, B)]] }));
    } else {
      const slots = colorSlots(rows);
      const per = allYears.map(() => ({})), tot = {};
      rows.forEach((r) => { const k = slots[r.t.categoryId] ? r.t.categoryId : "_rest", i = allYears.indexOf(+r.t.date.slice(0, 4)); per[i][k] = (per[i][k] || 0) + r.v; tot[k] = (tot[k] || 0) + r.v; });
      const order = Object.keys(tot).sort((a, b) => (a === "_rest") - (b === "_rest") || tot[b] - tot[a]);
      const slotOf = (k) => (k === "_rest" ? 0 : slots[k]), nameOf = (k) => (k === "_rest" ? "Resto" : catName(k));
      stacks = per.map((o) => order.filter((k) => o[k] > 0).map((k) => ({ slot: slotOf(k), v: o[k] })));
      legend = order.map((k) => ({ slot: slotOf(k), name: nameOf(k) }));
      tips = per.map((o, i) => { const parts = order.filter((k) => o[k] > 0), total = parts.reduce((a, k) => a + o[k], 0);
        return { title: `${allYears[i]}${partialY(allYears[i]) ? (allYears[i] === Y ? " (hasta hoy)" : " (incompleto)") : ""}`,
          rows: [...parts.map((k) => ["c" + slotOf(k), nameOf(k), fmtMoney(o[k], B)]), ["", "total", fmtMoney(total, B)]] }; });
    }
    const partials = allYears.filter(partialY).map((y) => (y === Y ? `${y} va hasta hoy` : `${y} está incompleto en tus datos`));
    stackBlock = `<h3>${sav ? "Ahorro" : TYPE_LABEL[type]} por año</h3>
    <div class="card">
      ${stackChart("ystack", { labels, stacks, legend, tips })}
      <p class="hint">${sav ? "Cada columna son los ingresos del año: la parte naranja se gastó y la verde se ahorró. " : "Años completos, por categoría. "}* ${partials.join("; ")}.</p>
    </div>`;
  }

  return `<p class="sub">Comparado al mismo día · ${sav ? "ahorro (ingresos − gastos)" : lower} en ${B}</p>${typeSeg(true)}${missingNote(missing, nMissing)}${mtdBlock}${ytdBlock}${yearsBlock}${stackBlock}`;
}

function bindAnalisis() {
  $$("[data-aview]").forEach((b) => (b.onclick = () => { ana.view = b.dataset.aview; render(); }));
  $$("[data-range]").forEach((b) => (b.onclick = () => { ana.range = b.dataset.range; render(); }));
  // Keep the selected period chip visible in the scrolling row.
  const on = $("#ranges .chip.on"); if (on) { const r = on.parentElement; r.scrollLeft = on.offsetLeft - (r.clientWidth - on.offsetWidth) / 2; }
  $$("[data-gran]").forEach((b) => (b.onclick = () => { ana.gran = b.dataset.gran; render(); }));
  $$("[data-atype]").forEach((b) => (b.onclick = () => { if (ana.type !== b.dataset.atype) { ana.type = b.dataset.atype; ana.cat = null; render(); } }));
  $$("[data-drill]").forEach((b) => (b.onclick = () => { ana.cat = b.dataset.drill; render().then(() => $("#undrill")?.closest(".card").scrollIntoView({ block: "start" })); }));
  $("#undrill") && ($("#undrill").onclick = () => { ana.cat = null; render(); });
  $$("[data-tx]").forEach((b) => (b.onclick = async () => openTxForm(await DB.get("transactions", b.dataset.tx))));
  bindCharts();
}

/* ---------- presupuesto (bottom-up, por partidas) ---------- */
// The plan is a list of line items ("partidas") kept in the "budgets" store:
//   { id: "item:…", kind: "item", type, categoryId, subId|null, name, amount, currency,
//     repeat: "monthly"|"months"|"once", months: [1..12], start: "YYYY-MM", end: "YYYY-MM"|null,
//     skip: ["YYYY-MM"], payDay: 1–31|null, createdAt }
// A category's budget for a month is the sum of its items active that month.
// payDay = paid in one go on that day of the month (rent on the 1st, taxes on the 6th); null = spread
// evenly over the days of the month (food). Expected spending at any date follows from that. Previously:
// day 10 of a 30-day month a third of it is expected to be gone.
let bud = { month: todayISO().slice(0, 7), type: "expense" };
const budHist = { undo: [], redo: [] };

const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const shortYM = (ym) => `${MONTHS_SHORT[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Default pay day: rent and the first child's nursery on the 1st, taxes on the 6th, everything else day by day.
function defaultPayDay(catId, subId) {
  if (subId === "exp:vivienda/alquiler" || subId === "exp:educacion/hijo-1-guarderia") return 1;
  if (catId === "exp:impuestos") return 6;
  return null;
}
async function loadItems() {
  const all = await DB.all("budgets");
  const toMigrate = all.filter((b) => b.kind === "item" && !("payDay" in b));
  if (toMigrate.length) {
    toMigrate.forEach((b) => { b.payDay = defaultPayDay(b.categoryId, b.subId); delete b.fixed; });
    await DB.putMany("budgets", toMigrate);
  }
  // The first version stored one total per month and category; those were only averages, so they go.
  const old = all.filter((b) => b.kind !== "item");
  if (old.length) await DB.delMany("budgets", old.map((b) => b.id));
  return all.filter((b) => b.kind === "item");
}
const activeIn = (it, ym) => ym >= it.start && (!it.end || ym <= it.end)
  && (it.repeat !== "months" || it.months.includes(+ym.slice(5))) && !(it.skip || []).includes(ym);
function itemBase(it, ym) {
  if (it.currency === S.baseCurrency) return it.amount;
  const r = FX.rate(it.currency, S.baseCurrency, `${ym}-01`);
  return r ? it.amount * r.rate : null;
}
function repeatLabel(it) {
  if (it.repeat === "once") return capFirst(shortYM(it.start));
  const base = it.repeat === "monthly" ? "Cada mes" : it.months.slice().sort((a, b) => a - b).map((m) => MONTHS_SHORT[m - 1]).join(", ");
  return capFirst(base) + (it.end ? ` hasta ${shortYM(it.end)}` : "");
}
const roundBudget = (v) => { const step = v < 100 ? 5 : v < 1000 ? 10 : 50; return Math.round(v / step) * step; };

// Plan of a month: per category { P planned, F fixed part, V variable part, items[] }.
function planOf(items, ym, type) {
  const out = {};
  items.filter((it) => (!type || it.type === type) && activeIn(it, ym)).forEach((it) => {
    const v = itemBase(it, ym); if (v == null) return;
    const c = (out[it.categoryId] ||= { P: 0, F: 0, V: 0, items: [] });
    c.P += v; c[it.payDay ? "F" : "V"] += v; c.items.push({ it, v });
  });
  return out;
}
// Actual amounts per month, by category and by subcategory, in the base currency.
// Movements dated after today (planned in advance) are left out: they have not happened yet.
async function actualsByMonth(fromYM, toYM) {
  const lo = `${fromYM}-01`, hi = [`${toYM}-31`, todayISO()].sort()[0];
  if (lo > hi) return {}; // a future month: nothing has happened yet
  const list = await DB.range("transactions", "date", lo, hi);
  const out = {};
  list.forEach((t) => {
    const v = toBase(t); if (v == null) return;
    const m = (out[t.date.slice(0, 7)] ||= { cat: {}, sub: {} });
    m.cat[t.categoryId] = (m.cat[t.categoryId] || 0) + v;
    if (t.subId) m.sub[t.subId] = (m.sub[t.subId] || 0) + v;
  });
  return out;
}
// References to size an item: 12- and 3-month averages, last month and the same month last year.
async function budgetRefs(ym, catId, subId) {
  const cm = todayISO().slice(0, 7), ref = ym < cm ? ym : cm, ly = shiftMonth(ym, -12);
  const first = (await DB.all("transactions")).reduce((m, t) => (!m || t.date < m ? t.date : m), null);
  const firstYM = first ? first.slice(0, 7) : ref;
  const lastM = shiftMonth(ref, -1);
  const act = await actualsByMonth([shiftMonth(ref, -12), ly].sort()[0], [lastM, ly].sort()[1]);
  const get = (m) => (subId ? act[m]?.sub[subId] : act[m]?.cat[catId]) || 0;
  const avg = (n) => {
    const ms = Array.from({ length: n }, (_, i) => shiftMonth(ref, -n + i)).filter((m) => m >= firstYM);
    return ms.length ? ms.reduce((a, m) => a + get(m), 0) / ms.length : 0;
  };
  return [["Media 12 meses", avg(12)], ["Media 3 meses", avg(3)], [capFirst(shortYM(lastM)), get(lastM)], [capFirst(shortYM(ly)), get(ly)]].filter(([, v]) => v > 0);
}

/* undo / redo: each change is a list of { id, before, after } (null = did not exist) */
async function applyStates(changes, side) {
  const put = changes.map((c) => c[side]).filter(Boolean);
  const del = changes.filter((c) => !c[side]).map((c) => c.id);
  if (del.length) await DB.delMany("budgets", del);
  if (put.length) await DB.putMany("budgets", put);
}
async function commitPlan(label, changes) {
  await applyStates(changes, "after");
  budHist.undo.push({ label, changes }); budHist.redo = [];
  render();
  toast(label, { label: "Deshacer", fn: undoPlan });
}
async function undoPlan() {
  const op = budHist.undo.pop(); if (!op) return;
  await applyStates(op.changes, "before"); budHist.redo.push(op); render();
  toast(`Deshecho: ${op.label.toLowerCase()}`);
}
async function redoPlan() {
  const op = budHist.redo.pop(); if (!op) return;
  await applyStates(op.changes, "after"); budHist.undo.push(op); render();
  toast(`Rehecho: ${op.label.toLowerCase()}`);
}

// Expected by day `day` of month `ym` for an item worth v that month.
function itemExpected(it, v, ym, day) {
  const n = daysIn(ym);
  if (it.payDay) return day >= Math.min(it.payDay, n) ? v : 0;
  return (v * Math.min(day, n)) / n;
}
const planExpected = (p, ym, day) => (p ? p.items.reduce((a, { it, v }) => a + itemExpected(it, v, ym, day), 0) : 0);
// Where a category stands: expected by today = items already due in full + day-by-day ones pro rata.
function standing(P, Eraw, A, when) {
  if (when === "future") return { E: 0, st: "future" };
  const E = when === "past" ? P : Eraw;
  if (P > 0 && A > P + 0.5) return { E, st: "over" };
  if (when === "now" && A > E * 1.05 + 1) return { E, st: "ahead" };
  return { E, st: "ok" };
}
const ST_LABEL = { over: "Excedido", ahead: "Por encima del ritmo", ok: "En línea", future: "" };

function budBar(A, P, type, mark) {
  const pct = P > 0 ? A / P : A > 0 ? 1 : 0;
  const cls = type === "expense" && A > P + 0.5 ? "over" : `s-${type}`;
  return `<span class="budtrack"><span class="budfill ${cls}" style="width:${Math.min(100, pct * 100)}%"></span>${mark != null && mark > 0 && mark < 1 ? `<i class="pace" style="left:${mark * 100}%"></i>` : ""}</span>`;
}

async function viewPresupuesto() {
  const B = S.baseCurrency, ym = bud.month, type = bud.type, cm = todayISO().slice(0, 7);
  const items = await loadItems();
  const when = ym < cm ? "past" : ym > cm ? "future" : "now";
  const D = +todayISO().slice(8), pace = when === "now" ? D / daysIn(ym) : when === "past" ? 1 : 0;
  const plan = planOf(items, ym, type), planAll = planOf(items, ym);
  const act = (await actualsByMonth(ym, ym))[ym] || { cat: {}, sub: {} };
  const isType = (id) => id.startsWith(TYPE_PREFIX[type] + ":");
  const sum = (o, f) => Object.entries(o).filter(([id]) => isType(id)).reduce((a, [, v]) => a + f(v), 0);
  const P = sum(plan, (c) => c.P), F = sum(plan, (c) => c.F), V = sum(plan, (c) => c.V), A = sum(act.cat, (v) => v);
  const Etot = sum(plan, (c) => planExpected(c, ym, D));
  const totP = (t) => Object.entries(planAll).filter(([id]) => id.startsWith(TYPE_PREFIX[t] + ":")).reduce((a, [, c]) => a + c.P, 0);
  const savP = totP("income") - totP("expense");

  const nav = `<div class="monthnav">
      <button class="iconbtn" id="bprev" aria-label="Mes anterior">${I.back}</button>
      <h2>${monthLabel(parseISO(ym + "-01"))}</h2>
      <button class="iconbtn" id="bnext" aria-label="Mes siguiente">${I.chev}</button>
    </div>
    ${when === "now" ? "" : `<p class="center"><button class="linkbtn" id="bnow">Volver al mes actual</button></p>`}
    <div class="budtools">
      <button class="btn" id="bundo" ${budHist.undo.length ? "" : "disabled"} aria-label="Deshacer">↶ Deshacer</button>
      <button class="btn" id="bredo" ${budHist.redo.length ? "" : "disabled"} aria-label="Rehacer">↷ Rehacer</button>
      <button class="btn primary" data-additem="">+ Partida</button>
    </div>`;

  if (!items.length) {
    return `<section class="view wrap">${nav}
      <div class="card empty">
        <p><b>Monta tu presupuesto partida a partida.</b></p>
        <p class="mute">Por ejemplo: alquiler cada mes, el IRAS en el mes que toca, un importe aproximado para comida… Cada partida se repite sola en los meses que elijas y puedes deshacer cualquier cambio.</p>
        <button class="btn primary full" data-additem="">Añadir la primera partida</button>
      </div></section>`;
  }

  const sAll = standing(P, Etot, A, when);
  const verb = type === "expense" ? "Gastado" : "Ingresado";
  const left = P - A, daysLeft = when === "now" ? daysIn(ym) - D : 0;
  let msg;
  if (when === "future") msg = `Mes futuro: planificados ${fmtMoney(P, B)} (${fmtMoney(F, B)} en pagos con fecha y ${fmtMoney(V, B)} repartidos día a día).`;
  else if (type === "expense") {
    msg = sAll.st === "over" ? `Te has pasado ${fmtMoney(-left, B)} del total planificado.`
      : when === "now" ? `A estas alturas lo esperado eran unos <b>${fmtMoney(sAll.E, B)}</b> (pagos ya vencidos y el resto repartido por días). Quedan ${fmtMoney(left, B)} para ${daysLeft} día${daysLeft === 1 ? "" : "s"}.`
        : `Te sobraron ${fmtMoney(left, B)}.`;
  } else msg = left > 0 ? `Faltan ${fmtMoney(left, B)} por ingresar.` : `Has ingresado ${fmtMoney(-left, B)} más de lo planificado.`;
  const pill = (st, t) => (st && st !== "future" ? `<span class="stpill ${t === "income" && st !== "ok" ? "ok" : st}">${t === "income" ? (st === "ok" ? "En línea" : "Por encima") : ST_LABEL[st]}</span>` : "");

  const summary = `<div class="card budsum">
      <div class="budsum-top">
        <div><span class="tl">${verb}${when === "now" ? " hasta hoy" : ""}</span><b>${money0(A)}</b></div>
        <div class="r"><span class="tl">Planificado</span><b class="mute2">${money0(P)}</b></div>
      </div>
      ${budBar(A, P, type, when === "now" && P > 0 ? sAll.E / P : null)}
      <p class="hint">${pill(sAll.st, type)} ${msg}</p>
      <div class="budsav"><span>Ahorro previsto</span><b class="${savP >= 0 ? "pos" : "neg"}">${fmtMoney(savP, B, true)}</b>
        <span class="mute">${totP("income") > 0 ? `${Math.round((savP / totP("income")) * 100)}% de los ingresos` : ""}</span></div>
    </div>`;

  // Categories with items this month, then categories with spending but no plan.
  const planned = parents(type).filter((c) => plan[c.id]).sort((a, b) => plan[b.id].P - plan[a.id].P);
  const unplanned = parents(type).filter((c) => !plan[c.id] && (act.cat[c.id] || 0) > 0).sort((a, b) => act.cat[b.id] - act.cat[a.id]);
  const catCard = (c) => {
    const p = plan[c.id] || { P: 0, F: 0, V: 0, items: [] }, a = act.cat[c.id] || 0;
    const s = standing(p.P, planExpected(p, ym, D), a, when);
    const d = p.P - a;
    const note = when === "future" ? `${p.items.length} partida${p.items.length === 1 ? "" : "s"}`
      : type === "expense" ? (d >= 0 ? `Quedan ${money0(d)}` : `${money0(-d)} de más`) : d > 0 ? `Faltan ${money0(d)}` : "Cumplido";
    return `<div class="card bcat">
      <div class="bcat-head">
        <span class="txic">${CAT_ICONS(c.id)}</span>
        <span class="budmain">
          <span class="budtop"><b>${esc(c.name)}</b><span class="budval">${when === "future" ? money0(p.P) : `${money0(a)} <span class="mute">/ ${p.P ? money0(p.P) : "—"}</span>`}</span></span>
          ${p.P ? budBar(a, p.P, type, when === "now" ? s.E / p.P : null) : ""}
          <span class="budnote">${p.P ? pill(s.st, type) : `<span class="stpill over">Sin planificar</span>`} ${p.P ? note : ""}</span>
        </span>
      </div>
      ${p.items.sort((x, y) => y.v - x.v).map(({ it, v }) => `<button class="bitem" data-item="${esc(it.id)}">
        <span class="bi-name"><b>${esc(it.name)}</b><span class="mute">${esc(repeatLabel(it))} · ${it.payDay ? `el día ${it.payDay}` : "día a día"}${it.currency !== B ? ` · ${esc(fmtMoney(it.amount, it.currency))}` : ""}</span></span>
        <span class="bi-amt">${money0(v)}</span></button>`).join("")}
      <button class="linkbtn small" data-additem="${esc(c.id)}">+ Añadir partida</button>
    </div>`;
  };
  const list = planned.length || unplanned.length
    ? `<h3>Por categoría</h3>${planned.map(catCard).join("")}${unplanned.length ? `<h3>${type === "expense" ? "Gastado" : "Ingresado"} sin planificar</h3><div class="card list">${unplanned.map((c) => `<button class="budrow" data-additem="${esc(c.id)}">
        <span class="txic">${CAT_ICONS(c.id)}</span><span class="budmain"><span class="budtop"><b>${esc(c.name)}</b><span class="budval">${money0(act.cat[c.id])}</span></span>
        <span class="budnote">+ Añadir partida</span></span></button>`).join("")}</div>` : ""}`
    : `<div class="card empty"><p class="mute">Sin ${type === "expense" ? "gastos" : "ingresos"} planificados en ${monthLong(ym)}.</p></div>`;

  // Next 12 months of the plan.
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(ym, i));
  const rows = months.map((m) => {
    const pa = planOf(items, m);
    const t = (k) => Object.entries(pa).filter(([id]) => id.startsWith(TYPE_PREFIX[k] + ":")).reduce((a, [, c]) => a + c.P, 0);
    return { m, e: t("expense"), i: t("income") };
  });
  const year = `<h3>Plan de los próximos 12 meses</h3>
    <div class="card"><div class="cmp plan12">
      <div class="cmp-row cmp-head"><span>Mes</span><span>Gastos</span><span>Ingresos</span><span>Ahorro</span></div>
      ${rows.map((r) => `<button class="cmp-row prow" data-gomonth="${r.m}"><span class="cmp-name"><span>${capFirst(shortYM(r.m))}</span></span>
        <span>${fmtCompact(r.e)}</span><span>${fmtCompact(r.i)}</span><span class="${r.i - r.e >= 0 ? "pos" : "neg"}">${fmtCompact(r.i - r.e)}</span></button>`).join("")}
    </div></div>`;

  return `<section class="view wrap">${nav}${typeSegB()}${summary}${list}${year}</section>`;
}

const typeSegB = () => `<div class="seg" role="tablist">
    <button role="tab" data-btype="expense" aria-selected="${bud.type === "expense"}">Gastos</button>
    <button role="tab" data-btype="income" aria-selected="${bud.type === "income"}">Ingresos</button>
  </div>`;

// Add or edit one item. catId preselects a category when adding.
async function openItemForm(existing, catId) {
  const ym = bud.month, B = S.baseCurrency;
  const isNew = !existing;
  const preCat = catId ? CATS.find((c) => c.id === catId) : null;
  const f = existing ? { ...existing, months: [...(existing.months || [])], amountStr: String(existing.amount).replace(".", ",") } : {
    type: preCat?.type || bud.type, categoryId: preCat?.id || null, subId: null, name: "", amountStr: "",
    currency: B, repeat: "monthly", months: [+ym.slice(5)], start: ym, end: null, payDay: null,
  };
  let dayTouched = !isNew, error = "", refs = [];
  const d = $("#form");
  const loadRefs = async () => { refs = f.categoryId ? await budgetRefs(ym, f.categoryId, f.subId) : []; };

  function draw() {
    if (!dayTouched) f.payDay = defaultPayDay(f.categoryId, f.subId);
    const cats = parents(f.type), subs = f.categoryId ? children(f.categoryId) : [];
    const curs = S.currencies.includes(f.currency) ? S.currencies : [...S.currencies, f.currency];
    const subName = f.subId && CATS.find((c) => c.id === f.subId)?.name;
    d.innerHTML = `<div class="sheet tall">
      <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button>
        <b>${isNew ? "Nueva partida" : "Editar partida"}</b>
        <button type="button" class="linkbtn strong" data-act="save">Guardar</button></div>
      ${isNew ? `<div class="seg">
        <button type="button" data-ftype="expense" aria-selected="${f.type === "expense"}">Gasto</button>
        <button type="button" data-ftype="income" aria-selected="${f.type === "income"}">Ingreso</button></div>` : ""}
      <p class="lbl">Categoría</p>
      <div class="chips">${cats.map((c) => `<button type="button" class="chip ${c.id === f.categoryId ? "on" : ""}" data-fcat="${esc(c.id)}">${CAT_ICONS(c.id)}${esc(c.name)}</button>`).join("")}</div>
      ${subs.length ? `<p class="lbl">Subcategoría (opcional)</p>
        <div class="chips">${subs.map((c) => `<button type="button" class="chip ${c.id === f.subId ? "on" : ""}" data-fsub="${esc(c.id)}">${esc(c.name)}</button>`).join("")}</div>` : ""}
      <label class="lbl" for="i-name">Nombre</label>
      <input id="i-name" class="field" maxlength="60" autocomplete="off" placeholder="${esc(subName || "p. ej. Alquiler, IRAS, Supermercado")}" value="${esc(f.name)}">
      <label class="lbl" for="i-amt">Importe ${f.repeat === "once" ? "" : "cada mes que toque"}</label>
      <input id="i-amt" class="field amount" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(f.amountStr)}">
      ${curs.length > 1 ? `<div class="chips cur">${curs.map((c) => `<button type="button" class="chip ${c === f.currency ? "on" : ""}" data-fcur="${c}">${c}</button>`).join("")}</div>` : ""}
      ${refs.length ? `<p class="lbl">Lo real ${f.subId ? "de " + esc(subName) : "de la categoría"}</p><div class="chips">${refs.map(([l, v]) => `<button type="button" class="chip" data-pick="${roundBudget(v)}">${esc(l)}: ${money0(v)}</button>`).join("")}</div>` : ""}
      <p class="lbl">Cuándo</p>
      <div class="seg three">
        <button type="button" data-frep="monthly" aria-selected="${f.repeat === "monthly"}">Cada mes</button>
        <button type="button" data-frep="months" aria-selected="${f.repeat === "months"}">Algunos meses</button>
        <button type="button" data-frep="once" aria-selected="${f.repeat === "once"}">Un solo mes</button>
      </div>
      ${f.repeat === "months" ? `<div class="chips monthchips">${MONTHS_SHORT.map((m, i) => `<button type="button" class="chip ${f.months.includes(i + 1) ? "on" : ""}" data-fmonth="${i + 1}">${m}</button>`).join("")}</div>` : ""}
      <div class="row2 dates">
        <label>${f.repeat === "once" ? "Mes" : "Desde"}<input type="month" class="field" id="i-start" value="${esc(f.start)}"></label>
        ${f.repeat === "once" ? "" : `<label>Hasta (opcional)<input type="month" class="field" id="i-end" value="${esc(f.end || "")}"></label>`}
      </div>
      <p class="lbl">Cómo se ${f.type === "income" ? "cobra" : "paga"} en el mes</p>
      <div class="seg">
        <button type="button" data-ffix="0" aria-selected="${!f.payDay}">Día a día<small>repartido por igual</small></button>
        <button type="button" data-ffix="1" aria-selected="${!!f.payDay}">Un pago<small>en un día concreto</small></button>
      </div>
      ${f.payDay ? `<label class="payday">Día del mes <input type="number" class="field" id="i-day" min="1" max="31" inputmode="numeric" value="${f.payDay}"></label>` : ""}
      ${error ? `<p class="err">${esc(error)}</p>` : ""}
      ${isNew ? "" : `<button type="button" class="btn danger full" data-act="del">Quitar partida</button>`}
    </div>`;
    const keep = () => { f.name = $("#i-name", d).value; f.amountStr = $("#i-amt", d).value; f.start = $("#i-start", d).value || f.start; const e = $("#i-end", d); if (e) f.end = e.value || null;
      const dd = $("#i-day", d); if (dd) { const n = parseInt(dd.value, 10); f.payDay = n >= 1 && n <= 31 ? n : f.payDay; dayTouched = true; } };
    const on = (sel, fn) => $$(sel, d).forEach((b) => (b.onclick = async () => { keep(); await fn(b); draw(); }));
    on("[data-ftype]", async (b) => { if (f.type !== b.dataset.ftype) { f.type = b.dataset.ftype; f.categoryId = null; f.subId = null; refs = []; } });
    on("[data-fcat]", async (b) => { f.categoryId = b.dataset.fcat; f.subId = null; await loadRefs(); });
    on("[data-fsub]", async (b) => { f.subId = f.subId === b.dataset.fsub ? null : b.dataset.fsub; await loadRefs(); });
    on("[data-fcur]", async (b) => { f.currency = b.dataset.fcur; });
    on("[data-pick]", async (b) => { f.amountStr = b.dataset.pick.replace(".", ","); });
    on("[data-frep]", async (b) => { f.repeat = b.dataset.frep; if (f.repeat === "months" && !f.months.length) f.months = [+f.start.slice(5)]; });
    on("[data-fmonth]", async (b) => { const m = +b.dataset.fmonth; f.months = f.months.includes(m) ? f.months.filter((x) => x !== m) : [...f.months, m]; });
    on("[data-ffix]", async (b) => { f.payDay = b.dataset.ffix === "1" ? f.payDay || defaultPayDay(f.categoryId, f.subId) || 1 : null; dayTouched = true; });
    $("[data-act=cancel]", d).onclick = () => d.close();
    $("[data-act=save]", d).onclick = () => { keep(); save(); };
    $("[data-act=del]", d) && ($("[data-act=del]", d).onclick = remove);
  }

  async function save() {
    const amount = parseAmount(f.amountStr);
    error = !f.categoryId ? "Elige una categoría." : !(amount > 0) ? "Pon un importe mayor que cero."
      : !/^\d{4}-\d{2}$/.test(f.start) ? "Elige el mes de inicio."
        : f.repeat === "months" && !f.months.length ? "Elige al menos un mes."
          : f.end && f.end < f.start ? "El mes final es anterior al de inicio." : "";
    if (error) { draw(); return; }
    const sub = f.subId && CATS.find((c) => c.id === f.subId);
    const rec = {
      id: existing?.id || "item:" + uid(), kind: "item", type: f.type, categoryId: f.categoryId, subId: f.subId || null,
      name: f.name.trim() || sub?.name || catName(f.categoryId), amount: Math.round(amount * 100) / 100, currency: f.currency,
      repeat: f.repeat, months: f.repeat === "months" ? f.months.slice().sort((a, b) => a - b) : [],
      start: f.start, end: f.repeat === "once" ? f.start : f.end || null, skip: existing?.skip || [], payDay: f.payDay || null,
      createdAt: existing?.createdAt || Date.now(),
    };
    if (isNew) { d.close(); return commitPlan(`Partida añadida: ${rec.name}`, [{ id: rec.id, before: null, after: rec }]); }
    // A recurring item that already ran before this month: ask how far the change goes.
    let scope = "all";
    if (existing.repeat !== "once" && existing.start < ym && activeIn(existing, ym)) {
      scope = await sheet(`¿A qué meses aplicas el cambio en "${existing.name}"?`, [
        { key: "from", label: `Desde ${shortYM(ym)} en adelante` },
        { key: "only", label: `Solo en ${shortYM(ym)}` },
        { key: "all", label: "A todos los meses, también los pasados" },
      ]);
      if (!scope) return;
    }
    d.close();
    if (scope === "all") return commitPlan(`Partida cambiada: ${rec.name}`, [{ id: rec.id, before: existing, after: rec }]);
    const old = { ...existing };
    const fresh = { ...rec, id: "item:" + uid(), skip: [], createdAt: Date.now() };
    if (scope === "from") { old.end = shiftMonth(ym, -1); fresh.start = ym; }
    else { old.skip = [...(old.skip || []), ym]; Object.assign(fresh, { repeat: "once", months: [], start: ym, end: ym }); }
    return commitPlan(`Partida cambiada: ${rec.name}`, [{ id: old.id, before: existing, after: old }, { id: fresh.id, before: null, after: fresh }]);
  }

  async function remove() {
    const it = existing;
    let scope = "all";
    if (it.repeat !== "once" && activeIn(it, ym) && (it.start < ym || !it.end || it.end > ym)) {
      scope = await sheet(`Quitar "${it.name}"`, [
        { key: "only", label: `Solo en ${shortYM(ym)}` },
        { key: "from", label: `Desde ${shortYM(ym)} en adelante` },
        { key: "all", label: "En todos los meses", danger: true },
      ]);
      if (!scope) return;
    }
    d.close();
    if (scope === "all" || (scope === "from" && it.start >= ym)) return commitPlan(`Partida quitada: ${it.name}`, [{ id: it.id, before: it, after: null }]);
    const upd = scope === "from" ? { ...it, end: shiftMonth(ym, -1) } : { ...it, skip: [...(it.skip || []), ym] };
    return commitPlan(`Partida quitada: ${it.name}`, [{ id: it.id, before: it, after: upd }]);
  }

  await loadRefs();
  draw();
  d.showModal(); d.scrollTop = 0;
  if (isNew && f.categoryId) $("#i-amt", d).focus();
}

function bindPresupuesto() {
  $("#bprev").onclick = () => { bud.month = shiftMonth(bud.month, -1); render(); };
  $("#bnext").onclick = () => { bud.month = shiftMonth(bud.month, 1); render(); };
  $("#bnow") && ($("#bnow").onclick = () => { bud.month = todayISO().slice(0, 7); render(); });
  $("#bundo").onclick = undoPlan;
  $("#bredo").onclick = redoPlan;
  $$("[data-btype]").forEach((b) => (b.onclick = () => { bud.type = b.dataset.btype; render(); }));
  $$("[data-additem]").forEach((b) => (b.onclick = () => openItemForm(null, b.dataset.additem || null)));
  $$("[data-item]").forEach((b) => (b.onclick = async () => openItemForm(await DB.get("budgets", b.dataset.item))));
  $$("[data-gomonth]").forEach((b) => (b.onclick = () => { bud.month = b.dataset.gomonth; render(); scrollTo(0, 0); }));
}

/* ---------- evaluación ---------- */
// Spending to date against what the plan expected by today, for this week, month and year.
// Expected follows each item's pay day (in full from that day) or is spread evenly by day.
let evp = "month";
const WEEKDAYS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

// Expected amount between two dates (inclusive) of one type, total and per category.
// Only months that have at least one item of that type count as "covered".
function expectedRange(items, from, to, type) {
  const out = { total: 0, byCat: {}, covered: [] };
  for (let ym = from.slice(0, 7); ym <= to.slice(0, 7); ym = shiftMonth(ym, 1)) {
    const plan = planOf(items, ym, type);
    if (!Object.keys(plan).length) continue;
    out.covered.push(ym);
    const d0 = ym === from.slice(0, 7) ? +from.slice(8) : 1, d1 = ym === to.slice(0, 7) ? +to.slice(8) : daysIn(ym);
    Object.entries(plan).forEach(([cat, p]) => {
      const v = p.items.reduce((a, { it, v }) => a + itemExpected(it, v, ym, d1) - itemExpected(it, v, ym, d0 - 1), 0);
      out.byCat[cat] = (out.byCat[cat] || 0) + v; out.total += v;
    });
  }
  return out;
}

async function viewEvaluacion() {
  const B = S.baseCurrency, today = todayISO(), Y = today.slice(0, 4), cm = today.slice(0, 7);
  const items = await loadItems();
  if (!items.some((it) => it.type === "expense")) {
    return `<section class="view wrap"><h2>Evaluación</h2><p class="sub">¿Vas bien esta semana, este mes y este año?</p>
      <div class="card empty"><p><b>Primero, un presupuesto.</b></p>
      <p class="mute">La evaluación compara lo que gastas con lo que planificaste. Añade tus partidas en Presupuesto (alquiler, comida, impuestos…) y vuelve aquí.</p>
      <a class="btn primary full" href="#presupuesto">Ir a Presupuesto</a></div></section>`;
  }
  const weekStart = mondayOf(today), weekEnd = addDaysISO(weekStart, 6);
  const PERIODS = {
    week: { title: "Esta semana", from: weekStart, end: weekEnd, label: `${dayShort(weekStart)} – ${dayShort(weekEnd)}` },
    month: { title: "Este mes", from: `${cm}-01`, end: `${cm}-${pad(daysIn(cm))}`, label: capFirst(monthLong(cm)) },
    year: { title: "Este año", from: `${Y}-01-01`, end: `${Y}-12-31`, label: Y },
  };
  const all = await DB.range("transactions", "date", `${Y}-01-01`, `${Y}-12-31`);
  const weekTx = weekStart < `${Y}-01-01` ? await DB.range("transactions", "date", weekStart, `${Y}-12-31`) : all;

  // Figures for each period.
  // Completed months from before the budget started (e.g. Jan–Nov 2026 when planning began in
  // December) count with their actual amounts as if they had been the plan; later gaps stay out.
  const firstPlan = (t) => items.filter((i) => i.type === t).map((i) => i.start).sort()[0] || "9999-12";
  const calc = (key) => {
    const per = PERIODS[key];
    const full = expectedRange(items, per.from, per.end, "expense"), toDate = expectedRange(items, per.from, today, "expense");
    const incFull = expectedRange(items, per.from, per.end, "income"), incToDate = expectedRange(items, per.from, today, "income");
    const preMonths = (t, covered) => {
      const out = new Set();
      for (let m = per.from.slice(0, 7); m < cm && m <= per.end.slice(0, 7); m = shiftMonth(m, 1)) if (m < firstPlan(t) && !covered.includes(m)) out.add(m);
      return out;
    };
    const preE = preMonths("expense", full.covered), preI = preMonths("income", incFull.covered);
    const cov = new Set([...full.covered, ...preE]), covI = new Set([...incFull.covered, ...preI]);
    const txs = (key === "week" ? weekTx : all).filter((t) => t.date >= per.from && t.date <= today);
    const { rows } = convertAll(txs);
    const exp = rows.filter((r) => r.t.type === "expense" && cov.has(r.t.date.slice(0, 7)));
    const inc = rows.filter((r) => r.t.type === "income" && covI.has(r.t.date.slice(0, 7)));
    const sumV = (l) => l.reduce((a, r) => a + r.v, 0);
    const A = sumV(exp);
    const byCat = {}; exp.forEach((r) => (byCat[r.t.categoryId] = (byCat[r.t.categoryId] || 0) + r.v));
    const preExp = exp.filter((r) => preE.has(r.t.date.slice(0, 7))), preInc = inc.filter((r) => preI.has(r.t.date.slice(0, 7)));
    const expByCat = { ...toDate.byCat };
    preExp.forEach((r) => (expByCat[r.t.categoryId] = (expByCat[r.t.categoryId] || 0) + r.v));
    const E = toDate.total + sumV(preExp), P = full.total + sumV(preExp), forecast = A + (P - E);
    const incA = sumV(inc), incE = incToDate.total + sumV(preInc), incP = incFull.total + sumV(preInc);
    const st = !full.covered.length ? "none" : P > 0 && A > P + 0.5 ? "over" : A > E * 1.03 + 1 ? "ahead" : "ok";
    return { ...per, key, A, E, P, forecast, st, byCat, expByCat, exp, inc, covered: [...cov].sort(), pre: [...preE].sort(),
      incA, incE, incP, incForecast: incA + (incP - incE) };
  };
  const R = { week: calc("week"), month: calc("month"), year: calc("year") };

  const ST = {
    ok: ["Vas bien", "ok"], ahead: ["Vas por encima", "ahead"], over: ["Te has pasado", "over"], none: ["Sin presupuesto", "none"],
  };
  const card = (r) => {
    const [word, cls] = ST[r.st];
    const diff = r.A - r.E;
    const partial = r.key === "year" && r.covered.length && r.covered.length < 12;
    const planned = r.covered.filter((m) => !r.pre.includes(m));
    const range = (l) => (l.length === 1 ? capFirst(MONTHS_SHORT[+l[0].slice(5) - 1]) : `${capFirst(MONTHS_SHORT[+l[0].slice(5) - 1])}–${MONTHS_SHORT[+l[l.length - 1].slice(5) - 1]}`);
    const mix = r.key === "year" && r.pre.length ? `${range(r.pre)} real + ${range(planned)} presupuesto` : "";
    const sav = r.key !== "week" ? `<span class="ev-foot">Ahorro: <b class="${r.incA - r.A >= 0 ? "pos" : "neg"}">${fmtMoney(r.incA - r.A, S.baseCurrency, true).replace(" " + S.baseCurrency, "")}</b> a hoy · al cierre ${fmtMoney(r.incForecast - r.forecast, S.baseCurrency, true).replace(" " + S.baseCurrency, "")}${r.incForecast > 0 ? ` (${Math.round(((r.incForecast - r.forecast) / r.incForecast) * 100)}%)` : ""}</span>` : "";
    return `<button class="card evcard ${evp === r.key ? "sel" : ""}" data-evp="${r.key}">
      <span class="ev-head"><span><b>${r.title}</b><span class="mute"> · ${esc(r.label)}</span></span><span class="evst ${cls}"><i></i>${word}</span></span>
      ${r.st === "none" ? `<span class="mute small">No hay partidas de gasto en este periodo.</span>` : `
      <span class="ev-nums"><b>${money0(r.A)}</b><span class="mute"> gastado · previsto a hoy ${money0(r.E)}</span></span>
      ${budBar(r.A, r.P, "expense", r.P > 0 ? r.E / r.P : null)}
      <span class="ev-foot">${Math.abs(diff) < 1 ? "Justo en lo previsto" : diff < 0 ? `<span class="pos">${money0(-diff)} por debajo</span> de lo previsto` : `<span class="bad">${money0(diff)} por encima</span> de lo previsto`}
        · al cierre: ${money0(r.forecast)} de ${money0(r.P)}${mix ? `<br><span class="mute">${mix}</span>` : partial ? ` <span class="mute">(solo ${r.covered.length === 1 ? capFirst(shortYM(r.covered[0])) : `${r.covered.length} meses con presupuesto`})</span>` : ""}</span>${sav}`}
    </button>`;
  };

  const r = R[evp];
  let detail = "";
  if (r.st !== "none") {
    // Cumulative actual vs expected, day by day.
    const days = []; for (let d = r.from; d <= r.end; d = addDaysISO(d, 1)) days.push(d);
    const cov = new Set(r.covered);
    const perDayA = {}; r.exp.forEach((x) => (perDayA[x.t.date] = (perDayA[x.t.date] || 0) + x.v));
    let a = 0;
    const real = days.map((d) => (d > today || !cov.has(d.slice(0, 7)) ? null : (a += perDayA[d] || 0)));
    const startIdx = days.findIndex((d) => cov.has(d.slice(0, 7)));
    let e = 0;
    const plan = days.map((d, i) => {
      if (!cov.has(d.slice(0, 7))) return null;
      e += r.pre.includes(d.slice(0, 7)) ? (d <= today ? perDayA[d] || 0 : 0) : expectedRange(items, d, d, "expense").total;
      return i >= startIdx ? e : null;
    });
    const monthStarts = days.map((d, i) => (d.slice(8) === "01" ? i : -1)).filter((i) => i >= 0);
    const labelAt = evp === "week" ? (i) => WEEKDAYS[i]
      : evp === "month" ? (i) => ([0, 4, 9, 14, 19, 24, 29].includes(i) ? String(i + 1) : "")
        : (i) => { const k = monthStarts.indexOf(i); return k >= 0 && k % 2 === 0 ? MONTHS_SHORT[k] : ""; };
    const chart = lineChart("evchart", {
      n: days.length, series: [{ key: "expense", name: "Gastado (acumulado)", values: real }, { key: "prev", name: "Previsto", values: plan }],
      labelAt, tipTitle: (i) => parseISO(days[i]).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }),
    });

    // Deviations by category, to date.
    const ids = [...new Set([...Object.keys(r.byCat), ...Object.keys(r.expByCat)])]
      .map((id) => ({ id, a: r.byCat[id] || 0, e: r.expByCat[id] || 0 }))
      .filter((x) => x.a > 0.5 || x.e > 0.5)
      .sort((x, y) => Math.abs(y.a - y.e) - Math.abs(x.a - x.e));
    const devs = `<div class="cmp evdev"><div class="cmp-row cmp-head"><span>Categoría</span><span>Real</span><span>Previsto</span><span>Dif.</span></div>
      ${ids.map((x) => { const d = x.a - x.e; return `<div class="cmp-row"><span class="cmp-name">${CAT_ICONS(x.id)}<span>${esc(catName(x.id))}</span></span>
        <span>${fmtCompact(x.a)}</span><span class="mute">${fmtCompact(x.e)}</span>
        <span class="delta ${Math.abs(d) < 1 ? "" : d > 0 ? "bad" : "good"}">${Math.abs(d) < 1 ? "=" : (d > 0 ? "+" : "−") + fmtCompact(Math.abs(d))}</span></div>`; }).join("")}</div>`;

    // Unexpected: movements in categories with nothing planned in their month.
    const plannedIn = (t) => Object.keys(planOf(items, t.date.slice(0, 7), t.type)).includes(t.categoryId);
    const inPre = (x) => r.pre.includes(x.t.date.slice(0, 7)) || (x.t.type === "income" && x.t.date.slice(0, 7) < firstPlan("income"));
    const unexpE = r.exp.filter((x) => !inPre(x) && !plannedIn(x.t)).sort((p, q) => q.v - p.v);
    const unexpI = r.inc.filter((x) => !inPre(x) && !plannedIn(x.t)).sort((p, q) => q.v - p.v);
    const sumV = (l) => l.reduce((a2, x) => a2 + x.v, 0);
    const { incA, incE, incP } = r;
    const list = (l) => `<div class="card list">${l.slice(0, 8).map((x) => txRow(x.t)).join("")}</div>${l.length > 8 ? `<p class="hint">y ${l.length - 8} más.</p>` : ""}`;

    detail = `<h3>${r.title}: gastado frente a lo previsto</h3>
      <div class="card">${chart}
        <p class="hint">Lo previsto cuenta los pagos con fecha en su día (alquiler y guardería el 1, impuestos el 6…) y reparte el resto por igual entre los días del mes.</p></div>
      <h3>Desviaciones por categoría (hasta hoy)</h3>
      <div class="card">${ids.length ? devs : `<p class="mute">Nada que comparar todavía.</p>`}</div>
      <h3>Gastos inesperados</h3>
      ${unexpE.length ? `<p class="sub small">${fmtMoney(sumV(unexpE), B)} en categorías sin nada planificado.</p>${list(unexpE)}` : `<div class="card"><p class="mute">Ninguno: todo lo gastado estaba en el presupuesto.</p></div>`}
      <h3>Ingresos</h3>
      <div class="card"><p class="evinc"><b>${money0(incA)}</b> <span class="mute">ingresado · previsto a hoy ${money0(incE)} · total del periodo ${money0(incP)}</span></p>
        ${unexpI.length ? `<p class="lbl">Ingresos inesperados (${money0(sumV(unexpI))})</p>` : ""}</div>
      ${unexpI.length ? list(unexpI) : ""}`;
  }

  return `<section class="view wrap"><h2>Evaluación</h2>
    <p class="sub">Gastos frente a tu presupuesto · hoy ${parseISO(today).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</p>
    ${card(R.week)}${card(R.month)}${card(R.year)}
    <div class="seg three evseg" role="tablist">${["week", "month", "year"].map((k) => `<button role="tab" data-evp="${k}" aria-selected="${evp === k}">${{ week: "Semana", month: "Mes", year: "Año" }[k]}</button>`).join("")}</div>
    ${detail}</section>`;
}

function bindEvaluacion() {
  $$("[data-evp]").forEach((b) => (b.onclick = () => { evp = b.dataset.evp; render(); }));
  $$("[data-tx]").forEach((b) => (b.onclick = async () => openTxForm(await DB.get("transactions", b.dataset.tx))));
  bindCharts();
}

/* ---------- importar de Money Lover ---------- */
const catLabel = (id) => { const c = CATS.find((x) => x.id === id); if (!c) return id; const p = c.parentId && CATS.find((x) => x.id === c.parentId); return p ? `${p.name} › ${c.name}` : c.name; };
// Our category for an id, falling back to "Otros" if it no longer exists.
function resolveTarget(target, type) {
  let c = CATS.find((x) => x.id === target && x.type === type);
  if (!c) c = CATS.find((x) => x.id === (type === "income" ? "inc:otros" : "exp:otros")) || parents(type)[0];
  return c.parentId ? { categoryId: c.parentId, subId: c.id } : { categoryId: c.id, subId: null };
}
function catOptions(type, selected, withAuto) {
  const opts = withAuto ? [`<option value="auto" ${selected === "auto" ? "selected" : ""}>Automático según la nota</option>`] : [];
  parents(type).forEach((p) => {
    opts.push(`<option value="${esc(p.id)}" ${p.id === selected ? "selected" : ""}>${esc(p.name)}</option>`);
    children(p.id).forEach((c) => opts.push(`<option value="${esc(c.id)}" ${c.id === selected ? "selected" : ""}>${esc(p.name)} › ${esc(c.name)}</option>`));
  });
  return opts.join("");
}

async function openMlImport(file) {
  let list;
  try { list = MoneyLover.extract(JSON.parse(await file.text())); } catch { toast("No se pudo leer el archivo"); return; }
  if (!list.length) { toast("No encuentro movimientos de Money Lover en el archivo"); return; }
  const info = MoneyLover.analyse(list);
  const existing = new Set((await DB.all("transactions")).filter((t) => t.source === "moneylover").map((t) => t.id));
  const fresh = list.filter((t) => !existing.has("ml:" + t._id));
  const saved = (await DB.get("meta", "mlMapping")) || {};
  const mapping = {}, currencies = {};
  info.categories.forEach((c) => (mapping[c.id] = saved.map?.[c.id] || MoneyLover.defaultTarget(c.name, c.type)));
  info.accounts.forEach((a) => (currencies[a.id] = saved.currencies?.[a.id] || S.baseCurrency));
  const future = fresh.filter((t) => t.displayDate.slice(0, 10) > todayISO()).length;
  const B = S.baseCurrency;
  const d = $("#form");
  const ruleText = (name) => (MoneyLover.autoDescription(name) || []).map(([re, id]) => `${re ? ruleRe(re).replace(/\\b/g, "").replace(/\|/g, " / ").replace(/\.\?/g, "").replace(/ \?/g, " ") : "resto"} → ${catLabel(id)}`).join(" · ");
  const row = (c) => `<div class="mlrow">
      <div class="mlname"><b>${esc(c.name)}</b><span class="mute">${c.count} · ${fmtCompact(c.total)}</span></div>
      <select class="field" data-map="${esc(c.id)}">${catOptions(c.type, mapping[c.id], !!MoneyLover.autoDescription(c.name))}</select>
      ${MoneyLover.autoDescription(c.name) ? `<p class="hint mlrule" data-rule="${esc(c.id)}" ${mapping[c.id] === "auto" ? "" : "hidden"}>${esc(ruleText(c.name))}</p>` : ""}
    </div>`;
  d.innerHTML = `<div class="sheet tall">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button><b>Importar de Money Lover</b><span style="width:70px"></span></div>
    <div class="card mlsum">
      <p><b>${info.count.toLocaleString("es-ES")} movimientos</b> · ${fmtDay(info.from)} ${info.from.slice(0, 4)} – ${fmtDay(info.to)} ${info.to.slice(0, 4)}</p>
      ${existing.size ? `<p class="mute">${(info.count - fresh.length).toLocaleString("es-ES")} ya estaban importados y se saltarán.</p>` : ""}
      ${future ? `<p class="mute">${future} tienen fecha futura (gastos ya planificados); se importan igual.</p>` : ""}
    </div>
    <p class="lbl">Moneda de cada cartera</p>
    ${info.accounts.map((a) => `<div class="mlrow"><div class="mlname"><b>${esc(a.name)}</b><span class="mute">${a.count} movimientos</span></div>
      <select class="field" data-cur="${esc(a.id)}">${Object.keys(CURRENCIES).map((c) => `<option ${c === currencies[a.id] ? "selected" : ""}>${c}</option>`).join("")}</select></div>`).join("")}
    <p class="lbl">Ingresos: categoría de Money Lover → tu categoría</p>
    ${info.categories.filter((c) => c.type === "income").map(row).join("")}
    <p class="lbl">Gastos: categoría de Money Lover → tu categoría</p>
    ${info.categories.filter((c) => c.type === "expense").map(row).join("")}
    <p class="hint">"Automático según la nota" mira palabras de la nota (p. ej. "grab" → Grab/taxi). La nota original se conserva siempre. Este emparejamiento se recuerda para la próxima vez.</p>
    <button type="button" class="btn primary full" data-act="go" ${fresh.length ? "" : "disabled"}>${fresh.length ? `Importar ${fresh.length.toLocaleString("es-ES")} movimientos` : "Nada nuevo que importar"}</button>
  </div>`;
  $$("[data-map]", d).forEach((sel) => (sel.onchange = () => {
    mapping[sel.dataset.map] = sel.value;
    const r = $(`[data-rule="${CSS.escape(sel.dataset.map)}"]`, d); if (r) r.hidden = sel.value !== "auto";
  }));
  $$("[data-cur]", d).forEach((sel) => (sel.onchange = () => (currencies[sel.dataset.cur] = sel.value)));
  $("[data-act=cancel]", d).onclick = () => d.close();
  $("[data-act=go]", d).onclick = async (e) => {
    e.target.disabled = true; e.target.textContent = "Importando…";
    await DB.put("meta", { key: "mlMapping", map: { ...(saved.map || {}), ...mapping }, currencies: { ...(saved.currencies || {}), ...currencies } });
    const recs = MoneyLover.convert(fresh, mapping, currencies, resolveTarget);
    await DB.putMany("transactions", recs);
    const used = [...new Set(recs.map((r) => r.currency))].filter((c) => !S.currencies.includes(c));
    if (used.length) { S.currencies.push(...used); await saveSettings(); }
    d.close();
    toast(`${recs.length.toLocaleString("es-ES")} movimientos importados`);
    ana = { view: "resumen", range: "12m", type: "expense", cat: null, gran: "month" };
    location.hash = "#analisis"; render();
    if (await syncFx()) render();
  };
  d.showModal(); d.scrollTop = 0;
}

/* ---------- patrimonio (paso 2a) ---------- */
// Accounts ("accounts" store): { id, name, institution, currency, kind: "cash"|"invest"|"property", tag, order, archived, createdAt }
// Month-end values ("balances" store): { id: "<accountId>|YYYY-MM", accountId, month, value, flow, updatedAt }
//   value = what the account is worth at the end of that month, in its own currency.
//   flow  = (investment accounts) money put in minus money taken out during the month, in the account's currency.
// A month without a value keeps the last known one. Converted to the base currency with the ECB rate of the month's last day.
// account.index = { series, month, value }: the value is not typed but follows an index from that reference
//   (value × index(m) / index(month)); series "ipc-es" = Spanish CPI, "ipv-and" = INE house prices in Andalusia
//   (second-hand homes). Those balances are written with auto: true and recomputed when new index data arrives.
// account.cost (properties) = what it cost to buy, taxes included, to show the gain.
// Imported history (import-gl.js) is marked source: "gl" so it can be undone.
const KINDS = { cash: "Cash", invest: "Inversión", property: "Inmueble" };
const KIND_CLS = { cash: "k-cash", invest: "k-inv", property: "k-prop" };
const TAGS = ["", "Jubilación"];
const SUGGESTED_ACCOUNTS = [
  ["Cuenta bancaria", "", "SGD", "cash"], ["Efectivo SGD", "", "SGD", "cash"], ["Efectivo EUR", "", "EUR", "cash"],
  ["Bróker", "", "USD", "invest"], ["Fondos", "", "EUR", "invest"], ["Robo-advisor", "", "SGD", "invest"],
  ["Plan de jubilación", "", "SGD", "invest", "Jubilación"], ["Vivienda", "", "EUR", "property"],
];
let pat = { month: null, sub: "resumen" }; // sub: the part of Patrimonio shown (resumen, inversiones, cuentas)

const monthEnd = (ym) => { const today = todayISO(); const e = `${ym}-${pad(daysIn(ym))}`; return e > today ? today : e; };

async function loadPatrimonio() {
  const accounts = (await DB.all("accounts")).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "es"));
  const balances = await DB.all("balances");
  const byAcc = {};
  balances.forEach((b) => (byAcc[b.accountId] ||= []).push(b));
  Object.values(byAcc).forEach((l) => l.sort((a, b) => a.month.localeCompare(b.month)));
  return { accounts, balances, byAcc };
}

// Value of an account at the end of month m (last known value on or before m), plus whether it was typed for m.
function valAt(list, m) {
  let found = null;
  for (const b of list || []) { if (b.month <= m) found = b; else break; }
  return found ? { value: found.value, exact: found.month === m, flow: found.month === m ? found.flow || 0 : 0 } : null;
}

// Net worth month by month and where each month's change came from.
function patSeries(P, B) {
  const months0 = P.balances.map((b) => b.month).sort();
  if (!months0.length) return { months: [], rows: [] };
  const cur = todayISO().slice(0, 7), last = months0[months0.length - 1] > cur ? months0[months0.length - 1] : cur;
  const months = []; for (let m = months0[0]; m <= last; m = shiftMonth(m, 1)) months.push(m);
  const active = P.accounts.filter((a) => !a.archived || (P.byAcc[a.id] || []).length);
  const missing = new Set();
  const rate = (c, m) => { const r = FX.rate(c, B, monthEnd(m)); if (!r) missing.add(c); return r ? r.rate : null; };
  const rows = months.map((m, i) => {
    const prev = i ? months[i - 1] : null;
    const row = { m, total: 0, kinds: { cash: 0, invest: 0, property: 0 }, cur: {}, acc: {}, newMoney: 0, market: 0, fx: 0, opening: 0, stale: 0 };
    active.forEach((a) => {
      const v1 = valAt(P.byAcc[a.id], m); if (!v1) return;
      const r1 = rate(a.currency, m); if (r1 == null) return;
      const vb = v1.value * r1;
      row.total += vb; row.kinds[a.kind] += vb; row.cur[a.currency] = (row.cur[a.currency] || 0) + vb; row.acc[a.id] = { local: v1.value, base: vb, exact: v1.exact };
      if (!v1.exact && !a.index && v1.value !== 0) row.stale++;
      const v0 = prev ? valAt(P.byAcc[a.id], prev) : null;
      if (!v0) {
        // First value of this account. If what was put in that month is known (money moved from your other accounts
        // or newly saved), it is new money; otherwise it is just its starting balance.
        if (prev && v1.exact && v1.flow) { row.newMoney += v1.flow * r1; row.market += (v1.value - v1.flow) * r1; } else row.opening += vb;
        return;
      }
      const r0 = rate(a.currency, prev); if (r0 == null) return;
      const d = v1.value - v0.value;
      // Cash: every change is money in or out. Investments and property: only what was put in or taken out
      // (a debt being paid off, a pending payment being collected); the rest is market.
      const flow = a.kind === "cash" ? d : v1.flow || 0;
      row.newMoney += flow * r1; row.market += (d - flow) * r1; row.fx += v0.value * (r1 - r0);
    });
    return row;
  });
  return { months, rows, missing: [...missing] };
}

async function viewPatrimonio() {
  await ensureIndexed();
  const B = S.baseCurrency, P = await loadPatrimonio();
  if (!P.accounts.length) {
    return `<section class="view wrap"><h2>Patrimonio</h2>
      <p class="sub">Lo que tienes de verdad: cash, inversiones y vivienda, mes a mes.</p>
      <div class="card"><p><b>Empieza creando tus cuentas.</b></p>
        <p class="mute">Te propongo unas cuentas típicas para empezar. Puedes quitar, renombrar o cambiar las que quieras.</p>
        <button class="btn primary full" id="patseed">Crear mis cuentas</button>
        <button class="btn full" id="patgl">Importar mi Excel de patrimonio</button>
        <input type="file" id="patglfile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
        <button class="btn full" id="pataddacc">Añadir una cuenta a mano</button></div></section>`;
  }
  const { rows, missing } = patSeries(P, B);
  const cur = todayISO().slice(0, 7);
  const latest = rows.length ? rows[rows.length - 1] : null;
  // By default, the newest month with values typed (or imported) for it, not a month still to fill in.
  const lastTyped = P.balances.filter((b) => !b.auto).reduce((m, b) => (b.month > m ? b.month : m), "");
  if (!pat.month || !rows.some((r) => r.m === pat.month)) pat.month = rows.some((r) => r.m === lastTyped) ? lastTyped : latest ? latest.m : cur;
  const sel = rows.find((r) => r.m === pat.month), selIdx = rows.indexOf(sel);
  const prevRow = selIdx > 0 ? rows[selIdx - 1] : null;
  const decRow = rows.find((r) => r.m === `${+pat.month.slice(0, 4) - 1}-12`);
  const pct = (a, b) => (b ? ` (${((a - b) / Math.abs(b) * 100).toLocaleString("es-ES", { maximumFractionDigits: 1, signDisplay: "always" })}%)` : "");

  let body = "";
  if (!rows.length) {
    body = `<div class="card"><p><b>Aún no hay saldos.</b></p><p class="mute">Toca «Actualizar saldos» y escribe cuánto vale cada cuenta a final de mes. Puedes ir hacia atrás mes a mes para meter el histórico.</p></div>`;
  } else {
    const kpis = [
      ["Patrimonio neto", money0(sel.total), ""],
      ["Cambio en el mes", prevRow ? fmtMoney(sel.total - prevRow.total, B, true).replace(" " + B, "") : "—", prevRow ? (sel.total >= prevRow.total ? "pos" : "neg") : ""],
      ["En el año", decRow ? fmtMoney(sel.total - decRow.total, B, true).replace(" " + B, "") + pct(sel.total, decRow.total) : "—", decRow ? (sel.total >= decRow.total ? "pos" : "neg") : ""],
    ];
    const n = rows.length, every = n > 36 ? Math.ceil(n / 6) : n > 12 ? Math.ceil(n / 6) : 1;
    const kindsUsed = Object.keys(KINDS).filter((k) => rows.some((r) => r.kinds[k] > 0));
    const chart = stackChart("patchart", {
      labels: rows.map((r) => (n > 12 ? `${monthShort(r.m)} ${r.m.slice(2, 4)}` : monthShort(r.m))),
      stacks: rows.map((r) => kindsUsed.filter((k) => r.kinds[k] > 0).map((k) => ({ cls: KIND_CLS[k], v: r.kinds[k] }))),
      legend: kindsUsed.map((k) => ({ cls: KIND_CLS[k], name: KINDS[k] })),
      tips: rows.map((r) => ({ title: capFirst(monthLong(r.m)) + (r.stale ? " · con valores de meses anteriores" : ""),
        rows: [...kindsUsed.map((k) => ["", KINDS[k], fmtMoney(r.kinds[k], B)]), ["", "total", fmtMoney(r.total, B)]] })),
      every,
    });
    // Where the month's change came from.
    const parts = [["savings", "Dinero nuevo", sel.newMoney, "lo que ahorraste y metiste en tus cuentas (menos lo que sacaste)"],
      ["mkt", "Mercado", sel.market, "lo que subieron o bajaron tus inversiones y la vivienda"],
      ["fx", "Divisa", sel.fx, `cómo cambió el valor en ${B} por los tipos de cambio`]];
    if (Math.abs(sel.opening) > 0.5) parts.push(["prev", "Cuentas nuevas", sel.opening, "saldo inicial de cuentas que aparecen este mes"]);
    const anaSav = await monthSavings(sel.m);
    const last12 = rows.slice(Math.max(1, selIdx - 11), selIdx + 1); // the 12 months up to the one shown
    const decomp = last12.length ? columnChart("patdec", {
      labels: last12.map((r) => monthShort(r.m)),
      series: [{ key: "savings", name: "Dinero nuevo", values: last12.map((r) => r.newMoney) }, { key: "mkt", name: "Mercado", values: last12.map((r) => r.market) }, { key: "fx", name: "Divisa", values: last12.map((r) => r.fx) }],
      tips: last12.map((r) => ({ title: capFirst(monthLong(r.m)), rows: [["savings", "dinero nuevo", fmtMoney(r.newMoney, B, true)], ["mkt", "mercado", fmtMoney(r.market, B, true)], ["fx", "divisa", fmtMoney(r.fx, B, true)]] })),
    }) : "";
    const share = (obj, label) => {
      const tot = Object.values(obj).reduce((a, b) => a + b, 0) || 1;
      return Object.entries(obj).filter(([, v]) => Math.abs(v) > 0.5).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="pshare"><span>${esc(label(k))}</span><span class="pbar"><i style="width:${Math.max(1, (v / tot) * 100).toFixed(1)}%"></i></span><b>${Math.round((v / tot) * 100)}%</b><span class="mute">${fmtCompact(v)}</span></div>`).join("");
    };
    const tagTot = {}; P.accounts.forEach((a) => { if (a.tag && sel.acc[a.id]) tagTot[a.tag] = (tagTot[a.tag] || 0) + sel.acc[a.id].base; });
    body = `<div class="kpis pkpis">${kpis.map(([l, v, c]) => `<div class="kpi"><span class="tl">${l}</span><b class="${c}">${v}</b></div>`).join("")}</div>
      ${sel.stale ? `<p class="hint">${sel.stale === 1 ? "1 cuenta usa" : `${sel.stale} cuentas usan`} el valor de un mes anterior: actualízalas en Cuentas → «Actualizar saldos».</p>` : ""}
      ${missing.length ? `<p class="hint warnline">Faltan tipos de cambio para ${esc(missing.join(", "))}: esas cuentas no se suman hasta que se descarguen (necesita conexión).</p>` : ""}
      <h3>Evolución</h3><div class="card">${chart}</div>
      <h3>De dónde viene el cambio · ${monthLong(sel.m)}</h3>
      <div class="card">
        ${prevRow ? `<div class="pdec">${parts.map(([k, l, v, d]) => `<div class="pdec-row"><i class="sw s-${k}"></i><div><b>${l}</b><span class="mute small">${d}</span></div><b class="${v >= 0 ? "pos" : "neg"}">${fmtMoney(v, B, true).replace(" " + B, "")}</b></div>`).join("")}
          <div class="pdec-row tot"><i class="sw"></i><div><b>Cambio total</b></div><b>${fmtMoney(sel.total - prevRow.total, B, true).replace(" " + B, "")}</b></div></div>
          ${anaSav != null ? `<p class="hint">En Análisis, ingresos − gastos de ${monthLong(sel.m).split(" ")[0]} = <b>${fmtMoney(anaSav, B, true)}</b>. ${Math.abs(anaSav - sel.newMoney) > Math.max(50, Math.abs(anaSav) * 0.1) ? "Si no se parece al «dinero nuevo», puede faltar algún saldo por actualizar o algún movimiento por apuntar." : "Cuadra con el dinero nuevo."}</p>` : ""}`
        : `<p class="mute">Es el primer mes con saldos: a partir del siguiente verás de dónde viene cada cambio.</p>`}
        ${last12.length > 1 ? `<p class="lbl">Últimos meses</p>${decomp}` : ""}
      </div>
      <h3>Reparto · ${monthLong(sel.m)}</h3>
      <div class="card"><p class="lbl">Por tipo</p>${share(sel.kinds, (k) => KINDS[k])}
        <p class="lbl">Por moneda</p>${share(sel.cur, (k) => k)}
        ${Object.keys(tagTot).length ? `<p class="lbl">Apartados</p>${Object.entries(tagTot).map(([t, v]) => `<div class="pshare"><span>${esc(t)}</span><span></span><b></b><span>${fmtCompact(v)}</span></div>`).join("")}` : ""}</div>`;
  }
  const monthsNav = rows.length > 1 ? `<div class="monthnav pnav"><button class="iconbtn" id="pprev" aria-label="Mes anterior" ${selIdx <= 0 ? "disabled" : ""}>${I.back}</button><b>${capFirst(monthLong(pat.month))}</b><button class="iconbtn" id="pnext" aria-label="Mes siguiente" ${selIdx >= rows.length - 1 ? "disabled" : ""}>${I.chev}</button></div>` : "";
  const accRows = (kind, only = () => true) => P.accounts.filter((a) => a.kind === kind && !a.archived && only(a)).map((a) => {
    const v = sel?.acc[a.id], lastB = (P.byAcc[a.id] || []).slice(-1)[0];
    return `<button class="paccrow" data-acc="${esc(a.id)}"><span class="pacc-name"><b>${esc(a.name)}</b><span class="mute small">${esc([a.institution, a.tag].filter(Boolean).join(" · ") || KINDS[a.kind])}${a.index ? ` · sigue el ${a.index.series === "ipv-and" ? "precio de la vivienda" : "IPC"}` : lastB ? ` · act. ${monthShort(lastB.month)} ${lastB.month.slice(2, 4)}` : " · sin saldo"}</span></span>
      <span class="pacc-val">${v ? `<b>${fmtMoney(v.local, a.currency)}</b>${a.currency !== B ? `<span class="mute small">${fmtMoney(v.base, B)}</span>` : ""}` : `<span class="mute">—</span>`}</span></button>`;
  }).join("");
  const accList = (kinds) => kinds.map((k) => { const r = accRows(k); return r ? `<p class="lbl">${KINDS[k]}</p><div class="card list">${r}</div>` : ""; }).join("");
  const SUBS = [["resumen", "Resumen"], ["inversiones", "Inversiones"], ["cuentas", "Cuentas"]];
  if (!SUBS.some(([k]) => k === pat.sub)) pat.sub = "resumen";
  const seg = `<div class="seg three subnav" role="tablist">${SUBS.map(([k, l]) => `<button role="tab" data-psub="${k}" aria-selected="${pat.sub === k}">${l}</button>`).join("")}</div>`;
  let part = "";
  if (pat.sub === "resumen") part = `${monthsNav}${body}`;
  else if (pat.sub === "inversiones") {
    // Platforms with imported detail (Renta 4, Endowus) get their own card; any other investment account is listed below.
    const r4 = await r4Card(P), en = await enCard(P);
    const covered = new Set([...((await DB.get("meta", "r4"))?.funds || []).map((f) => f.accountId), ...(((await endowusGoals())?.goals) || []).map((g) => g.accountId)]);
    const others = accRows("invest", (a) => !covered.has(a.id));
    const inv = sel?.kinds.invest || 0, invPrev = prevRow?.kinds.invest, invDec = decRow?.kinds.invest;
    const kp = sel ? [
      [`Inversiones · ${monthShort(sel.m)} ${sel.m.slice(2, 4)}`, money0(inv), ""],
      ["Cambio en el mes", invPrev != null ? fmtMoney(inv - invPrev, B, true).replace(" " + B, "") : "—", invPrev != null ? (inv >= invPrev ? "pos" : "neg") : ""],
      ["En el año", invDec != null ? fmtMoney(inv - invDec, B, true).replace(" " + B, "") : "—", invDec != null ? (inv >= invDec ? "pos" : "neg") : ""],
    ] : [];
    part = `${kp.length ? `<div class="kpis pkpis">${kp.map(([l, v, c]) => `<div class="kpi"><span class="tl">${l}</span><b class="${c}">${v}</b></div>`).join("")}</div>
        ${sel.total ? `<p class="hint">Son el ${Math.round((inv / sel.total) * 100)} % de tu patrimonio. El cambio incluye lo que metiste o sacaste.</p>` : ""}` : ""}
      ${r4}${en}
      ${others ? `<h3>${r4 || en ? "Otras inversiones" : "Cuentas de inversión"}</h3><div class="card list">${others}</div>` : ""}
      ${!r4 && !en && !others ? `<div class="card"><p class="mute">Aún no tienes cuentas de inversión.</p></div>` : ""}
      <button class="btn full" data-patimp>Importar extractos…</button>`;
  } else {
    part = `${monthsNav}
    <button class="btn primary full" id="patupd">Actualizar saldos</button>
    <h3>Cuentas</h3>
    ${accList(Object.keys(KINDS))}
    <div class="row2 patbtns"><button class="btn" id="pataddacc">＋ Añadir cuenta</button><button class="btn" data-patimp>Importar…</button></div>
    ${P.accounts.some((a) => a.archived) ? `<p class="hint">${P.accounts.filter((a) => a.archived).length} cuenta(s) archivada(s): siguen contando en los meses en que tenían saldo.</p>` : ""}`;
  }
  return `<section class="view wrap"><h2>Patrimonio</h2>
    ${seg}
    ${part}
    <input type="file" id="patglfile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
    <input type="file" id="patr4file" accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple hidden>
    <input type="file" id="patenfile" accept=".pdf,.zip,application/pdf,application/zip" multiple hidden>
  </section>`;
}

// Income − expenses of a month in the base currency (what Análisis shows), or null if rates are missing.
async function monthSavings(ym) {
  const tx = await DB.range("transactions", "date", `${ym}-01`, `${ym}-31`);
  let s = 0;
  for (const t of tx) { if (t.date > todayISO()) continue; const v = toBase(t); if (v == null) return null; s += t.type === "income" ? v : -v; }
  return tx.length ? s : null;
}

function bindPatrimonio() {
  $("#patseed") && ($("#patseed").onclick = seedAccounts);
  $("#patgl") && ($("#patgl").onclick = () => $("#patglfile").click());
  $("#patglfile") && ($("#patglfile").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) openGlImport(f); });
  $$("#pataddacc").forEach((b) => (b.onclick = () => openAccountForm(null)));
  $("#patupd") && ($("#patupd").onclick = () => openBalances(pat.month || todayISO().slice(0, 7)));
  $("#pprev") && ($("#pprev").onclick = () => { pat.month = shiftMonth(pat.month, -1); render(); });
  $("#pnext") && ($("#pnext").onclick = () => { pat.month = shiftMonth(pat.month, 1); render(); });
  $$("[data-acc]").forEach((b) => (b.onclick = () => openAccountSheet(b.dataset.acc)));
  $$("[data-psub]").forEach((b) => (b.onclick = () => { if (pat.sub === b.dataset.psub) return; pat.sub = b.dataset.psub; render(); window.scrollTo(0, 0); }));
  // One "Importar…" button for every kind of file: a sheet to pick which.
  $$("[data-patimp]").forEach((b) => (b.onclick = async () => {
    const k = await sheet("¿Qué quieres importar?", [{ key: "r4", label: "Fondos de Renta 4 (Excel)" }, { key: "en", label: "Extractos de Endowus (PDF o zip)" }, { key: "gl", label: "Histórico de patrimonio (Excel)" }]);
    if (k) $({ r4: "#patr4file", en: "#patenfile", gl: "#patglfile" }[k]).click();
  }));
  $("#patr4") && ($("#patr4").onclick = () => $("#patr4file").click());
  $("#patr4file") && ($("#patr4file").onchange = (e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) openR4Import(fs); });
  $("#paten") && ($("#paten").onclick = () => $("#patenfile").click());
  $("#patenfile") && ($("#patenfile").onchange = (e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) openEndowusImport(fs); });
  bindCharts();
}

async function seedAccounts() {
  const d = $("#form");
  d.innerHTML = `<div class="sheet tall">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button><b>Tus cuentas</b><span style="width:70px"></span></div>
    <p class="hint">Marca las que quieras crear. Luego puedes cambiar el nombre, la moneda o el tipo de cada una.</p>
    <div class="card list">${SUGGESTED_ACCOUNTS.map(([n, inst, c, k, tag], i) => `<label class="seedrow"><input type="checkbox" data-i="${i}" checked><span><b>${esc(n)}</b><span class="mute small">${esc([inst, KINDS[k], tag].filter(Boolean).join(" · "))}</span></span><span class="mute">${c}</span></label>`).join("")}</div>
    <button type="button" class="btn primary full" data-act="go">Crear cuentas</button></div>`;
  $("[data-act=cancel]", d).onclick = () => d.close();
  $("[data-act=go]", d).onclick = async () => {
    const now = Date.now();
    const list = $$("input[data-i]", d).filter((x) => x.checked).map((x, j) => { const [name, institution, currency, kind, tag] = SUGGESTED_ACCOUNTS[+x.dataset.i];
      return { id: "acc:" + uid(), name, institution, currency, kind, tag: tag || "", order: j, archived: false, createdAt: now }; });
    await DB.putMany("accounts", list);
    const add = [...new Set(list.map((a) => a.currency))].filter((c) => !S.currencies.includes(c));
    if (add.length) { S.currencies.push(...add); await saveSettings(); }
    d.close(); toast(`${list.length} cuentas creadas`); render();
    if (await syncFx()) render();
  };
  d.showModal(); d.scrollTop = 0;
}

async function openAccountForm(id) {
  const a = id ? await DB.get("accounts", id) : { name: "", institution: "", currency: S.baseCurrency, kind: "cash", tag: "" };
  const tagsUsed = (await DB.all("accounts")).map((x) => x.tag);
  const d = $("#form");
  d.innerHTML = `<form class="sheet" id="accf">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button><b>${id ? "Editar cuenta" : "Nueva cuenta"}</b><button class="linkbtn strong" data-act="save">Guardar</button></div>
    <label class="lbl">Nombre</label><input class="field" name="name" value="${esc(a.name)}" required autocomplete="off">
    <label class="lbl">Entidad</label><input class="field" name="institution" value="${esc(a.institution)}" autocomplete="off" placeholder="DBS, Renta4, Endowus…">
    <label class="lbl">Tipo</label>
    <div class="seg three" role="radiogroup">${Object.entries(KINDS).map(([k, l]) => `<button type="button" data-kind="${k}" aria-selected="${a.kind === k}">${l}</button>`).join("")}</div>
    <label class="lbl">Moneda</label><select class="field" name="currency">${Object.entries(CURRENCIES).map(([c, n]) => `<option value="${c}" ${c === a.currency ? "selected" : ""}>${c} · ${esc(n)}</option>`).join("")}</select>
    <div id="idxbox" ${a.kind === "property" ? "" : "hidden"}>
      <label class="lbl">Revalorizar</label>
      <select class="field" name="idx"><option value="">No: escribo yo su valor</option>${Object.entries(INDEXES).map(([k, l]) => `<option value="${k}" ${a.index?.series === k ? "selected" : ""}>Con el ${esc(l)}</option>`).join("")}</select>
      <p class="hint">El valor sube (o baja) cada mes lo que marque el índice del INE, a partir de un valor de referencia: por ejemplo, el precio de compra (sin impuestos) y el mes en que compraste. El de la vivienda es el de Andalucía, de segunda mano, y sale cada trimestre.</p>
      <div id="idxf" ${a.index ? "" : "hidden"}>
        <div class="row2"><div><label class="lbl">Valor de referencia</label><input class="field" name="idxv" inputmode="decimal" value="${a.index ? String(a.index.value).replace(".", ",") : ""}" autocomplete="off"></div>
          <div><label class="lbl">En el mes</label><input class="field" type="month" name="idxm" value="${a.index ? a.index.month : todayISO().slice(0, 7)}"></div></div>
        <div class="row2"><div><label class="lbl">Valoración reciente (opcional)</label><input class="field" name="ckv" inputmode="decimal" value="${a.index?.check ? String(a.index.check.value).replace(".", ",") : ""}" placeholder="Tasación o estimación" autocomplete="off"></div>
          <div><label class="lbl">De</label><input class="field" type="month" name="ckm" value="${a.index?.check ? a.index.check.month : ""}"></div></div>
        <p class="hint">Si la pones, el valor va de la referencia a esa valoración siguiendo la forma del índice, y después sigue el índice desde ella.</p>
        <label class="checkrow"><input type="checkbox" name="idxall"><span>Recalcular también los meses que ya tenían valor<span class="mute small">Desde el mes de referencia, el índice sustituye los valores escritos o importados.</span></span></label>
      </div>
      <label class="lbl">Coste de compra (opcional)</label><input class="field" name="cost" inputmode="decimal" value="${a.cost ? String(a.cost).replace(".", ",") : ""}" placeholder="Precio + impuestos + gastos" autocomplete="off">
    </div>
    <label class="lbl">Apartado (opcional)</label><input class="field" name="tag" list="taglist" value="${esc(a.tag || "")}" placeholder="Ninguno" autocomplete="off"><datalist id="taglist">${[...new Set([...TAGS, ...tagsUsed])].filter(Boolean).map((t) => `<option value="${esc(t)}">`).join("")}</datalist>
    ${id ? `<button type="button" class="btn full" data-act="archive">${a.archived ? "Desarchivar" : "Archivar (ya no la uso)"}</button><button type="button" class="btn danger full" data-act="delete">Borrar cuenta y sus saldos</button>` : ""}
  </form>`;
  let kind = a.kind;
  $$("[data-kind]", d).forEach((b) => (b.onclick = () => { kind = b.dataset.kind; $$("[data-kind]", d).forEach((x) => x.setAttribute("aria-selected", x === b)); $("#idxbox", d).hidden = kind !== "property"; }));
  $("[name=idx]", d).onchange = (e) => ($("#idxf", d).hidden = !e.target.value);
  $("[data-act=cancel]", d).onclick = () => d.close();
  $("#accf", d).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), name = String(f.get("name")).trim(); if (!name) return;
    const all = await DB.all("accounts");
    const idxv = parseAmount(String(f.get("idxv") || "")), idxm = String(f.get("idxm") || "");
    const series = String(f.get("idx") || "");
    const ckv = parseAmount(String(f.get("ckv") || "")), ckm = String(f.get("ckm") || "");
    const check = ckv > 0 && /^\d{4}-\d{2}$/.test(ckm) && ckm > idxm ? { month: ckm, value: ckv } : null;
    if (ckv > 0 && !check) { toast("La valoración necesita un mes posterior al de referencia"); return; }
    const index = kind === "property" && series && idxv > 0 && /^\d{4}-\d{2}$/.test(idxm) ? { series, month: idxm, value: idxv, ...(check ? { check } : {}) } : null;
    if (kind === "property" && series && !index) { toast("Pon el valor de referencia y el mes"); return; }
    if (index && !(await loadIndex(series))?.data?.[idxm]) { toast("No hay dato del índice para ese mes"); return; }
    const cost = kind === "property" ? parseAmount(String(f.get("cost") || "")) : NaN;
    const rec = { ...a, id: id || "acc:" + uid(), name, institution: String(f.get("institution")).trim(), currency: f.get("currency"), kind, tag: String(f.get("tag") || "").trim(),
      order: id ? a.order : all.length, archived: !!a.archived, createdAt: a.createdAt || Date.now(), index, cost: cost > 0 ? cost : null };
    await DB.put("accounts", rec);
    if (index && f.get("idxall")) {
      // From the reference month on, values typed or imported give way to the index (they become computed ones).
      const mine = (await DB.all("balances")).filter((b) => b.accountId === rec.id && !b.auto && b.month >= index.month);
      await DB.delMany("balances", mine.map((b) => b.id));
    }
    await ensureIndexed();
    if (!S.currencies.includes(rec.currency)) { S.currencies.push(rec.currency); await saveSettings(); }
    if (a.index && !index) {
      // No longer follows the CPI: keep the computed months as normal values.
      const auto = (await DB.all("balances")).filter((b) => b.accountId === rec.id && b.auto);
      await DB.putMany("balances", auto.map(({ auto: _, ...b }) => b));
    }
    d.close(); render(); if (await syncFx()) render();
  };
  if (id) {
    $("[data-act=archive]", d).onclick = async () => { await DB.put("accounts", { ...a, archived: !a.archived }); d.close(); render(); };
    $("[data-act=delete]", d).onclick = async () => {
      d.close();
      const bal = (await DB.all("balances")).filter((b) => b.accountId === id);
      if (!(await confirmBox(`Se borrará «${a.name}» y sus ${bal.length} saldos. No se puede deshacer.`, "Borrar", true))) return;
      await DB.delMany("balances", bal.map((b) => b.id)); await DB.del("accounts", id); toast("Cuenta borrada"); render();
    };
  }
  d.showModal();
}

// One account: its month-end values, newest first, each removable.
async function openAccountSheet(id) {
  const a = await DB.get("accounts", id); if (!a) return;
  const bal = (await DB.all("balances")).filter((b) => b.accountId === id).sort((x, y) => y.month.localeCompare(x.month));
  const r4 = await DB.get("meta", "r4"), funds = (r4?.funds || []).filter((f) => f.accountId === id);
  const PX = funds.length ? await loadPrices() : null;
  const EN = await endowusGoals(), goals = EN ? EN.goals.filter((g) => g.accountId === id) : [];
  const d = $("#form");
  d.innerHTML = `<div class="sheet tall">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cerrar</button><b>${esc(a.name)}</b><button type="button" class="linkbtn strong" data-act="edit">Editar</button></div>
    <p class="mute">${esc([a.institution, KINDS[a.kind], a.currency, a.tag].filter(Boolean).join(" · "))}</p>
    ${a.kind === "property" ? await propertyHtml(a, bal) : ""}
    ${funds.length ? positionsHtml(a, funds, bal, PX) : goals.length ? endowusHtml(a, goals, EN, bal, await loadPrices()) : ""}
    ${bal.length ? `<p class="lbl">Valor a fin de mes</p>` : ""}
    ${bal.length ? `<div class="card list">${bal.map((b) => `<div class="balrow"><span>${capFirst(monthLong(b.month))}</span><span><b>${fmtMoney(b.value, a.currency)}</b>${b.flow ? `<span class="mute small">${b.flow > 0 ? "aportado" : "retirado"} ${fmtMoney(Math.abs(b.flow), a.currency)}</span>` : ""}</span><button class="x" data-delbal="${esc(b.id)}" aria-label="Borrar saldo de ${esc(monthLong(b.month))}">×</button></div>`).join("")}</div>`
      : `<p class="mute">Sin saldos todavía. Usa «Actualizar saldos».</p>`}
  </div>`;
  $("[data-act=cancel]", d).onclick = () => d.close();
  $("[data-act=edit]", d).onclick = () => { d.close(); openAccountForm(id); };
  $$("[data-delbal]", d).forEach((b) => (b.onclick = async () => { await DB.del("balances", b.dataset.delbal); b.closest(".balrow").remove(); render(); }));
  $("#benchsel", d) && ($("#benchsel", d).onchange = async (e) => {
    const acc = await DB.get("accounts", id); await DB.put("accounts", { ...acc, bench: e.target.value });
    const top = d.scrollTop; d.close(); await openAccountSheet(id); d.scrollTop = top; render();
  });
  $$("[data-prange]", d).forEach((b) => (b.onclick = () => {
    posRange = b.dataset.prange; $$("[data-prange]", d).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    $("#poswrap", d).innerHTML = posChart(); bindCharts();
  }));
  bindCharts();
  d.showModal();
}

// A property: its value now (from its index or typed), what it cost and the gain; which index and up to when.
async function propertyHtml(a, bal) {
  const last = bal[0]; if (!last && !a.cost) return "";
  const C = a.currency, idx = a.index ? await loadIndex(a.index.series) : null;
  const gain = last && a.cost ? last.value - a.cost : null;
  const fm = (m) => `${monthShort(m)} ${m.slice(0, 4)}`;
  return `<div class="kpis pkpis">
      <div class="kpi"><span class="tl">Valor</span><b>${last ? fmtMoney(last.value, C).replace(" " + C, "") : "—"}</b></div>
      ${a.cost ? `<div class="kpi"><span class="tl">Te costó</span><b>${fmtMoney(a.cost, C).replace(" " + C, "")}</b></div>` : ""}
      ${gain != null ? `<div class="kpi"><span class="tl">Ganancia</span><b class="${gain >= 0 ? "pos" : "neg"}">${fmtMoney(gain, C, true).replace(" " + C, "")}</b></div>` : ""}</div>
    ${a.index ? `<p class="hint">Sigue el ${esc(INDEXES[a.index.series])} desde ${fmtMoney(a.index.value, C)} en ${fm(a.index.month)}${a.index.check ? `, ajustado a tu valoración de ${fmtMoney(a.index.check.value, C)} en ${fm(a.index.check.month)}` : ""}${last ? `: ${pctTxt(last.value / a.index.value - 1)} desde entonces` : ""}${gain != null ? ` (${pctTxt(gain / a.cost)} sobre lo que te costó)` : ""}.${idx ? ` Último dato del índice: ${a.index.series === "ipv-and" ? `trimestre ${esc(String(idx.updated).replace("T", " T"))}` : fm(ipcLast(idx))}.` : ""}${a.index.series === "ipv-and" && !a.index.check ? " Es la media de Andalucía: tu zona puede ir algo distinta (puedes ajustarlo con una valoración)." : ""}</p>` : ""}`;
}

// Month-end values for every account, for one month. Empty fields are left as they were.
async function openBalances(month) {
  const P = await loadPatrimonio();
  const accs = P.accounts.filter((a) => !a.archived && !a.index), idxAccs = P.accounts.filter((a) => !a.archived && a.index);
  const d = $("#form");
  const fmtIn = (n) => (n == null ? "" : String(Math.round(n * 100) / 100).replace(".", ","));
  const prev = shiftMonth(month, -1);
  const row = (a) => {
    const own = (P.byAcc[a.id] || []).find((b) => b.month === month), before = valAt(P.byAcc[a.id], prev);
    return `<div class="balin">
      <div class="balin-head"><b>${esc(a.name)}</b><span class="mute small">${a.currency}${before ? ` · ${monthShort(prev)}: ${fmtMoney(before.value, a.currency)}` : ""}</span></div>
      <input class="field" inputmode="decimal" data-val="${esc(a.id)}" value="${own ? fmtIn(own.value) : ""}" placeholder="${before ? fmtIn(before.value) : "Valor a fin de mes"}" autocomplete="off">
      ${a.kind === "invest" ? `<input class="field small" inputmode="decimal" data-flow="${esc(a.id)}" value="${own && own.flow ? fmtIn(own.flow) : ""}" placeholder="Aportado este mes (− si retiraste)" autocomplete="off">` : ""}
    </div>`;
  };
  d.innerHTML = `<form class="sheet tall" id="balf">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button><b>Saldos</b><button class="linkbtn strong" data-act="save">Guardar</button></div>
    <div class="monthnav pnav"><button type="button" class="iconbtn" data-m="-1" aria-label="Mes anterior">${I.back}</button><b>${capFirst(monthLong(month))}</b><button type="button" class="iconbtn" data-m="1" aria-label="Mes siguiente" ${month >= todayISO().slice(0, 7) ? "disabled" : ""}>${I.chev}</button></div>
    <p class="hint">Escribe cuánto vale cada cuenta a final de mes (o hoy, si es el mes en curso), en su moneda. Lo que dejes vacío se queda como estaba. En las inversiones, apunta también lo que metiste o sacaste ese mes: así se separa tu ahorro de lo que hizo el mercado.</p>
    ${Object.keys(KINDS).map((k) => { const l = accs.filter((a) => a.kind === k); return l.length ? `<p class="lbl">${KINDS[k]}</p>${l.map(row).join("")}` : ""; }).join("")}
    ${idxAccs.length ? `<p class="hint">${idxAccs.map((a) => `<b>${esc(a.name)}</b>`).join(", ")} ${idxAccs.length > 1 ? "se calculan" : "se calcula"} solo con su índice (IPC o precio de la vivienda).</p>` : ""}
    <button class="btn primary full">Guardar ${monthLong(month).split(" ")[0]}</button>
  </form>`;
  const collect = () => {
    const out = [];
    accs.forEach((a) => {
      const vi = $(`[data-val="${CSS.escape(a.id)}"]`, d), fi = $(`[data-flow="${CSS.escape(a.id)}"]`, d);
      const rawV = vi.value.trim(), rawF = fi ? fi.value.trim().replace(/^[−–]/, "-") : "";
      const own = (P.byAcc[a.id] || []).find((b) => b.month === month);
      if (!rawV && !own) return;
      const neg = rawF.startsWith("-"), fl = rawF ? parseAmount(rawF.replace(/^[-+]/, "")) : 0;
      const value = rawV ? parseAmount(rawV.replace(/^[-+]/, "")) * (rawV.startsWith("-") ? -1 : 1) : null;
      if (rawV && !Number.isFinite(value)) throw new Error(`Importe no válido en ${a.name}`);
      if (rawF && !Number.isFinite(fl)) throw new Error(`Aportación no válida en ${a.name}`);
      if (value == null) { out.push({ del: own.id }); return; }
      out.push({ id: `${a.id}|${month}`, accountId: a.id, month, value, flow: (neg ? -1 : 1) * (fl || 0), updatedAt: Date.now() });
    });
    return out;
  };
  const save = async () => {
    let list; try { list = collect(); } catch (e) { toast(e.message); return false; }
    await DB.putMany("balances", list.filter((x) => !x.del));
    const dels = list.filter((x) => x.del).map((x) => x.del); if (dels.length) await DB.delMany("balances", dels);
    return true;
  };
  $("[data-act=cancel]", d).onclick = () => d.close();
  $$("[data-m]", d).forEach((b) => (b.onclick = async () => { if (await save()) openBalances(shiftMonth(month, +b.dataset.m)); }));
  $("#balf", d).onsubmit = async (e) => {
    e.preventDefault();
    if (!(await save())) return;
    d.close(); pat.month = month; toast(`Saldos de ${monthLong(month).split(" ")[0]} guardados`); render();
    if (await syncFx()) render();
  };
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

/* ---------- IPC de España (INE) ---------- */
// ipc-es.json is published with the app and refreshed every month by a GitHub job (the INE API can't be
// called from the browser). Kept in meta "ipc-es" so it works offline.
// ipv-and.json works the same way, with the INE house price index for Andalusia (quarterly, one value per month).
const INDEXES = { "ipc-es": "IPC de España", "ipv-and": "precio de la vivienda en Andalucía (INE)" };
const IDX = {};
async function loadIndex(series) {
  if (IDX[series]) return IDX[series];
  let m = await DB.get("meta", series);
  try {
    const r = await fetch(`${series}.json`, { cache: "no-cache" });
    if (r.ok) { const j = await r.json(); if (j.data) { m = { key: series, ...j }; await DB.put("meta", m); } }
  } catch { /* offline: use the stored copy */ }
  IDX[series] = m && m.data ? m : null;
  return IDX[series];
}
const loadIpc = () => loadIndex("ipc-es");
const ipcLast = (ipc) => Object.keys(ipc.data).sort().pop();

// Daily prices of public index ETFs (prices.json, refreshed by a GitHub Action), for curves and benchmarks.
let PRICES = null;
async function loadPrices() {
  if (PRICES) return PRICES;
  let m = await DB.get("meta", "prices");
  try {
    const r = await fetch("prices.json", { cache: "no-cache" });
    if (r.ok) { const j = await r.json(); if (j.series && (!m || j.last >= m.last)) { m = { key: "prices", ...j }; await DB.put("meta", m); } }
  } catch { /* offline: use the stored copy */ }
  PRICES = m && m.series ? Bench.prep(m) : null;
  if (PRICES) PRICES._last = m.last;
  return PRICES;
}

// Writes the month-end values of CPI-indexed accounts, from their reference month to the latest CPI.
// A value typed by hand for a month (not auto) is left alone. Returns true if something changed.
async function ensureIndexed() {
  const accs = (await DB.all("accounts")).filter((a) => a.index && INDEXES[a.index.series]);
  if (!accs.length) return false;
  const all = await DB.all("balances"), put = [], del = [];
  for (const a of accs) {
    const ipc = await loadIndex(a.index.series); if (!ipc) continue;
    const lastI = ipcLast(ipc), cur = todayISO().slice(0, 7), end = lastI < cur ? lastI : cur;
    const { month: m0, value: v0 } = a.index, i0 = ipc.data[m0];
    const mine = new Map(all.filter((b) => b.accountId === a.id).map((b) => [b.month, b]));
    const want = new Map();
    want.set(m0, v0);
    // With a later valuation (check): the path keeps the index's shape but is bent so it lands on that valuation,
    // and from then on follows the index from it.
    // If the index has no data yet for the valuation's month, it is pinned to the latest month that has it
    // (and moves to its own month once that data arrives).
    const ck0 = a.index.check, ckM = ck0 && Object.keys(ipc.data).filter((m) => m <= ck0.month).sort().pop();
    const ck = ck0 && ckM > m0 ? { ...ck0, month: ckM } : null, i1 = ck ? ipc.data[ck.month] : null;
    const nMonths = (x, y) => (+y.slice(0, 4) - +x.slice(0, 4)) * 12 + (+y.slice(5) - +x.slice(5));
    const bend = i1 && i0 ? ck.value / ((v0 * i1) / i0) : 1;
    const valAtM = (m) => {
      if (i1 && m >= ck.month) return (ck.value * ipc.data[m]) / i1;
      return ((v0 * ipc.data[m]) / i0) * (i1 ? Math.pow(bend, nMonths(m0, m) / nMonths(m0, ck.month)) : 1);
    };
    if (i0) for (let m = shiftMonth(m0, 1); m <= end; m = shiftMonth(m, 1)) if (ipc.data[m]) want.set(m, Math.round(valAtM(m) * 100) / 100);
    want.forEach((v, m) => { const b = mine.get(m); if (b && !b.auto) return; if (!b || b.value !== v) put.push({ id: `${a.id}|${m}`, accountId: a.id, month: m, value: v, flow: 0, auto: true, source: b?.source, updatedAt: Date.now() }); });
    mine.forEach((b, m) => { if (b.auto && !want.has(m)) del.push(b.id); });
  }
  if (put.length) await DB.putMany("balances", put);
  if (del.length) await DB.delMany("balances", del);
  return put.length + del.length > 0;
}

/* ---------- importar histórico de patrimonio (Excel mensual) ---------- */
async function openGlImport(file) {
  let data;
  try { data = await GLImport.read(await file.arrayBuffer()); }
  catch (e) { toast(e.message || "No se pudo leer el Excel"); return; }
  const existing = await DB.all("accounts"), bal = await DB.all("balances");
  const mine = new Set(bal.filter((b) => b.source !== "gl" && !b.auto).map((b) => b.id));
  const lc = (s) => s.trim().toLowerCase();
  const used = new Set();
  // Proposed target for each sheet column: an existing account with the same name (and currency), or a new one.
  const target = data.accounts.map((x) => {
    const names = [x.name, ...x.also].map(lc);
    const m = existing.find((a) => !used.has(a.id) && a.currency === x.currency && names.includes(lc(a.name)));
    if (m) { used.add(m.id); return m.id; }
    return "new";
  });
  const ipc = await loadIpc();
  const fmtM = (m) => `${monthShort(m)} ${m.slice(0, 4)}`;
  const home = data.accounts.find((x) => x.role === "home"), rec = data.accounts.find((x) => x.role === "receivable");
  const row = (x, i) => {
    const lastB = x.balances[x.balances.length - 1];
    const v = x.index ? `IPC desde ${fmtMoney(x.index.value, x.currency)}` : lastB ? fmtMoney(lastB.value, x.currency) : "";
    const opts = existing.filter((a) => a.currency === x.currency).map((a) => `<option value="${esc(a.id)}" ${target[i] === a.id ? "selected" : ""}>→ ${esc(a.name)}</option>`).join("");
    return `<div class="glrow"><div class="glrow-head"><b>${esc(x.name)}</b><span class="mute small">${x.currency} · ${x.index ? v : `${x.balances.length} meses · ${x.archived ? "cerrada" : v}`}</span></div>
      <select class="field small" data-gl="${i}"><option value="new" ${target[i] === "new" ? "selected" : ""}>Crear cuenta nueva</option>${opts}<option value="skip">No importar</option></select></div>`;
  };
  const d = $("#form");
  d.innerHTML = `<div class="sheet tall">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button><b>Histórico de patrimonio</b><span style="width:70px"></span></div>
    <div class="card">
      <p class="stat"><span>Meses</span><b>${data.months} · ${fmtM(data.from)} – ${fmtM(data.to)}</b></p>
      <p class="stat"><span>Cuentas</span><b>${data.accounts.length}</b></p>
      ${data.sheetTotal ? `<p class="stat"><span>Total en tu Excel (${fmtM(data.sheetTotal.month)})</span><b>${fmtMoney(data.sheetTotal.eur, "EUR")}</b></p>` : ""}
    </div>
    <p class="hint">Se guarda el valor de cada cuenta a fin de mes en su moneda, y lo que aportaste o sacaste de cada inversión. Los cambios de moneda se calculan con los tipos del BCE de cada fin de mes, no con los del Excel.</p>
    <ul class="glnotes">
      ${data.accounts.some((x) => x.fromEUR) ? `<li>${data.accounts.filter((x) => x.fromEUR).map((x) => `<b>${esc(x.name)}</b>`).join(", ")} pasa a <b>SGD</b> (en el Excel está en EUR con tu tipo de cada mes).</li>` : ""}
      ${home ? `<li><b>${esc(home.name)}</b> se revaloriza con el <b>IPC de España</b> desde ${fmtMoney(home.index.value, "EUR")} en ${fmtM(home.index.month)}${ipc ? ` (IPC hasta ${fmtM(ipcLast(ipc))})` : ""}. Tu Excel la tenía en ${fmtMoney(home.sheetLast.value, "EUR")} en ${fmtM(home.sheetLast.month)}.</li>` : ""}
      ${rec ? `<li><b>${esc(rec.name)}</b>: la compra y cada pago del comprador cuentan como dinero que se mueve entre tus cuentas, no como ganancia o pérdida.</li>` : ""}
      <li>Las cuentas que ya cerraste quedan archivadas: cuentan en los meses en que tenían saldo.</li>
    </ul>
    ${Object.keys(KINDS).map((k) => { const l = data.accounts.map((x, i) => [x, i]).filter(([x]) => x.kind === k); return l.length ? `<p class="lbl">${KINDS[k]}</p><div class="card list">${l.map(([x, i]) => row(x, i)).join("")}</div>` : ""; }).join("")}
    <p class="hint">Si una cuenta ya tiene un saldo que escribiste tú para un mes, se respeta el tuyo.</p>
    <button type="button" class="btn primary full" data-act="go">Importar</button></div>`;
  $("[data-act=cancel]", d).onclick = () => d.close();
  $("[data-act=go]", d).onclick = async (e) => {
    e.target.disabled = true; e.target.textContent = "Importando…";
    const choice = $$("[data-gl]", d).map((s) => s.value);
    const now = Date.now(), accs = [], bals = [];
    let order = existing.length, skipped = 0;
    data.accounts.forEach((x, i) => {
      if (choice[i] === "skip") return;
      let acc = choice[i] === "new" ? null : existing.find((a) => a.id === choice[i]);
      if (!acc) acc = { id: "acc:" + uid(), name: x.name, institution: x.institution, currency: x.currency, kind: x.kind, tag: x.tag, order: order++, archived: x.archived, createdAt: now, source: "gl" };
      else acc = { ...acc, kind: x.kind, archived: x.archived || acc.archived, tag: acc.tag || x.tag };
      if (x.index) acc.index = { ...x.index, source: "gl" };
      accs.push(acc);
      x.balances.forEach((b) => {
        const id = `${acc.id}|${b.month}`;
        if (mine.has(id)) { skipped++; return; }
        bals.push({ id, accountId: acc.id, ...b, source: "gl", updatedAt: now });
      });
    });
    await DB.putMany("accounts", accs);
    await DB.putMany("balances", bals);
    const add = [...new Set(accs.map((a) => a.currency))].filter((c) => !S.currencies.includes(c));
    if (add.length) { S.currencies.push(...add); await saveSettings(); }
    await ensureIndexed();
    d.close();
    toast(`${bals.length.toLocaleString("es-ES")} saldos de ${accs.length} cuentas importados${skipped ? ` (${skipped} ya los tenías)` : ""}`);
    pat.month = null; location.hash = "#patrimonio"; render();
    if (await syncFx()) render();
  };
  d.showModal(); d.scrollTop = 0;
}

/* ---------- Renta 4: fund positions from the website's .xls files ---------- */
// meta "r4": { funds: [fund summaries + accountId], map: { isin: accountId }, asOf, importedAt }
// meta "r4-undo": the month-end values the import replaced, the accounts it created or archived, to undo it.
const CLS = { MM: "Monetario", RF: "Renta fija", MX: "Mixto", RV: "Renta variable" };
const pctTxt = (x, d = 1) => (x == null || !isFinite(x) ? "—" : `${(x * 100).toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: "exceptZero" }).replace("-", "−")} %`);

async function openR4Import(files) {
  let ops = null, cart = null;
  try {
    for (const f of files) { const r = await R4Import.read(await f.arrayBuffer()); if (r.kind === "ops") ops = r; else cart = r; }
  } catch (e) { toast(e.message || "No se pudo leer el archivo de Renta 4"); return; }
  if (!ops) { toast("Falta el archivo de operaciones (Extractos de fondos): súbelo junto con el de cartera"); return; }
  const PX = await loadPrices();
  const funds = ops.funds.map((f) => R4Import.fundSummary(f, cart?.info[f.isin])).filter((f) => f.value > 0 || f.cost);
  if (PX) funds.forEach((f) => (f.months = Bench.monthEnds(f, PX))); // month ends follow the fund's index between known prices
  const prev = await DB.get("meta", "r4"), accounts = await DB.all("accounts");
  const invest = accounts.filter((a) => a.kind === "invest" && a.currency === "EUR" && !a.archived);
  const find = (re) => invest.find((a) => /renta ?4/i.test(a.name + " " + a.institution) && re.test(a.name));
  const defMon = find(/monetari/i), defFon = find(/fondos/i);
  // Proposed account per fund: the one chosen last time, else money-market → «…monetario», the rest → «…fondos».
  const target = funds.map((f) => prev?.map?.[f.isin] && accounts.some((a) => a.id === prev.map[f.isin]) ? prev.map[f.isin]
    : (f.cls === "MM" && defMon ? defMon.id : defFon ? defFon.id : "new"));
  const bonds = accounts.find((a) => !a.archived && /renta ?4/i.test(a.name + " " + a.institution) && /bonos/i.test(a.name));
  const T = funds.reduce((s, f) => ({ v: s.v + f.value, c: s.c + f.cost }), { v: 0, c: 0 });
  const order = ["MM", "RF", "MX", "RV", ""];
  const list = funds.map((f, i) => [f, i]).sort(([a], [b]) => order.indexOf(a.cls) - order.indexOf(b.cls) || b.value - a.value);
  const fmtD = (iso) => parseISO(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
  const d = $("#form");
  d.innerHTML = `<div class="sheet tall">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button><b>Fondos de Renta 4</b><span style="width:70px"></span></div>
    <div class="card">
      <p class="stat"><span>Valor a ${fmtD(ops.asOf)}</span><b>${fmtMoney(T.v, "EUR")}</b></p>
      <p class="stat"><span>Aportado</span><b>${fmtMoney(T.c, "EUR")}</b></p>
      <p class="stat"><span>Ganancia</span><b class="${T.v >= T.c ? "pos" : "neg"}">${fmtMoney(T.v - T.c, "EUR", true)}</b></p>
    </div>
    <ul class="glnotes">
      <li>Elige en qué cuenta va cada fondo. La app lo recuerda para la próxima vez.</li>
      <li>Los saldos de esas cuentas se <b>sustituyen</b> desde la primera compra: lo aportado cada mes es exacto y el valor a fin de mes se calcula con las participaciones y el precio del fondo${PX ? " (entre compras, siguiendo el índice al que se parece)" : ""}${cart ? "" : " (sube también «Mi cartera» para afinarlo y ver el tipo de cada fondo)"}.</li>
      ${bonds ? `<li><label class="checkrow"><input type="checkbox" id="r4bonds" checked><span>Cerrar «${esc(bonds.name)}»<span class="mute small">Queda archivada: sigue contando en los meses en que tenía saldo.</span></span></label></li>` : ""}
      ${ops.unknown.length ? `<li>No sé leer estas operaciones y no se cuentan: ${esc(ops.unknown.join(", "))}.</li>` : ""}
    </ul>
    <div class="card list">${list.map(([f, i]) => `<div class="glrow"><div class="glrow-head"><b>${esc(f.name)}</b><span class="mute small">${esc([CLS[f.cls] || "", fmtMoney(f.value, "EUR")].filter(Boolean).join(" · "))}</span></div>
      <select class="field small" data-r4="${i}">${invest.map((a) => `<option value="${esc(a.id)}" ${target[i] === a.id ? "selected" : ""}>→ ${esc(a.name)}</option>`).join("")}
        <option value="new" ${target[i] === "new" ? "selected" : ""}>Crear cuenta «Renta4 fondos»</option></select></div>`).join("")}</div>
    <button type="button" class="btn primary full" data-act="go">Importar</button></div>`;
  $("[data-act=cancel]", d).onclick = () => d.close();
  $("[data-act=go]", d).onclick = async (e) => {
    e.target.disabled = true; e.target.textContent = "Importando…";
    const choice = []; $$("[data-r4]", d).forEach((s) => (choice[+s.dataset.r4] = s.value)); // by fund, not by screen order
    const now = Date.now();
    const undo = { key: "r4-undo", balances: [], created: [], archived: [], prevMeta: prev || null, at: now };
    let newAcc = null;
    funds.forEach((f, i) => {
      if (choice[i] === "new") {
        newAcc ||= { id: "acc:" + uid(), name: "Renta4 fondos", institution: "Renta4", currency: "EUR", kind: "invest", tag: "", order: accounts.length, archived: false, createdAt: now, source: "r4" };
        f.accountId = newAcc.id;
      } else f.accountId = choice[i];
    });
    if (newAcc) { await DB.put("accounts", newAcc); undo.created.push(newAcc.id); }
    const allBal = await DB.all("balances"), puts = [], dels = [];
    for (const accId of [...new Set(funds.map((f) => f.accountId))]) {
      const g = R4Import.groupSummary(funds.filter((f) => f.accountId === accId));
      const from = g.months[0]?.month, to = g.months[g.months.length - 1]?.month;
      // Replace whatever the account had from the first purchase on (keeping a copy to undo).
      allBal.filter((b) => b.accountId === accId && b.month >= from && b.month <= to).forEach((b) => { undo.balances.push(b); dels.push(b.id); });
      g.months.forEach((x) => puts.push({ id: `${accId}|${x.month}`, accountId: accId, month: x.month, value: x.value, flow: x.flow, source: "r4", updatedAt: now }));
    }
    await DB.delMany("balances", dels);
    await DB.putMany("balances", puts);
    if (bonds && $("#r4bonds", d)?.checked) { await DB.put("accounts", { ...bonds, archived: true }); undo.archived.push(bonds.id); }
    await DB.put("meta", undo);
    await DB.put("meta", { key: "r4", funds, map: Object.fromEntries(funds.map((f) => [f.isin, f.accountId])), asOf: ops.asOf, importedAt: now, withCartera: !!cart });
    d.close();
    toast(`${funds.length} fondos y ${puts.length.toLocaleString("es-ES")} saldos mensuales importados`);
    pat.month = null; location.hash = "#patrimonio"; render();
  };
  d.showModal(); d.scrollTop = 0;
}

async function undoR4Import() {
  const u = await DB.get("meta", "r4-undo"); if (!u) return;
  if (!(await confirmBox("Se quitan los saldos calculados con Renta 4 y vuelven los que había antes de importar.", "Deshacer", true))) return;
  const r4 = (await DB.all("balances")).filter((b) => b.source === "r4");
  await DB.delMany("balances", r4.map((b) => b.id));
  await DB.putMany("balances", u.balances);
  await DB.delMany("accounts", u.created);
  for (const id of u.archived) { const a = await DB.get("accounts", id); if (a) await DB.put("accounts", { ...a, archived: false }); }
  if (u.prevMeta) await DB.put("meta", u.prevMeta); else await DB.del("meta", "r4");
  await DB.del("meta", "r4-undo");
  toast("Importación de Renta 4 deshecha"); render();
}

// Patrimonio: one line per account with Renta 4 funds, and the total.
async function r4Card(P) {
  const r4 = await DB.get("meta", "r4"); if (!r4?.funds?.length) return "";
  const PX = await loadPrices();
  const groups = P.accounts.map((a) => [a, r4.funds.filter((f) => f.accountId === a.id)]).filter(([, l]) => l.length);
  if (!groups.length) return "";
  const diffs = groups.map(([a, l]) => benchDiff(l, PX, a)), totDiff = diffs.some((x) => x == null) ? null : diffs.reduce((s, x) => s + x, 0);
  const line = (name, l, accId, diff) => {
    const g = R4Import.groupSummary(l);
    return `<button class="paccrow" ${accId ? `data-acc="${esc(accId)}"` : "disabled"}><span class="pacc-name"><b>${esc(name)}</b><span class="mute small">${l.length} fondo${l.length > 1 ? "s" : ""} · aportado ${fmtMoney(g.cost, "EUR")}</span></span>
      <span class="pacc-val"><b>${fmtMoney(g.value, "EUR")}</b><span class="small ${g.gain >= 0 ? "pos" : "neg"}">${fmtMoney(g.gain, "EUR", true).replace(" EUR", "")}</span><span class="small mute">${pctTxt(g.xirr)} al año</span>${vsBench(diff)}</span></button>`;
  };
  const fmtD = parseISO(r4.asOf).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
  return `<h3>Fondos de Renta 4 · a ${fmtD}</h3>
    <div class="card list">${groups.map(([a, l], i) => line(a.name, l, a.id, diffs[i])).join("")}${groups.length > 1 ? line("Total Renta 4", r4.funds, null, totDiff) : ""}</div>
    <p class="hint">«Al año» es tu rentabilidad anual teniendo en cuenta cuándo metiste cada euro (TIR). Toca una cuenta para ver sus fondos y su evolución.</p>`;
}

// One line under an account in the Patrimonio card: today's value vs. the same money put in its benchmark.
// Each account against its own benchmark; the total adds up the accounts (not one blended benchmark).
function benchDiff(funds, PX, a) {
  if (!PX) return null;
  const c = Bench.curve(funds, PX), cmp = c && Bench.compare(c, benchW(a, funds), PX, a.currency); if (!cmp) return null;
  const n = c.value.length - 1; return c.value[n] - cmp.same[n];
}
const vsBench = (diff, cur = "EUR") => (diff == null ? "" : `<span class="small ${diff >= 0 ? "pos" : "neg"}">${fmtMoney(diff, cur, true).replace(" " + cur, "")} vs. benchmark</span>`);
function enBenchDiff(goals, asOf, PX, a) {
  if (!PX) return null;
  const c = Bench.monthsCurve(goals, PX, a.currency, asOf), cmp = c && Bench.compare(c, benchW(a, goals), PX, a.currency); if (!cmp) return null;
  const n = c.value.length - 1; return c.value[n] - cmp.same[n];
}

// Account sheet: totals, day-by-day value vs. money put in and vs. the benchmark, and one row per fund.
let posRange = "all", posData = null;
const RANGES = [["1m", "1M", 31], ["6m", "6M", 183], ["1y", "1A", 365], ["3y", "3A", 1096], ["all", "Todo", 0]];
function posChart() {
  const { c, cmp, C } = posData; const N = c.dn.length;
  const days = RANGES.find((r) => r[0] === posRange)?.[2] || 0;
  const i0 = days ? Math.max(0, c.dn.findIndex((d) => d >= c.dn[N - 1] - days)) : 0;
  const idx = []; for (let i = i0; i < N; i++) idx.push(i);
  const n = idx.length, every = Math.max(1, Math.ceil(n / 5));
  const lab = (iso) => { const dt = parseISO(iso); return days && days <= 183 ? dt.toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : `${monthShort(iso.slice(0, 7))} ${iso.slice(2, 4)}`; };
  const series = [{ key: "savings", name: "Valor", values: idx.map((i) => c.value[i]) }];
  if (cmp) series.push({ key: "y3", name: "Mismo dinero en el benchmark", values: idx.map((i) => cmp.same[i]) });
  series.push({ key: "prev", name: "Aportado", values: idx.map((i) => c.invested[i]) });
  const chart = lineChart("poschart", { n, cur: C, series, labelAt: (k) => (k % every === 0 ? lab(c.days[idx[k]]) : ""),
    tipTitle: (k) => parseISO(c.days[idx[k]]).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) });
  const a = c.twr[i0], b = c.twr[N - 1], ba = cmp?.idx[i0], bb = cmp?.idx[N - 1];
  const yrs = (c.dn[N - 1] - c.dn[i0]) / 365.25, ann = (r) => (yrs > 1.05 ? Math.pow(r, 1 / yrs) - 1 : r - 1);
  const word = yrs > 1.05 ? " al año" : "";
  return `${chart}<p class="hint">En este periodo, tus fondos: <b>${pctTxt(ann(b / a))}${word}</b>${cmp ? ` · su benchmark: <b>${pctTxt(ann(bb / ba))}${word}</b>` : ""}. No cuenta el dinero que metes, solo cómo se movieron.</p>`;
}
// The account's benchmark: the one chosen in its sheet, or built from its funds ("auto").
const benchW = (a, list) => Bench.PRESETS.find(([k]) => k === a.bench)?.[2] || Bench.weights(list, a.currency);
const benchChosen = (a) => !!(a.bench && a.bench !== "auto" && Bench.PRESETS.some(([k]) => k === a.bench));

// Benchmark: what it is made of, a choice of benchmark, returns over 1 and 3 years and since the start, and the same money in it.
function benchHtml(c, cmp, w, C, a) {
  if (!cmp) return "";
  const N = c.dn.length - 1, desc = Object.entries(w).filter(([, x]) => x > 0.005).sort((x, y) => y[1] - x[1]).map(([k, x]) => `${Math.round(x * 100)} % ${Bench.NAMES[k] || k}`).join(" · ");
  const rows = [["1 año", 365], ["3 años", 1096], ["Desde el inicio", 0]].map(([l, dd]) => {
    const i0 = dd ? c.dn.findIndex((x) => x >= c.dn[N] - dd) : c.twr.findIndex((_, i) => c.value[i] > 0);
    if (dd && c.dn[0] > c.dn[N] - dd + 7) return "";
    const me = Bench.period(c.twr, c.dn, i0, N), bm = Bench.period(cmp.idx, c.dn, i0, N); if (!me || !bm) return "";
    const v = (r) => (r.annual != null ? r.annual : r.total), dif = v(me) - v(bm);
    return `<div class="brow"><span>${l}${me.annual != null && !dd ? ` <span class="mute small">(${me.yrs.toLocaleString("es-ES", { maximumFractionDigits: 1 })} años)</span>` : ""}</span><b>${pctTxt(v(me))}</b><b class="mute">${pctTxt(v(bm))}</b><b class="${dif >= 0 ? "pos" : "neg"}">${pctTxt(dif)}</b></div>`;
  }).join("");
  const diff = c.value[N] - cmp.same[N];
  const sel = a ? `<label class="benchsel"><span class="mute small">Benchmark</span><select class="field small" id="benchsel">${Bench.PRESETS.map(([k, l]) => `<option value="${k}" ${(a.bench || "auto") === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>` : "";
  return `<p class="lbl">Comparado con su benchmark</p><div class="card">
    ${sel}<p class="mute small">${esc(desc)}${C === "SGD" ? " · en SGD" : ""}</p>
    <div class="brow head"><span></span><span>Tú</span><span>Benchmark</span><span>Diferencia</span></div>${rows}
    <p class="hint">Al año cuando el periodo es de más de un año. Cuenta solo cómo lo hicieron tus fondos frente al mercado, no cuándo metiste el dinero.</p>
    <p class="stat"><span>Si cada aportación hubiera ido al benchmark el mismo día</span><b>${fmtMoney(cmp.same[N], C)}</b></p>
    <p class="stat"><span>Tú tienes</span><b>${fmtMoney(c.value[N], C)} <span class="${diff >= 0 ? "pos" : "neg"}">(${fmtMoney(diff, C, true)})</span></b></p>
  </div>`;
}
const rangeChips = () => `<div class="chips scroll">${RANGES.map(([k, l]) => `<button type="button" class="chip ${k === posRange ? "on" : ""}" data-prange="${k}" aria-pressed="${k === posRange}">${l}</button>`).join("")}</div>`;

function positionsHtml(a, funds, bal, PX) {
  const g = R4Import.groupSummary(funds), C = a.currency;
  const c = PX ? Bench.curve(funds, PX) : null, w = benchW(a, funds), cmp = c && Bench.compare(c, w, PX, C);
  posData = c ? { c, cmp, C } : null; posRange = "all";
  let chart = "";
  if (c) chart = `${rangeChips()}<div id="poswrap">${posChart()}</div>`;
  else {
    const months = [...bal].sort((x, y) => x.month.localeCompare(y.month));
    let cum = 0; const put = months.map((b) => (cum += b.flow || 0));
    const n = months.length, every = Math.max(1, Math.ceil(n / 5));
    chart = n > 1 ? lineChart("poschart", {
      n, cur: C, series: [{ key: "savings", name: "Valor", values: months.map((b) => b.value) }, { key: "prev", name: "Aportado", values: put }],
      labelAt: (i) => (i % every === 0 ? `${monthShort(months[i].month)} ${months[i].month.slice(2, 4)}` : ""), tipTitle: (i) => capFirst(monthLong(months[i].month)),
    }) : "";
  }
  const bench = benchHtml(c, cmp, w, C, a);
  const byCls = {}; funds.forEach((f) => (byCls[f.cls || ""] = (byCls[f.cls || ""] || 0) + f.value));
  const sorted = [...funds].sort((x, y) => y.value - x.value);
  return `<div class="kpis pkpis">
      <div class="kpi"><span class="tl">Valor</span><b>${fmtMoney(g.value, C).replace(" " + C, "")}</b></div>
      <div class="kpi"><span class="tl">Ganancia</span><b class="${g.gain >= 0 ? "pos" : "neg"}">${fmtMoney(g.gain, C, true).replace(" " + C, "")}</b></div>
      <div class="kpi"><span class="tl">Al año (TIR)</span><b class="${(g.xirr || 0) >= 0 ? "pos" : "neg"}">${pctTxt(g.xirr)}</b></div></div>
    <p class="hint">Aportado ${fmtMoney(g.cost, C)} · ganancia ${pctTxt(g.cost ? g.gain / g.cost : null)} sobre lo aportado.</p>
    ${chart ? `<div class="card">${chart}<p class="hint">${c ? "Día a día. Los precios de cada fondo entre compras siguen al índice que replica (una estimación muy cercana); las aportaciones son exactas." : "Valor a fin de mes frente a lo que has ido metiendo. Entre compras el precio es una estimación; las aportaciones son exactas."}</p></div>` : ""}
    ${bench}
    ${Object.keys(byCls).length > 1 ? `<p class="lbl">Reparto</p><div class="card">${Object.entries(byCls).sort((x, y) => y[1] - x[1]).map(([k, v]) => `<div class="pshare"><span>${esc(CLS[k] || "Otros")}</span><span class="pbar"><i style="width:${Math.max(1, (v / g.value) * 100).toFixed(1)}%"></i></span><b>${Math.round((v / g.value) * 100)}%</b><span class="mute">${fmtCompact(v)}</span></div>`).join("")}</div>` : ""}
    <p class="lbl">Fondos</p>
    <div class="card list">${sorted.map((f) => `<div class="posrow">
      <div class="pos-main"><b>${esc(f.name)}</b><span class="mute small">${esc([f.category || CLS[f.cls], f.ter != null ? `gastos ${f.ter.toLocaleString("es-ES")} %` : ""].filter(Boolean).join(" · "))}</span>
        <span class="mute small">Aportado ${fmtMoney(f.cost, C)} desde ${monthShort(f.first.slice(0, 7))} ${f.first.slice(2, 4)} · ${Math.round((f.value / g.value) * 100)} % de la cuenta</span></div>
      <div class="pos-val"><b>${fmtMoney(f.value, C)}</b><span class="small ${f.gain >= 0 ? "pos" : "neg"}">${fmtMoney(f.gain, C, true)}</span><span class="small mute">${pctTxt(f.xirr)} al año</span></div></div>`).join("")}</div>`;
}

/* ---------- Endowus (monthly PDF statements) ---------- */
// Every statement read is kept (meta "endowus".stmts, a few KB), so a new month can be added on its own later.
// Default account for a goal: the account whose name shares a word with the goal's first words
// (e.g. a goal "X - …" goes to an account called "Endowus X"); Endowus income goals go to a bond account.
const enWords = (t) => norm(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^(endowus|fund|the|and)$/.test(w));
function enDefault(goalName, pool) {
  const head = goalName.split(" - ").slice(0, 2).join(" "), gw = enWords(head);
  const like = (a, b) => a.slice(0, 5) === b.slice(0, 5) || (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a)));
  const scored = pool.map((a) => [a, enWords(a.name).filter((w) => gw.some((g) => like(g, w))).length]).filter(([, n]) => n).sort((x, y) => y[1] - x[1]);
  if (scored.length) return scored[0][0];
  if (/^(distribution|income)/i.test(goalName)) return pool.find((a) => /renta fija|bono|income|distrib/i.test(a.name)) || null;
  return null;
}
const enPrefix = (name) => { const p = name.split(" - ")[0].trim(); return p.length < name.length ? p : name; };
const enAcc = (g, map) => g.names.map((y) => map?.[y.k]).find(Boolean) || null;

async function endowusGoals() {
  const en = await DB.get("meta", "endowus"); if (!en?.stmts?.length) return null;
  const M = EndowusImport.merge(en.stmts);
  EndowusImport.classify(M.goals, en.stmts);
  M.goals.forEach((g) => { g.accountId = enAcc(g, en.map); g.w = Bench.proxyOf({ cls: g.cls, name: g.fund || g.name, category: "", area: "" }); g.category = ""; g.area = ""; });
  M.withFunds = en.stmts.some((x) => x.funds);
  return M;
}

async function openEndowusImport(files) {
  const bufs = [];
  try {
    for (const f of files) { const b = await f.arrayBuffer(); if (new Uint8Array(b, 0, 2)[0] === 0x50 && new Uint8Array(b, 0, 2)[1] === 0x4b) bufs.push(...(await EndowusImport.unzipPdfs(b))); else bufs.push(b); }
  } catch { toast("No se pudo abrir el archivo"); return; }
  if (!bufs.length) { toast("No hay extractos en PDF"); return; }
  const got = [], bad = [];
  for (let i = 0; i < bufs.length; i++) {
    if (bufs.length > 1) toast(`Leyendo extracto ${i + 1} de ${bufs.length}…`);
    try { got.push(await EndowusImport.read(bufs[i])); } catch (e) { bad.push(e.message || "Error"); }
  }
  if (!got.length) { toast(bad[0] || "No se pudo leer ningún extracto"); return; }
  const prev = await DB.get("meta", "endowus");
  const stmts = [...(prev?.stmts || []).filter((s) => !got.some((g) => g.month === s.month)), ...got].sort((a, b) => (a.month < b.month ? -1 : 1));
  const M = EndowusImport.merge(stmts);
  const accounts = await DB.all("accounts");
  const sgd = accounts.filter((a) => a.kind === "invest" && a.currency === "SGD" && !a.archived);
  const pool = sgd.some((a) => /endowus/i.test(a.name + " " + a.institution)) ? sgd.filter((a) => /endowus/i.test(a.name + " " + a.institution)) : sgd;
  // Proposed account per goal: the one chosen last time, else an account sharing a word with the goal's name, else a new account.
  const target = M.goals.map((g) => {
    const was = enAcc(g, prev?.map); if (was && accounts.some((a) => a.id === was)) return was;
    return enDefault(g.name, pool)?.id || "new";
  });
  const T = EndowusImport.groupSummary(M.goals, M.asOf);
  const gaps = []; for (let m = M.months[0]; m < M.months[M.months.length - 1]; m = shiftMonth(m, 1)) if (!M.months.includes(m)) gaps.push(m);
  const list = M.goals.map((g, i) => [g, i]).sort(([a], [b]) => enPrefix(a.name).localeCompare(enPrefix(b.name)) || b.value - a.value);
  const fmtD = (iso) => parseISO(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
  const my = (m) => `${monthShort(m)} ${m.slice(2, 4)}`;
  const d = $("#form");
  d.innerHTML = `<div class="sheet tall">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button><b>Endowus</b><span style="width:70px"></span></div>
    <div class="card">
      <p class="stat"><span>Valor a ${fmtD(M.asOf)}</span><b>${fmtMoney(T.value, "SGD")}</b></p>
      <p class="stat"><span>Aportado (neto)</span><b>${fmtMoney(T.cost, "SGD")}</b></p>
      <p class="stat"><span>Ganancia</span><b class="${T.gain >= 0 ? "pos" : "neg"}">${fmtMoney(T.gain, "SGD", true)}</b></p>
      <p class="stat"><span>Al año (TIR)</span><b>${pctTxt(T.xirr)}</b></p>
    </div>
    <ul class="glnotes">
      <li>${M.months.length} extracto${M.months.length > 1 ? "s" : ""}: de ${my(M.months[0])} a ${my(M.months[M.months.length - 1])}${prev?.stmts?.length ? ` (${got.length} nuevo${got.length > 1 ? "s" : ""} o actualizado${got.length > 1 ? "s" : ""}, el resto ya estaba)` : ""}.</li>
      ${gaps.length ? `<li class="warnline">Faltan ${gaps.map(my).join(", ")}: esos meses se quedan como estaban.</li>` : ""}
      ${bad.length ? `<li class="warnline">${bad.length} archivo${bad.length > 1 ? "s" : ""} no se pudo leer: ${esc([...new Set(bad)].join("; "))}.</li>` : ""}
      <li>Elige en qué cuenta va cada objetivo. Los saldos de esas cuentas se <b>sustituyen</b> en los meses con extracto: valor a fin de mes y lo aportado (los dividendos que te pagan cuentan como ganancia).</li>
    </ul>
    <div class="card list">${list.map(([g, i]) => `<div class="glrow"><div class="glrow-head"><b>${esc(g.name)}</b><span class="mute small">${g.value ? fmtMoney(g.value, "SGD") : "cerrado"} · desde ${my(g.months[0].month)}</span></div>
      <select class="field small" data-en="${i}">${pool.map((a) => `<option value="${esc(a.id)}" ${target[i] === a.id ? "selected" : ""}>→ ${esc(a.name)}</option>`).join("")}
        <option value="new" ${target[i] === "new" ? "selected" : ""}>Crear cuenta «Endowus ${esc(enPrefix(g.name))}»</option></select></div>`).join("")}</div>
    <button type="button" class="btn primary full" data-act="go">Importar</button></div>`;
  $("[data-act=cancel]", d).onclick = () => d.close();
  $("[data-act=go]", d).onclick = async (e) => {
    e.target.disabled = true; e.target.textContent = "Importando…";
    const choice = []; $$("[data-en]", d).forEach((s) => (choice[+s.dataset.en] = s.value));
    const now = Date.now(), prevUndo = await DB.get("meta", "en-undo");
    const undo = { key: "en-undo", balances: [...(prevUndo?.balances || [])], created: [...(prevUndo?.created || [])], prevMeta: prevUndo ? prevUndo.prevMeta : prev || null, at: now };
    const made = {};
    for (const [g, i] of M.goals.map((g, i) => [g, i])) {
      if (choice[i] !== "new") { g.accountId = choice[i]; continue; }
      const name = `Endowus ${enPrefix(g.name)}`;
      if (!made[name]) {
        made[name] = { id: "acc:" + uid(), name, institution: "Endowus", currency: "SGD", kind: "invest", tag: "", order: accounts.length + Object.keys(made).length, archived: false, createdAt: now, source: "endowus" };
        await DB.put("accounts", made[name]); undo.created.push(made[name].id);
      }
      g.accountId = made[name].id;
    }
    const allBal = await DB.all("balances"), puts = [], dels = new Set(allBal.filter((b) => b.source === "endowus").map((b) => b.id));
    for (const accId of [...new Set(M.goals.map((g) => g.accountId))]) {
      const s = EndowusImport.groupSummary(M.goals.filter((g) => g.accountId === accId), M.asOf);
      s.months.forEach((x) => {
        const id = `${accId}|${x.month}`, old = allBal.find((b) => b.id === id);
        if (old && old.source !== "endowus" && !undo.balances.some((b) => b.id === id)) undo.balances.push(old); // kept to undo
        dels.delete(id); puts.push({ id, accountId: accId, month: x.month, value: x.value, flow: x.flow, source: "endowus", updatedAt: now });
      });
    }
    await DB.delMany("balances", [...dels]); // months or accounts no longer given by the statements
    await DB.putMany("balances", puts);
    await DB.put("meta", undo);
    const map = {}; M.goals.forEach((g) => g.names.forEach((y) => (map[y.k] = g.accountId)));
    await DB.put("meta", { key: "endowus", stmts, map, asOf: M.asOf, importedAt: now });
    d.close();
    toast(`${M.goals.length} objetivos y ${puts.length.toLocaleString("es-ES")} saldos mensuales importados`);
    pat.month = null; location.hash = "#patrimonio"; render();
  };
  d.showModal(); d.scrollTop = 0;
}

async function undoEndowusImport() {
  const u = await DB.get("meta", "en-undo"); if (!u) return;
  if (!(await confirmBox("Se quitan los saldos sacados de los extractos de Endowus y vuelven los que había antes.", "Deshacer", true))) return;
  await DB.delMany("balances", (await DB.all("balances")).filter((b) => b.source === "endowus").map((b) => b.id));
  await DB.putMany("balances", u.balances);
  const bal = await DB.all("balances");
  await DB.delMany("accounts", u.created.filter((id) => !bal.some((b) => b.accountId === id)));
  if (u.prevMeta) await DB.put("meta", u.prevMeta); else await DB.del("meta", "endowus");
  await DB.del("meta", "en-undo");
  toast("Importación de Endowus deshecha"); render();
}

// Patrimonio: one line per account with Endowus goals, and the total.
async function enCard(P) {
  const M = await endowusGoals(); if (!M) return "";
  const groups = P.accounts.map((a) => [a, M.goals.filter((g) => g.accountId === a.id)]).filter(([, l]) => l.length);
  if (!groups.length) return "";
  const PX = await loadPrices();
  const diffs = groups.map(([a, l]) => (M.withFunds || benchChosen(a) ? enBenchDiff(l, M.asOf, PX, a) : null)), totDiff = diffs.some((x) => x == null) ? null : diffs.reduce((s, x) => s + x, 0);
  const line = (name, l, accId, diff) => {
    const s = EndowusImport.groupSummary(l, M.asOf), open = l.filter((g) => g.value > 0).length;
    return `<button class="paccrow" ${accId ? `data-acc="${esc(accId)}"` : "disabled"}><span class="pacc-name"><b>${esc(name)}</b><span class="mute small">${open ? `${open} objetivo${open > 1 ? "s" : ""}` : "sin objetivos abiertos"} · aportado ${fmtMoney(s.cost, "SGD")}</span></span>
      <span class="pacc-val"><b>${fmtMoney(s.value, "SGD")}</b><span class="small ${s.gain >= 0 ? "pos" : "neg"}">${fmtMoney(s.gain, "SGD", true).replace(" SGD", "")}</span><span class="small mute">${pctTxt(s.xirr)} al año</span>${vsBench(diff, "SGD")}</span></button>`;
  };
  const fmtD = parseISO(M.asOf).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
  return `<h3>Endowus · a ${fmtD}</h3>
    <div class="card list">${groups.map(([a, l], i) => line(a.name, l, a.id, diffs[i])).join("")}${groups.length > 1 ? line("Total Endowus", groups.flatMap(([, l]) => l), null, totDiff) : ""}</div>
    <p class="hint">Sale de los extractos mensuales. Ganancia = valor − lo aportado; los dividendos que te pagan cuentan como ganancia. Sube cada mes el extracto nuevo para ponerlo al día.</p>
    ${M.withFunds ? "" : `<p class="hint warnline">Para compararlo con su benchmark, vuelve a importar los extractos (el zip): así la app sabe qué fondo hay en cada objetivo.</p>`}`;
}

// Account sheet for an account with Endowus goals: totals, month-end value vs. money put in, and one row per goal.
function endowusHtml(a, goals, EN, bal, PX) {
  const asOf = EN.asOf, s = EndowusImport.groupSummary(goals, asOf), C = a.currency;
  // Without the funds of each goal (statements imported with an earlier version) there is no fair benchmark: curve only.
  const c = PX ? Bench.monthsCurve(goals, PX, C, asOf) : null, w = benchW(a, goals), cmp = c && (EN.withFunds || benchChosen(a)) ? Bench.compare(c, w, PX, C) : null;
  posData = c ? { c, cmp, C } : null; posRange = "all";
  const months = [...bal].sort((x, y) => x.month.localeCompare(y.month));
  let cum = 0; const put = months.map((b) => (cum += b.flow || 0));
  const n = months.length, every = Math.max(1, Math.ceil(n / 5));
  const chart = c ? `${rangeChips()}<div id="poswrap">${posChart()}</div>` : n > 1 ? lineChart("poschart", {
    n, cur: C, series: [{ key: "savings", name: "Valor", values: months.map((b) => b.value) }, { key: "prev", name: "Aportado", values: put }],
    labelAt: (i) => (i % every === 0 ? `${monthShort(months[i].month)} ${months[i].month.slice(2, 4)}` : ""), tipTitle: (i) => capFirst(monthLong(months[i].month)),
  }) : "";
  const row = (g) => { const x = EndowusImport.groupSummary([g], asOf), f = g.months[0].month;
    return `<div class="posrow"><div class="pos-main"><b>${esc(g.name)}</b>${g.fund ? `<span class="mute small">${esc([g.fund, CLS[g.cls]].filter(Boolean).join(" · "))}</span>` : ""}<span class="mute small">Aportado ${fmtMoney(x.cost, C)} desde ${monthShort(f)} ${f.slice(2, 4)}${g.value ? ` · ${Math.round((g.value / s.value) * 100)} % de la cuenta` : " · cerrado"}</span></div>
      <div class="pos-val"><b>${fmtMoney(g.value, C)}</b><span class="small ${x.gain >= 0 ? "pos" : "neg"}">${fmtMoney(x.gain, C, true)}</span>${g.value ? `<span class="small mute">${pctTxt(x.xirr)} al año</span>` : ""}</div></div>`; };
  const open = goals.filter((g) => g.value > 0).sort((x, y) => y.value - x.value), closed = goals.filter((g) => !(g.value > 0));
  return `<div class="kpis pkpis">
      <div class="kpi"><span class="tl">Valor</span><b>${fmtMoney(s.value, C).replace(" " + C, "")}</b></div>
      <div class="kpi"><span class="tl">Ganancia</span><b class="${s.gain >= 0 ? "pos" : "neg"}">${fmtMoney(s.gain, C, true).replace(" " + C, "")}</b></div>
      <div class="kpi"><span class="tl">Al año (TIR)</span><b class="${(s.xirr || 0) >= 0 ? "pos" : "neg"}">${pctTxt(s.xirr)}</b></div></div>
    <p class="hint">Aportado ${fmtMoney(s.cost, C)} · ganancia ${pctTxt(s.cost ? s.gain / s.cost : null)} sobre lo aportado.</p>
    ${chart ? `<div class="card">${chart}<p class="hint">${c ? "Día a día. A fin de cada mes es el valor exacto del extracto; entre medias sigue al índice que se parece a cada objetivo (en SGD), una estimación." : "Valor a fin de mes frente a lo que has ido metiendo (de los extractos de Endowus)."}</p></div>` : ""}
    ${benchHtml(c, cmp, w, C, a)}
    ${EN.withFunds ? "" : `<p class="hint warnline">Vuelve a importar los extractos (el zip) para saber qué fondo hay en cada objetivo: así el índice y el benchmark de cada uno son los correctos.</p>`}
    <p class="lbl">Objetivos</p>
    <div class="card list">${open.map(row).join("")}${closed.length ? closed.map(row).join("") : ""}</div>`;
}

async function undoGlImport() {
  const bal = await DB.all("balances"), gl = bal.filter((b) => b.source === "gl");
  const accs = (await DB.all("accounts")).filter((a) => a.source === "gl");
  if (!(await confirmBox(`Se borrarán los ${gl.length.toLocaleString("es-ES")} saldos importados del Excel y las ${accs.length} cuentas que creó. Lo que escribiste tú no se toca.`, "Borrar importados", true))) return;
  const gone = new Set(accs.filter((a) => !bal.some((b) => b.accountId === a.id && b.source !== "gl" && !b.auto)).map((a) => a.id));
  await DB.delMany("balances", [...gl.map((b) => b.id), ...bal.filter((b) => gone.has(b.accountId) && b.auto).map((b) => b.id)]);
  await DB.delMany("accounts", [...gone]);
  // Accounts that stay but were set to follow the CPI by the import: back to normal, without the computed values.
  const idx = (await DB.all("accounts")).filter((a) => a.index && a.index.source === "gl");
  await DB.putMany("accounts", idx.map(({ index: _, ...a }) => a));
  await DB.delMany("balances", bal.filter((b) => b.auto && idx.some((a) => a.id === b.accountId)).map((b) => b.id));
  toast("Importación deshecha"); render();
}

/* ---------- selector de mes (Entrada) ---------- */
// Years (newest first) with a grid of 12 months; months with movements show how many.
// Resolves with "YYYY-MM", or null if closed.
async function pickMonth(current) {
  const count = {};
  (await DB.all("transactions")).forEach((t) => { const m = t.date.slice(0, 7); count[m] = (count[m] || 0) + 1; });
  const now = todayISO().slice(0, 7), months = Object.keys(count).sort();
  const y0 = +(months[0] || now).slice(0, 4), y1 = Math.max(+now.slice(0, 4), +(months[months.length - 1] || now).slice(0, 4));
  let html = "";
  for (let y = y1; y >= y0; y--) {
    const n = MONTHS_SHORT.reduce((a, _, i) => a + (count[`${y}-${pad(i + 1)}`] || 0), 0);
    html += `<div class="mp-year" id="mpy${y}"><p class="mp-yh"><b>${y}</b><span class="mute">${n ? `${n.toLocaleString("es-ES")} mov.` : ""}</span></p><div class="mp-grid">
      ${MONTHS_SHORT.map((name, i) => { const ym = `${y}-${pad(i + 1)}`, c = count[ym] || 0;
        return `<button value="${ym}" class="mp-m ${ym === current ? "on" : ""} ${c ? "" : "empty"} ${ym === now ? "now" : ""}"><span>${capFirst(name)}</span><small>${c || "·"}</small></button>`; }).join("")}
    </div></div>`;
  }
  return new Promise((resolve) => {
    const d = $("#sheet");
    d.innerHTML = `<form method="dialog" class="sheet mpsheet">
      <div class="mp-top"><p class="sheet-title">Elegir mes</p><button value="${now}" class="linkbtn">Mes actual</button></div>
      <div class="mp-scroll">${html}</div>
      <button value="" class="sheet-btn cancel">Cancelar</button></form>`;
    d.onclose = () => resolve(d.returnValue || null);
    d.returnValue = ""; d.showModal();
    const sel = $(".mp-m.on", d) || $(`#mpy${current.slice(0, 4)}`, d);
    if (sel) { const sc = $(".mp-scroll", d); sc.scrollTop = sel.closest(".mp-year").offsetTop - sc.offsetTop - 8; }
  });
}

/* ---------- importar de My Wallet+ ---------- */
const ruleSummary = (rules) => (rules || []).map(([re, id]) => `${re ? ruleRe(re).replace(/\\b/g, "").replace(/\|/g, " / ").replace(/\[(.)(.)\]/g, "$1") : "resto"} → ${catLabel(id)}`).join(" · ");
const dayLong = (iso) => parseISO(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
const dayBefore = (iso) => { const d = parseISO(iso); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function ensureBusinessTrips() {
  const want = [{ id: "exp:business-trips", name: "Business trips", parentId: null },
    { id: "exp:business-trips/hotels", name: "Hotels", parentId: "exp:business-trips" },
    { id: "exp:business-trips/per-diem", name: "Per diem", parentId: "exp:business-trips" }];
  const viajes = CATS.find((c) => c.id === "exp:viajes");
  const added = want.filter((w) => !CATS.some((c) => c.id === w.id)).map((w, i) => ({
    ...w, type: "expense", archived: false,
    order: w.parentId ? i : viajes ? viajes.order + 0.5 : 99 }));
  CATS.push(...added);
  return added;
}

async function openMwImport(file) {
  let list;
  try { list = await MyWallet.extract(await file.arrayBuffer()); } catch (e) { toast(e.message || "No se pudo leer el archivo"); return; }
  if (!list.length) { toast("No encuentro movimientos en el archivo"); return; }
  const info = MyWallet.analyse(list);
  const all = await DB.all("transactions");
  const existing = new Set(all.filter((t) => t.source === "mywallet").map((t) => t.id));
  // Where the other data starts (Money Lover or typed by hand): by default import only what comes before, so nothing is counted twice.
  const firstOther = all.filter((t) => t.source !== "mywallet").reduce((m, t) => (!m || t.date < m ? t.date : m), null);
  const overlap = firstOther && firstOther <= info.to;
  // "Business trips" (Hotels, Per diem) is new: offer it in the lists now, and save it only if the import uses it.
  const added = ensureBusinessTrips();
  const saved = (await DB.get("meta", "mwMapping")) || {};
  const mapping = {};
  info.categories.forEach((c) => (mapping[c.id] = saved.map?.[c.id] || MyWallet.defaultTarget(c.id, c.type)));
  let cut = overlap ? dayBefore(firstOther) : info.to;
  const B = S.baseCurrency, d = $("#form"), curs = info.currencies.join(", ");
  const row = (c) => `<div class="mlrow">
      <div class="mlname"><b>${esc(c.name)}</b><span class="mute">${c.count} · ${fmtCompact(c.total)} ${esc(curs)}</span></div>
      <select class="field" data-map="${esc(c.id)}">${catOptions(c.type, mapping[c.id], !!MyWallet.autoDescription(c.id))}</select>
      ${MyWallet.autoDescription(c.id) ? `<p class="hint mlrule" data-rule="${esc(c.id)}" ${mapping[c.id] === "auto" ? "" : "hidden"}>${esc(ruleSummary(MyWallet.autoDescription(c.id)))}</p>` : ""}
    </div>`;
  const pick = () => list.filter((r) => r.date <= cut && !existing.has(r.id));
  d.innerHTML = `<div class="sheet tall">
    <div class="sheet-top"><button type="button" class="linkbtn" data-act="cancel">Cancelar</button><b>Importar de My Wallet+</b><span style="width:70px"></span></div>
    <div class="card mlsum">
      <p><b>${info.count.toLocaleString("es-ES")} movimientos</b> · ${dayLong(info.from)} – ${dayLong(info.to)}</p>
      <p class="mute">Se guardan en ${esc(curs)}, tal cual. La app los pasa a ${esc(B)} (o a la moneda que elijas arriba) con el tipo del BCE de cada día.</p>
      ${existing.size ? `<p class="mute">${existing.size.toLocaleString("es-ES")} ya estaban importados y se saltarán.</p>` : ""}
    </div>
    <p class="lbl">Importar hasta</p>
    <div class="card">
      <input type="date" class="field" id="mwcut" value="${cut}" min="${info.from}" max="${info.to}">
      ${overlap ? `<p class="hint">Tus otros movimientos (Money Lover) empiezan el ${dayLong(firstOther)}. Desde ahí My Wallet+ repite lo mismo, así que por defecto se importa solo lo anterior.</p>` : ""}
    </div>
    <p class="lbl">Ingresos: categoría de My Wallet+ → tu categoría</p>
    ${info.categories.filter((c) => c.type === "income").map(row).join("")}
    <p class="lbl">Gastos: categoría de My Wallet+ → tu categoría</p>
    ${info.categories.filter((c) => c.type === "expense").map(row).join("")}
    <p class="hint">"Automático según la nota" mira palabras de la descripción (p. ej. "hawker" → Hawker/kopitiam). La descripción original se guarda como nota. Este emparejamiento se recuerda para la próxima vez.</p>
    <button type="button" class="btn primary full" data-act="go"></button>
  </div>`;
  const go = $("[data-act=go]", d);
  const upd = () => { const n = pick().length; go.disabled = !n; go.textContent = n ? `Importar ${n.toLocaleString("es-ES")} movimientos` : "Nada nuevo que importar"; };
  upd();
  $("#mwcut", d).onchange = (e) => { cut = e.target.value || info.to; upd(); };
  $$("[data-map]", d).forEach((sel) => (sel.onchange = () => {
    mapping[sel.dataset.map] = sel.value;
    const r = $(`[data-rule="${CSS.escape(sel.dataset.map)}"]`, d); if (r) r.hidden = sel.value !== "auto";
  }));
  let done = false;
  d.addEventListener("close", () => { if (!done) CATS = CATS.filter((c) => !added.includes(c)); }, { once: true });
  $("[data-act=cancel]", d).onclick = () => d.close();
  go.onclick = async () => {
    go.disabled = true; go.textContent = "Importando…"; done = true;
    await DB.put("meta", { key: "mwMapping", map: { ...(saved.map || {}), ...mapping } });
    const recs = MyWallet.convert(pick(), mapping, resolveTarget);
    const usedIds = new Set(recs.flatMap((r) => [r.categoryId, r.subId]));
    const keep = added.filter((c) => usedIds.has(c.id) || added.some((k) => k.parentId === c.id && usedIds.has(k.id)));
    CATS = CATS.filter((c) => !added.includes(c) || keep.includes(c));
    if (keep.length) await DB.putMany("categories", keep);
    await DB.putMany("transactions", recs);
    const used = [...new Set(recs.map((r) => r.currency))].filter((c) => !S.currencies.includes(c));
    if (used.length) { S.currencies.push(...used); await saveSettings(); }
    d.close();
    toast(`${recs.length.toLocaleString("es-ES")} movimientos importados`);
    ana = { view: "resumen", range: "all", type: "expense", cat: null, gran: "month" };
    location.hash = "#analisis"; render();
    if (await syncFx()) render();
  };
  d.showModal(); d.scrollTop = 0;
}

/* ---------- moneda de la app (botón de arriba) ---------- */
// One tap cycles through your currencies (SGD → EUR → CNY → SGD…). Everything is shown converted to it.
async function cycleBase() {
  const list = S.currencies.length ? S.currencies : [S.baseCurrency];
  S.baseCurrency = list[(list.indexOf(S.baseCurrency) + 1) % list.length];
  await saveSettings(); toast(`Todo en ${S.baseCurrency}`); render();
  if (await syncFx()) render();
}

/* ---------- router ---------- */
const BINDERS = { patrimonio: bindPatrimonio, evaluacion: bindEvaluacion, presupuesto: bindPresupuesto, analisis: bindAnalisis, entrada: bindEntrada, ajustes: bindSettings, categorias: bindCategories };
function route() { const r = location.hash.slice(1); return VIEWS[r] ? r : "entrada"; }

async function render() {
  const r = route();
  const y = r === route.last ? scrollY : 0; route.last = r;
  $("#view").innerHTML = await VIEWS[r]();
  BINDERS[r] && BINDERS[r]();
  const tab = r === "categorias" ? "ajustes" : r;
  $$("#tabs a").forEach((a) => a.setAttribute("aria-current", a.dataset.r === tab ? "page" : "false"));
  $("#gear").setAttribute("aria-current", tab === "ajustes" ? "page" : "false");
  $("#curbtn").textContent = S.baseCurrency;
  scrollTo(0, y);
}

// "Empezar con un gasto nuevo": go to Entrada, this month, and open a new expense, unless something is already open.
const QUICK_AFTER = 3 * 60 * 1000;
async function quickAdd() {
  if (S.quickAdd === false || $("#form").open || $("#sheet").open) return;
  const cur = todayISO().slice(0, 7);
  if (route() !== "entrada" || month !== cur) { month = cur; if (location.hash !== "#entrada") { location.hash = "#entrada"; await new Promise((r) => setTimeout(r, 0)); } await render(); }
  openTxForm({ type: "expense" });
}

async function start() {
  $("#tabs").innerHTML = TABS.map(([k, label]) => `<a href="#${k}" data-r="${k}">${I[k]}<span>${label}</span></a>`).join("");
  $("#gear").innerHTML = I.gear;
  $("#curbtn").onclick = cycleBase;
  // Tick when moving to another tab (not when tapping the one already open).
  $$("#tabs a, #gear").forEach((a) => a.addEventListener("click", () => { if (a.getAttribute("aria-current") !== "page") Sound.play("tab"); }));
  // Every other button (not the tabs, not the ones that play their own sound or a preview).
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button, [role=tab], .paccrow, input[type=checkbox], label.checkrow");
    if (!b || b.disabled || b.closest("#tabs, #gear, [data-nosnd]")) return;
    Sound.play("button");
  }, true);
  try {
    await DB.open(); await seedIfNeeded(); await load(); applyTheme();
    Sound.setEnabled(S.sound !== false); Sound.setIgnoreSilent(!!S.soundSilent);
    if (S.sndTab) Sound.choose("tab", S.sndTab); if (S.sndBtn) Sound.choose("button", S.sndBtn); if (S.sndInc) Sound.choose("income", S.sndInc);
    Promise.all(["expense", "housing", "income", "salary"].map(async (k) => [k, (await DB.get("meta", `sound-${k}`))?.blob])).then((l) => Sound.loadCustom(Object.fromEntries(l)));
  } catch (e) {
    $("#view").innerHTML = `<section class="view wrap"><h2>No se pueden guardar datos</h2><p class="sub">${esc(e.message)}</p><p>Si estás en modo privado, abre la app en una ventana normal.</p></section>`;
    return;
  }
  // Ask the browser not to evict our data under storage pressure.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  addEventListener("hashchange", render);
  await render();
  quickAdd();
  // Back to the app after a few minutes away counts as opening it again.
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > QUICK_AFTER) quickAdd();
  });
  // Fetch new exchange rates in the background; redraw when they arrive.
  syncFx().then((changed) => changed && render());
}
start();

if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
