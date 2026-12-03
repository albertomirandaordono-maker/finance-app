{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const APP_VERSION = "1.0.0-paso4.1";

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
    const from = all.reduce((m, t) => (t.date < m ? t.date : m), extraDate && extraDate < FX.today() ? extraDate : FX.today());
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
  analisis: viewAnalisis,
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
  counts.ml = (await DB.all("transactions")).filter((t) => t.source === "moneylover").length;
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
      <p class="stat"><span>Presupuestos</span><b>${counts.budgets}</b></p>
      <p class="stat"><span>Almacenamiento protegido</span><b>${persisted === true ? "Sí" : persisted === false ? "No" : "—"}</b></p>
      ${persisted === false ? `<p class="hint">En iPhone, añade la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) para que el sistema no borre los datos. Haz también copias de seguridad de vez en cuando.</p>` : ""}
      <div class="row2"><button class="btn" id="export">Exportar copia</button><button class="btn" id="import">Restaurar copia</button></div>
      <input type="file" id="importfile" accept="application/json,.json" hidden>
      <button class="btn full" id="mlimport">Importar de Money Lover</button>
      <input type="file" id="mlfile" accept="application/json,.json,text/plain" hidden>
      ${counts.ml ? `<button class="btn danger full" id="mlundo">Deshacer importación de Money Lover (${counts.ml.toLocaleString("es-ES")})</button>` : ""}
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
      <div class="tgrid">
        <div><span class="tl">Gastos</span><b>${fmtMoney(tot.expense, B).replace(" " + B, "")}</b></div>
        <div><span class="tl">Ingresos</span><b class="pos">${fmtMoney(tot.income, B).replace(" " + B, "")}</b></div>
        <div><span class="tl">Neto</span><b class="${net >= 0 ? "pos" : "neg"}">${fmtMoney(net, B, true).replace(" " + B, "")}</b></div>
      </div>
      <p class="hint">En ${B}${foreign ? ", cada movimiento convertido con el tipo del BCE de su fecha" : ""}.</p>
      ${nMissing ? `<p class="hint warn">${nMissing} movimiento${nMissing > 1 ? "s" : ""} en ${Object.keys(missing).join(", ")} sin tipo de cambio todavía: no ${nMissing > 1 ? "cuentan" : "cuenta"} en el total hasta que la app se conecte.</p>` : ""}
    </div>
    ${days.map((d) => `<h3>${parseISO(d.date).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" })}</h3>
      <div class="card list">${d.items.map((t) => txRow(t)).join("")}</div>`).join("")}`
    : `<div class="card empty"><p><b>Sin movimientos en ${monthLabel(parseISO(month + "-01"))}.</b></p><p class="mute">Apunta tu primer gasto o ingreso con los botones de arriba.</p></div>`}
  </section>`;
}

// One movement as a tappable row (used in Entrada and in Análisis drill-downs).
function txRow(t, extra = "") {
  const B = S.baseCurrency;
  return `<button class="txrow" data-tx="${esc(t.id)}">
    <span class="txmain"><b>${esc(t.subId ? catName(t.subId) : catName(t.categoryId))}</b>
      <span class="mute">${esc([extra, t.subId ? catName(t.categoryId) : "", t.note].filter(Boolean).join(" · ")) || "&nbsp;"}</span></span>
    <span class="amtcol"><span class="amt ${t.type === "income" ? "pos" : ""}">${fmtMoney(t.type === "income" ? t.amount : -t.amount, t.currency, t.type === "income")}</span>
      ${t.currency !== B ? (() => { const v = toBase(t); return `<span class="conv">${v == null ? "sin tipo" : "≈ " + fmtMoney(v, B)}${t.manualRate ? " ✎" : ""}</span>`; })() : ""}</span>
  </button>`;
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
        <button type="button" class="linkbtn strong" data-act="save">Guardar</button></div>
      <div class="seg">
        <button type="button" data-type="expense" aria-selected="${draft.type === "expense"}">Gasto</button>
        <button type="button" data-type="income" aria-selected="${draft.type === "income"}">Ingreso</button>
      </div>
      <label class="lbl" for="f-amt">Importe</label>
      <input id="f-amt" class="field amount" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(draft.amount)}">
      <div class="chips cur">${curs.map((c) => `<button type="button" class="chip ${c === draft.currency ? "on" : ""}" data-cur="${c}">${c}</button>`).join("")}</div>
      <div id="fxbox"></div>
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
    $("#f-amt", d).oninput = (e) => { draft.amount = e.target.value; drawFx(); };
    $("#f-date", d).onchange = (e) => {
      draft.date = e.target.value; drawFx();
      if (draft.currency !== S.baseCurrency && draft.date && !FX.rate(draft.currency, S.baseCurrency, draft.date)) syncFx({ extraDate: draft.date });
    };
    $("#f-note", d).oninput = (e) => (draft.note = e.target.value);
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
const RANGES = [["1m", "Este mes"], ["3m", "3 meses"], ["6m", "6 meses"], ["12m", "12 meses"], ["ytd", "Este año"], ["24m", "24 meses"], ["all", "Todo"]];
let ana = { range: "6m", type: "expense", cat: null };
const TYPE_LABEL = { expense: "Gastos", income: "Ingresos" };

