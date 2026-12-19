// Q1b: same set-up as q1; then the recount the app runs after a sync removes the kept Betta row (Betta 1 -> no row).
// Run: node q1b-kept-sample-recount.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/c2-Q";
const { JSDOM } = require(path.join(REPO, "node_modules", "jsdom"));
const P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot(files) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  return { w, files, $: (id) => w.document.getElementById(id), root: () => w.document.querySelector("fish-room-card").shadowRoot };
}
const recs = (files, n) => P(files[`fishroom/${n}.json`] || "[]").map((x) => ({ ...x, d: P(x.description || "{}") }));

(async () => {
  const { files, $, root } = await boot({});
  root().getElementById("trysamples").click(); await tick(400);
  const card = root().host;
  const send = async (service, data) => (await card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data })).response;
  const betta = recs(files, "tanks").find((t) => /Betta/.test(t.summary));
  // the user makes the Betta tank their own: logs a water change on it
  assert.ok((await send("fish_log", { tank: betta.d.id, type: "wc", pct: 30 })).ok);
  await tick(100);
  root().getElementById("clearsamples").click(); await tick(650); root().getElementById("clearsamples").click(); await tick(400);
  console.log("toast:", $("toasttext").textContent);
  const kept = recs(files, "tanks").find((t) => t.d.id === betta.d.id);
  const row = kept.d.livestock.find((x) => x.name === "Betta");
  console.log("kept tank:", kept.summary, "row:", JSON.stringify({ name: row.name, count: row.count, base: row.base }));
  const bettaLog = recs(files, "log").filter((l) => l.d.tankId === betta.d.id && ["added", "loss", "count", "sale", "birth"].includes(l.d.type));
  console.log("livestock log entries left for this tank:", bettaLog.length);

  const rc = await send("fish_recount", { rows: [], gone: {}, goneAt: {} }); await tick(100);
  console.log("fish_recount (runs after every sync) ->", JSON.stringify(rc));
  console.log("Betta 5 livestock after recount:", JSON.stringify(recs(files, "tanks").find((t) => t.d.id === betta.d.id).d.livestock.map((x) => [x.name, x.count])));
  process.exit(0);
  const loss = await send("fish_log", { tank: betta.d.id, type: "loss", what: "Betta", count: 1 });
  console.log("Loss 1 Betta ->", JSON.stringify(loss));
  // Log an Added of 2 Betta (expected 1 + 2 = 3):
  const add = await send("fish_log", { tank: betta.d.id, type: "added", what: "Betta", count: 2 });
  await tick(100);
  const after = recs(files, "tanks").find((t) => t.d.id === betta.d.id).d.livestock.find((x) => x.name === "Betta");
  console.log("Added 2 Betta ->", add.ok, "row count now", after.count, "(expected 3)");
  const bad = !loss.ok || after.count !== 3;
  console.log(bad ? "BUG REPRODUCED" : "no bug");
  process.exit(0);
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
