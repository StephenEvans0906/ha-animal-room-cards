// D9 steps 2 and 3 on the dashboard: the Isopod Grove card (no app layout, no species guide) on Home Assistant's lists holding
// the old shapes (oldseed.js), run by the scripts' JS copies (test1201's mount). Every bin's tile and popup draw, what the
// count reads, Edit → Save with no change and with one change (Notes) keeps the rest exactly, and the card's Full Backup.
// Run: REPO=<checkout> node d9L-dash-old.js   → out/d9L-dash-old.txt
const path = require("path");
const fs = require("fs");
const { REPO, show, BAD } = require("./lib.js");
const { BINS, LOG, SUP } = require("./oldseed.js");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const it = (k, x, i) => ({ uid: `ha-${k}-${i}`, summary: x.summary, status: "needs_action", description: x.d == null ? "" : JSON.stringify(x.d) });

(async () => {
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {};
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  store.lists.tanks = BINS.map(([summary, d], i) => it("b", { summary, d }, i));
  store.lists.log = LOG.map((x, i) => it("l", x, i));
  store.lists.supplies = SUP.map((x, i) => it("s", x, i));
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const toasts = []; w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(200);
  const sr = c.shadowRoot, $ = (s) => sr.querySelector(s), $$ = (s) => [...sr.querySelectorAll(s)];
  const click = async (el, ms = 120) => { (typeof el === "string" ? $(el) : el).click(); await tick(ms); };
  const bad = (where, t) => { const m = String(t).match(BAD); if (m) say(`  ✗ ${where}: ${show(String(t).slice(Math.max(0, String(t).indexOf(m[0]) - 50), String(t).indexOf(m[0]) + 30))}`); };
  bad("page", sr.textContent);
  const m = c._model();
  for (const [name, d, want] of BINS) {
    const b = m.bins.find((x) => x.summary === name); const cn = w.IsopodLogic.binCount(b._d);
    const tile = $$("[data-open]").find((x) => x.dataset.open === name);
    say(`BIN ${name}: tile ${show(tile ? tile.textContent.replace(/\s+/g, " ").trim().slice(0, 80) : "(none)")} · count ${show(cn.n)}${"n" in want && cn.n !== want.n ? ` (means ${show(want.n)} ✗)` : ""}`);
    if (!tile) continue;
    await click(tile); bad(`popup ${name}`, (sr.querySelector(".modal") || sr).textContent);
    const before = JSON.parse(store.lists.tanks.find((x) => x.summary === name).description);
    await click("#editbtn"); toasts.length = 0; await click("#edsave", 250); const t1 = toasts.pop() || "";
    const after1 = JSON.parse(store.lists.tanks.find((x) => x.summary === name).description);
    if ($("#close")) await click("#close"); if ($("#close")) await click("#close");
    await click($$("[data-open]").find((x) => x.dataset.open === name)); await click("#editbtn");
    const n = $("#ed_notes"); n.value = "checked in D9"; n.dispatchEvent(new w.Event("input", { bubbles: true }));
    toasts.length = 0; await click("#edsave", 300); const t2 = toasts.pop() || "";
    const after2 = JSON.parse(store.lists.tanks.find((x) => x.summary === name).description);
    const diff = (x, y) => [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map((k) => `${k}: ${show(x[k])} → ${show(y[k])}`);
    const d1 = diff(before, after1), d2 = diff(before, after2).filter((s) => !/^(notes|updated|v|id):/.test(s));
    say(`  Edit → Save no change: ${show(t1)}${d1.length ? ` CHANGED ${d1.join("; ")}` : " (kept)"} · Notes changed: ${show(t2)}${d2.length ? ` ALSO CHANGED ${d2.join("; ")}` : " (rest kept)"}`);
    while ($("#close")) await click("#close");
  }
  const bk = JSON.parse(c._exportData("backup").text);
  say(`Full Backup (dashboard): bins ${bk.lists.bins.length}/${BINS.length}, log ${bk.lists.log.length}/${LOG.length}, supplies ${bk.lists.supplies.length}/${SUP.length}`);
  for (const k of ["bins", "log", "money"]) bad(`csv ${k}`, c._exportData(k).text);
  fs.writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", "d9L-dash-old.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
