// D9 part U, Corkbark: boot apps/reptile/www of any checkout in jsdom without running scripts/configure.js (it writes into
// the checkout): the files configure.js copies come from their sources. With `ha` (test/roomlink-ha.js's pretend Home
// Assistant, from main) the phone is the owner's test build: its link.js is put together from that checkout's own parts
// (haauth.js, sync.js, roomlink.js, rlink.js), as configure.js does. The phone's data is its localStorage ("reptileroom/…"):
// boot again with the same store and it is the same phone, the way an app update keeps it.
// Also: make(h) = data a person makes in an OLD build through its own sheets (Add Animal with care, gear, targets; feeds;
// a care done; a weight; a shed; a purchase and a sale; the freezer).
const fs = require("fs"), path = require("path");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const REPO = path.resolve(process.env.REPO || "/root/w/e16w");
// R11: appkit.js (the shared look) and appupdate.js are copied in by configure.js too (R10's lib skipped both)
const SRC = { "reptilelogic.js": "app/www/reptilelogic.js", "sitter.js": "app/www/sitter.js", "journal.js": "cards/journal.js", "importer.js": "app/www/importer.js", "appkit.js": "apps/shared/appkit.js", "appupdate.js": "app/www/appupdate.js" };
async function boot(root, store = {}, nowMs = Date.parse("2026-12-24T15:00:00"), { ha = null, plug = null, setup = null } = {}) {
  const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
  const WWW = path.join(root, "apps/reptile/www");
  const html0 = fs.readFileSync(path.join(WWW, "index.html"), "utf8");
  const dom = new JSDOM(html0.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  Object.keys(store).forEach((k) => w.localStorage.setItem(k, store[k]));
  let t = nowMs; w.__now = () => t; w.__noDownload = true; w.__reptileManualStart = true; w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  const errors = []; w.addEventListener("error", (e) => errors.push(String(e.message || e)));
  if (ha) {
    w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { App: plug.App, Browser: plug.Browser, CapacitorHttp: plug.CapacitorHttp, SecureStoragePlugin: plug.SecureStoragePlugin } };
    w.WebSocket = ha.WS;
    w.eval(["app/www/haauth.js", "app/www/sync.js", "apps/shared/roomlink.js", "apps/reptile/link/rlink.js"].map((p) => fs.readFileSync(path.join(root, p), "utf8")).join("\n;\n"));
  } else w.__noLinkFile = true;
  if (setup) setup(w); // (E1: a fake RoomBackup / BluetoothLe, as test5764 / test6114 do)
  // E1: every file the checkout's own configure.js copies in (carejobs, autobackup, drivebackup, cloudui, ownspkit...),
  // read from its copy list, so no script is skipped without a word (R11's map had only six)
  const SRC2 = { ...SRC }; try { const cfg = fs.readFileSync(path.join(root, "apps/reptile/scripts/configure.js"), "utf8"); for (const m of cfg.matchAll(/\['([^']+)', '([^']+)'\]/g)) SRC2[m[2]] = m[1]; } catch (e) { /* an old build */ }
  const skipped = [];
  for (const f of (html0.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) {
    const p = SRC2[f] ? path.join(root, SRC2[f]) : path.join(WWW, f);
    if (!fs.existsSync(p)) { skipped.push(f); continue; }
    w.eval(fs.readFileSync(p, "utf8"));
  }
  w.__skipped = skipped; // (scripts index.html names that weren't found: should be only link.js)
  await w.__reptileStart();
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const click = async (s, ms = 40) => { const el = typeof s === "string" ? $(s) : s; if (!el) throw new Error("no element " + s); el.click(); await sleep(ms); };
  const fill = (id, v) => { const el = w.document.getElementById(id); if (!el) throw new Error("no field " + id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); };
  const toast = () => (w.document.getElementById("toastmsg") || {}).textContent || "";
  const dump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
  const R = w.__reptile;
  const tab = (n) => click(`[data-act="tab"][data-t="${n}"]`);
  const openAnimal = async (name) => { await tab("animals"); const el = $$('[data-act="animal"]').find((x) => x.textContent.includes(name)); if (!el) throw new Error(`no ${name} on Animals`); el.click(); await sleep(60); };
  const addAnimal = async (name, f = {}) => { await tab("animals"); await click('[data-act="addanimal"]'); fill("a_name", name); for (const [k, v] of Object.entries(f)) fill(k, v); await click('[data-act="save"]', 80); };
  const addFeeder = async (name, qty) => { await tab("more"); await click('[data-act="more:freezer"]'); await click('.appbar [data-act="fzadd"]'); fill("z_name", name); if (qty != null) fill("z_qty", String(qty)); await click('[data-act="save"]', 80); };
  return { w, $, $$, click, fill, toast, dump, R, errors, addAnimal, addFeeder, openAnimal, tab, setNow: (ms) => { t = ms; }, sleep };
}
const keepStore = (h) => { const d = h.dump(), o = {}; for (const [k, v] of Object.entries(d)) if (k.startsWith("reptileroom/") && !/before-|sync-state|ha-auth/.test(k)) o[k] = v; return o; };
const LISTS = ["animals", "log", "freezer", "supplies", "deleted"];
const P = JSON.parse, J = JSON.stringify;
const recs = (st, l) => P(st[`reptileroom/${l}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description || "{}"); } catch (e) {} return { uid: x.uid, s: x.summary, st: x.status, d }; });
function diff(a, b) { const r = []; for (const l of LISTS) { const A = recs(a, l), B = new Map(recs(b, l).map((x) => [String(x.d.id || x.uid), x])); for (const x of A) { const k = String(x.d.id || x.uid), y = B.get(k); if (!y) r.push(`${l} ${x.s} gone`); else if (J(x) !== J(y)) r.push(`${l} ${x.s}: ${J(x).slice(0, 400)}\n   -> ${J(y).slice(0, 400)}`); B.delete(k); } for (const y of B.values()) r.push(`${l} new: ${y.s}`); } return r; }

// data made through an old build's own sheets
async function make(h, say = console.log) {
  const steps = [];
  const step = async (n, fn) => { try { await fn(); steps.push(`ok   ${n}: ${h.toast()}`); } catch (e) { steps.push(`MISS ${n}: ${e.message}`); } await sleep(30); };
  const T = (d) => h.setNow(Date.parse(d));
  T("2026-12-10T09:00:00");
  await step("Freezer: Small Mice, 20", () => h.addFeeder("Small Mice", 20));
  await step("Freezer: Dubia Roaches, 200", () => h.addFeeder("Dubia Roaches", 200));
  const care = (k, v) => (h.w.document.getElementById(`a_care_${k}`) ? { [`a_care_${k}`]: String(v) } : {});
  await step("Add Animal Kyle (chameleon: feeds every 2, mist every 1, UVB gear every 180)", async () => { await h.tab("animals"); await h.click('[data-act="addanimal"]'); h.fill("a_name", "Kyle"); h.fill("a_species", "Veiled Chameleon"); h.fill("a_feed", "2"); h.fill("a_prey", "Dubia Roaches"); h.fill("a_enc", "48x24x48 screen"); for (const [k, v] of Object.entries({ ...care("mist", 1), ...care("substrate", 90) })) h.fill(k, v); if (h.$("#a_gear0")) { h.fill("a_gear0", "UVB Bulb"); h.fill("a_gevery0", "180"); } if (h.$("#a_t_temp_0")) { h.fill("a_t_temp_0", "72"); h.fill("a_t_temp_1", "85"); } await h.click('[data-act="save"]', 80); });
  await step("Add Animal Snakey (GTP: feeds every 14, small mice)", async () => { await h.tab("animals"); await h.click('[data-act="addanimal"]'); h.fill("a_name", "Snakey"); h.fill("a_species", "Green Tree Python"); h.fill("a_feed", "14"); h.fill("a_prey", "Small Mice"); for (const [k, v] of Object.entries({ ...care("water", 3), ...care("spot", 7) })) h.fill(k, v); await h.click('[data-act="save"]', 80); });
  await step("Add Animal Loki (ball python: feeds every 10)", async () => { await h.tab("animals"); await h.click('[data-act="addanimal"]'); h.fill("a_name", "Loki"); h.fill("a_species", "Ball Python"); h.fill("a_feed", "10"); h.fill("a_prey", "Small Mice"); h.fill("a_enc", "4x2x2 PVC"); await h.click('[data-act="save"]', 80); });
  for (const [d, names] of [["2026-12-11T08:00:00", ["Kyle", "Snakey", "Loki"]], ["2026-12-13T08:00:00", ["Kyle"]], ["2026-12-15T08:00:00", ["Kyle"]], ["2026-12-17T08:00:00", ["Kyle"]]]) {
    T(d);
    for (const n of names) await step(`${d.slice(5, 10)} Fed ${n} (quick feed)`, async () => { await h.openAnimal(n); const b = h.$('[data-act="quickfeed"]'); if (!b) throw new Error("no quick feed"); b.click(); await sleep(80); const go = h.$('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(80); } });
  }
  T("2026-12-18T09:00:00");
  await step("Kyle: care done (Misting)", async () => { await h.openAnimal("Kyle"); const b = h.$$('[data-act="caredone"]')[0]; if (!b) throw new Error("no care button"); b.click(); await sleep(80); });
  await step("Loki: log a weight 1450 g", async () => { await h.openAnimal("Loki"); await h.click('[data-act="log"]'); const k = h.$$('[data-act="pickk"]').find((x) => /Weigh/i.test(x.textContent)); if (!k) throw new Error("no Weight pick"); k.click(); await sleep(40); h.fill("f_g", "1450"); await h.click('#sheethost [data-act="save"]', 80); });
  await step("Snakey: log a shed", async () => { await h.openAnimal("Snakey"); await h.click('[data-act="log"]'); const k = h.$$('[data-act="pickk"]').find((x) => /Shed/i.test(x.textContent)); if (!k) throw new Error("no Shed pick"); k.click(); await sleep(40); await h.click('#sheethost [data-act="save"]', 80); });
  await step("Purchase: Reptisun 10.0 UVB $34.99", async () => { await h.tab("money"); const b = h.$('[data-act="purchase"]'); if (!b) throw new Error("no Purchase"); b.click(); await sleep(60); h.fill("m_what", "Reptisun 10.0 UVB"); h.fill("m_price", "34.99"); await h.click('#sheethost [data-act="save"]', 80); });
  await step("Sale: Ball python hatchling $120 to Jo", async () => { await h.tab("money"); const b = h.$('[data-act="sale"]'); if (!b) throw new Error("no Sale"); b.click(); await sleep(60); h.fill("m_what", "Ball Python Hatchling"); h.fill("m_price", "120"); if (h.$("#m_buyer")) h.fill("m_buyer", "Jo"); await h.click('#sheethost [data-act="save"]', 80); });
  T("2026-12-20T09:00:00");
  for (const s of steps) say(s);
  return steps.filter((s) => s.startsWith("MISS"));
}
// what a person sees: per animal, the next feed, care and gear due dates and the status line
function seen(h) {
  const m = h.R.model;
  return m.animals.map((a) => ({ name: a.name, due: a.due, status: a.statusText || a.status, care: (a.careDue || []).map((c) => `${c.k}:${c.due}`).join(","), gear: (a.gearList || a.gear || []).map((g) => `${g.name}:${g.due || g.next || ""}`).join(",") }));
}
module.exports = { boot, keepStore, recs, diff, make, seen, sleep, REPO, P, J };
