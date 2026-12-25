// Leaflitter charts, money and share (test1354): the dashboard is unchanged (the Isopod Grove card without layout "app"
// keeps its own Colony Size line even with isocharts.js loaded; the dashboard bundle doesn't carry it), and a Leaflitter
// store build has isocharts.js, loads it after the card, and passes scripts/roomapp-store.js's checks.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const { JSDOM } = require("jsdom");
const { check, done, read, ROOT } = require("./iso-boot.js");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // the dashboard card, with the app's chart file loaded too: still the card's own line
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const w = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "apps/isopod/src/isocharts.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const run = (s, d, day) => w.IsoScripts.runScript(store, s, d, { now: new Date(`${day}T15:00:00Z`).getTime(), today: day });
  await run("isopod_add", { species: "Dairy Cow", count: "40" }, "2026-06-01");
  await run("isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "60" }, "2026-08-01");
  await run("isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "90" }, "2026-10-01");
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(80);
  const tile = c.shadowRoot.querySelector('[data-open="Dairy Cow"]'); tile.click(); await tick(80);
  check(!!c.shadowRoot.querySelector("svg.grow") && !c.shadowRoot.querySelector("#isochbin, #isochshare, .isoch-chip"), "dashboard: the card's own Colony Size line, no app chart or Share Colony");
  check(!/ISOCHARTS|isoch/.test(read("dist/ha-animal-room-cards.js")), "the dashboard bundle doesn't carry the app's charts");
  check(!/isoch|ISOCHARTS/.test(read("cards/isopod-room-card.js")), "the card file itself is unchanged by it");
  // the store build
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "leaf-charts-")), leaf = path.join(tmp, "www");
  try {
    const lb = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: leaf, ISO_RELEASE: "1", BUILD_NUMBER: "41" } });
    check(lb.status === 0 && fs.existsSync(path.join(leaf, "isocharts.js")), "a store build has isocharts.js");
    const html = fs.readFileSync(path.join(leaf, "index.html"), "utf8");
    check(html.indexOf('src="isocharts.js"') > html.indexOf('src="lib/isopod-room-card.js"') && html.indexOf('src="isocharts.js"') < html.indexOf('src="isoapp.js"'), "loaded after the card, before the shell");
    const cfg = JSON.parse(read("apps/isopod/app.config.json"));
    const r = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), leaf, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
    check(r.status === 0, "the store build passes roomapp-store.js" + (r.status ? `: ${r.stderr}${r.stdout}` : ""));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  done("test1354");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