// first: the month of the oldest movement (only used by "all").
function rangeMonths(r, first) {
  const now = todayISO().slice(0, 7);
  let n = r === "ytd" ? Number(now.slice(5)) : parseInt(r, 10);
  if (r === "all") n = first && first < now ? (+now.slice(0, 4) - +first.slice(0, 4)) * 12 + (+now.slice(5) - +first.slice(5)) + 1 : 1;
  return Array.from({ length: n }, (_, i) => shiftMonth(now, i - n + 1));
}
const monthShort = (ym) => parseISO(ym + "-01").toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
const monthLong = (ym) => parseISO(ym + "-01").toLocaleDateString("es-ES", { month: "long", year: "numeric" });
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
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

// Column chart in SVG. series: [{ key, name, values[] }]; colours come from CSS (.s-expense / .s-income).
// Each column group is one tap/hover target; the tooltip is filled with textContent (names are user data).
const CHARTS = {};
function columnChart(id, { labels, series, tips, every = 1, highlight = -1 }) {
  CHARTS[id] = { labels, series, tips };
  const W = 360, H = 190, L = 44, R = 6, T = 10, Bm = 24;
  const pw = W - L - R, ph = H - T - Bm, n = labels.length;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const y = (v) => T + ph - (v / max) * ph;
  const band = pw / n, k = series.length, gap = 2;
  const bw = Math.max(2, Math.min(24, (band * 0.72 - gap * (k - 1)) / k));
  const groupW = bw * k + gap * (k - 1);
  const ticks = [0, max / 2, max];
  let svg = ticks.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${fmtCompact(v)}</text>`).join("");
  for (let i = 0; i < n; i++) {
    const x0 = L + band * i + (band - groupW) / 2;
    series.forEach((s, j) => {
      const v = s.values[i]; if (!(v > 0)) return;
      const x = x0 + j * (bw + gap), top = y(v), h = T + ph - top, r = Math.min(4, bw / 2, h);
      // Rounded data end, square at the baseline.
      svg += `<path class="s-${s.key}${highlight >= 0 && i !== highlight ? " dim" : ""}" d="M${x},${T + ph}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${T + ph}Z"/>`;
    });
    // The last label is forced only when it is far enough from the previous one not to overlap.
    if (i % every === 0 || (i === n - 1 && (n - 1) % every >= Math.max(1, every * 0.75))) svg += `<text class="tick" x="${L + band * i + band / 2}" y="${H - 7}" text-anchor="middle">${esc(labels[i])}</text>`;
    svg += `<rect class="hit" data-chart="${id}" data-i="${i}" x="${L + band * i}" y="${T}" width="${band}" height="${ph + Bm}" tabindex="0" role="button" aria-label="${esc(tips[i].title)}"/>`;
  }
  svg += `<line class="axis" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
  const legend = series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i class="sw s-${s.key}"></i>${esc(s.name)}</span>`).join("")}</div>` : "";
  return `${legend}<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de columnas">${svg}</svg><div class="tip" hidden></div></div>`;
}
function bindCharts() {
  $$(".hit").forEach((h) => {
    const show = () => {
      const c = CHARTS[h.dataset.chart], i = +h.dataset.i, box = h.closest(".chart"), tip = $(".tip", box), t = c.tips[i];
      $$(".hit.on", box).forEach((x) => x.classList.remove("on")); h.classList.add("on");
      tip.replaceChildren();
      const head = document.createElement("b"); head.textContent = t.title; tip.append(head);
      t.rows.forEach(([key, label, value]) => {
        const row = document.createElement("div"); row.className = "tiprow";
        if (key) { const k = document.createElement("i"); k.className = "key s-" + key; row.append(k); }
        const v = document.createElement("strong"); v.textContent = value;
        const l = document.createElement("span"); l.textContent = label;
        row.append(v, l); tip.append(row);
      });
      tip.hidden = false;
      const br = box.getBoundingClientRect(), hr = h.getBoundingClientRect();
      const left = Math.max(0, Math.min(br.width - tip.offsetWidth, hr.left - br.left + hr.width / 2 - tip.offsetWidth / 2));
      tip.style.left = left + "px";
    };
    h.addEventListener("pointerenter", show); h.addEventListener("click", show); h.addEventListener("focus", show);
  });
  $$(".chart").forEach((box) => box.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") { $(".tip", box).hidden = true; $$(".hit.on", box).forEach((x) => x.classList.remove("on")); }
  }));
}

