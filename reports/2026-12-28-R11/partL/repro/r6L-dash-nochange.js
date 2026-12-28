// R6 part L on the dashboard (the Isopod Grove card on Home Assistant's lists, test1201's mount): Edit → Save with no change
// on a bin named as the HA chat writes it ("dairy cow"), a bin with stored spaces, a supply named "leaf litter", and a supply
// with nothing to change. Every stored field of every list is diffed.
// Run: REPO=<checkout> node r6L-dash-nochange.js   → out/r6L-dash-nochange.txt
const path = require("path");
const fs = require("fs");
const { REPO, show } = require("./lib.js");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const it = (k, x, i) => ({ uid: `ha-${k}-${i}`, summary: x.summary, status: "needs_action", description: JSON.stringify(x.d) });
const BINS = [
  { summary: "dairy cow", d: { id: "b1", added: "2026-12-01", count: 40 } },
  { summary: "Note Spaces", d: { id: "b2", added: "2026-12-01", count: " 40 ", notes: " left side " } },
];
const LOG = [{ summary: "Dec 10 · dairy cow · Count Update 40", d: { type: "event", id: "l1", date: "2026-12-10", species: "dairy cow", event: "Count Update", qty: 40 } }];
const SUP = [{ summary: "leaf litter", d: { id: "s1", qty: 2, low: 1 } }, { summary: "Cuttlebone", d: { id: "s2", qty: 3, low: 1, unit: "pieces" } }];
(async () => {
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {};
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const seed = () => { store.lists.tanks = BINS.map((x, i) => it("b", x, i)); store.lists.log = LOG.map((x, i) => it("l", x, i)); store.lists.supplies = SUP.map((x, i) => it("s", x, i)); };
  seed();
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const toasts = []; w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(200);
  const sr = c.shadowRoot, $ = (s) => sr.querySelector(s), $$ = (s) => [...sr.querySelectorAll(s)];
  const click = async (el, ms = 150) => { (typeof el === "string" ? $(el) : el).click(); await tick(ms); };
  const snap = () => { const o = {}; for (const k of ["tanks", "log", "supplies"]) for (const x of store.lists[k]) o[`${k}:${x.uid}`] = { s: x.summary, d: JSON.parse(x.description || "{}") }; return o; };
  const diff = (p, q) => { const out = []; for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) { const x = p[k], y = q[k]; if (!x || !y) { out.push(`${k} ${x ? "REMOVED" : "ADDED"} ${show((x || y).s)}`); continue; } if (x.s !== y.s) out.push(`${k} summary ${show(x.s)} → ${show(y.s)}`); for (const f of new Set([...Object.keys(x.d), ...Object.keys(y.d)])) if (JSON.stringify(x.d[f]) !== JSON.stringify(y.d[f])) out.push(`${k} ${f} ${show(x.d[f])} → ${show(y.d[f])}`); } return out; };
  const rerender = async () => { c.hass = { ...local.hass, local: false }; await tick(150); };
  const close = async () => { for (let i = 0; i < 3 && $("#close"); i++) await click("#close", 60); };
  for (const b of BINS) {
    seed(); await rerender(); await close();
    const tile = $$("[data-open]").find((x) => x.dataset.open === b.summary); if (!tile) { say(`no tile ${b.summary}`); continue; }
    await click(tile); await click("#editbtn"); const s0 = snap(); toasts.length = 0; await click("#edsave", 400); await rerender();
    const d = diff(s0, snap()); say(`${d.length ? "WROTE" : "KEPT "} dashboard Edit Bin ${show(b.summary)} no change → ${show(toasts.pop() || "")}${d.length ? `\n      ${d.join("\n      ")}` : ""}`);
    await close();
  }
  for (const x of SUP) {
    seed(); await rerender(); await close(); c._state.supShow = true; c._render(); await tick(60);
    const b = $$("[data-supedit]").find((el) => (el.getAttribute("aria-label") || "").includes(x.summary)); if (!b) { say(`no supply edit for ${x.summary}`); continue; }
    await click(b); const s0 = snap(); toasts.length = 0; await click("#susave", 400); await rerender();
    const d = diff(s0, snap()); say(`${d.length ? "WROTE" : "KEPT "} dashboard Edit Supply ${show(x.summary)} no change → ${show(toasts.pop() || "")}${d.length ? `\n      ${d.join("\n      ")}` : ""}`);
    await close();
  }
  fs.writeFileSync(path.join(__dirname, "..", process.env.OUTDIR || "out", "r6L-dash-nochange.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
