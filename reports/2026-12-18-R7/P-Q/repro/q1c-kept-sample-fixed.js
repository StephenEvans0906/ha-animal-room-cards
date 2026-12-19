// Q1: Clear Samples keeps a sample tank the user used, deletes its sample log entries, but leaves its livestock
// rows (whose base says "made by entries") with their numbers. Afterwards the row's number has no log behind it:
// a Loss of 1 Betta (tank shows Betta 1) is refused "Only 0 Betta", and an Added of 2 gives 2, not 3.
// Run: node q1-kept-sample-counts.js   (REPO=/path/to/checkout to point elsewhere)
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


// R3: the corrected check. Each case starts fresh: Try Sample Tanks, log a water change on one sample tank, Clear Samples (keeps it).
async function kept(match, rowName) {
  const { files, $, root } = await boot({});
  root().getElementById("trysamples").click(); await tick(400);
  const card = root().host;
  const send = async (service, data) => (await card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data })).response;
  const t = recs(files, "tanks").find((x) => match.test(x.summary));
  assert.ok((await send("fish_log", { tank: t.d.id, type: "wc", pct: 30 })).ok); await tick(100);
  root().getElementById("clearsamples").click(); await tick(650); root().getElementById("clearsamples").click(); await tick(400);
  const row = () => recs(files, "tanks").find((x) => x.d.id === t.d.id).d.livestock.find((x) => x.name === rowName) || null;
  return { files, send, t, row, toast: $("toasttext").textContent };
}
(async () => {
  const out = [];
  { const k = await kept(/Betta/, "Betta"); const r0 = k.row();
    out.push(`kept "${k.t.summary}": toast "${k.toast}" · row ${JSON.stringify(r0)}`);
    const loss = await k.send("fish_log", { tank: k.t.d.id, type: "loss", what: "Betta", count: 1 }); await tick(100);
    out.push(`  Loss 1 Betta: ${loss.ok ? "ok" : loss.error} · count now ${k.row() && k.row().count} (expected 0)`); }
  { const k = await kept(/Betta/, "Betta");
    const add = await k.send("fish_log", { tank: k.t.d.id, type: "added", what: "Betta", count: 2 }); await tick(100);
    out.push(`  Added 2 Betta (no loss first): ${add.ok ? "ok" : add.error} · count now ${k.row() && k.row().count} (expected 3)`); }
  { const k = await kept(/Betta/, "Betta");
    const rc = await k.send("fish_recount", { rows: [], gone: {}, goneAt: {} }); await tick(100);
    out.push(`  fish_recount: ${rc.summary} · Betta row now ${JSON.stringify(k.row())} (expected count 1)`); }
  { const names = (f) => recs(f, "tanks").map((x) => x.summary);
    const probe = await kept(/Shrimp|Neo|Rack/i, "Blue Dream Neocaridina");
    const r0 = probe.row();
    out.push(`kept "${probe.t.summary}": row ${JSON.stringify(r0)}`);
    if (r0) { const rc = await probe.send("fish_recount", { rows: [], gone: {}, goneAt: {} }); await tick(100); out.push(`  fish_recount: ${rc.summary} · row now ${JSON.stringify(probe.row())} (expected count 35)`);
      const add = await probe.send("fish_log", { tank: probe.t.d.id, type: "added", what: "Blue Dream Neocaridina", count: 5 }); await tick(100);
      out.push(`  Added 5: ${add.ok ? "ok" : add.error} · count now ${probe.row() && probe.row().count} (expected 40)`); }
    else out.push(`  tanks: ${JSON.stringify(names(probe.files))}`); }
  console.log(out.join("\n"));
  fs.writeFileSync(__dirname + "/out/q1c.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