// Ranked horizontal bars (largest first, one hue). rows: [{ id, name, value }]
function rankBars(rows, type, total, attr) {
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;
  return rows.map((r) => `<button class="rank" ${attr ? `${attr}="${esc(r.id)}"` : "disabled"}>
      <span class="rank-top"><span class="rank-name">${esc(r.name)}</span><span class="rank-val"><b>${fmtMoney(r.value, S.baseCurrency).replace(" " + S.baseCurrency, "")}</b> <span class="mute">${total > 0 ? Math.round((r.value / total) * 100) : 0}%</span></span></span>
      <span class="rank-track"><span class="rank-bar s-${type}" style="width:${Math.max(0.5, (r.value / max) * 100)}%"></span></span>
      ${attr ? I.chev : ""}
    </button>`).join("");
}

async function viewAnalisis() {
  const B = S.baseCurrency;
  let first = null;
  if (ana.range === "all") first = (await DB.all("transactions")).reduce((m, t) => (!m || t.date < m ? t.date : m), null)?.slice(0, 7);
  const months = rangeMonths(ana.range, first);
  // Long ranges: "sept 24" labels, about six of them.
  const mLabel = (m) => (months.length > 12 ? `${monthShort(m)} ${m.slice(2, 4)}` : monthShort(m));
  const every = months.length > 12 ? Math.ceil(months.length / 6) : months.length > 8 ? 2 : 1;
  const single = months.length === 1;
  const all = await DB.range("transactions", "date", `${months[0]}-01`, `${months[months.length - 1]}-31`);
  const rows = []; const missing = {};
  all.forEach((t) => { const v = toBase(t); if (v == null) missing[t.currency] = (missing[t.currency] || 0) + 1; else rows.push({ t, v }); });
  const nMissing = Object.values(missing).reduce((a, b) => a + b, 0);
  const sum = (f) => rows.filter(f).reduce((a, r) => a + r.v, 0);
  const exp = sum((r) => r.t.type === "expense"), inc = sum((r) => r.t.type === "income"), net = inc - exp;

  const filters = `<div class="filters">
    <div class="chips scroll" role="tablist">${RANGES.map(([k, l]) => `<button class="chip ${ana.range === k ? "on" : ""}" data-range="${k}" role="tab" aria-selected="${ana.range === k}">${l}</button>`).join("")}</div>
  </div>`;
  const lastM = months[months.length - 1];
  const periodLabel = single ? monthLong(months[0])
    : `${monthShort(months[0])}${months[0].slice(0, 4) !== lastM.slice(0, 4) ? " " + months[0].slice(0, 4) : ""} – ${monthLong(lastM)}`;

  if (!all.length) return `<section class="view wrap"><h2>Análisis</h2><p class="sub">${periodLabel}</p>${filters}
    <div class="card empty"><p><b>Sin movimientos en este periodo.</b></p><p class="mute">Apunta gastos e ingresos en la pestaña Entrada y aquí verás el desglose.</p></div></section>`;

  // KPI row
  const kpis = [
    ["Gastos", fmtMoney(exp, B).replace(" " + B, ""), ""],
    ["Ingresos", fmtMoney(inc, B).replace(" " + B, ""), ""],
    ["Neto", fmtMoney(net, B, true).replace(" " + B, ""), net >= 0 ? "pos" : "neg"],
    ["Tasa de ahorro", inc > 0 ? Math.round((net / inc) * 100) + "%" : "—", inc > 0 ? (net >= 0 ? "pos" : "neg") : ""],
  ];
  if (!single) kpis.push(["Gasto medio al mes", fmtMoney(exp / months.length, B).replace(" " + B, ""), ""]);

  // Trend: per month (gastos vs ingresos), or per day when looking at a single month.
  let trend;
  if (!single) {
    const per = months.map((m) => ({ m, e: 0, i: 0 }));
    rows.forEach(({ t, v }) => { const x = per[months.indexOf(t.date.slice(0, 7))]; if (x) t.type === "expense" ? (x.e += v) : (x.i += v); });
    trend = `<h3>Evolución mensual</h3><div class="card">
      ${columnChart("trend", {
        labels: per.map((x) => mLabel(x.m)),
        series: [{ key: "expense", name: "Gastos", values: per.map((x) => x.e) }, { key: "income", name: "Ingresos", values: per.map((x) => x.i) }],
        tips: per.map((x) => ({ title: monthLong(x.m), rows: [["expense", "gastos", fmtMoney(x.e, B)], ["income", "ingresos", fmtMoney(x.i, B)], ["", "neto", fmtMoney(x.i - x.e, B, true)]] })),
        every,
      })}
      <details class="tablev"><summary>Ver tabla</summary><table><thead><tr><th>Mes</th><th>Gastos</th><th>Ingresos</th><th>Neto</th></tr></thead><tbody>
        ${per.map((x) => `<tr><td>${mLabel(x.m)}</td><td>${fmtCompact(x.e)}</td><td>${fmtCompact(x.i)}</td><td>${(x.i - x.e >= 0 ? "+" : "−") + fmtCompact(Math.abs(x.i - x.e))}</td></tr>`).join("")}
      </tbody></table></details></div>`;
  } else {
    const days = new Date(+months[0].slice(0, 4), +months[0].slice(5), 0).getDate();
    const per = Array.from({ length: days }, () => 0);
    rows.forEach(({ t, v }) => { if (t.type === ana.type) per[+t.date.slice(8) - 1] += v; });
    trend = `<h3>${TYPE_LABEL[ana.type]} por día</h3><div class="card">
      ${columnChart("trend", {
        labels: per.map((_, i) => String(i + 1)),
        series: [{ key: ana.type, name: TYPE_LABEL[ana.type], values: per }],
        tips: per.map((v, i) => ({ title: parseISO(`${months[0]}-${pad(i + 1)}`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" }), rows: [[ana.type, TYPE_LABEL[ana.type].toLowerCase(), fmtMoney(v, B)]] })),
        every: 5,
      })}</div>`;
  }

  // Breakdown by category (or drill-down into one category)
  const ofType = rows.filter((r) => r.t.type === ana.type);
  const totalType = ofType.reduce((a, r) => a + r.v, 0);
  let breakdown;
  const cat = ana.cat && CATS.find((c) => c.id === ana.cat && c.type === ana.type);
  if (!cat) {
    const byCat = {};
    ofType.forEach(({ t, v }) => (byCat[t.categoryId] = (byCat[t.categoryId] || 0) + v));
    const list = Object.entries(byCat).map(([id, value]) => ({ id, name: catName(id), value })).sort((a, b) => b.value - a.value);
    breakdown = `<h3>${TYPE_LABEL[ana.type]} por categoría</h3>
      <div class="card">${list.length ? rankBars(list, ana.type, totalType, "data-drill") + `<p class="hint">Toca una categoría para ver el detalle.</p>` : `<p class="mute">Sin ${TYPE_LABEL[ana.type].toLowerCase()} en este periodo.</p>`}</div>`;
  } else {
    const inCat = ofType.filter((r) => r.t.categoryId === cat.id);
    const catTotal = inCat.reduce((a, r) => a + r.v, 0);
    const bySub = {};
    inCat.forEach(({ t, v }) => { const k = t.subId || "_"; bySub[k] = (bySub[k] || 0) + v; });
    const subs = Object.entries(bySub).map(([id, value]) => ({ id, name: id === "_" ? "Sin subcategoría" : catName(id), value })).sort((a, b) => b.value - a.value);
    let catTrend = "";
    if (!single) {
      const per = months.map((m) => inCat.filter((r) => r.t.date.startsWith(m)).reduce((a, r) => a + r.v, 0));
      catTrend = `<p class="lbl">Por mes</p>${columnChart("cattrend", {
        labels: months.map(mLabel), series: [{ key: ana.type, name: cat.name, values: per }],
        tips: months.map((m, i) => ({ title: monthLong(m), rows: [[ana.type, cat.name, fmtMoney(per[i], B)]] })),
        every,
      })}`;
    }
    const top = inCat.sort((a, b) => b.v - a.v).slice(0, 5).map((r) => r.t);
    breakdown = `<h3>${TYPE_LABEL[ana.type]} por categoría</h3>
      <div class="card drill">
        <button class="linkbtn back" id="undrill">${I.back} Todas las categorías</button>
        <div class="drill-head"><b>${esc(cat.name)}</b><span><b>${fmtMoney(catTotal, B)}</b> <span class="mute">${totalType > 0 ? Math.round((catTotal / totalType) * 100) : 0}% del total</span></span></div>
        ${single ? "" : `<p class="mute small">Media: ${fmtMoney(catTotal / months.length, B)} al mes</p>`}
        ${subs.length > 1 || subs[0]?.id !== "_" ? `<p class="lbl">Por subcategoría</p>${rankBars(subs, ana.type, catTotal)}` : ""}
        ${catTrend}
        <p class="lbl">Movimientos más grandes</p>
      </div>
      <div class="card list">${top.map((t) => txRow(t, fmtDay(t.date))).join("")}</div>`;
  }

  return `<section class="view wrap">
    <h2>Análisis</h2><p class="sub">${periodLabel} · en ${B}</p>
    ${filters}
    ${nMissing ? `<p class="hint warn">${nMissing} movimiento${nMissing > 1 ? "s" : ""} en ${Object.keys(missing).join(", ")} sin tipo de cambio todavía; no se incluye${nMissing > 1 ? "n" : ""}.</p>` : ""}
    <div class="kpis">${kpis.map(([l, v, c]) => `<div class="kpi"><span class="tl">${l}</span><b class="${c}">${v}</b></div>`).join("")}</div>
    ${trend}
    <div class="seg" role="tablist">
      <button role="tab" data-atype="expense" aria-selected="${ana.type === "expense"}">Gastos</button>
      <button role="tab" data-atype="income" aria-selected="${ana.type === "income"}">Ingresos</button>
    </div>
    ${breakdown}
  </section>`;
}

