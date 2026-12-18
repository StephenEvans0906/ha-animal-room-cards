// Shared: boot the Siphon app page (app/www/index.html + the real Fish Room card) in jsdom with a rich data set,
// as an Android build (Capacitor stub) so the hardware Back button can be pressed. Same approach as test/test39.js.
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/c2-O";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const today = new Date(), ds = (n) => { const d = new Date(today.getTime() - n * 864e5); return d.toISOString().slice(0, 10); };
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
function data({ empty = false, many = 0 } = {}) {
  if (empty) return { tanks: [], log: [], supplies: [] };
  const tanks = [
    rec("Community 40g", { id: "c40", name: "Community 40g", group: "Fish", size: "40g", wcDays: 7, order: 1, livestock: [{ name: "Neon Tetra", count: 12 }, { name: "Zebra Nerite", count: 3 }],
      equipmentList: [{ name: "Canister", kind: "canister", every: 30, last: ds(40) }], waterPreset: "tropical", waterParams: [{ k: "temp", lo: 74, hi: 80 }, { k: "ph", lo: 6.5, hi: 7.5 }, { k: "no3", lo: 0, hi: 20 }],
      feedDays: 1, food: "Flakes", doses: [{ what: "Easy Green", amount: 5, unit: "ml" }], notes: "Planted.", updated: 1, v: 1 }),
    rec("Blue Dreams", { id: "bd", name: "Blue Dreams", group: "Shrimp", size: "10g", wcDays: 14, order: 2, livestock: [{ name: "Blue Dream Shrimp", count: 30 }], updated: 1, v: 1 }),
    rec("Grow Out", { id: "go", name: "Grow Out", group: "Fish", planned: true, updated: 1, v: 1 }),
    rec("Old Guppy Tank", { id: "og", name: "Old Guppy Tank", archived: true, updated: 1, v: 1 }),
  ];
  for (let i = 0; i < many; i++) tanks.push(rec(`Extra ${i}`, { id: `x${i}`, name: `Extra ${i}`, group: "Fish", wcDays: 7, updated: 1, v: 1 }));
  const L = (id, s, d) => rec(s, { id, updated: 1, v: 1, sortKey: Date.parse(d.date), ...d });
  const log = [
    L("l1", `${ds(9)} · Community 40g · Water Change · 30%`, { tankId: "c40", type: "wc", pct: 30, date: ds(9) }),
    L("l2", `${ds(3)} · Community 40g · Test`, { tankId: "c40", type: "test", date: ds(3), p_temp: 78, p_ph: 8.1, p_no3: 40 }),
    L("l3", `${ds(2)} · Community 40g · Sale · Neon Tetra × 4 · $12.00`, { tankId: "c40", type: "sale", what: "Neon Tetra", count: 4, price: 12, buyer: "Club", cat: "Fish", date: ds(2) }),
    L("l4", `${ds(1)} · Community 40g · Purchase · Food · $9.50`, { tankId: "c40", type: "expense", what: "Food", price: 9.5, cat: "Supplies", date: ds(1) }),
    L("l5", `${ds(4)} · Blue Dreams · Molt · Blue Dream Shrimp`, { tankId: "bd", type: "molt", what: "Blue Dream Shrimp", date: ds(4) }),
    L("l6", `${ds(5)} · General · Purchase · Test Kit · $35.00`, { tankId: null, type: "expense", what: "Test Kit", price: 35, cat: "Supplies", date: ds(5) }),
  ];
  const supplies = [
    rec("Flakes", { id: "s1", name: "Flakes", qty: 1, unit: "jar", low: 2, updated: 1, v: 1 }),
    rec("Prime", { id: "s2", name: "Prime", qty: 3, unit: "bottle", expires: ds(30), updated: 1, v: 1 }),
  ];
  return { tanks, log, supplies };
}
async function boot(opts = {}) {
  const files = {};
  const d = data(opts);
  for (const [k, v] of Object.entries(d)) files[`fishroom/${k}.json`] = J(v);
  files["fishroom/deleted.json"] = "[]";
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.fetch = async () => ({ ok: true, json: async () => ({ number: 12, commit: "abc", store: opts.store || "github" }) });
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const listeners = {};
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async stat({ path: p }) { if (!(p in files)) throw new Error("no"); return {}; } },
      Share: { async share() { return {}; } }, Browser: { async open() {}, async close() {} },
      App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {} },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
    },
  };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(150);
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  return { w, files, listeners, $, card, R, back: async () => { listeners.backButton && listeners.backButton(); await tick(); } };
}
module.exports = { boot, tick, REPO, read };
