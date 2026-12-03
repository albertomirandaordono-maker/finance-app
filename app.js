{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const APP_VERSION = "1.0.0-paso2";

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
const DEFAULT_SETTINGS = { key: "settings", baseCurrency: "SGD", currencies: ["SGD", "EUR"] };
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

async function load() {
  S = { ...DEFAULT_SETTINGS, ...((await DB.get("meta", "settings")) || {}) };
  CATS = await DB.all("categories");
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
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
};

/* ---------- views ---------- */
const TABS = [
  ["entrada", "Entrada"], ["analisis", "Análisis"], ["presupuesto", "Presupuesto"], ["evaluacion", "Evaluación"],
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
  analisis: () => comingSoon(4, "Análisis", "Hacia dónde va el dinero", [
    "Desglose por categoría y subcategoría", "Evolución mes a mes de gastos e ingresos", "Filtros por periodo",
  ]),
  presupuesto: () => comingSoon(5, "Presupuesto", "Lo que esperas gastar e ingresar cada mes", [
    "Importe por categoría para el mes actual y los siguientes", "Copiar el presupuesto del mes anterior",
  ]),
  evaluacion: () => comingSoon(6, "Evaluación", "¿Vas bien este mes?", [
    "On track / off track según el ritmo del mes", "Categorías con mayor desviación",
    "Gastos e ingresos inesperados",
  ]),
  ajustes: viewSettings,
  categorias: viewCategories,
};

async function viewSettings() {
  const counts = {};
  for (const s of ["transactions", "budgets"]) counts[s] = await DB.count(s);
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
  const others = Object.keys(CURRENCIES).filter((c) => !S.currencies.includes(c));
  const nExp = parents("expense").length, nInc = parents("income").length;
  return `<section class="view wrap">
    <h2>Ajustes</h2><p class="sub">Todo se guarda solo en este dispositivo.</p>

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

    <h3>Categorías</h3>
    <a class="card rowlink" href="#categorias"><span><b>Editar categorías</b><br><span class="mute">${nExp} de gastos · ${nInc} de ingresos</span></span>${I.chev}</a>

    <h3>Datos</h3>
    <div class="card">
      <p class="stat"><span>Movimientos</span><b>${counts.transactions}</b></p>
      <p class="stat"><span>Presupuestos</span><b>${counts.budgets}</b></p>
      <p class="stat"><span>Almacenamiento protegido</span><b>${persisted === true ? "Sí" : persisted === false ? "No" : "—"}</b></p>
      ${persisted === false ? `<p class="hint">En iPhone, añade la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) para que el sistema no borre los datos. Haz también copias de seguridad de vez en cuando.</p>` : ""}
      <div class="row2"><button class="btn" id="export">Exportar copia</button><button class="btn" id="import">Restaurar copia</button></div>
      <input type="file" id="importfile" accept="application/json,.json" hidden>
      <p class="hint">La copia es un archivo .json con todos tus datos. La exportación a CSV llegará en el paso 7.</p>
      <button class="btn danger full" id="wipe">Borrar todos los datos</button>
    </div>
    <p class="foot mute">Versión ${APP_VERSION}</p>
  </section>`;
}

function bindSettings() {
  $("#base").onchange = async (e) => {
    S.baseCurrency = e.target.value;
    if (!S.currencies.includes(S.baseCurrency)) S.currencies.unshift(S.baseCurrency);
    await saveSettings(); toast(`Moneda base: ${S.baseCurrency}`); render();
  };
  $("#addcur").onchange = async (e) => {
    if (!e.target.value) return;
    S.currencies.push(e.target.value); await saveSettings(); render();
  };
  $$("[data-rm]").forEach((b) => (b.onclick = async () => {
    S.currencies = S.currencies.filter((c) => c !== b.dataset.rm); await saveSettings(); render();
  }));
  $("#export").onclick = exportBackup;
  $("#import").onclick = () => $("#importfile").click();
  $("#importfile").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!(await confirmBox("¿Reemplazar todos los datos de este dispositivo por los de la copia?", "Restaurar", true))) return;
      await DB.restore(data); await load(); toast("Copia restaurada"); render();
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
      <div class="cat-head"><b>${esc(p.name)}</b><button class="iconbtn sm" data-cat="${esc(p.id)}" aria-label="Opciones de ${esc(p.name)}">${I.more}</button></div>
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