function bindAnalisis() {
  $$("[data-range]").forEach((b) => (b.onclick = () => { ana.range = b.dataset.range; render(); }));
  $$("[data-atype]").forEach((b) => (b.onclick = () => { if (ana.type !== b.dataset.atype) { ana.type = b.dataset.atype; ana.cat = null; render(); } }));
  $$("[data-drill]").forEach((b) => (b.onclick = () => { ana.cat = b.dataset.drill; render(); $(".seg").scrollIntoView({ block: "start" }); }));
  $("#undrill") && ($("#undrill").onclick = () => { ana.cat = null; render(); });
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
  const ruleText = (name) => (MoneyLover.autoDescription(name) || []).map(([re, id]) => `${re ? re.replace(/\\b/g, "").replace(/\|/g, " / ").replace(/\.\?/g, "").replace(/ \?/g, " ") : "resto"} → ${catLabel(id)}`).join(" · ");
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
    ana = { range: "12m", type: "expense", cat: null };
    location.hash = "#analisis"; render();
    if (await syncFx()) render();
  };
  d.showModal(); d.scrollTop = 0;
}

/* ---------- router ---------- */
const BINDERS = { analisis: bindAnalisis, entrada: bindEntrada, ajustes: bindSettings, categorias: bindCategories };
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
  // Fetch new exchange rates in the background; redraw when they arrive.
  syncFx().then((changed) => changed && render());
}
start();

if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
