// Local database (IndexedDB). Everything stays on this device.
//
// Stores
//   transactions  { id, type: "expense"|"income", date: "YYYY-MM-DD", amount, currency,
//                   categoryId, subId|null, note, createdAt, updatedAt }
//                 amount is always positive, in the original currency.
//   categories    { id, type, name, parentId|null, order, archived }
//   budgets       budget line items ("partidas"): { id: "item:…", kind: "item", type, categoryId, subId,
//                   name, amount, currency, repeat, months, start, end, skip, fixed } (see app.js)
//   fx            { id: "YYYY-MM-DD|CUR", date, currency, perEUR }   (used from step 3)
//   meta          { key, ... }   settings and app bookkeeping
//   accounts      { id, name, institution, currency, kind: "cash"|"invest"|"property", tag, order, archived, createdAt }
//   balances      { id: "<accountId>|YYYY-MM", accountId, month, value, flow, updatedAt }   month-end value of an account
//
// Amounts are never stored converted to the base currency: conversion happens when
// showing data, using the rate of each transaction's own date. That is what makes the
// base currency switchable (SGD today, EUR later) without rewriting history.
window.DB = (() => {
  const NAME = "finance";
  const VERSION = 2;
  let dbp = null;

  const wrap = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const done = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!("indexedDB" in window)) { rej(new Error("Este navegador no permite guardar datos.")); return; }
      const r = indexedDB.open(NAME, VERSION);
      r.onupgradeneeded = (e) => {
        const db = r.result;
        if (e.oldVersion < 1) {
          const t = db.createObjectStore("transactions", { keyPath: "id" });
          t.createIndex("date", "date");
          t.createIndex("categoryId", "categoryId");
          const c = db.createObjectStore("categories", { keyPath: "id" });
          c.createIndex("type", "type");
          const b = db.createObjectStore("budgets", { keyPath: "id" });
          b.createIndex("period", "period");
          db.createObjectStore("fx", { keyPath: "id" });
          db.createObjectStore("meta", { keyPath: "key" });
        }
        if (e.oldVersion < 2) {
          // Patrimonio: accounts and their month-end values.
          db.createObjectStore("accounts", { keyPath: "id" });
          const bl = db.createObjectStore("balances", { keyPath: "id" });
          bl.createIndex("accountId", "accountId");
        }
        // Future schema changes go here as: if (e.oldVersion < 3) { ... }
      };
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); location.reload(); }; res(db); };
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error("Cierra otras pestañas de la app y vuelve a intentarlo."));
    });
    return dbp;
  }

  async function os(name, mode = "readonly") { const db = await open(); return db.transaction(name, mode).objectStore(name); }

  const STORES = ["transactions", "categories", "budgets", "fx", "meta", "accounts", "balances"];

  return {
    STORES,
    open,
    async all(name) { return wrap((await os(name)).getAll()); },
    async get(name, key) { return wrap((await os(name)).get(key)); },
    async put(name, value) { return wrap((await os(name, "readwrite")).put(value)); },
    async del(name, key) { return wrap((await os(name, "readwrite")).delete(key)); },
    async count(name) { return wrap((await os(name)).count()); },
    async putMany(name, list) {
      const db = await open(); const t = db.transaction(name, "readwrite"); const s = t.objectStore(name);
      list.forEach((v) => s.put(v)); return done(t);
    },
    async delMany(name, keys) {
      const db = await open(); const t = db.transaction(name, "readwrite"); const s = t.objectStore(name);
      keys.forEach((k) => s.delete(k)); return done(t);
    },
    // All records whose index value is between lo and hi (inclusive), e.g. dates of a month.
    async range(name, index, lo, hi) { return wrap((await os(name)).index(index).getAll(IDBKeyRange.bound(lo, hi))); },

    // Full backup as plain JSON, and restore (replaces everything).
    async dump() {
      const out = { app: "finance-app", schema: VERSION, exportedAt: new Date().toISOString() };
      for (const s of STORES) out[s] = await this.all(s);
      return out;
    },
    async restore(data) {
      if (!data || data.app !== "finance-app") throw new Error("El archivo no es una copia de esta app.");
      const db = await open(); const t = db.transaction(STORES, "readwrite");
      for (const s of STORES) { const st = t.objectStore(s); st.clear(); (data[s] || []).forEach((v) => st.put(v)); }
      return done(t);
    },
    async wipe() {
      const db = await open(); const t = db.transaction(STORES, "readwrite");
      STORES.forEach((s) => t.objectStore(s).clear()); return done(t);
    },
  };
})();