async function viewEntrada() {
  const tx = (await DB.range("transactions", "date", `${month}-01`, `${month}-31`))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  // Totals per currency (conversion to the base currency arrives in step 3).
  const tot = {};
  tx.forEach((t) => { const x = (tot[t.currency] ??= { expense: 0, income: 0 }); x[t.type] += t.amount; });
  const curs = Object.keys(tot).sort((a, b) => (a === S.baseCurrency ? -1 : b === S.baseCurrency ? 1 : a.localeCompare(b)));
  const days = [];
  tx.forEach((t) => { const last = days[days.length - 1]; if (last && last.date === t.date) last.items.push(t); else days.push({ date: t.date, items: [t] }); });
  const isNow = month === todayISO().slice(0, 7);
  return `<section class="view wrap">
    <div class="monthnav">
      <button class="iconbtn" id="mprev" aria-label="Mes anterior">${I.back}</button>
      <h2>${monthLabel(parseISO(month + "-01"))}</h2>
      <button class="iconbtn" id="mnext" aria-label="Mes siguiente">${I.chev}</button>
    </div>
    ${isNow ? "" : `<p class="center"><button class="linkbtn" id="mnow">Volver al mes actual</button></p>`}
    <div class="addrow">
      <button class="btn primary big" data-new="expense">− Gasto</button>
      <button class="btn big inc" data-new="income">+ Ingreso</button>
    </div>
    ${tx.length ? `<div class="card totals">
      <div class="trow thead"><span></span><span>Gastos</span><span>Ingresos</span><span>Neto</span></div>
      ${curs.map((c) => `<div class="trow"><span class="cur">${c}</span>
        <span>${fmtMoney(tot[c].expense, c).replace(" " + c, "")}</span>
        <span class="pos">${fmtMoney(tot[c].income, c).replace(" " + c, "")}</span>
        <span class="${tot[c].income - tot[c].expense >= 0 ? "pos" : "neg"}">${fmtMoney(tot[c].income - tot[c].expense, c, true).replace(" " + c, "")}</span></div>`).join("")}
      ${curs.length > 1 ? `<p class="hint">Totales por moneda. La conversión a ${S.baseCurrency} llega en el paso 3.</p>` : ""}
    </div>
    ${days.map((d) => `<h3>${parseISO(d.date).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" })}</h3>
      <div class="card list">${d.items.map((t) => `<button class="txrow" data-tx="${esc(t.id)}">
        <span class="txmain"><b>${esc(t.subId ? catName(t.subId) : catName(t.categoryId))}</b>
          <span class="mute">${esc([t.subId ? catName(t.categoryId) : "", t.note].filter(Boolean).join(" · ")) || "&nbsp;"}</span></span>
        <span class="amt ${t.type === "income" ? "pos" : ""}">${fmtMoney(t.type === "income" ? t.amount : -t.amount, t.currency, t.type === "income")}</span>
      </button>`).join("")}</div>`).join("")}`
    : `<div class="card empty"><p><b>Sin movimientos en ${monthLabel(parseISO(month + "-01"))}.</b></p><p class="mute">Apunta tu primer gasto o ingreso con los botones de arriba.</p></div>`}
  </section>`;
}

function bindEntrada() {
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
  };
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
        <button type="button" class="linkbtn strong" data-act="save">Guardar</button></div>
      <div class="seg">
        <button type="button" data-type="expense" aria-selected="${draft.type === "expense"}">Gasto</button>
        <button type="button" data-type="income" aria-selected="${draft.type === "income"}">Ingreso</button>
      </div>
      <label class="lbl" for="f-amt">Importe</label>
      <input id="f-amt" class="field amount" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(draft.amount)}">
      <div class="chips cur">${curs.map((c) => `<button type="button" class="chip ${c === draft.currency ? "on" : ""}" data-cur="${c}">${c}</button>`).join("")}</div>
      <label class="lbl" for="f-date">Fecha</label>
      <input id="f-date" class="field" type="date" value="${esc(draft.date)}">
      <p class="lbl">Categoría</p>
      <div class="chips">${cats.map((c) => `<button type="button" class="chip ${c.id === draft.categoryId ? "on" : ""}" data-catpick="${esc(c.id)}">${esc(c.name)}</button>`).join("")}</div>
      ${subs.length ? `<p class="lbl">Subcategoría <span class="opt">(opcional)</span></p>
      <div class="chips">${subs.map((c) => `<button type="button" class="chip ${c.id === draft.subId ? "on" : ""}" data-subpick="${esc(c.id)}">${esc(c.name)}</button>`).join("")}</div>` : ""}
      <label class="lbl" for="f-note">Nota <span class="opt">(opcional)</span></label>
      <input id="f-note" class="field" autocomplete="off" maxlength="120" placeholder="p. ej. cena con amigos" value="${esc(draft.note)}">
      ${error ? `<p class="err" role="alert">${esc(error)}</p>` : ""}
      <button type="button" class="btn primary full" data-act="save">Guardar</button>
      ${isNew ? "" : `<div class="row2"><button type="button" class="btn" data-act="dup">Duplicar</button><button type="button" class="btn danger" data-act="del">Borrar</button></div>`}
    </div>`;
    $("#f-amt", d).oninput = (e) => (draft.amount = e.target.value);
    $("#f-date", d).onchange = (e) => (draft.date = e.target.value);
    $("#f-note", d).oninput = (e) => (draft.note = e.target.value);
    $$("[data-type]", d).forEach((b) => (b.onclick = () => { if (draft.type !== b.dataset.type) { draft.type = b.dataset.type; draft.categoryId = draft.subId = null; draw(); } }));
    $$("[data-cur]", d).forEach((b) => (b.onclick = () => { draft.currency = b.dataset.cur; draw(); }));
    $$("[data-catpick]", d).forEach((b) => (b.onclick = () => { if (draft.categoryId !== b.dataset.catpick) { draft.categoryId = b.dataset.catpick; draft.subId = null; error = ""; draw(); } }));
    // Tapping the selected subcategory again clears it (it's optional).
    $$("[data-subpick]", d).forEach((b) => (b.onclick = () => { draft.subId = draft.subId === b.dataset.subpick ? null : b.dataset.subpick; draw(); }));
    $$("[data-act=cancel]", d).forEach((b) => (b.onclick = () => d.close()));
    $$("[data-act=save]", d).forEach((b) => (b.onclick = save));
    $("[data-act=dup]", d) && ($("[data-act=dup]", d).onclick = () => { d.close(); openTxForm({ ...draft, amount: parseAmount(draft.amount), date: todayISO() }); });
    $("[data-act=del]", d) && ($("[data-act=del]", d).onclick = del);
  }

  async function save() {
    const amount = parseAmount(draft.amount);
    error = !(amount > 0) ? "Escribe un importe mayor que cero." : !draft.date ? "Elige una fecha." : !draft.categoryId ? "Elige una categoría." : "";
    if (error) { const st = d.scrollTop; draw(); d.scrollTop = st; return; }
    const now = Date.now();
    const rec = {
      ...(isNew ? { id: uid(), createdAt: now } : t),
      type: draft.type, date: draft.date, amount: Math.round(amount * 100) / 100, currency: draft.currency,
      categoryId: draft.categoryId, subId: draft.subId, note: draft.note.trim(), updatedAt: now,
    };
    await DB.put("transactions", rec);
    if (S.lastCurrency !== rec.currency) { S.lastCurrency = rec.currency; saveSettings(); }
    d.close();
    month = rec.date.slice(0, 7); // show the month where it landed
    toast(isNew ? (rec.type === "income" ? "Ingreso guardado" : "Gasto guardado") : "Cambios guardados");
    if (route() !== "entrada") location.hash = "#entrada"; else render();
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

/* ---------- router ---------- */
const BINDERS = { entrada: bindEntrada, ajustes: bindSettings, categorias: bindCategories };
function route() { const r = location.hash.slice(1); return VIEWS[r] ? r : "entrada"; }

async function render() {
  const r = route();
  const y = r === route.last ? scrollY : 0; route.last = r;
  $("#view").innerHTML = await VIEWS[r]();
  BINDERS[r] && BINDERS[r]();
  const tab = r === "categorias" ? "ajustes" : r;
  $$("#tabs a").forEach((a) => a.setAttribute("aria-current", a.dataset.r === tab ? "page" : "false"));
  $("#gear").setAttribute("aria-current", tab === "ajustes" ? "page" : "false");
  scrollTo(0, y);
}

async function start() {
  $("#tabs").innerHTML = TABS.map(([k, label]) => `<a href="#${k}" data-r="${k}">${I[k]}<span>${label}</span></a>`).join("");
  $("#gear").innerHTML = I.gear;
  try {
    await DB.open(); await seedIfNeeded(); await load();
  } catch (e) {
    $("#view").innerHTML = `<section class="view wrap"><h2>No se pueden guardar datos</h2><p class="sub">${esc(e.message)}</p><p>Si estás en modo privado, abre la app en una ventana normal.</p></section>`;
    return;
  }
  // Ask the browser not to evict our data under storage pressure.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  addEventListener("hashchange", render);
  render();
}
start();

if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
